"""AI 예상 이미지 API + 프롬프트 실험실.

공개 화면
  GET /api/forecast?spot=<id>&datetime=YYYY-MM-DDTHH:00   (한국 시간)
    → 현재 shared 템플릿으로 조건 계산 → 프롬프트 → Gemini(기본 Nano Banana Pro) 이미지 편집
    → { image_url, prompt_version, model, conditions, summary_ko, cached, ... }
  GET /api/images/<key>/<gen_0.jpg>   생성 이미지
  GET /api/vr?spot=<id>&datetime=...   360° VR 예상 파노라마(9경 전체, 2K) → { image_url, base_url, ... }
  GET /api/vr/base/<spot>.jpg          360° 원본(한국체육산업개발 사이버 투어)
  GET /api/health
실험실: /api/lab/... (server/lab/routes.py, 비밀번호 필요)
프론트: dist/ 가 있으면 같은 서버에서 내준다(터널 하나로 접속).

캐시: (spot, datetime, shared 템플릿 id, 모델 id, 기준 사진 해시)마다 server/cache/<key>/.
  모델 id가 키에 들어가므로 Nano Banana 2.1로 만든 예전 캐시는 Pro 요청에 재사용되지 않는다.
안전장치: 하루 생성 한도 DAILY_LIMIT(기본 30, 한국 날짜, 실제 API 호출 수) → 초과 시 429.
같은 요청이 동시에 오면 키별 잠금으로 한 번만 생성한다. 키는 server/.env에서 읽는다.
"""
from __future__ import annotations
import asyncio
import json
import re
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool
from .forecast.common import env_key, log
from .forecast.generate import model_info, generate_one
from .lab import core
from . import photo_score
from . import pano, photos
from .lab.routes import router as lab_router

SERVER = Path(__file__).resolve().parent
DIST = SERVER.parent / "dist"
CACHE = SERVER / "cache"
SPOT_IDS = tuple(core.SPOT_IDS)
MODEL = "nb2.1"   # 모델 v1: 검증 세트를 2.1로 통과, Pro는 장미광장 야간 환각
KST = ZoneInfo("Asia/Seoul")
MAX_DAYS_AHEAD = 366        # 2주 안은 예보, 그 뒤는 작년 같은 날 날씨(계절감). 화면도 1년 뒤까지
MAX_DAYS_BACK = 366         # 지난 날짜는 실제 날씨 기록(Open-Meteo 예보 API의 지난 날 / ERA5 아카이브)
DT_RE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:00$")

app = FastAPI(title="Olpark Photocast AI forecast")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
                   allow_methods=["GET", "POST", "PUT"], allow_headers=["*"], allow_credentials=True)
app.include_router(lab_router)
app.include_router(photos.router)   # 사람들이 찍은 사진 올리기·검토

_locks: dict[str, asyncio.Lock] = {}
_usage_lock = asyncio.Lock()


@app.on_event("startup")
def _startup():
    core.seed_shared()


def daily_limit() -> int:
    v = env_key("DAILY_LIMIT")
    return int(v) if v and v.isdigit() else 30


# ---------------- 하루 사용량 ----------------
def _usage_path() -> Path:
    return CACHE / "usage.json"


def _read_usage() -> dict:
    p = _usage_path()
    return json.loads(p.read_text()) if p.exists() else {}


def _write_usage(u: dict) -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    _usage_path().write_text(json.dumps(u, ensure_ascii=False, indent=1))


async def reserve_call() -> None:
    """생성 1회 자리를 미리 잡는다. 한도를 넘으면 429."""
    async with _usage_lock:
        u = _read_usage()
        today = datetime.now(KST).date().isoformat()
        used = u.get(today, 0)
        if used >= daily_limit():
            raise HTTPException(429, f"오늘 예상 이미지 생성 한도({daily_limit()}장)를 다 썼어요. "
                                     f"이미 만든 날짜·시간은 계속 볼 수 있고, 새 이미지는 내일 다시 만들 수 있어요.")
        u[today] = used + 1
        _write_usage(u)


async def settle_calls(actual: int) -> None:
    """미리 잡은 1회를 실제 API 호출 수(재시도 포함)로 맞춘다."""
    async with _usage_lock:
        u = _read_usage()
        today = datetime.now(KST).date().isoformat()
        u[today] = max(0, u.get(today, 0) + actual - 1)
        _write_usage(u)


# ---------------- 응답 ----------------
def cache_key(spot: str, dt: datetime, tpl_id: int, model_id: str, base_sha: str) -> str:
    raw = f"{spot}_{dt:%Y%m%d_%H%M}_shared{tpl_id}_{model_id}_{base_sha[:10]}"
    return re.sub(r"[^A-Za-z0-9._-]", "-", raw)


def weather_basis(t: dict) -> dict:
    """화면에 보여 줄 날씨 자료의 근거. kind: forecast(예보) | record(지난 기록) | last_year(작년 같은 날)."""
    src = (t["source"].get("weather") or {})
    main = src.get("main") or ""
    if main.startswith("last_year"):
        return dict(kind="last_year", date=src.get("last_year_date"))
    past = t["datetime_local"] < datetime.now(KST).isoformat()
    return dict(kind="record" if past or "archive" in main else "forecast", date=None)


def build_response(c: dict, key: str, image_file: str, tpl: dict, model_id: str) -> dict:
    t = c["target"]
    return dict(
        basis=weather_basis(t), lamps=(t.get("lamps") or {}).get("state"),
        spot=c["spot"]["id"], datetime=t["datetime_local"][:16],
        image_url=f"/api/images/{key}/{image_file}",
        prompt_version=f"{tpl['name']} (#{tpl['id']})", model=model_id,
        conditions=dict(
            sun_elev=round(t["light"]["elev"], 1), light_stage=t["light"]["stage"],
            direction=t["direction"]["light_direction"], sky=t["sky"], haze=t["haze"]["stage"],
            precip=t["precip"]["form"],
            trees=[dict(name=x["name_ko"], stage=x["stage_ko"]) for x in t["trees"]],
            source=dict(weather=t["source"]["weather"], air=t["source"]["air"]),
        ),
        summary_ko=c["summary_ko"],
    )


@app.get("/api/health")
def health():
    return dict(ok=True, model=model_info(MODEL)["id"], daily_limit=daily_limit(),
                used_today=_read_usage().get(datetime.now(KST).date().isoformat(), 0),
                gemini_key=bool(env_key("GEMINI_API_KEY")), shared_template=core.shared_template()["name"])


@app.get("/api/today")
async def today_weather(date: str | None = Query(None)):
    """홈 화면용: 그날(기본 오늘, 21시가 지났으면 내일) 시간별 날씨와 사진 점수. 이미지 생성 없음(무료)."""
    now = datetime.now(KST)
    if date:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date):
            raise HTTPException(400, "date 형식은 YYYY-MM-DD")
        day = datetime.strptime(date, "%Y-%m-%d").replace(tzinfo=KST)
        if abs((day.date() - now.date()).days) > 3:
            raise HTTPException(400, "오늘 앞뒤 3일까지만 볼 수 있어요")
    else:
        day = now.replace(hour=0, minute=0, second=0, microsecond=0)
        if now.hour >= 21:
            day += timedelta(days=1)
    try:
        sp = core.spot("naholo")          # 공원 한가운데라 공원 날씨 대표로 쓴다
        out = await run_in_threadpool(photo_score.today, sp, day)
    except ValueError as ex:
        raise HTTPException(422, str(ex)[:200])
    except Exception:
        log.exception("today 실패")
        raise HTTPException(502, "날씨 자료를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.")
    return dict(out, is_today=day.date() == now.date(), now_hour=now.hour)


@app.get("/api/forecast")
async def forecast(spot: str = Query(...), datetime_: str = Query(..., alias="datetime")):
    if spot not in SPOT_IDS:
        raise HTTPException(404, f"알 수 없는 스팟: {spot}")
    if not DT_RE.match(datetime_):
        raise HTTPException(400, "datetime 형식은 YYYY-MM-DDTHH:00 (한국 시간)")
    dt = core.parse_dt(datetime_)
    now = datetime.now(KST)
    if not (now.date() - timedelta(days=MAX_DAYS_BACK) <= dt.date() <= now.date() + timedelta(days=MAX_DAYS_AHEAD)):
        raise HTTPException(400, "1년 전부터 1년 뒤까지만 고를 수 있어요")

    tpl = core.shared_template()
    model_id = model_info(MODEL)["id"]
    try:
        sp = core.spot(spot)
    except Exception as ex:
        raise HTTPException(503, f"스팟 설정을 읽지 못했어요: {str(ex)[:150]}")
    key = cache_key(spot, dt, tpl["id"], model_id, core.file_sha(sp["base_image_path"]))
    out_dir = CACHE / key
    result_file = out_dir / "result.json"

    def cached():
        if result_file.exists():
            r = json.loads(result_file.read_text(encoding="utf-8"))
            # 예전 캐시(basis가 없던 때) 보충
            if "basis" not in r:
                far = dt.date() > now.date() + timedelta(days=14)
                r["basis"] = dict(kind="last_year", date=f"{dt.year - 1}{dt:-%m-%d}") if far else \
                    dict(kind="record" if dt < now else "forecast", date=None)
            r["cached"] = True
            return r
        return None

    if (r := cached()) is not None:
        return r
    lock = _locks.setdefault(key, asyncio.Lock())
    async with lock:
        if (r := cached()) is not None:       # 기다리는 동안 다른 요청이 만들었으면 그대로 쓴다
            return r
        await reserve_call()
        calls = 1
        try:
            c = await run_in_threadpool(core.run_compose, spot, datetime_, None, core.template_texts(tpl))
            g = await run_in_threadpool(generate_one, c["prompt"], sp["base_image_path"], MODEL, c["ref"])
            calls = g["attempts"]
            if g.get("image") is None:
                err = g.get("error", "")
                if "402" in err or "RESOURCE_EXHAUSTED" in err:
                    raise HTTPException(503, "AI 이미지 생성 크레딧이 모두 소진되어 지금은 새 이미지를 만들 수 없어요.")
                raise HTTPException(502, "AI 이미지를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.")
            out_dir.mkdir(parents=True, exist_ok=True)
            core.save_jpeg(g["image"], out_dir / "gen_0.jpg")
            (out_dir / "prompt.txt").write_text(c["prompt"] + "\n", encoding="utf-8")
        except HTTPException:
            raise
        except ValueError as ex:               # 날씨 자료 없음 등 사용자에게 보여 줄 수 있는 사유
            raise HTTPException(422, str(ex)[:200])
        except Exception:
            log.exception("forecast 실패")
            raise HTTPException(502, "날씨 자료를 불러오거나 이미지를 만드는 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.")
        finally:
            await settle_calls(calls)
        body = build_response(c, key, "gen_0.jpg", tpl, model_id)
        result_file.write_text(json.dumps(body, ensure_ascii=False, indent=1), encoding="utf-8")
        body["cached"] = False
        return body


@app.get("/api/vr")
async def vr(spot: str = Query(...), datetime_: str = Query(..., alias="datetime")):
    """360° 예상 파노라마. 캐시·하루 한도·동시 요청 잠금은 /api/forecast와 같다(한도는 함께 센다)."""
    if spot not in pano.scenes():
        raise HTTPException(404, f"360° 장면이 없는 스팟: {spot}")
    if not DT_RE.match(datetime_):
        raise HTTPException(400, "datetime 형식은 YYYY-MM-DDTHH:00 (한국 시간)")
    dt = core.parse_dt(datetime_)
    now = datetime.now(KST)
    if not (now.date() - timedelta(days=MAX_DAYS_BACK) <= dt.date() <= now.date() + timedelta(days=MAX_DAYS_AHEAD)):
        raise HTTPException(400, "1년 전부터 1년 뒤까지만 고를 수 있어요")
    tpl = core.shared_template()
    model_id = model_info(MODEL)["id"]
    key = cache_key(f"vr_{spot}", dt, tpl["id"], model_id, pano.version(spot))
    out_dir = CACHE / key
    result_file = out_dir / "result.json"

    def cached():
        if result_file.exists():
            r = json.loads(result_file.read_text(encoding="utf-8"))
            r["cached"] = True
            return r
        return None

    if (r := cached()) is not None:
        return r
    lock = _locks.setdefault(key, asyncio.Lock())
    async with lock:
        if (r := cached()) is not None:
            return r
        await reserve_call()
        calls = 1
        try:
            c = await run_in_threadpool(pano.compose, spot, datetime_, core.template_texts(tpl))
            g = await run_in_threadpool(pano.generate, c["prompt"], spot, c.get("ref"), MODEL, out_dir / "pano.jpg")
            calls = g["attempts"]
            if not g["ok"]:
                err = g.get("error", "")
                if "402" in err or "RESOURCE_EXHAUSTED" in err:
                    raise HTTPException(503, "AI 이미지 생성 크레딧이 모두 소진되어 지금은 새 360°를 만들 수 없어요.")
                raise HTTPException(502, "360° 예상 이미지를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.")
            (out_dir / "prompt.txt").write_text(c["prompt"] + "\n", encoding="utf-8")
        except HTTPException:
            raise
        except ValueError as ex:
            raise HTTPException(422, str(ex)[:200])
        except Exception:
            log.exception("vr 실패")
            raise HTTPException(502, "날씨 자료를 불러오거나 360°를 만드는 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.")
        finally:
            await settle_calls(calls)
        body = build_response(c, key, "pano.jpg", tpl, model_id)
        sc = pano.scene(spot)
        body.update(base_url=f"/api/vr/base/{spot}.jpg", heading=sc["heading"], scene=sc["scene"], scene_name=sc["name"])
        result_file.write_text(json.dumps(body, ensure_ascii=False, indent=1), encoding="utf-8")
        body["cached"] = False
        return body


@app.get("/api/vr/base/{fname}")
def vr_base(fname: str):
    m = re.fullmatch(r"([a-z0-9]+)\.jpg", fname)
    if not m or m[1] not in pano.scenes():
        raise HTTPException(404)
    return FileResponse(pano.base_path(m[1]), headers={"Cache-Control": "public, max-age=86400"})


@app.get("/api/images/{key}/{fname}")
def image(key: str, fname: str):
    # 생성 이미지 파일만 내준다 (프롬프트·결과 JSON은 노출하지 않음)
    if not re.fullmatch(r"[A-Za-z0-9._-]+", key) or not re.fullmatch(r"(gen_\d+(_orig)?|pano)\.(png|jpg)", fname):
        raise HTTPException(404)
    p = (CACHE / key / fname).resolve()
    if CACHE.resolve() not in p.parents or not p.exists():
        raise HTTPException(404)
    return FileResponse(p, headers={"Cache-Control": "public, max-age=86400"})


# 빌드한 프론트(npm run build → dist/)가 있으면 같은 주소에서 내준다. API 경로보다 뒤에 둔다.
if DIST.exists():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="web")
