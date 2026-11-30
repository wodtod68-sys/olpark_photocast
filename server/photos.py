"""사람들이 찍은 사진 올리기 (공개 API) + 검토(실험실 로그인 필요).

POST /api/photos                  사진 1장 + 장소·찍은 날짜/시각·설명·별명·동의 → 바로 게시(approved)
GET  /api/photos                  검토를 통과한(approved) 사진 목록 (최근 순)
GET  /api/photos/file/<name>      사진 파일 (원본 대신 줄인 사본)
GET  /api/lab/user-photos         검토할 사진 목록 (실험실 로그인)
POST /api/lab/user-photos/<id>    {"status": "approved" | "rejected"} (실험실 로그인)

- 사진은 긴 변 2048(보기용)·900(목록용)으로 줄여 저장하고 메타데이터는 모두 지운다(GPS 포함).
  찍은 시각은 입력값 > EXIF 순서로 DB에만 남긴다.
- 올리면 바로 사진 벽에 뜬다(2026-11-30 결정). 문제 있는 사진은 검토 화면(실험실 로그인)에서 '거절'하면 내려간다.
  다시 '검토 후 게시'로 돌리려면 server/.env에 PHOTO_REVIEW=1.
- 한 사람(IP 해시)당 하루 10장.
- consent_research=1 이고 장소·시각이 있는 사진은 실험실 '실제 사진 비교'(모델 검증) 자료로 쓸 수 있다.
"""
from __future__ import annotations
import hashlib
import io
import re
import uuid
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Body, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from PIL import Image, ImageOps

from .forecast.common import env_key
from .lab import db
from .lab.routes import current_user

KST = ZoneInfo("Asia/Seoul")
DIR = Path(__file__).resolve().parent / "user_photos"
MAX_BYTES = 25 * 2**20
PER_DAY = 10
SPOT_IDS = {"gate", "thumb", "moat", "gyeong4", "toseong", "naholo", "lake", "wild", "rose",
            "peace", "soma", "symbol", "hanul", "madang", "velodrome", "tennis", "other"}

db.ensure_schema_extra("""
CREATE TABLE IF NOT EXISTS user_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  file TEXT NOT NULL,                 -- user_photos/ 아래 보기용(긴 변 2048)
  thumb TEXT NOT NULL,                -- 목록용(긴 변 900)
  w INTEGER, h INTEGER,               -- 목록용 크기
  spot TEXT NOT NULL,
  taken_at TEXT,                      -- 'YYYY-MM-DDTHH:MM' 한국 시간, 모르면 NULL
  taken_src TEXT,                     -- manual | exif | none
  caption TEXT NOT NULL DEFAULT '',
  nickname TEXT NOT NULL DEFAULT '',
  consent_display INTEGER NOT NULL,
  consent_research INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',   -- pending | approved | rejected
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  reviewed_by TEXT, reviewed_at TEXT
);
""")

router = APIRouter()


def _ip_hash(req: Request) -> str:
    ip = req.headers.get("cf-connecting-ip") or req.headers.get("x-forwarded-for", "").split(",")[0] or (
        req.client.host if req.client else "?")
    return hashlib.sha256(f"{ip}|{env_key('LAB_SECRET') or 'photocast'}".encode()).hexdigest()[:16]


def _exif_time(im: Image.Image) -> str | None:
    try:
        ex = im.getexif()
        t = ex.get_ifd(0x8769).get(36867) or ex.get(306)
        return datetime.strptime(t, "%Y:%m:%d %H:%M:%S").strftime("%Y-%m-%dT%H:%M") if t else None
    except Exception:
        return None


def _save(raw: bytes) -> dict:
    import pillow_heif
    pillow_heif.register_heif_opener()
    try:
        im = Image.open(io.BytesIO(raw))
        im.load()
    except Exception:
        raise HTTPException(415, "사진 파일(JPG·PNG·HEIC)만 올릴 수 있어요")
    taken = _exif_time(im)
    im = ImageOps.exif_transpose(im).convert("RGB")
    DIR.mkdir(parents=True, exist_ok=True)
    name = uuid.uuid4().hex[:16]
    big = im.copy()
    big.thumbnail((2048, 2048), Image.LANCZOS)
    big.save(DIR / f"{name}.jpg", "JPEG", quality=88)          # exif 인자 없이 저장 → 메타데이터(GPS) 없음
    small = im.copy()
    small.thumbnail((900, 900), Image.LANCZOS)
    small.save(DIR / f"{name}_s.jpg", "JPEG", quality=82, progressive=True)
    return dict(file=f"{name}.jpg", thumb=f"{name}_s.jpg", w=small.width, h=small.height, exif_taken=taken)


def _row_public(r: dict) -> dict:
    return dict(id=r["id"], url=f"/api/photos/file/{r['file']}", thumb_url=f"/api/photos/file/{r['thumb']}",
                w=r["w"], h=r["h"], spot=r["spot"], taken_at=r["taken_at"], caption=r["caption"],
                nickname=r["nickname"] or "익명")


@router.post("/api/photos")
async def upload(request: Request, file: UploadFile = File(...), spot: str = Form("other"),
                 taken_at: str | None = Form(None), caption: str = Form(""), nickname: str = Form(""),
                 consent_display: bool = Form(False), consent_research: bool = Form(False)):
    if not consent_display:
        raise HTTPException(400, "사이트에 보여 줘도 된다는 동의가 있어야 올릴 수 있어요")
    if spot not in SPOT_IDS:
        raise HTTPException(400, "장소를 다시 골라 주세요")
    if taken_at and not re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}", taken_at):
        raise HTTPException(400, "찍은 날짜·시각 형식이 맞지 않아요")
    caption, nickname = caption.strip()[:300], nickname.strip()[:20]
    ip = _ip_hash(request)
    today = datetime.now(KST).strftime("%Y-%m-%d")
    n = db.one("SELECT COUNT(*) AS n FROM user_photos WHERE ip_hash=? AND substr(created_at,1,10)=?", (ip, today))["n"]
    if n >= PER_DAY:
        raise HTTPException(429, f"하루에 {PER_DAY}장까지 올릴 수 있어요")
    raw = await file.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise HTTPException(413, "25MB 이하 사진만 올릴 수 있어요")
    saved = await run_in_threadpool(_save, raw)
    when, src = (taken_at, "manual") if taken_at else ((saved["exif_taken"], "exif") if saved["exif_taken"] else (None, "none"))
    status = "pending" if env_key("PHOTO_REVIEW") == "1" else "approved"
    pid = db.ex("INSERT INTO user_photos(file, thumb, w, h, spot, taken_at, taken_src, caption, nickname, consent_display,"
                " consent_research, status, ip_hash, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (saved["file"], saved["thumb"], saved["w"], saved["h"], spot, when, src, caption, nickname, 1,
                 1 if consent_research else 0, status, ip, datetime.now(KST).isoformat(timespec="seconds")))
    return dict(id=pid, status=status, taken_at=when, taken_src=src)


@router.get("/api/photos")
def list_photos(limit: int = 60):
    rows = db.q("SELECT * FROM user_photos WHERE status='approved' ORDER BY id DESC LIMIT ?", (max(1, min(limit, 200)),))
    return [_row_public(dict(r)) for r in rows]


@router.get("/api/photos/file/{name}")
def photo_file(name: str):
    if not re.fullmatch(r"[0-9a-f]{16}(_s)?\.jpg", name):
        raise HTTPException(404)
    r = db.one("SELECT status FROM user_photos WHERE file=? OR thumb=?", (name, name))
    if not r or r["status"] == "rejected":
        raise HTTPException(404)
    return FileResponse(DIR / name, headers={"Cache-Control": "public, max-age=86400"})


@router.get("/api/lab/user-photos")
def review_list(status: str = "pending", user: str = Depends(current_user)):
    rows = db.q("SELECT * FROM user_photos WHERE status=? ORDER BY id DESC LIMIT 200", (status,))
    return [dict(_row_public(dict(r)), status=r["status"], taken_src=r["taken_src"],
                 consent_research=bool(r["consent_research"]), created_at=r["created_at"]) for r in rows]


@router.post("/api/lab/user-photos/{pid}")
def review(pid: int, status: str = Body(..., embed=True), user: str = Depends(current_user)):
    if status not in ("approved", "rejected", "pending"):
        raise HTTPException(400, "status는 approved | rejected | pending")
    db.ex("UPDATE user_photos SET status=?, reviewed_by=?, reviewed_at=? WHERE id=?",
          (status, user, datetime.now(KST).isoformat(timespec="seconds"), pid))
    return dict(id=pid, status=status)
