# CLAUDE.md — 올팍 포토캐스트 (서비스)

Claude Code는 작업 전에 이 파일을 먼저 읽는다. 사람용 설명은 `README.md`, 실험실 사용법은 `LAB_GUIDE.md`.

## 한 줄
올림픽공원 포토 스팟을 고르고 날짜·시각을 정하면, 그때의 **AI 예상 배경 이미지**와 **혼잡도**를 보여 주는 웹 서비스.
공모전: 한국체육산업개발 2026 공공데이터 활용 경진대회, **마감 2026-12-01 18:00**.

## 지금 상태 (2026-11-25)
- **예상 이미지 모델 v1 확정** (git 태그 `model-v1`). 프롬프트·규칙은 더 손대지 않고, 이제 **서비스 UI와 기능**을 다듬는 단계.
- 작업 브랜치 `feature/ai-forecast` (원격에 push됨). `main`은 친구가 처음 올린 프로토타입 그대로 — 건드리지 않는다.
- 두 사람이 같이 한다: 세환(이 저장소 작업자)과 친구(원래 프론트 작성자, GitHub `wodtod68-sys`). 둘 다 이 브랜치에 push한다.
  pull 전에 원격 변경을 먼저 확인하고(`git fetch` → `git log HEAD..origin/feature/ai-forecast`), 겹치면 합쳐서 상대 작업이 지워지지 않게 한다.

## 실행
```bash
# 서버 (FastAPI, :8000) — 처음 한 번: python3 -m venv server/.venv && server/.venv/bin/pip install -r server/requirements.txt
PYTHONUNBUFFERED=1 server/.venv/bin/python -u -m uvicorn server.app:app --reload --port 8000
# 프론트 (Vite, :5173, /api는 :8000으로 프록시)
npm install && npm run dev -- --port 5173
```
- 공개 화면 http://localhost:5173/ , 실험실 http://localhost:5173/#/lab (비밀번호는 `server/.env`의 `LAB_PASSCODE`, 이름 `LAB_USERS`).
- `npm run build`로 만든 `dist/`는 서버가 `/`에서 바로 서빙한다(http://localhost:8000/). 외부 공유는 `bash scripts/start_lab.sh`(Cloudflare 터널).
- 확인: `npx tsc --noEmit -p .` (타입), `npm run build`.

## 구조
```
src/                      프론트 (Vite + React 19 + TS, CSS Modules, 라우터 없이 해시 주소)
  App.tsx                 메뉴 3개: #/ 오늘 · #/image 이미지 만들기 · #/vr 360° VR 만들기. 각각 지도(#/image, #/vr)·9경 목록(/list)
                          이미지: #/spot/<id> 날짜·시간 → #/spot/<id>/<YYYY-MM-DD>/<시> / VR: #/vr/<id> → #/vr/<id>/<날짜>/<시>.
                          예전 #/map·#/spots는 이미지 지도·목록으로. #/lab 실험실(lazy)
  route.ts                해시 만들기(pickHash·resultHash·browseHash, mode = image | vr)
  components/             AppShell(데스크톱 왼쪽 메뉴 / 폰 아래 탭), HomeScreen(서비스 소개 + 오늘 사진 날씨 점수),
                          MapScreen(Leaflet + OpenStreetMap 실제 지도, 9경 마커), SpotsScreen(9경 카드), SpotThumb(사진 없으면 자리표시),
                          PickScreen·WhenPicker(날짜·시간), ResultScreen·ForecastImage(결과 이미지+요약 줄), CrowdReading(혼잡도), TopBar,
                          VrScreen(lazy, Pannellum 2.5.6 360° 보기, 예상/원본 전환, 나침반), ViewSwitch(지도/9경 목록 전환 + 모드별 문구)
  data/api.ts             화면이 부르는 함수: getSpots(), getForecast()(서버 이미지 + 혼잡도 엔진 JSON(기간 밖이면 mock), 실패 시 자리표시), getToday()(/api/today), getVr()(/api/vr, 실패 시 원본 360°)
  data/spots.ts           9경 9곳(이름·설명·위경도·사진·ready, 모두 ready) + VR_PLACES(실외투어 7곳, VR만) · ALL_PLACES · spotTag()
  data/mock.ts            자리표시 이미지와 예비 혼잡도(엔진 JSON 기간 밖일 때만)
  data/types.ts           Spot, Forecast(conditions·summary·status·note 포함)
  lab/                    프롬프트 실험실 화면 (실험·기록·그리드/검증 세트·실제 사진 탭). 서비스 화면과 번들 분리
  styles/                 공통 CSS 토큰(base.css)
server/
  app.py                  공개 API: GET /api/forecast, /api/vr, /api/vr/base/<id>.jpg, /api/today, /api/health, /api/images/<key>/<file>. dist/ 서빙. 캐시·하루 한도·잠금
  pano.py                 360° VR: 장면 표 → 모델 v1 프롬프트를 360°용으로 손질(출발 상태 = 360° 촬영 시점, 나침반 해 방향) → nb2.1 2K → 이음새 맞춤
  pano_data/              360° 원본 16장(<장면>.jpg 4096×2048, 한국체육산업개발 사이버 투어, 사용 허락) + scenes.json(스팟별 장면·방위·지킬 대상·수목)
  photo_score.py          홈 '오늘 사진 날씨': 06~21시 시간별 날씨 + 사진 점수(빛 단계·하늘·연무·강수 가감점, 경험 규칙). 생성 없음, 30분 캐시
  lab/                    실험실 API(/api/lab/*): core.py(로직), routes.py, db.py(SQLite server/lab.db)
  forecast/               예상 이미지 모델 (아래). ★ 원본은 다른 폴더 — "모델 코드 수정 규칙" 참고
  forecast/spots/*.yaml   스팟 설정 (이 저장소가 원본): 좌표·카메라 방위·기준 사진·조명·수목·보존할 대상 문구
  base_photos/<id>.jpg    생성에 쓰는 기준 사진 (아이폰 원본 → 1152×1536, GPS 제거)
  ref_photos/             꽃 단계 참조 사진 (양귀비·코스모스·장미 등, 두 번째 이미지로 첨부)
public/images/<id>.jpg    화면 썸네일용 사진
public/pano/<id>.jpg      360° 원본 미리보기(1600×800, 목록·날짜 화면)
lab_templates/            실험실 템플릿 내보내기 파일 (가져오기로 공유)
scripts/                  start_lab.sh(빌드+서버+터널), install_cloudflared.sh, import_basephotos.py
```
스팟 id (9경 번호순): `gate`(1 세계평화의 문) · `thumb`(2 엄지손가락) · `moat`(3 몽촌해자 음악분수) · `gyeong4`(4) · `toseong`(5 몽촌토성 산책로) ·
`naholo`(6 나홀로나무) · `lake`(7 88호수) · `wild`(8 들꽃마루) · `rose`(9 장미광장). 9경 모두 예상 이미지가 된다.
VR만 되는 실외투어 장소(`VR_PLACES`, no=0): `peace` 평화의 광장 · `soma` 소마미술관 · `symbol` 상징가로 · `hanul` 한얼광장 · `madang` 88마당 · `velodrome` 벨로드롬 · `tennis` 올림픽테니스경기장.
- 새 스팟 열기: `server/base_photos/<id>.jpg`(기준 사진) + `server/forecast/spots/<id>.yaml` + `public/images/<id>.jpg` → `src/data/spots.ts`에서 `ready: true`, `photo` 채우기.
- 공식 4경은 '대화(조각)'인데 지금 4경 기준 사진의 조형물이 그것인지 확인 필요(그래서 이름이 임시 '4경 조형물').
- 1·2·3·5경·7경 기준 사진은 2026-11-29 아이폰(원본 ~/Downloads/올림픽공원/N경): 좌표·방위는 같이 찍은 나침반 화면, 시각은 EXIF.
  2경·7경은 사진이 흐린데 Open-Meteo 기록은 맑음이라 yaml에 `base_assumed`(흐림)를 넣었다. 버드나무·갈대·억새는 phenology.yaml에 추가.

## 공개 API (프론트가 쓰는 것)
`POST /api/photos` 사람들이 찍은 사진 올리기(사진·장소·찍은 시각·설명·별명·동의 2개) → 바로 게시. `GET /api/photos` 게시된 사진.
- server/photos.py, 표 user_photos(lab.db), 파일 server/user_photos/(git 제외). 메타데이터·GPS는 지우고 시각만 DB에. IP당 하루 10장.
- 검토: 실험실 로그인 후 `GET/POST /api/lab/user-photos`(화면은 design-v4의 `#/photos-review`). 올리면 바로 게시, 문제 사진은 검토 화면에서 '거절'로 내림. PHOTO_REVIEW=1이면 검토 후 게시.
- consent_research=1 + 장소·시각이 있으면 실험실 '실제 사진 비교'(모델 검증) 자료로 쓸 수 있다.

`GET /api/today` → 오늘(21시 이후면 내일) `{score, grade, best{hour,reasons}, sun{sunrise,sunset,golden_start,blue_end}, hours[]}` (무료, 첫 호출 ~5초)

`GET /api/forecast?spot=<id>&datetime=YYYY-MM-DDTHH:MM` (한국 시간)
→ `{ image_url, summary_ko, conditions, prompt_version, model, cached, ... }`
- `summary_ko` 예: "해 진 뒤 박명 · 맑음 · 옅은 연무 · 조명 켜짐 · 장미 짚 보온". 14일보다 먼 날짜면 맨 앞에 "2026년 7/15 날씨 기준(계절감)".
- 첫 생성 15~20초, 같은 스팟·시각·템플릿·모델·기준 사진이면 `server/cache/`에서 즉시.
- 하루 생성 한도 `DAILY_LIMIT`(기본 30) 초과 429, 생성 실패 502 → 프론트는 자리표시 이미지 + `note` 안내.
- 프롬프트는 실험실의 **현재 shared 템플릿**(지금 shared v2 = 모델 v1)으로 만든다. 모델 `MODEL = "nb2.1"`(Nano Banana 2.1, $0.034/장).

## 예상 이미지 모델 v1 (요약 — 자세히는 server/forecast/README.md 끝 "모델 v1 확정")
조건 데이터 → 장면 상태표 → 영어 프롬프트 → Gemini 이미지 편집(기준 사진 + 프롬프트 [+ 참조 사진]).
- `conditions.py`: 태양(pvlib), 날씨(기상청 단기예보 → Open-Meteo 예보 → ERA5 아카이브), 대기질(CAMS/에어코리아), 수목 달력(`config/phenology.yaml`).
  **오늘부터 14일보다 먼 날짜는 작년 같은 날·같은 시각 날씨**를 쓴다(계절감용). 해 위치와 수목 단계는 고른 날짜 그대로.
- `scene.py`: 빛 L0~L5, 직사광 D0~D3, 연무 H0~H4, 강수(비·눈 세기), 지면(젖음·눈 살짝/두껍게·서리·낙엽), 조명(on/off), 수목 단계.
- `prompt.py` + `config/templates.yaml`: 문장은 전부 yaml에. 조명은 해가 −1° 아래면 켜짐(시각 고정 아님, 계절 따라 자동).
- `generate.py`: google-genai, 1회 재시도. 모델 `nb2.1`(기본) / `pro`.
- 검증: 실험실 그리드 "검증 세트" 4곳 × 18조건(시간 5·날씨 8·계절 5) 72장으로 통과.
- 알려진 한계: Pro 모델은 장미광장 밤·조명에서 장면을 새로 그리는 환각이 있었다. 밤 밝기는 실측 없는 추정.

## 모델 코드 수정 규칙 (중요)
- `server/forecast/`(spots/ 제외)는 **사본**이다. 원본은 `~/skyfinder/photocast_sky/forecast/`(연구 폴더, git 아님).
  모델 코드·config를 고치면 원본을 고치고 이렇게 복사한다:
  `rsync -a --exclude spots --exclude __pycache__ ~/skyfinder/photocast_sky/forecast/ server/forecast/`
  이 저장소 쪽만 고쳤다면 반대 방향으로 원본에 되돌려 놓는다. 확인: `diff -rq server/forecast ~/skyfinder/photocast_sky/forecast -x spots -x __pycache__ -x cache`
- 서비스 UI 작업에서는 **프롬프트·규칙을 바꾸지 않는다.** 바꿔야 하면 실험실에서 fork → 생성·비교 → shared로 승격하는 흐름으로.
- 실험실 템플릿은 각자 `server/lab.db`에 있다. 공유는 `lab_templates/`의 yaml 내보내기/가져오기.
- 프롬프트 작성 교훈: 이미지 모델은 부정문을 잘 못 따른다 — "X 금지"라고 X를 적으면 오히려 X가 그려진다(예: "bollards"). 개수·위치를 못 박아도 새 물체가 생긴다.
  YAML에서 키 이름 `on`/`off`/`yes`/`no`는 true/false로 읽히니 쓰지 않는다.

`GET /api/vr?spot=<id>&datetime=YYYY-MM-DDTHH:00` → `{ image_url, base_url, heading, summary_ko, basis, conditions, ... }`
- 9경 + 실외투어 7곳 모두 가능. 첫 생성 30초~1분, 장당 약 $0.05(2K). 캐시·잠금 같고, 하루 한도는 /api/forecast와 **함께** 센다.
- 캐시 키에 장면 표·원본 해시가 들어가 `scenes.json`을 고치면 새로 만든다.
- 9경은 각 yaml(좌표 등)을 쓰되 `base_assumed`는 빼고(360° 촬영일 기준) 장면 표 값으로 덮는다. 실외투어 장소는 나홀로나무 설정에 scenes.json의 lat·lon.
  thumb은 만남의 광장(13_1, 엄지손가락이 가운데 멀리 보임), 소마미술관 4_1은 별도 장소 `soma`.
- 가운데 방위: 롯데월드타워·체조경기장·평화의 문으로 계산(1_1·2_1·5_1·6_3·7_2·11_1·12_1·14_1·15_1), 추정(4_1·8_4·9_1·13_1·10_1·17_1·18_3 — 10_1·17_1·18_3은 단서 없음).

## 서비스 UI 작업할 때 알아 둘 것
- 날짜 선택 `WhenPicker.tsx`: 오늘~13일 뒤는 칸(예보), 그 밖은 "다른 날짜" 달력(1년 전~1년 뒤: 지난 날 = 실제 기록, 2주 넘는 미래 = 작년 같은 날 날씨). 시각 제한 없음. 서버 `MAX_DAYS_BACK`·`MAX_DAYS_AHEAD` = 366.
- 결과 화면(`ResultScreen`·`ForecastImage`): 생성 15~20초 동안 경과 초·단계 표시, 예상 이미지는 자르지 않고 전체 표시(남는 곳은 같은 사진 흐리게), 날씨 근거 한 줄(`basis`: forecast·record·last_year).
- `/api/forecast` 응답에 `basis`, `lamps`가 있다. 오류는 사용자용 문장(크레딧 소진 503, 한도 429, 자료 없음 422).
- 지도 타일은 OpenStreetMap 공개 타일(출처 표기 필수, 대량 트래픽이면 다른 타일 서버 필요).
- 스팟 소개 사진(`public/images`, 관광공사 사진)은 예상 이미지의 기준 사진(`server/base_photos`)과 찍은 자리가 다르다(특히 장미광장·나홀로나무).
- `getSpots()`는 `spots.ts`. 혼잡도는 `crowd/` 엔진(2025 올림픽공원 주차·공연 공공데이터)이 만든 `public/crowd_forecast.json`(2026-12-01 ~ 2027-02-28, 공원 전체 점수 하나, 모든 스팟 같은 값). 기간 밖이면 `mock.ts`. 다시 만들기는 `crowd/README.md`.
- 서버 없이도 프론트는 돈다(`VITE_API_BASE` 미설정이면 mock 이미지). `.env.example` 참고: `VITE_API_BASE=`(빈 값)이면 Vite 프록시 사용.
- 화면 문구·주석은 한국어. CSS는 CSS Modules + `src/styles/base.css`의 색·글꼴 토큰(신문 지면 느낌: `--paper`, `--ink`, `--accent`, serif 제목).

## 비용·키·안전
- 키는 `server/.env`(GEMINI_API_KEY, LAB_PASSCODE 등) — **절대 커밋하지 않는다**(.gitignore 됨). 값을 문서·채팅에 옮겨 적지 않는다.
- Gemini는 선불 크레딧. 바닥나면 생성이 `402 RESOURCE_EXHAUSTED`로 실패 → AI Studio(https://aistudio.google.com) 결제에서 충전.
- 이미지 생성은 돈이 든다(2.1 $0.034, Pro $0.134 /장). **사용자 동의 없이 생성 API를 부르지 않는다.** 프롬프트 미리보기·상태표 확인(무료)으로 검증한다.
- 실험실 하루 한도 `LAB_DAILY_LIMIT`(0 = 제한 없음, 세환 컴퓨터는 0).
- 커밋은 `feature/ai-forecast`에만. push는 사용자가 원할 때.

## 사용자와 일하는 방식
- 사용자(세환)는 한국어로 대화한다. 답도 한국어로, 쉬운 말로. 결과는 숫자보다 "무엇이 어떻게 보이는지"로 설명하고, 필요하면 이미지를 직접 열어 보고 판단한다.
- 큰 변경 전에는 무엇을 바꿀지 짧게 말하고, 돈이 드는 일(생성)은 장수·비용을 먼저 알려 준다.
