"""홈 화면 '오늘 사진 날씨': 하루(06~21시) 시간별 날씨와 '사진 찍기 좋은 정도' 점수.

이미지 생성은 하지 않는다(무료). 예상 이미지 모델과 같은 조건·장면 단계(빛 L, 하늘, 연무 H, 강수)를 써서
점수 근거가 예상 이미지와 같은 말로 설명되게 한다. 점수는 사진 관점의 경험 규칙이며 실측 학습값이 아니다.
"""
from __future__ import annotations
import time
from datetime import datetime, timedelta
from .forecast.conditions import conditions, sun_geometry
from .forecast.scene import build_state, has_snow

HOURS = range(6, 22)
_cache: dict[str, tuple[float, dict]] = {}
CACHE_S = 30 * 60

# 장면 단계별 가감점. (점수, 이유) — 이유는 가장 크게 작용한 것만 화면에 보인다
LIGHT = {
    "L0": (-35, "해가 진 밤"), "L1": (8, "해 뜨기 전·진 뒤의 푸른 빛"), "L2": (25, "황금빛이 도는 시간"),
    "L3": (15, "낮게 비치는 부드러운 햇빛"), "L4": (4, ""), "L5": (-4, "해가 높아 그림자가 짧고 강함"),
}
SKY = {
    "clear": (6, "맑은 하늘"), "partly": (10, "구름이 적당해 하늘이 풍성"), "high": (10, "높은 구름이 하늘에 결을 더함"),
    "low_many": (-6, "낮은 구름이 많음"), "overcast": (-20, "하늘이 흐림"), "rain": (-40, "비·눈 예보"),
    "fog": (-25, "안개로 먼 곳이 안 보임"), "night": (0, ""), "twilight": (0, ""),
}
HAZE = {0: (10, "공기가 맑아 멀리까지 또렷"), 1: (0, ""), 2: (-10, "옅은 연무"), 3: (-25, "미세먼지로 뿌연 공기"), 4: (-25, "")}


def _hour_score(st: dict) -> tuple[int, list[tuple[int, str]]]:
    parts = [LIGHT[st["light"]["stage"]], SKY.get(st["sky"], (0, "")), HAZE.get(st["haze"]["level"], (0, ""))]
    if st["precip"]["form"] == "snow":           # 내리는 눈은 비보다 사진이 된다
        parts[1] = (-10, "눈 내리는 풍경")
    if has_snow(st["ground"]) and st["light"]["stage"] != "L0":
        parts.append((12, "눈 쌓인 풍경"))
    score = max(0, min(100, 55 + sum(p for p, _ in parts)))
    return score, parts


def _grade(s: int) -> str:
    return "아주 좋음" if s >= 80 else "좋음" if s >= 62 else "보통" if s >= 45 else "아쉬움"


def _sun_times(spot: dict, day: datetime) -> dict:
    """일출·일몰·저녁 황금시간(해 고도 6°→−4°)을 5분 간격으로 찾는다."""
    out: dict[str, str | None] = dict(sunrise=None, sunset=None, golden_start=None, blue_end=None)
    prev = None
    for i in range(18 * 12):                      # 04:00 ~ 21:55
        t = day.replace(hour=4, minute=0) + timedelta(minutes=5 * i)
        e = sun_geometry(t, spot)["elev"]
        if prev is not None:
            if prev < 0 <= e and not out["sunrise"]:
                out["sunrise"] = f"{t:%H:%M}"
            if prev >= 6 > e and t.hour >= 12:
                out["golden_start"] = f"{t:%H:%M}"
            if prev >= 0 > e and t.hour >= 12:
                out["sunset"] = f"{t:%H:%M}"
            if prev >= -4 > e and t.hour >= 12:
                out["blue_end"] = f"{t:%H:%M}"
        prev = e
    return out


def today(spot: dict, date_: datetime) -> dict:
    """date_: 그날 00시(현지). 결과는 30분 캐시."""
    key = f"{spot['id']}_{date_:%Y%m%d}"
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < CACHE_S:
        return hit[1]
    hours = []
    for h in HOURS:
        dt = date_.replace(hour=h)
        try:
            st = build_state(spot, conditions(spot, dt))
        except Exception:
            continue
        score, parts = _hour_score(st)
        w = st["raw"]["weather"]
        hours.append(dict(
            hour=h, score=score, light=st["light"]["stage"], sky=st["sky"],
            precip=st["precip"]["form"], haze=st["haze"]["level"],
            temp=w.get("temperature_2m"), cloud=w.get("cloud_cover"),
            pop=w.get("kma_pop"), pm25=st["haze"]["pm25"],
            reasons=[r for p, r in sorted(parts, key=lambda x: -abs(x[0])) if r][:2],
            plus=[r for p, r in sorted(parts, key=lambda x: -x[0]) if r and p > 0][:2],
        ))
    if not hours:
        raise ValueError("오늘 날씨 자료를 불러오지 못했어요. 잠시 뒤 다시 해 주세요.")
    day_hours = [x for x in hours if x["light"] != "L0"] or hours
    best = max(day_hours, key=lambda x: (x["score"], -abs(x["hour"] - 15)))
    mean = sum(x["score"] for x in day_hours) / len(day_hours)
    day_score = round(0.6 * best["score"] + 0.4 * mean)
    out = dict(
        date=f"{date_:%Y-%m-%d}", score=day_score, grade=_grade(day_score),
        best=dict(hour=best["hour"], score=best["score"], reasons=best["plus"] or best["reasons"]),
        sun=_sun_times(spot, date_), hours=hours,
        source="기상청 단기예보·Open-Meteo·에어코리아(가능할 때)·태양 위치 계산",
    )
    _cache[key] = (time.time(), out)
    return out
