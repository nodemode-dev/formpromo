#!/usr/bin/env bash
FORMPROMO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export FORMPROMO_ROOT
fp_say() { printf '[formpromo] %s\n' "$*"; }
fp_die() { printf '[formpromo] error: %s\n' "$*" >&2; exit 1; }
fp_os() {
  case "$(uname -s 2>/dev/null)" in
    Darwin) echo macos ;;
    Linux) echo linux ;;
    MINGW*|MSYS*|CYGWIN*) echo windows ;;
    *) echo unknown ;;
  esac
}
fp_python() {
  local c
  for c in python3.14 python3.13 python3.12 python3.11 python3; do
    if command -v "$c" >/dev/null 2>&1 && "$c" -c 'import sys; raise SystemExit(0 if sys.version_info >= (3, 11) else 1)' 2>/dev/null; then
      echo "$c"
      return 0
    fi
  done
  return 1
}
fp_venv() {
  [ -f "$FORMPROMO_ROOT/backend/venv/bin/activate" ] || fp_die "engine venv missing, run ./formpromo install"
  # shellcheck disable=SC1091
  source "$FORMPROMO_ROOT/backend/venv/bin/activate"
}
fp_target_triple() {
  if [ -n "${FORMPROMO_TARGET:-}" ]; then echo "$FORMPROMO_TARGET"; return 0; fi
  command -v rustc >/dev/null 2>&1 || return 1
  rustc -vV | awk '/^host:/ {print $2}'
}
fp_exe() { [ "$(fp_os)" = windows ] && echo ".exe" || echo ""; }
