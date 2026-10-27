# Checklist · Kit Integration

Pass every item (or record a justified skip) before calling a kit applied.

- [ ] tokens.css loads before glass.css; app CSS (if any) loads after both.
- [ ] All ten data attributes present on `<html>` with the kit's values
      (compare against the kit's demo.html `<html>` tag).
- [ ] `.tz-scope` on body or the app container; body text uses `--font-ui`
      at `--fs-base` (check computed styles).
- [ ] background.js mounted exactly once on `body`; canvas layer at z 0
      with pointer-events none; dispose wired where the app can unmount.
- [ ] Every visible UI region creates stacking above z 0 (position +
      z-index 1 or higher); nothing renders underneath the canvas.
- [ ] Glass verified physically: saturated content behind a `.glass` panel
      shifts sampled panel pixels, or computed backdrop-filter matches the
      kit values and the panel visibly overlays moving content.
- [ ] Panels use the `glass tz-panel` anatomy (hd/title/hd-btns/bd/rows);
      no bespoke panel CSS with literals.
- [ ] Icons render via icons.js or the wired pack; they inherit `color`;
      `--icon-size`/`--icon-stroke` govern size and weight.
- [ ] No `blob:` or `data:` strings surfaced in visible inputs; "set src"
      placeholders resolved with real sources or explicitly deferred.
- [ ] Side-by-side with demo.html: panel material, title treatment, row
      style, radii, and background behavior match; deltas listed.
- [ ] audit_tokens.py exit 0 on app code (paste the run).
