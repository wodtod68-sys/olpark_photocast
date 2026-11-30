#!/usr/bin/env bash
# Render 시작: 저장 디스크(DATA_DIR)에 캐시·올린 사진·실험실 자료·DB를 두고 서버를 켠다.
# 디스크가 없으면(무료 플랜) 컨테이너 안에 두므로 다시 배포할 때 지워진다.
set -euo pipefail
D="${DATA_DIR:-/var/data}"
mkdir -p "$D/cache" "$D/user_photos" "$D/lab_data"
for x in cache user_photos lab_data; do
  rm -rf "server/$x"
  ln -s "$D/$x" "server/$x"
done
export LAB_DB="${LAB_DB:-$D/lab.db}"
# Cloud Run: DATA_DIR은 Cloud Storage 볼륨, DB는 컨테이너 안(LAB_DB). LAB_DB_BACKUP(볼륨 안 경로)에서 복원하고 30초마다 백업
if [ -n "${LAB_DB_BACKUP:-}" ]; then
  if [ -f "$LAB_DB_BACKUP" ] && [ ! -f "$LAB_DB" ]; then cp "$LAB_DB_BACKUP" "$LAB_DB"; echo "lab.db 복원: $LAB_DB_BACKUP"; fi
  python scripts/lab_db_backup.py "$LAB_DB" "$LAB_DB_BACKUP" &
fi
exec python -m uvicorn server.app:app --host 0.0.0.0 --port "${PORT:-10000}" --proxy-headers --forwarded-allow-ips='*'
