#!/bin/bash
# 4K takes of every card, one after another (each frees the CPU for the next)
export FORMPROMO_REPO="${FORMPROMO_REPO:-$(cd "$(dirname "$0")/../.." && pwd)}"
cd "$(python3 "$FORMPROMO_REPO/pipeline/config.py" capture)" || exit 1
python3 shots/c6.py 2 C6 > logs/C6.log 2>&1
for c in C1 C2 C3 C4 C7 C8 C9 C10 C11 C12 C5; do
  timeout 3600 python3 shots/cards.py $c 2 $c > logs/$c.log 2>&1
  python3 sheet.py $c 12 4 >> logs/$c.log 2>&1
done
timeout 3600 python3 shots/wall.py 2 > logs/wall.log 2>&1
echo ALLDONE > logs/record_all.done
