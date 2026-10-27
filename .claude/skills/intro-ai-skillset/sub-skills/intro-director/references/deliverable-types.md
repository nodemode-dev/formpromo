# Deliverable Types

The format is a decision, not a default. Each row below costs something and buys
something, and picking the wrong one is usually discovered late, at the point of
embedding.

## The formats

### Self-contained HTML file

One file, no build step, no network. Player code and animation data are inlined.
Opens by double click, embeds in an iframe, works offline.

Buy: total portability, full CSS and script freedom, companion interface elements
alongside the artwork, theming through inherited colour.
Cost: file size, usually a few hundred kilobytes to a couple of megabytes when a
player is inlined. Not usable inside a native app that has no web view.

Default for anything the user will look at, review, or drop into a web product.

### Lottie JSON, or a dotLottie bundle

Vector animation data with no player attached. Plays in browser players, iOS,
Android, and imports back into design tools.

Buy: small, resolution independent, runs everywhere a Lottie player runs, hands
back to a designer for further editing.
Cost: no arbitrary code, so companion interface elements and anything reactive
have to live in the host. Feature support varies between players, and effects
outside the basic shape and transform set are the usual cause of a file that
looks right in one player and wrong in another.

Default when the animation must run inside an existing product with a Lottie
player, or when a designer wants the file back.

### Animated SVG, or SVG plus CSS

Markup with declarative animation, no script needed. Drops into a readme, an
email-adjacent context, or a static site.

Buy: tiny, inspectable, editable by hand, no runtime.
Cost: no frame-accurate control, limited sequencing, and declarative timing that
is hard to keep locked to anything else.

Default for a repository readme, a favicon-scale mark, or an ornament.

### Image sequence, GIF, or video

Rendered pixels. Every platform can show them.

Buy: works anywhere, including surfaces that run no code at all.
Cost: fixed resolution, no theming, no interaction, and file sizes that grow
quickly. A GIF is limited to 256 colours, which visibly bands a gradient.

Default for a preview, a social post, or documentation. Rarely the primary
deliverable for a product intro, but almost always worth shipping alongside one
so the user can watch it without opening anything.

### Native or engine-side

A shader, a canvas draw loop, or an engine timeline inside the product itself.

Buy: no asset pipeline, full runtime integration, reacts to real state.
Cost: it is application code and it lives in their repository with their
conventions.

Default when the intro must react to real loading progress, real data, or real
input.

## Choosing

Two questions resolve most cases.

**Does the host run web code?** No means Lottie, image sequence, or engine-side.

**Does anything need to react at runtime?** Real progress, input, host theming
that changes live, or a skip control all push toward HTML or engine-side. Nothing
reactive means Lottie or SVG will be smaller and cleaner.

## Shipping more than one

Formats are not exclusive, and the cheap combination is a primary deliverable
plus a preview. A self-contained HTML file plus a short video is a strong default
pairing: the video is what the user watches to judge it, the HTML is what they
ship. Producing the video costs one render pass that has already happened for QA.

When two sequences exist, such as an opening and a closing, ship them as separate
files unless the user asked for one. They are used at different moments by
different code paths, and one file that holds both forces the host to seek.

## Duration honesty

State the runtime in seconds, measured, not intended. When an exact duration was
requested, verify it in frames and report the frame count and the frame rate
together, because a duration is only exact relative to a rate.
