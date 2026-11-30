"""Cloud Run용: 컨테이너 안 SQLite(lab.db)를 30초마다, 바뀌었을 때만 버킷 폴더로 백업한다.
SQLite를 Cloud Storage 볼륨 위에서 바로 쓰면 깨질 수 있어서 DB는 컨테이너 안에 두고 사본만 버킷에 둔다.
render_start.sh가 LAB_DB_BACKUP이 있을 때 시작 시 복원하고 이 스크립트를 띄운다.
실행: python scripts/lab_db_backup.py <lab.db 경로> <백업 경로>
"""
import os
import sqlite3
import sys
import time

src, dst = sys.argv[1], sys.argv[2]
tmp = "/tmp/lab_db_backup.db"
last = None
while True:
    time.sleep(30)
    try:
        sig = tuple(os.stat(p).st_mtime_ns if os.path.exists(p) else 0 for p in (src, src + "-wal"))
        if sig == last or not os.path.exists(src):
            continue
        a, b = sqlite3.connect(src), sqlite3.connect(tmp)
        a.backup(b)  # 쓰는 중이어도 일관된 사본
        a.close()
        b.close()
        with open(tmp, "rb") as f, open(dst + ".part", "wb") as g:
            g.write(f.read())
        os.replace(dst + ".part", dst)
        last = sig
    except Exception as e:
        print(f"[lab_db_backup] 실패: {e}", flush=True)
