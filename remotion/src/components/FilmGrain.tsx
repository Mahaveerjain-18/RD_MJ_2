import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";

/**
 * FilmGrain — subtle noise overlay.
 * Renders a deterministic pseudo-random pattern per frame.
 */
export const FilmGrain: React.FC = () => {
  const frame = useCurrentFrame();

  // Generate a grid of small semi-transparent dots
  const grainDots = useMemo(() => {
    const dots: React.CSSProperties[] = [];
    const seed = frame * 17;
    const cols = 80;
    const rows = 45;
    for (let i = 0; i < cols * rows; i++) {
      const hash = ((seed + i * 31) * 2654435761) >>> 0;
      const brightness = (hash % 256) / 255;
      if (brightness > 0.5) {
        const x = (i % cols) * (1920 / cols);
        const y = Math.floor(i / cols) * (1080 / rows);
        dots.push({
          position: "absolute" as const,
          left: x,
          top: y,
          width: 2,
          height: 2,
          background: `rgba(255,255,255,${brightness * 0.06})`,
        });
      }
    }
    return dots;
  }, [frame]);

  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        mixBlendMode: "overlay",
        opacity: 0.3,
      }}
    >
      {grainDots.map((style, i) => (
        <div key={i} style={style} />
      ))}
    </AbsoluteFill>
  );
};
