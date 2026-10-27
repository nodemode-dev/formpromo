#!/usr/bin/env bash
# 4K: render each graphite-run cut at device scale 2 in two shards, encode, then drop the frames
export FORMPROMO_REPO="${FORMPROMO_REPO:-$(cd "$(dirname "$0")/../.." && pwd)}"
F="$(python3 "$FORMPROMO_REPO/pipeline/config.py" film)" || exit 1
cd "$F" || exit 1
for V in master__graphite-run c67__graphite-run c26__graphite-run; do
  N=$(python3 -c "import json;print(json.loads(open('data/versions.js').read().split('=',1)[1].rstrip(';\n'))['$V']['frames'])")
  H=$((N / 2))
  python3 render.py $V --out out4k/$V/frames --start 0 --end $H --scale 2 --assets assets4k --quality 92 > logs/k_$V.0.log 2>&1 &
  python3 render.py $V --out out4k/$V/frames --start $H --end $N --scale 2 --assets assets4k --quality 92 > logs/k_$V.1.log 2>&1 &
  wait
  echo "$V rendered $(date +%H:%M)" >> logs/k_progress.log
  if python3 encode4k.py $V > logs/k_enc_$V.log 2>&1; then
    rm -rf "${F:?}/out4k/${V:?}/frames"
    echo "$V encoded $(date +%H:%M)" >> logs/k_progress.log
  else
    echo "$V ENCODE FAILED $(date +%H:%M)" >> logs/k_progress.log
  fi
done
echo ALL DONE >> logs/k_progress.log
