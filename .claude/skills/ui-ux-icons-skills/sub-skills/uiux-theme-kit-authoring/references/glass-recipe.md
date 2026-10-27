# The Liquid Glass Recipe

How `.glass` actually works, so it can be debugged, varied, or ported
without breaking the illusion. Source: themeanizor `engine/export/glasscss.ts`
and the app's own chrome (the app is styled by the same generated CSS it
exports, so preview equals export).

## Three layers

1. **The element itself** · a low-alpha "smoke" fill (`--glass-bg`, i.e.
   tint at tintAlpha) plus the backdrop stack
   `backdrop-filter: blur(--glass-blur) saturate(--glass-saturate)
   brightness(--glass-brightness)` (with the `-webkit-` twin) plus the full
   shadow stack `box-shadow: var(--glass-shadow)` (outer drop shadow, tight
   contact shadow, inset top highlight from innerGlow, inset hairline, and
   an inset bottom falloff).
2. **`::before` · the rim** · a hairline gradient border that hugs the
   rounded edge. Technique: `inset: 0; border-radius: inherit;
   padding: var(--glass-rim-w);` with a 172deg linear gradient
   (`--glass-rim-top` at the top fading through mid to bottom), then the
   padding-mask trick:
   `-webkit-mask: linear-gradient(#000 0 0) content-box,
   linear-gradient(#000 0 0); -webkit-mask-composite: xor;
   mask-composite: exclude;`
   which knocks out everything except the padding ring. This is why the rim
   stays crisp at any radius and width.
3. **`::after` · the sheen** · a top specular from an off-center light:
   `radial-gradient(120% 60% at 18% -18%, var(--glass-sheen),
   transparent 55%)` layered over a faint top-down linear wash. Pointer
   events off on both pseudo layers.

## Why it reads as glass

The backdrop-filter samples whatever is *behind* the element, which in this
system includes the animated background canvas at z 0 and anything dragged
underneath. That live refraction is the effect; a static translucent fill
is not a substitute. Consequences:

- The element must not have an opaque ancestor between it and the content
  it should refract.
- The panel needs its own stacking context above z 0 (`position: relative`
  and z-index 1+ in the app shell).
- Verify with computed styles or a pixel test: place a saturated element
  behind a panel and confirm sampled panel pixels shift (the repo's own
  glass suite proved a red panel behind the inspector shifts 98 percent of
  sampled pixels).

## Shape variants

`glass.shape` maps to the radius treatment: `rounded` uses `--radius`;
`pill` uses a very large radius; `sharp` near zero; `scoop` an asymmetric
per-corner radius set. Changing shape never changes the three-layer
structure.

## Known specificity gotcha (from the repo's build notes)

The generated glass stylesheet declares `.glass { position: relative }` and,
when injected after an app's own CSS, wins ties. If floating chrome must
override `.glass` properties, scope with higher specificity
(`.parent > .child`) rather than reordering stylesheets; the kit contract
fixes the load order as tokens.css then glass.css then app CSS.

## Porting the material

To use the material outside the tz component set, reuse `.glass` alone: it
carries the entire effect. Compose size/layout in your own class and keep
every color and measurement a `var()`. If a second material is needed
(for example a denser modal glass), define new tokens
(`--glass2-bg`, ...) and a `.glass2` clone of the three layers; do not fork
values into literals.
