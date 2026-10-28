// form-motiongraphic code snippets for remotion-motion-graphics.
// Code blocks that contain JSX were moved here verbatim from markdown, because markdown in this pack
// never carries tag-shaped text. Each block is labelled with the snippet id its markdown points to.

// ===== snippet: motion-patterns-1 | from sub-skills/remotion-motion-graphics/references/motion-patterns.md | lang: tsx =====
const Entrance: React.FC<{delay?: number; children: React.ReactNode}> =
({ delay = 0, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: theme.spring.smooth });
  return (
    <div style={{
      opacity: p,
      transform: `translateY(${interpolate(p, [0, 1], [40, 0])}px)
                  scale(${interpolate(p, [0, 1], [0.94, 1])})`,
    }}>{children}</div>
  );
};
// ===== end snippet: motion-patterns-1 =====

// ===== snippet: motion-patterns-2 | from sub-skills/remotion-motion-graphics/references/motion-patterns.md | lang: tsx =====
{items.map((item, i) => <Entrance key={i} delay={start + i * 4}>{item}</Entrance>)}
// ===== end snippet: motion-patterns-2 =====

// ===== snippet: motion-patterns-3 | from sub-skills/remotion-motion-graphics/references/motion-patterns.md | lang: tsx =====
const WordReveal: React.FC<{text: string; delay?: number; per?: number;
  style?: React.CSSProperties}> = ({ text, delay = 0, per = 3, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.26em", ...style }}>
      {text.split(" ").map((word, i) => {
        const p = spring({ frame: frame - delay - i * per, fps,
          config: theme.spring.snappy });
        return (
          <span key={i} style={{
            display: "inline-block", opacity: p,
            transform: `translateY(${interpolate(p, [0, 1], [30, 0])}px)`,
          }}>{word}</span>
        );
      })}
    </div>
  );
};
// ===== end snippet: motion-patterns-3 =====

// ===== snippet: motion-patterns-4 | from sub-skills/remotion-motion-graphics/references/motion-patterns.md | lang: tsx =====
const BgMesh: React.FC = () => {
  const frame = useCurrentFrame();
  const d1 = Math.sin(frame / 55) * 50, d2 = Math.cos(frame / 70) * 40;
  return (
    <AbsoluteFill style={{ background: theme.colors.bg }}>
      <div style={{ position: "absolute", width: 1200, height: 1200,
        borderRadius: "50%", top: -450, left: -300 + d1, filter: "blur(50px)",
        background: `radial-gradient(circle, ${theme.colors.primary}33, transparent 62%)` }}/>
      <div style={{ position: "absolute", width: 900, height: 900,
        borderRadius: "50%", bottom: -400, right: -250 - d2, filter: "blur(70px)",
        background: `radial-gradient(circle, ${theme.colors.accent}22, transparent 65%)` }}/>
    </AbsoluteFill>
  );
};
// ===== end snippet: motion-patterns-4 =====

// ===== snippet: motion-patterns-5 | from sub-skills/remotion-motion-graphics/references/motion-patterns.md | lang: tsx =====
const Grade: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    <AbsoluteFill style={{ backgroundColor: theme.colors.primary,
      mixBlendMode: "soft-light", opacity: 0.18 }}/>
    <AbsoluteFill style={{ background:
      "linear-gradient(180deg, rgba(0,0,0,0.10), transparent 28%, transparent 72%, rgba(0,0,0,0.2))" }}/>
  </AbsoluteFill>
);
// ===== end snippet: motion-patterns-5 =====

// ===== snippet: motion-patterns-6 | from sub-skills/remotion-motion-graphics/references/motion-patterns.md | lang: tsx =====
const value = interpolate(
  spring({ frame: frame - delay, fps, config: { damping: 30, stiffness: 60 } }),
  [0, 1], [0, target]);
<span style={{ fontVariantNumeric: "tabular-nums" }}>{value.toFixed(1)}%</span>
// ===== end snippet: motion-patterns-6 =====

// ===== snippet: motion-patterns-7 | from sub-skills/remotion-motion-graphics/references/motion-patterns.md | lang: tsx =====
const x = interpolate(frame, [0, 90], [0, -120], { easing: theme.ease.inOut });
<Bg style={{ transform: `translateX(${x * 0.3}px)` }}/>
<Mid style={{ transform: `translateX(${x * 0.6}px)` }}/>
<Fg style={{ transform: `translateX(${x}px)` }}/>
// ===== end snippet: motion-patterns-7 =====

// ===== snippet: motion-patterns-8 | from sub-skills/remotion-motion-graphics/references/motion-patterns.md | lang: tsx =====
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { slide } from "@remotion/transitions/slide";
<TransitionSeries>
  <TransitionSeries.Sequence durationInFrames={90}><A/></TransitionSeries.Sequence>
  <TransitionSeries.Transition presentation={slide({ direction: "from-right" })}
    timing={linearTiming({ durationInFrames: 12 })}/>
  <TransitionSeries.Sequence durationInFrames={150}><B/></TransitionSeries.Sequence>
</TransitionSeries>
// ===== end snippet: motion-patterns-8 =====

// ===== snippet: motion-patterns-9 | from sub-skills/remotion-motion-graphics/references/motion-patterns.md | lang: tsx =====
import { Trail } from "@remotion/motion-blur";
<Trail layers={4} lagInFrames={0.4}><FastThing/></Trail>
// ===== end snippet: motion-patterns-9 =====

// ===== snippet: motion-patterns-10 | from sub-skills/remotion-motion-graphics/references/motion-patterns.md | lang: tsx =====
import { Audio, Sequence, staticFile } from "remotion";
<Audio src={staticFile("sfx/music.mp3")} volume={0.25}/>
<Sequence from={entranceFrame - 3}> {/* SFX 2–3 frames BEFORE the visual lands */}
  <Audio src={staticFile("sfx/whoosh.mp3")} volume={0.7}/>
</Sequence>
// ===== end snippet: motion-patterns-10 =====
