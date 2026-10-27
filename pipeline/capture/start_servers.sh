#!/usr/bin/env bash
# formvis engine (patched) on 8190 and the dev frontend on 5190, both detached; logs in the scratchpad
export FORMPROMO_REPO="${FORMPROMO_REPO:-$(cd "$(dirname "$0")/../.." && pwd)}"
LOG="$(python3 "$FORMPROMO_REPO/pipeline/config.py" capture)/logs" || exit 1
mkdir -p "$LOG"
cd "$(python3 "$FORMPROMO_REPO/pipeline/config.py" app_repo)/backend" || exit 1
curl -s -m 2 http://127.0.0.1:8190/api/health >/dev/null || (nohup venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8190 > $LOG/engine.log 2>&1 &)
cd ../frontend
curl -s -m 2 -o /dev/null http://127.0.0.1:5190/ || (nohup npx vite --port 5190 --strictPort > $LOG/vite.log 2>&1 &)
for i in $(seq 1 40); do
  curl -s -m 2 http://127.0.0.1:8190/api/health >/dev/null && curl -s -m 2 -o /dev/null http://127.0.0.1:5190/ && { echo "servers up"; exit 0; }
  sleep 1
done
echo "servers not up"; exit 1
