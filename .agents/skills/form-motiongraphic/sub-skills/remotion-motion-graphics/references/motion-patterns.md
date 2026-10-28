# Motion Patterns: Component Library

Working implementations. Import `theme` from the project's `src/theme.ts`.
All components assume `useCurrentFrame()` / `useVideoConfig()` from remotion.

## Contents
1. Premium entrance (the workhorse)
2. Staggered children
3. Word-by-word text reveal
4. Background mesh (never flat backgrounds)
5. Color grade overlay
6. Procedural grain (no asset file)
7. Vignette
8. Ken Burns for stills
9. Animated counter
10. Spark / radial logo mark
11. Exits
12. Idle breathing
13. Parallax depth
14. Transitions (library + hand-rolled)
15. Motion blur
16. Audio + SFX sync
17. Word-synced captions over footage

---

## 1. Premium entrance (fade + rise + scale)
Code: snippet `motion-patterns-1` (tsx), stored verbatim in `../assets/motion-patterns.snippets.tsx` because markdown here never carries markup. Path from the pack root: `sub-skills/remotion-motion-graphics/assets/motion-patterns.snippets.tsx`.
For bezier instead of spring (controlled slides):
```tsx
const x = interpolate(frame, [0, 25], [60, 0], {
  easing: theme.ease.out,
  extrapolateLeft: "clamp", extrapolateRight: "clamp", // ALWAYS both
});
```

## 2. Staggered children
Code: snippet `motion-patterns-2` (tsx), stored verbatim in `../assets/motion-patterns.snippets.tsx` because markdown here never carries markup. Path from the pack root: `sub-skills/remotion-motion-graphics/assets/motion-patterns.snippets.tsx`.
3–6 frame offsets. Words: 3. Cards/list items: 4–5. Big blocks: 6.

## 3. Word-by-word text reveal
Code: snippet `motion-patterns-3` (tsx), stored verbatim in `../assets/motion-patterns.snippets.tsx` because markdown here never carries markup. Path from the pack root: `sub-skills/remotion-motion-graphics/assets/motion-patterns.snippets.tsx`.
GOTCHA: when placing two big text blocks side by side in a flex row, use a
pixel `gap` (e.g. `gap: 42`), NOT em, em resolves against the parent's font
size (usually 16px), producing near-zero gaps next to 150px type.

## 4. Background mesh
Code: snippet `motion-patterns-4` (tsx), stored verbatim in `../assets/motion-patterns.snippets.tsx` because markdown here never carries markup. Path from the pack root: `sub-skills/remotion-motion-graphics/assets/motion-patterns.snippets.tsx`.

## 5. Color grade overlay (renders ABOVE all content, below grain)
Unifies mismatched assets (AI stills + B-roll + screenshots) into one look.
Code: snippet `motion-patterns-5` (tsx), stored verbatim in `../assets/motion-patterns.snippets.tsx` because markdown here never carries markup. Path from the pack root: `sub-skills/remotion-motion-graphics/assets/motion-patterns.snippets.tsx`.
Opacity 0.10–0.15 for light themes, 0.18–0.25 for dark. Per-asset correction
when one clip still sticks out: `filter: "saturate(1.1) contrast(1.08)"`.

## 6. Procedural grain: zero asset files
```tsx
const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  const noise = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E")`;
  return <AbsoluteFill style={{ pointerEvents: "none",
    backgroundImage: noise, backgroundSize: "220px",
    backgroundPosition: `${(frame * 7) % 220}px ${(frame * 13) % 220}px`, // film flicker
    opacity: 0.05, mixBlendMode: "multiply" }}/>; // "overlay" on dark themes
};
```

## 7. Vignette (topmost layer)
```tsx
const Vignette: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none", background:
    "radial-gradient(ellipse at center, transparent 56%, rgba(0,0,0,0.22) 100%)" }}/>
);
```

## 8. Ken Burns: every still, no exceptions
```tsx
const KenBurns: React.FC<{src: string; zoomTo?: number}> = ({ src, zoomTo = 1.1 }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const scale = interpolate(frame, [0, durationInFrames], [1, zoomTo],
    { easing: theme.ease.inOut });
  const pan = interpolate(frame, [0, durationInFrames], [0, -25]);
  return <Img src={staticFile(src)} style={{ width: "100%", height: "100%",
    objectFit: "cover", transform: `scale(${scale}) translateX(${pan}px)` }}/>;
};
```
Alternate zoom-in/zoom-out between consecutive shots. Mask into rounded cards:
`borderRadius: 32, overflow: "hidden", border: "1px solid rgba(255,255,255,0.08)",
boxShadow: "0 40px 80px -20px rgba(0,0,0,0.6)"`.

## 9. Animated counter
Code: snippet `motion-patterns-6` (tsx), stored verbatim in `../assets/motion-patterns.snippets.tsx` because markdown here never carries markup. Path from the pack root: `sub-skills/remotion-motion-graphics/assets/motion-patterns.snippets.tsx`.
`tabular-nums` prevents layout jitter as digits change.

## 10. Spark / radial logo mark (staggered rays)
```tsx
const rays = 12;
{Array.from({ length: rays }).map((_, i) => {
  const p = spring({ frame: frame - delay - i * 1.2, fps,
    config: theme.spring.snappy });
  return <div key={i} style={{ position: "absolute", left: "50%", top: "50%",
    width: size * 0.085, height: size * 0.46 * p, background: theme.colors.primary,
    borderRadius: size, transformOrigin: "50% 0%",
    transform: `translateX(-50%) rotate(${(360 / rays) * i}deg) translateY(${size * 0.07}px)` }}/>;
})}
```
Wrap in a container with bouncy-spring scale + smooth-spring rotation from -120°,
and `filter: drop-shadow(0 0 ${size*0.25}px ${theme.colors.glow})`.

## 11. Exits: faster than entrances
```tsx
const exitY = interpolate(frame, [durationInFrames - 12, durationInFrames - 2],
  [0, -42], { easing: theme.ease.in,
  extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const exitO = interpolate(frame, [durationInFrames - 12, durationInFrames - 2],
  [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
```
Apply to every visible element, or to a scene wrapper.

## 12. Idle breathing (elements on screen >2s)
```tsx
const breathe = 1 + Math.sin(frame / 22) * 0.015;          // scale
const float = Math.sin(frame / 30) * 3;                     // translateY px
const drift = interpolate(frame, [0, 300], [0, -20]);       // slow parallax
```

## 13. Parallax (3 layers, instant depth)
Code: snippet `motion-patterns-7` (tsx), stored verbatim in `../assets/motion-patterns.snippets.tsx` because markdown here never carries markup. Path from the pack root: `sub-skills/remotion-motion-graphics/assets/motion-patterns.snippets.tsx`.

## 14. Transitions
Library (`npm i @remotion/transitions`):
Code: snippet `motion-patterns-8` (tsx), stored verbatim in `../assets/motion-patterns.snippets.tsx` because markdown here never carries markup. Path from the pack root: `sub-skills/remotion-motion-graphics/assets/motion-patterns.snippets.tsx`.
Hand-rolled, 8–14 frames each:
- **Whip pan**: bg translates 1500px in 6 frames with `filter: blur(8px)` during the
  move; cut hidden mid-whip.
- **Scale-through**: A scales to 1.3 + fades, B scales 0.8→1 underneath.
- **Mask wipe**: brand-colored shape sweeps across; cut behind it.

## 15. Motion blur (anything moving >30px/frame)
Code: snippet `motion-patterns-9` (tsx), stored verbatim in `../assets/motion-patterns.snippets.tsx` because markdown here never carries markup. Path from the pack root: `sub-skills/remotion-motion-graphics/assets/motion-patterns.snippets.tsx`.

## 16. Audio + SFX sync
Code: snippet `motion-patterns-10` (tsx), stored verbatim in `../assets/motion-patterns.snippets.tsx` because markdown here never carries markup. Path from the pack root: `sub-skills/remotion-motion-graphics/assets/motion-patterns.snippets.tsx`.
Cut on the music beat: framesPerBeat = fps * 60 / BPM. Place scene cuts and hits
on multiples of it. Background music -18dB under SFX/VO.

## 17. Word-synced captions over footage
For speech footage: get word timestamps (Whisper or `@remotion/install-whisper-cpp`),
then map to `Sequence` element per caption group using `@remotion/captions`:
```tsx
import { createTikTokStyleCaptions } from "@remotion/captions";
const { pages } = createTikTokStyleCaptions({ captions, combineTokensWithinMilliseconds: 1200 });
// render each page in a Sequence from msToFrame(page.startMs),
// highlight the active token by comparing currentTime to token timestamps
```
Style: heavy display weight, 2–4 words per page, active word in theme.colors.primary,
positioned at ~65% height (inside the 9:16 safe zone).
