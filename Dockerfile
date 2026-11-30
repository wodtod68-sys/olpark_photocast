# 올팍구경 배포용 (Render). 1단계: 화면 빌드(Node) → 2단계: 파이썬 서버가 dist/까지 함께 서빙
FROM node:22-slim AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY src src
COPY public public
# 같은 주소의 /api를 부른다(빈 값). 값이 없으면 화면이 mock으로 돈다
ENV VITE_API_BASE=
RUN npx vite build

FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
RUN apt-get update && apt-get install -y --no-install-recommends libglib2.0-0 && rm -rf /var/lib/apt/lists/*
COPY server/requirements.txt server/requirements.txt
RUN pip install -r server/requirements.txt
COPY server server
COPY scripts/render_start.sh scripts/lab_db_backup.py scripts/
COPY --from=web /app/dist dist
CMD ["bash", "scripts/render_start.sh"]
