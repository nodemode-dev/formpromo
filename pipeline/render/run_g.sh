#!/usr/bin/env bash
# 1080p: the three graphite-run cuts, rendered in two shards each, then encoded
cd /home/claude/film
for V in master__graphite-run c67__graphite-run c26__graphite-run; do
  N=$(python3 -c "import json;print(json.loads(open('data/versions.js').read().split('=',1)[1].rstrip(';\n'))['$V']['frames'])")
  H=$((N / 2))
  python3 render.py $V --out out/$V/frames --start 0 --end $H > logs/g_$V.0.log 2>&1 &
  python3 render.py $V --out out/$V/frames --start $H --end $N > logs/g_$V.1.log 2>&1 &
  wait
  echo "$V rendered $(date +%H:%M)" >> logs/g_progress.log
done
for V in master__graphite-run c67__graphite-run c26__graphite-run; do
  python3 encode.py $V --force > logs/g_enc_$V.log 2>&1
  echo "$V encoded $(date +%H:%M)" >> logs/g_progress.log
done
echo ALL DONE >> logs/g_progress.log
