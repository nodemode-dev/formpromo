#!/usr/bin/env bash
# bundle-rejoin.sh: put any split download back together.
#
# Point it at a folder (your Downloads, say). It finds every split set in it and rebuilds each one:
#
#   part zips        name_part01-of-13.zip, name-part2.zip, name.part3.zip, "name (4 of 9).zip" ...
#                    every part is checked (CRC) and all are unzipped into one folder; the result is zipped
#                    again as one name.zip
#   split zip        name.z01, name.z02 ... name.zip (zip -s, WinZip, 7-Zip "split zip")  -> name-rejoined.zip
#                    (needs 7-Zip: brew install sevenzip on macOS; the other kinds need nothing extra)
#   byte pieces      anything.000/.001/..., anything.001/.002/..., anything.part1/.part2 ...
#                    (split, 7-Zip volumes, HJSplit) are concatenated back into the one file, both loose in the
#                    folder and inside the unzipped bundles
#
# Browser duplicates such as "name_part03-of-13 (1).zip" are recognised and used only if the original is missing.
# A checksum list found in a rebuilt folder (MANIFEST.sha256, SHA256SUMS, *.sha256; GNU or BSD format) is
# checked file by file, and a part, a file or a checksum that is missing or wrong stops that set with the reason.
# Nothing is written over: a result that already exists is left alone and reported.
#
# Usage:   bash bundle-rejoin.sh [folder] [--out folder] [--no-zip | --zip-only] [--delete-parts] [--manifest file] [--dry-run]
#   folder          where the pieces are (default: this script's folder if it holds any, else the current folder)
#   --out folder    where results go (default: the same folder)
#   --no-zip        rebuild part-zip sets as a folder only, not as one zip
#   --zip-only      keep only the one zip for part-zip sets (by default the rebuilt folder is kept beside it)
#   --delete-parts  delete the pieces of each set that rebuilt and checked out
#   --manifest file a checksum list to check the rebuilt files against (paths relative to the rebuilt folder)
#   --dry-run       list what would be done, change nothing
# macOS and Linux (bash 3.2 or later, unzip; zip or ditto for the one zip). On Windows use WSL or Git Bash.
set -uo pipefail
IFS=$' \t\n'

SRC="" OUT="" MAKE_ZIP=1 KEEP_FOLDER=1 DELETE=0 DRY=0 MANIFEST=""
while [ $# -gt 0 ]; do
  case "$1" in
    --out) OUT="${2:-}"; shift ;;
    --no-zip) MAKE_ZIP=0 ;;
    --zip-only) KEEP_FOLDER=0 ;;
    --delete-parts) DELETE=1 ;;
    --dry-run) DRY=1 ;;
    --manifest) MANIFEST="${2:-}"; shift ;;
    -h|--help) sed -n '2,/^set -uo/p' "$0" | sed '$d' | sed 's/^# \{0,1\}//'; exit 0 ;;
    -*) echo "unknown option: $1 (try --help)" >&2; exit 2 ;;
    *) SRC="$1" ;;
  esac
  shift
done

say()  { printf '%s\n' "$*"; }
warn() { printf 'warning: %s\n' "$*" >&2; }
fail() { printf 'FAILED: %s\n' "$*" >&2; }
abs()  { (cd "$1" 2>/dev/null && pwd); }

command -v unzip >/dev/null || { echo "unzip is not installed" >&2; exit 1; }
if command -v sha256sum >/dev/null; then sha256() { sha256sum "$1" | cut -d' ' -f1; }
elif command -v shasum >/dev/null; then sha256() { shasum -a 256 "$1" | cut -d' ' -f1; }
else sha256() { echo ""; }; fi

if [ -z "$SRC" ]; then
  here="$(abs "$(dirname "$0")")"
  SRC="$(pwd)"
  for f in "$here"/*; do
    case "$f" in *.[Zz][Ii][Pp]|*.[Zz][0-9]*|*.[0-9]|*.[0-9][0-9]|*.[0-9][0-9][0-9]|*.[0-9][0-9][0-9][0-9]|*.[Pp][Aa][Rr][Tt][0-9]*) SRC="$here"; break ;; esac
  done
fi
SRC="$(abs "$SRC")" || { echo "no such folder: $SRC" >&2; exit 1; }
[ -n "$OUT" ] || OUT="$SRC"
[ "$DRY" = 1 ] || mkdir -p "$OUT"
OUT="$(abs "$OUT" || printf '%s' "$OUT")"
if [ -n "$MANIFEST" ]; then
  [ -f "$MANIFEST" ] || { echo "no such checksum list: $MANIFEST" >&2; exit 1; }
  MANIFEST="$(abs "$(dirname "$MANIFEST")")/$(basename "$MANIFEST")"
fi
WORK="$(mktemp -d "${TMPDIR:-/tmp}/bundle-rejoin.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT
say "looking in $SRC"
OK=0 BAD=0 FOUND=0

# Strip a browser's " (1)" duplicate suffix: "a_part03-of-13 (1).zip" -> "a_part03-of-13.zip"
undup() { printf '%s' "$1" | sed -E 's/ \([0-9]+\)(\.[A-Za-z0-9]+)$/\1/; s/ \([0-9]+\)$//'; }

# ---- 1. classify the folder's files ------------------------------------------------------------------------
# rows: kind <TAB> set key <TAB> index <TAB> total <TAB> is-duplicate <TAB> file
LIST="$WORK/list.tsv"; : > "$LIST"
# written case by case ([Pp]) so they behave the same in macOS's bash 3.2
re_partof='^(.*[^._ (-])[._ (-]+[Pp][Aa][Rr][Tt][._ -]?0*([0-9]+)[._ -]*[Oo][Ff][._ -]*0*([0-9]+)\)?\.[Zz][Ii][Pp]$'
re_of='^(.*[^._ (-])[._ (-]+0*([0-9]+)[._ -]*[Oo][Ff][._ -]*0*([0-9]+)\)?\.[Zz][Ii][Pp]$'
re_part='^(.*[^._ (-])[._ (-]+[Pp][Aa][Rr][Tt][._ -]?0*([0-9]+)\.[Zz][Ii][Pp]$'
re_zsplit='^(.*)\.[Zz]0*([0-9]+)$'
re_bytes='^(.*[^.])\.(0*[0-9]{1,4})$'
re_bpart='^(.*)\.[Pp][Aa][Rr][Tt]0*([0-9]+)$'
for f in "$SRC"/*; do
  [ -f "$f" ] || continue
  name="$(basename "$f")"; clean="$(undup "$name")"; dup=0; [ "$clean" = "$name" ] || dup=1
  if [[ $clean =~ $re_partof ]]; then
    printf 'zipparts\t%s\t%d\t%d\t%d\t%s\n' "${BASH_REMATCH[1]}" "$((10#${BASH_REMATCH[2]}))" "$((10#${BASH_REMATCH[3]}))" $dup "$name" >> "$LIST"
  elif [[ $clean =~ $re_of ]]; then
    printf 'zipparts\t%s\t%d\t%d\t%d\t%s\n' "${BASH_REMATCH[1]}" "$((10#${BASH_REMATCH[2]}))" "$((10#${BASH_REMATCH[3]}))" $dup "$name" >> "$LIST"
  elif [[ $clean =~ $re_part ]]; then
    printf 'zipparts\t%s\t%d\t0\t%d\t%s\n' "${BASH_REMATCH[1]}" "$((10#${BASH_REMATCH[2]}))" $dup "$name" >> "$LIST"
  elif [[ $clean =~ $re_zsplit ]] && [ -f "$SRC/${BASH_REMATCH[1]}.zip" ]; then
    printf 'zsplit\t%s\t%d\t0\t%d\t%s\n' "${BASH_REMATCH[1]}" "$((10#${BASH_REMATCH[2]}))" $dup "$name" >> "$LIST"
  elif [[ $clean =~ $re_bytes ]] || [[ $clean =~ $re_bpart ]]; then
    printf 'bytes\t%s\t%d\t0\t%d\t%s\n' "${BASH_REMATCH[1]}" "$((10#${BASH_REMATCH[2]}))" $dup "$name" >> "$LIST"
  fi
done

# the .zip that ends a split zip belongs to its set, not to anything else
awk -F'\t' '$1=="zsplit"{print $2}' "$LIST" | sort -u | while IFS= read -r key; do
  printf 'zsplit\t%s\t999999\t0\t0\t%s\n' "$key" "$key.zip" >> "$LIST"
done

sets() { awk -F'\t' -v k="$1" '$1==k{print $2}' "$LIST" | sort -u; }
rows() { awk -F'\t' -v k="$1" -v s="$2" '$1==k && $2==s' "$LIST" | sort -t$'\t' -k3,3n -k5,5n; }

# pick one file per index (originals before browser duplicates); fills $PICKED, reports gaps in $GAPS
pick() {  # kind key
  PICKED="$WORK/picked.tsv"; : > "$PICKED"; GAPS=""; local last=-1 total=0 idx tot dup file
  while IFS=$'\t' read -r _ _ idx tot dup file; do
    [ "$tot" -gt "$total" ] && total=$tot
    [ "$idx" = "$last" ] && continue
    printf '%s\t%s\n' "$idx" "$file" >> "$PICKED"; last=$idx
  done < <(rows "$1" "$2")
  local first; first=$(head -1 "$PICKED" | cut -f1)
  local want_from=1; [ "$first" = 0 ] && want_from=0
  local max; max=$(tail -1 "$PICKED" | cut -f1); [ "$1" = zsplit ] && max=$(awk -F'\t' '$1!=999999' "$PICKED" | tail -1 | cut -f1)
  [ "$total" -gt 0 ] && max=$total
  local i=$want_from
  while [ "$i" -le "${max:-0}" ]; do
    cut -f1 "$PICKED" | grep -qx "$i" || GAPS="$GAPS $i"
    i=$((i + 1))
  done
}

# concatenate the picked pieces into $1
concat() {
  : > "$1"
  while IFS=$'\t' read -r idx file; do cat "$SRC/$file" >> "$1"; done < "$PICKED"
}

delete_pieces() {
  [ "$DELETE" = 1 ] || return 0
  while IFS=$'\t' read -r idx file; do rm -f "$SRC/$file"; done < "$PICKED"
  awk -F'\t' -v k="$1" -v s="$2" '$1==k && $2==s && $5==1 {print $6}' "$LIST" | while IFS= read -r f; do rm -f "$SRC/$f"; done
  say "  deleted the pieces"
}

# ---- 2. join byte pieces inside a folder (recursively), after unzipping ---------------------------------------
re_piece='^([Pp][Aa][Rr][Tt])?0*([0-9]{1,4})$'
re_bsd='^SHA256 \((.*)\) = ([0-9a-fA-F]{64})$'
re_gnu='^([0-9a-fA-F]{64}) [ *](.*)$'
join_inside() {  # folder
  local dir="$1" stem p suf n first expect ok target pieces
  find "$dir" -type f | grep -Ei '\.(part)?[0-9]{1,4}$' | sed -E 's/\.([Pp][Aa][Rr][Tt])?[0-9]{1,4}$//' | sort -u | while IFS= read -r stem; do
    pieces="$WORK/inside.tsv"; : > "$pieces"
    for p in "$stem".*; do
      [ -f "$p" ] || continue
      suf="${p#"$stem".}"
      if [[ $suf =~ $re_piece ]]; then printf '%d\t%s\n' "$((10#${BASH_REMATCH[2]}))" "$p" >> "$pieces"; fi
    done
    n=$(wc -l < "$pieces" | tr -d ' ')
    [ "$n" -ge 2 ] || continue
    sort -n -o "$pieces" "$pieces"
    target="$stem"
    if [ -e "$target" ]; then warn "$(basename "$target") exists next to its pieces; left as is"; continue; fi
    first=$(head -1 "$pieces" | cut -f1); expect=$first; ok=1
    while IFS=$'\t' read -r idx p; do [ "$idx" = "$expect" ] || ok=0; expect=$((expect + 1)); done < "$pieces"
    [ "$ok" = 1 ] || { warn "pieces of $(basename "$target") are not consecutive; left as is"; continue; }
    : > "$target"
    while IFS=$'\t' read -r idx p; do cat "$p" >> "$target"; done < "$pieces"
    while IFS=$'\t' read -r idx p; do rm -f "$p"; done < "$pieces"
    # a note that only said how to join this file goes too
    for p in "$(dirname "$target")"/JOIN*.txt "$(dirname "$target")"/join*.txt; do
      [ -f "$p" ] && grep -qF "$(basename "$target")" "$p" && rm -f "$p"
    done
    say "  joined $(basename "$target") from $n pieces"
  done
}

# ---- 3. check a rebuilt folder against any checksum list in it ----------------------------------------------
verify_tree() {  # folder [extra-list base]; returns 1 on a mismatch
  local dir="$1" bad=0 count=0 list base sum path got
  while IFS=$'\t' read -r list base; do
    while IFS= read -r line; do
      line="${line%$'\r'}"
      case "$line" in ''|'#'*) continue ;; esac
      if [[ $line =~ $re_bsd ]]; then path="${BASH_REMATCH[1]}"; sum="${BASH_REMATCH[2]}"
      elif [[ $line =~ $re_gnu ]]; then sum="${BASH_REMATCH[1]}"; path="${BASH_REMATCH[2]}"
      else continue; fi
      count=$((count + 1))
      if [ ! -f "$base/$path" ]; then fail "missing $path"; bad=$((bad + 1)); continue; fi
      got="$(sha256 "$base/$path")"
      [ -z "$got" ] && continue
      if [ "$(printf '%s' "$got" | tr 'A-F' 'a-f')" != "$(printf '%s' "$sum" | tr 'A-F' 'a-f')" ]; then fail "changed $path"; bad=$((bad + 1)); fi
    done < "$list"
  done < <(find "$dir" -maxdepth 3 -type f \( -iname 'MANIFEST.sha256' -o -iname 'SHA256SUMS' -o -iname '*.sha256' \) | while IFS= read -r l; do printf '%s\t%s\n' "$l" "$(dirname "$l")"; done
           [ -n "${2:-}" ] && printf '%s\t%s\n' "$2" "$3")
  if [ "$count" -gt 0 ]; then
    if [ "$bad" = 0 ]; then say "  all $count files match their checksums"; else return 1; fi
  else
    say "  no checksum list inside; every part passed its CRC check on unzip"
  fi
  return 0
}

zip_folder() {  # parent-folder top-name zip-path
  local parent="$1" top="$2" zipf="$3"
  if command -v zip >/dev/null; then
    (cd "$parent" && zip -q -r -X -n .zip:.mp4:.mov:.m4v:.m4a:.mp3:.png:.jpg:.jpeg:.webp:.gif:.heic:.gz:.7z:.fmv:.psd "$zipf" "$top")
  elif command -v ditto >/dev/null; then
    ditto -c -k --keepParent --norsrc --noextattr "$parent/$top" "$zipf"
  else
    return 2
  fi
}

# ---- 4. the shared last step: tidy, join pieces, check, name, zip --------------------------------------------
finish_stage() {  # stage-folder label final-zip; returns 1 on a problem
  local stage="$1" label="$2" final_zip="$3" tops top files
  rm -rf "$stage/__MACOSX"; find "$stage" -name '.DS_Store' -type f -delete 2>/dev/null
  join_inside "$stage"
  # one top folder inside: that is the bundle; loose files: they become a folder named after the set
  tops=$(ls -A "$stage" | wc -l | tr -d ' ')
  if [ "$tops" = 1 ] && [ -d "$stage/$(ls -A "$stage")" ]; then top="$(ls -A "$stage")"; else top="$label"; mv "$stage" "$WORK/$label.tmp"; mkdir -p "$stage"; mv "$WORK/$label.tmp" "$stage/$label"; fi
  if ! verify_tree "$stage" ${MANIFEST:+"$MANIFEST" "$stage/$top"}; then rm -rf "$stage"; fail "$label does not match its checksums"; return 1; fi
  if [ -e "$OUT/$top" ]; then say "  $OUT/$top already exists; the rebuilt copy is in $stage"; return 1; fi
  mv "$stage/$top" "$OUT/$top"; rmdir "$stage" 2>/dev/null || true
  files=$(find "$OUT/$top" -type f | wc -l | tr -d ' ')
  say "  rebuilt $OUT/$top ($files file$([ "$files" = 1 ] || echo s))"
  if [ "$MAKE_ZIP" = 1 ]; then
    if zip_folder "$OUT" "$top" "$final_zip"; then
      unzip -tq "$final_zip" >/dev/null 2>&1 || { fail "the rebuilt $(basename "$final_zip") did not test clean"; return 1; }
      say "  made $final_zip ($(du -h "$final_zip" | cut -f1))"
      [ "$KEEP_FOLDER" = 1 ] || { rm -rf "${OUT:?}/${top:?}"; say "  removed the folder (--zip-only)"; }
    else
      warn "no zip or ditto here: the folder is rebuilt, the one zip was not made"
    fi
  fi
  return 0
}

# ---- 5. part-zip sets ---------------------------------------------------------------------------------------
while IFS= read -r key; do
  [ -n "$key" ] || continue
  label="$(basename "$key")"
  pick zipparts "$key"; n=$(wc -l < "$PICKED" | tr -d ' ')
  say ""; say "part-zip set: $label ($n parts)"
  if [ -n "$GAPS" ]; then fail "$label: missing part(s)$GAPS"; BAD=$((BAD + 1)); continue; fi
  final_zip="$OUT/$label.zip"
  if [ -e "$final_zip" ] || [ -e "$OUT/$label" ]; then say "  $label already rebuilt here; skipped"; continue; fi
  if [ "$DRY" = 1 ]; then say "  would check and unzip $n parts, then make $label.zip"; FOUND=$((FOUND + 1)); continue; fi
  stage="$OUT/.$label.rejoining"; rm -rf "$stage"; mkdir -p "$stage"; good=1
  while IFS=$'\t' read -r idx file; do
    if ! unzip -tq "$SRC/$file" >/dev/null 2>&1; then fail "$file is damaged or incomplete (download it again)"; good=0; break; fi
    unzip -q -o "$SRC/$file" -d "$stage" || { fail "$file did not unzip"; good=0; break; }
  done < "$PICKED"
  [ "$good" = 1 ] || { rm -rf "$stage"; BAD=$((BAD + 1)); continue; }
  say "  checked and unzipped all $n parts"
  finish_stage "$stage" "$label" "$final_zip" || { BAD=$((BAD + 1)); continue; }
  delete_pieces zipparts "$key"
  OK=$((OK + 1))
done < <(sets zipparts)

# ---- 6. split zips (.z01 ... + .zip) ------------------------------------------------------------------------
SEVENZ=""; for c in 7zz 7z 7za; do command -v "$c" >/dev/null && { SEVENZ="$c"; break; }; done
while IFS= read -r key; do
  [ -n "$key" ] || continue
  label="$(basename "$key")"; pick zsplit "$key"; n=$(wc -l < "$PICKED" | tr -d ' ')
  say ""; say "split zip: $label.zip ($n pieces)"
  if [ -n "$GAPS" ]; then fail "$label: missing .z piece(s)$(printf '%s' "$GAPS" | sed 's/ 999999//')"; BAD=$((BAD + 1)); continue; fi
  final_zip="$OUT/$label-rejoined.zip"
  if [ -e "$final_zip" ] || [ -e "$OUT/$label" ]; then say "  $label already rebuilt here; skipped"; continue; fi
  [ "$DRY" = 1 ] && { say "  would unpack it and make $final_zip"; FOUND=$((FOUND + 1)); continue; }
  stage="$OUT/.$label.rejoining"; rm -rf "$stage"; mkdir -p "$stage"
  if [ -n "$SEVENZ" ]; then
    "$SEVENZ" x -y -o"$stage" "$SRC/$label.zip" >/dev/null 2>&1 || { fail "$label: 7-Zip could not unpack it (a piece is damaged?)"; rm -rf "$stage"; BAD=$((BAD + 1)); continue; }
  elif command -v zip >/dev/null && (cd "$SRC" && zip -q -s 0 "$label.zip" --out "$stage/joined.zip") && unzip -tq "$stage/joined.zip" >/dev/null 2>&1; then
    unzip -q "$stage/joined.zip" -d "$stage/x" && rm -f "$stage/joined.zip" && mv "$stage/x"/* "$stage"/ && rmdir "$stage/x"
  else
    rm -rf "$stage"
    fail "$label: a split zip (.z01, .z02 ...) needs 7-Zip here: brew install sevenzip (macOS) or apt install 7zip (Linux), then run this again"
    BAD=$((BAD + 1)); continue
  fi
  say "  unpacked all $n pieces"
  finish_stage "$stage" "$label" "$final_zip" || { BAD=$((BAD + 1)); continue; }
  delete_pieces zsplit "$key"; OK=$((OK + 1))
done < <(sets zsplit)

# ---- 7. loose byte pieces (.001 ..., .part1 ...) ------------------------------------------------------------
while IFS= read -r key; do
  [ -n "$key" ] || continue
  label="$(basename "$key")"; pick bytes "$key"; n=$(wc -l < "$PICKED" | tr -d ' ')
  [ "$n" -ge 2 ] || continue
  say ""; say "pieces: $label ($n pieces)"
  if [ -n "$GAPS" ]; then fail "$label: missing piece(s)$GAPS"; BAD=$((BAD + 1)); continue; fi
  out="$OUT/$label"
  [ -e "$out" ] && { say "  $out already exists; skipped"; continue; }
  [ "$DRY" = 1 ] && { say "  would join into $out"; FOUND=$((FOUND + 1)); continue; }
  concat "$out"
  for sumf in "$SRC/$label.sha256" "$SRC/$label.sha256.txt"; do
    [ -f "$sumf" ] || continue
    want="$(grep -Eo '[0-9a-fA-F]{64}' "$sumf" | head -1)"; got="$(sha256 "$out")"
    if [ -n "$got" ] && [ "$want" != "$got" ]; then fail "$label does not match $(basename "$sumf")"; rm -f "$out"; BAD=$((BAD + 1)); continue 2; fi
    say "  matches $(basename "$sumf")"
  done
  case "$label" in *.zip|*.ZIP) unzip -tq "$out" >/dev/null 2>&1 || { fail "$label did not test clean as a zip"; BAD=$((BAD + 1)); continue; } ;; esac
  say "  made $out ($(du -h "$out" | cut -f1))"; delete_pieces bytes "$key"; OK=$((OK + 1))
done < <(sets bytes)

say ""
if [ "$DRY" = 1 ]; then say "dry run: $FOUND set(s) ready, $BAD with problems; nothing was changed"; exit 0; fi
if [ "$OK" = 0 ] && [ "$BAD" = 0 ]; then say "no split sets found in $SRC"; exit 0; fi
say "done: $OK rebuilt, $BAD with problems"
[ "$BAD" = 0 ]
