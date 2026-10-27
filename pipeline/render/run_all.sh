#!/usr/bin/env bash
# Render and encode the remaining versions one after another; each version's encode log says when it is ready.
export FORMPROMO_REPO="${FORMPROMO_REPO:-$(cd "$(dirname "$0")/../.." && pwd)}"
F="$(python3 "$FORMPROMO_REPO/pipeline/config.py" film)" || exit 1
cd "$F" || exit 1
python3 encode.py c26__graphite-run > logs/enc_c26__graphite-run.log 2>&1
for V in master__open-horizon c67__open-horizon c26__open-horizon \
         master__precision-velocity c67__precision-velocity c26__precision-velocity \
         master__the-snap-point c67__the-snap-point c26__the-snap-point; do
  N=$(python3 -c "import json;print(json.loads(open('data/versions.js').read().split('=',1)[1].rstrip(';\n'))['$V']['frames'])")
  H=$((N / 2))
  python3 render.py $V --out out/$V/frames --start 0 --end $H > logs/$V.0.log 2>&1 &
  python3 render.py $V --out out/$V/frames --start $H --end $N > logs/$V.1.log 2>&1 &
  wait
  python3 encode.py $V > logs/enc_$V.log 2>&1
  echo "$V finished $(date +%H:%M)" >> logs/progress.log
done
echo ALL DONE >> logs/progress.log
