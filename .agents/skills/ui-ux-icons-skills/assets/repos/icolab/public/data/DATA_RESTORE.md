# Dataset storage note

The `set-*.json` files are stored gzipped here to keep the skill under the
30MB uncompressed skill-size limit. `manifest.json` stays plain.

- `icon_search.py` (uiux-icon-librarian) reads the `.gz` files directly;
  no action needed for searching or packing.
- Before running or building the IcoLab app itself, decompress in your
  writable working copy:

      python3 <skill>/sub-skills/uiux-app-runner-mcp/scripts/restore_icon_data.py work/icolab

  (or: `gunzip work/icolab/public/data/set-*.json.gz`)
