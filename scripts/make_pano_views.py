"""360° 원본에서 '보통 사진처럼 보이는' 세로 미리보기를 잘라 낸다 (VR 목록·날짜 고르기 화면용).

  server/.venv/bin/python scripts/make_pano_views.py   → public/pano/<id>_view.jpg (960×1200, 4:5)

펼친 360°(2:1)를 그대로 잘라 쓰면 아래쪽이 늘어나 보여서, 원근 투영으로 한 방향만 본다.
보는 방향 = 파노라마 가운데(+YAW), 화각 가로 75°. 대상이 가운데가 아닌 장면만 YAW에 적는다.
"""
from __future__ import annotations
import json
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

REPO = Path(__file__).resolve().parents[1]
DATA = REPO / "server" / "pano_data"
OUT = REPO / "public" / "pano"
YAW = {"rose": 180, "gyeong4": 36, "hanul": -18}   # 장미광장: 공 조형물이 뒤쪽, 4경: 조형물 +38°, 한얼광장: KSPO DOME 쪽
PITCH = {}                     # 위(+)/아래(−)로 살짝 볼 곳
W, H, HFOV = 960, 1200, 75.0


def view(eq: np.ndarray, yaw: float, pitch: float = 0.0) -> np.ndarray:
    h, w = eq.shape[:2]
    f = (W / 2) / np.tan(np.radians(HFOV / 2))
    u, v = np.meshgrid(np.arange(W) - W / 2 + 0.5, np.arange(H) - H / 2 + 0.5)
    x, y, z = u / f, -v / f, np.ones_like(u)
    p = np.radians(pitch)                                   # 위아래 회전
    y, z = y * np.cos(p) + z * np.sin(p), -y * np.sin(p) + z * np.cos(p)
    lon = np.arctan2(x, z) + np.radians(yaw)
    lat = np.arcsin(y / np.sqrt(x * x + y * y + z * z))
    mx = ((lon / (2 * np.pi) + 0.5) % 1.0) * w
    my = (0.5 - lat / np.pi) * h
    return cv2.remap(eq, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP)


def main():
    scenes = json.loads((DATA / "scenes.json").read_text(encoding="utf-8"))
    for sid, sc in scenes.items():
        eq = np.asarray(Image.open(DATA / f"{sc['scene']}.jpg").convert("RGB"))
        im = Image.fromarray(view(eq, YAW.get(sid, 0.0), PITCH.get(sid, 0.0)))
        im.save(OUT / f"{sid}_view.jpg", quality=84, optimize=True, progressive=True)
        print(sid, sc["scene"])


if __name__ == "__main__":
    main()
