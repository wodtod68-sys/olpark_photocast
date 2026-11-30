2026년도 공공데이터 활용 경진대회

# 올팍구경

올림픽공원 포토 스팟을 고르고 날짜·시간을 정하면, 그때의 **예상 배경 이미지**와 **혼잡도**를 보여 준다.

- 프론트엔드: Vite + React + TS (`src/`)
- AI 예상 이미지 서버: FastAPI + forecast 패키지 + Gemini 이미지 편집 (`server/`)
- 서버 없이도 프론트는 돈다(자리표시 이미지). 혼잡도는 `crowd/` 엔진이 만든 `public/crowd_forecast.json`(공원 전체 점수, 기간 밖이면 `src/data/mock.ts`)을 쓴다.

## 구조

```mermaid
flowchart LR
  subgraph 브라우저
    UI[ResultScreen] -->|getForecast| API[src/data/api.ts]
    API -->|혼잡도| MOCK[public/crowd_forecast.json<br/>crowd/ 엔진]
  end
  API -->|GET /api/forecast<br/>spot, datetime| SRV[server/app.py<br/>FastAPI]
  SRV -->|있으면 즉시| CACHE[(server/cache/<br/>이미지 + result.json)]
  SRV --> COND[forecast.conditions<br/>태양 pvlib · 날씨 · 대기질 · 수목 달력]
  COND --> W[Open-Meteo 예보 / 기상청 단기예보<br/>CAMS 대기질 / 에어코리아]
  COND --> STATE[forecast.scene<br/>장면 상태표 L·D·H]
  STATE --> PROMPT[forecast.prompt<br/>config/templates.yaml]
  PROMPT --> GEN[forecast.generate<br/>Gemini Nano Banana 2.1]
  GEN -->|기준 사진 server/base_photos/스팟.jpg 편집| CACHE
  SRV -->|image_url · summary_ko · conditions| API
```

API 실패·하루 한도 초과면 프론트는 자리표시 이미지를 보여 주고 사유를 안내문에 띄운다.

## 실행

### 1) 서버

```bash
cd olpark_photocast
python3 -m venv server/.venv
server/.venv/bin/pip install -r server/requirements.txt

# 키 설정: server/.env (커밋 금지, .gitignore에 있음)
# (주석은 줄 끝이 아니라 따로 한 줄로 — 줄 끝에 쓰면 값에 섞인다)
cat > server/.env <<'EOF'
# Google AI Studio에서 발급
GEMINI_API_KEY=...
# (선택) 공공데이터포털 기상청 단기예보 조회서비스 / 에어코리아 대기오염정보
KMA_SERVICE_KEY=
AIRKOREA_SERVICE_KEY=
# 하루 최대 생성 장수 (넘으면 429)
DAILY_LIMIT=30
# 프롬프트 실험실: 공용 비밀번호, 사용자 이름(쉼표), 사람당 하루 생성 수
LAB_PASSCODE=...
LAB_USERS=세환,친구
LAB_DAILY_LIMIT=20        # 0 = 제한 없음
EOF
chmod 600 server/.env

server/.venv/bin/uvicorn server.app:app --reload --port 8000
# 확인: curl http://localhost:8000/api/health
```

- `GET /api/forecast?spot=naholo&datetime=2026-11-22T12:00` (한국 시간, 정시, 오늘~7일 뒤)
- 생성에 10~20초, 장당 약 $0.034. 같은 (스팟, 시각, 템플릿 버전, 모델)은 `server/cache/`에서 즉시 반환하고 다시 만들지 않는다.
- 같은 요청이 동시에 와도 한 번만 생성한다.
- 선택 키가 없으면 Open-Meteo(예보·대기질)로 대신한다.

### 2) 프론트

```bash
npm install
cp .env.example .env.local     # VITE_API_BASE= (빈 값 → 개발 서버 프록시 /api → localhost:8000)
npm run dev                    # http://localhost:5173
```

- `.env.local`이 없으면(VITE_API_BASE 미설정) 서버를 부르지 않고 예전처럼 자리표시 이미지만 쓴다.
- 배포 시에는 `VITE_API_BASE=https://<서버 주소>`로 빌드한다(`npm run build`). 서버 CORS는 지금 localhost:5173만 허용하므로 배포 주소를 `server/app.py`에 추가해야 한다.

### 3) Cloud Run 배포 (제출용)

주소: https://olpark-9gyeong-842764112564.asia-northeast3.run.app (프로젝트 `project-822ede7f-83b8-4f69-91c`, 서울 리전)

`Dockerfile`(화면 빌드 + 서버가 같은 주소에서 서빙)을 그대로 쓴다. 키는 Secret Manager의 `gemini-api-key`, `lab-passcode`.

```bash
gcloud run deploy olpark-9gyeong --source . --region asia-northeast3 --allow-unauthenticated \
  --memory 2Gi --cpu 1 --timeout 300 --max-instances 1 --no-cpu-throttling --execution-environment gen2 \
  --add-volume "name=data,type=cloud-storage,bucket=olpark-9gyeong-data-842764112564" \
  --add-volume-mount "volume=data,mount-path=/mnt/data" \
  --set-env-vars "DAILY_LIMIT=10,PHOTO_REVIEW=1,LAB_USERS=admin,LAB_DAILY_LIMIT=10,DATA_DIR=/mnt/data,LAB_DB=/tmp/lab.db,LAB_DB_BACKUP=/mnt/data/lab.db" \
  --set-secrets "GEMINI_API_KEY=gemini-api-key:latest,LAB_PASSCODE=lab-passcode:latest"
```

- 올리는 파일은 `.gcloudignore`가 정한다(키·생성물·`crowd/` 제외).
- 인스턴스는 1개: 하루 생성 한도·잠금을 프로세스 메모리와 로컬 파일로 센다.
- 저장: 버킷 `olpark-9gyeong-data-842764112564`(서울, 비공개)를 `/mnt/data`에 연결해 `server/cache`(생성 이미지·하루 사용량), `server/user_photos`, `server/lab_data`를 둔다(`scripts/render_start.sh`).
- `lab.db`(실험실 기록·올라온 사진 목록)는 SQLite라 버킷 위에서 바로 쓰지 않고 컨테이너 안(`/tmp/lab.db`)에서 쓴다. 켜질 때 버킷의 사본에서 복원하고, 30초마다 바뀌었으면 버킷에 백업한다(`scripts/lab_db_backup.py`). 꺼지기 직전 30초 안의 변경은 잃을 수 있다.
- `--no-cpu-throttling`: 요청이 없을 때도 백업이 돌게 한다. 아무도 안 쓰면 인스턴스는 그대로 0개로 내려간다.
- 버킷이 비어 있으면(처음) 빈 DB로 시작해 깃의 프롬프트 설정을 공용 템플릿으로 등록한다.
- `*.sh`는 `.gitattributes`로 LF 고정(윈도우에서 받으면 CRLF가 되어 컨테이너에서 `render_start.sh`가 안 돈다).

## 스팟 설정

`server/forecast/spots/{rose,wild,gyeong4,naholo}.yaml` — 좌표·카메라 방위는 2026-11-22 현장 실측, 화각은 아이폰 1x 세로(50°/65°).
기준 시각은 기준 사진 EXIF, 기준 날씨는 그 시각의 실제 값(Open-Meteo). 수목 단계는 `server/forecast/config/phenology.yaml`(11/22 관찰로 보정).
4경 이름은 확정 전(임시 '4경'). 프롬프트 문장은 `server/forecast/config/templates.yaml`, 판단 규칙은 `rules.yaml`·`delta_rules.yaml`.

## 프롬프트 실험실

두 사람이 프롬프트 템플릿을 fork해 고쳐 보며 결과 이미지를 비교하는 곳. 사용법은 **[LAB_GUIDE.md](LAB_GUIDE.md)**.

- 화면: `#/lab` (`src/lab/`, 공개 화면과 따로 불러옴). 탭: 실험 · 기록 · 그리드 · 실제 사진
- API: `server/lab/` (`/api/lab/...`). 입장 = 공용 비밀번호 `LAB_PASSCODE` + 사용자 `LAB_USERS`
- 저장: `server/lab.db`(SQLite) + `server/lab_data/`(생성 이미지 JPEG 90·긴 변 1536, 실제 사진, 비교 패널) — 커밋 안 함
- 기본 모델 Nano Banana 2.1(`gemini-nano-banana-2.1`, 장당 $0.034, 모델 v1부터). Pro(장당 $0.134)는 실험실에서 고를 수 있다. 사용자별 하루 20장(`LAB_DAILY_LIMIT`)
- 공개 화면 예측은 현재 shared 템플릿 + 아래 기준 사진을 쓴다. 공개 캐시 키에 모델 id와 기준 사진 해시가 들어간다.
- 같이 쓰기: `bash scripts/start_lab.sh` → Cloudflare quick tunnel 주소를 친구에게 (처음 한 번 `bash scripts/install_cloudflared.sh`)

### 나중에 클라우드(Cloud Run + Cloud Storage)로 옮길 때 바꿀 부분 (지금은 옮기지 않음)

| 지금 (맥 + 터널) | 클라우드 | 바꿀 곳 |
|---|---|---|
| `server/lab.db` SQLite 파일 | Cloud Run은 디스크가 휘발성 → **Cloud SQL(PostgreSQL)** 또는 Firestore | `server/lab/db.py` (연결·SQL 방언: `ON CONFLICT`, `AUTOINCREMENT`) |
| `server/lab_data/`, `server/cache/` 로컬 파일 | **Cloud Storage 버킷** (images/, real/, panels/, public-cache/) | `core.save_jpeg`, `store_real`, `score_against_real`, `app.py`의 캐시 읽기·쓰기 → GCS 클라이언트. 이미지는 서명 URL로 내주기 |
| `server/.env`의 키·비밀번호 | **Secret Manager** → Cloud Run 환경변수로 주입 | `forecast/common.load_env`는 그대로(환경변수 우선) |
| `server/.lab_secret` 파일 | `LAB_SECRET` 환경변수(Secret Manager) — 인스턴스가 여러 개여도 같은 쿠키 서명 | 설정만 |
| 프로세스 메모리의 잠금·그리드 작업 상태(`_jobs`, `_key_locks`) | 인스턴스가 여러 개면 공유 안 됨 → 최대 인스턴스 1로 시작하거나, 작업 상태를 DB에, 그리드는 **Cloud Tasks** | `core.grid_run`, `grid_job` |
| 하루 사용량(`usage` 표, `cache/usage.json`) | DB 한 곳으로 통일 | `app.py` 공개 사용량 → DB |
| Open-Meteo 응답 캐시 `server/outputs/forecast/cache` | /tmp(인스턴스 수명) 또는 GCS | `forecast/common.http_json` |
| `dist/`를 FastAPI가 내줌 | 그대로 같은 컨테이너에 넣거나, 정적 파일은 Firebase Hosting/버킷 | Dockerfile에서 `npm run build` 후 복사 |
| CORS localhost만 | 배포 도메인 추가, 쿠키 `secure=True` | `app.py`, `lab/routes.py` 로그인 쿠키 |
| 요청 시간 | 생성 15~20초 → Cloud Run 요청 타임아웃 기본 300초면 충분. 그리드는 백그라운드 작업으로 | |

## 기준 사진 (2026-11-22 답사)

`server/base_photos/{rose,wild,gyeong4,naholo}.jpg` — 아이폰 원본에서 만든 전송용 사본(긴 변 1536px, 촬영 시각 EXIF만 남기고 GPS 제거).
원본을 새로 찍으면 `~/skyfinder/basephotos/`에 넣고 `server/.venv/bin/python -u scripts/import_basephotos.py` (촬영 순서 9경·8경·4경·6경).
스팟 좌표·방위는 `server/forecast/spots/*.yaml` (현장 실측).
