"""360° VR 예상 파노라마 (번외 실험 vr_test/pano.py를 서비스로 옮긴 것).

원본: 한국체육산업개발 올림픽공원 사이버 투어 파노라마(2026-11 사용 허락), server/pano_data/<scene>.jpg (4096×2048).
장면 표: server/pano_data/scenes.json — 9경 + 실외투어 장소 id마다 장면 번호, 가운데 방위, 지킬 대상, 수목 설명.

사진 모델(v1)의 상태표·프롬프트를 그대로 쓰되
  - 출발 상태 = 360° 촬영 시점(2025-10-08 14:00 가정). 기준 사진(11/22)이 아니라 이 시점에서 얼마나 바뀌는지로 문장을 만든다.
  - 해 방향 문장을 나침반 방위로 바꾸고(360°라 '화면 밖'이 없다), 360° 투영 유지 지시문을 앞에 붙인다.
  - 2K로 생성(16:9로 늘려 보냈다가 2:1로 되돌림) → 좌우 끝 이음새를 맞춘다.
9경은 각 스팟 설정(yaml)의 좌표를 쓰고, 9경이 아닌 실외투어 장소(scenes.json에 lat·lon)는 나홀로나무 설정을 바탕으로 좌표만 바꿔 쓴다.
"""
from __future__ import annotations
import copy
import hashlib
import io
import json
import re
from pathlib import Path
import numpy as np
from PIL import Image
from .forecast.common import log, parse_local
from .forecast.generate import client, model_info
from .lab import core

DATA = Path(__file__).resolve().parent / "pano_data"
W, H = 4096, 2048
SEND = (2048, 1152)      # 모델 비율 목록에 2:1이 없어 16:9로 보낸다
SIZE = "2K"              # 1K는 VR에서 흐림, 4K는 더 선명하지 않고 건물 환각(번외 실험 결과)
USD = 0.050              # nb2.1 2K 장당

PANO_RULES = (
    "IMPORTANT — this image is a full 360-degree equirectangular panorama (2:1). "
    "Keep the exact equirectangular projection: do not straighten, reframe, crop or zoom. "
    "The horizon stays at the same height. The left edge and the right edge are the same direction in reality, "
    "so the sky, light and ground must continue seamlessly across them. "
    "The top rows are the zenith and the bottom rows are the ground directly below the camera; keep their stretched look. "
    "Apply the same weather and light consistently in every direction.\n\n"
)


def scenes() -> dict:
    return json.loads((DATA / "scenes.json").read_text(encoding="utf-8"))


def scene(spot_id: str) -> dict:
    sc = scenes().get(spot_id)
    if sc is None:
        raise KeyError(f"360° 장면이 없는 스팟: {spot_id}")
    return sc


def base_path(spot_id: str) -> Path:
    return DATA / f"{scene(spot_id)['scene']}.jpg"


def version(spot_id: str) -> str:
    """캐시 키용: 원본 파노라마 + 장면 설정이 바뀌면 달라진다."""
    sc = scene(spot_id)
    h = hashlib.sha1(json.dumps(sc, sort_keys=True, ensure_ascii=False).encode())
    h.update(core.file_sha(base_path(spot_id)).encode())
    return h.hexdigest()[:10]


def pano_spot(spot_id: str) -> dict:
    sc = scene(spot_id)
    if spot_id in core.SPOT_IDS:
        sp = copy.deepcopy(core.spot(spot_id))
    else:
        # 9경이 아닌 실외투어 장소: 기준 사진·설정이 없어 나홀로나무 설정을 바탕으로 좌표·이름만 바꾼다
        sp = copy.deepcopy(core.spot("naholo"))
        sp["id"], sp["name"] = spot_id, sc["name"]
        sp["lat"], sp["lon"] = sc["lat"], sc["lon"]
        sp["obstacle_elev_deg"] = 5
    sp.pop("base_assumed", None)  # 사진(yaml)용 기준 날씨 가정은 360° 촬영일과 무관
    sp["base_dt"] = parse_local(sc["base_datetime"], sp["tz"])
    sp["camera_bearing_deg"] = sc["heading"]
    for k in ("subjects", "subjects_short", "ground"):
        sp["scene_terms"][k] = sc[k]
    sp["trees"] = sc["trees"]
    if "lamps" in sc:
        sp["lamps"] = sc["lamps"]
    sp["landmarks"] = []          # 기준 사진용 먼 대상 목록은 360°에 안 맞는다
    sp["base_image_path"] = base_path(spot_id)
    return sp


def compose(spot_id: str, dt_text: str, texts: dict[str, str], overrides: dict | None = None) -> dict:
    """모델 v1 상태표 → 프롬프트 → 360° 문장으로 손질. 반환: prompt, summary_ko, ref, target, spot."""
    core.check_overrides(overrides)       # 실험용 조건 덮어쓰기(실험실과 같은 형식). 서비스는 None
    parsed = core.validate(texts)
    token = core.set_config_override({core.CONFIG_FILE[k]: v for k, v in parsed.items()})
    try:
        sp = pano_spot(spot_id)
        c = core.compose(sp, core.parse_dt(dt_text), overrides or None)
        c["summary_ko"] = core.summary_ko(c["target"])
    finally:
        core.reset_config_override(token)
    t = c["target"]
    elev, az = t["light"]["elev"], t["direction"]["azim"]
    # 2026-11-30 검증(실제 사진 17장): "Move the bright sun glow" 문장이면 맑은 날에도 하늘 전체가 옅고 누렇게 바랬다
    # (실제 11월 오후 하늘은 진한 파랑). 해는 작게, 나머지 하늘은 그대로 파랗게. 해가 장애물 뒤면 그늘 문장(사진 모델과 같은 판단)
    where = (f"toward compass azimuth {az:.0f}° "
             f"(the center of this panorama faces compass azimuth {sp['camera_bearing_deg']:.0f}°)")
    clear = t["sky"] in ("clear", "partly")
    if elev > 0 and t["direction"].get("spot_shaded"):
        sun = (f"Sun: about {elev:.0f} degrees above the horizon, {where}, but already hidden behind the distant trees "
               f"and buildings in that direction: no direct sunlight and no golden light anywhere, the ground in soft, "
               f"even shade with no long shadows; the phone camera exposes for the shade, so the ground stays about as "
               f"bright as in the original."
               + (" Keep the sky clear blue; only the sky just above the horizon in the sun's direction is a little paler."
                  if clear else ""))
    elif elev > 0:
        sun = (f"Sun: about {elev:.0f} degrees above the horizon, {where}. "
               + ("Put a small, bright sun at that position with only a narrow glow around it; the rest of the sky stays "
                  "a clear, deep blue, not washed out, hazy or yellowish. " if clear else
                  "Make the sunlight come from that direction. ")
               + "All shadows point away from it, consistently all around the panorama.")
    else:
        sun = f"Sun: below the horizon ({elev:.0f}°); no direct sunlight and no shadows anywhere in the panorama."
    lines = []
    for ln in c["prompt"].split("\n"):
        if ln.startswith("Sun position:"):
            lines.append(sun)
        elif ln.startswith("Consequences:"):
            continue
        else:
            if ln.startswith("Trees:"):
                ln = re.sub(r" instead of [^;]*?(?=;|\.?$)", "", ln)
            lines.append(ln.replace(
                "keep the exact same camera position, zoom and framing, so every object stays at the same place and size in the frame",
                "keep the exact same panorama, so every object stays at the same place and size"))
    c["prompt"] = PANO_RULES + "\n".join(lines)
    c["spot"] = sp
    return c


def fix_seam(a: np.ndarray, band: int = 160) -> np.ndarray:
    """왼쪽 끝·오른쪽 끝 색 차이를 양쪽 band 픽셀에 걸쳐 나눠 흡수한다(행마다 선형)."""
    a = a.astype(np.float32)
    d = a[:, :3].mean(1) - a[:, -3:].mean(1)
    w = np.linspace(1, 0, band, dtype=np.float32)[None, :, None]
    a[:, :band] -= d[:, None, :] / 2 * w
    a[:, -band:] += d[:, None, :] / 2 * w[:, ::-1]
    return np.clip(a, 0, 255).astype(np.uint8)


def generate(prompt: str, spot_id: str, ref: Path | None, model: str, dst: Path) -> dict:
    """1장 생성(실패 시 1회 재시도) → 4096×2048 jpg. 반환: ok, attempts, error."""
    from google.genai import types
    send = Image.open(base_path(spot_id)).convert("RGB").resize(SEND, Image.LANCZOS)
    contents = [prompt, send]
    if ref and "second image" in prompt:
        contents.append(Image.open(ref).convert("RGB"))
    cl = client()
    err = ""
    for attempt in (1, 2):
        try:
            resp = cl.models.generate_content(
                model=model_info(model)["id"], contents=contents,
                config=types.GenerateContentConfig(response_modalities=["IMAGE"],
                                                   image_config=types.ImageConfig(aspect_ratio="16:9", image_size=SIZE)))
            data = next((p.inline_data.data for p in resp.candidates[0].content.parts
                         if getattr(p, "inline_data", None) and p.inline_data.data), None)
            if data is None:
                raise RuntimeError("이미지 없이 응답")
            g = Image.open(io.BytesIO(data)).convert("RGB").resize((W, H), Image.LANCZOS)
            dst.parent.mkdir(parents=True, exist_ok=True)
            Image.fromarray(fix_seam(np.asarray(g))).save(dst, quality=90)
            return dict(ok=True, attempts=attempt)
        except Exception as ex:
            err = str(ex)[:500]
            log.warning(f"360° 생성 시도 {attempt} 실패: {err}")
    return dict(ok=False, attempts=2, error=err)
