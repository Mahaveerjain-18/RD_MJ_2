/**
 * Wipe Transition Component
 *
 * A 15-frame (0.5s) wipe transition between scenes.
 * A vertical bar in the brand color sweeps left-to-right
 * using clipPath interpolation.
 */

import { AbsoluteFill, useCurrentFrame, interpolate } from "remotion";

interface TransitionProps {
  brandColor: string;
}

export const Transition: React.FC<TransitionProps> = ({ brandColor }) => {
  const frame = useCurrentFrame();

  // Wipe progress: 0% to 100% over 15 frames
  const wipeProgress = interpolate(frame, [0, 15], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // The wipe bar width (a slim bar that sweeps)
  const barWidth = 8; // percent
  const barLeft = interpolate(frame, [0, 15], [-barWidth, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Reveal the next scene behind the wipe
  const revealOpacity = interpolate(frame, [5, 15], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill>
      {/* Dark background fading out */}
      <AbsoluteFill
        style={{
          backgroundColor: "#0a0a0a",
          clipPath: `inset(0 ${100 - wipeProgress}% 0 0)`,
        }}
      />

      {/* Brand color wipe bar */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(90deg, transparent, ${brandColor}, ${brandColor}, transparent)`,
          clipPath: `inset(0 ${100 - barLeft - barWidth}% 0 ${Math.max(0, barLeft)}%)`,
          opacity: interpolate(frame, [0, 5, 10, 15], [0, 1, 1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      />

      {/* Brightness flash at mid-wipe */}
      <AbsoluteFill
        style={{
          backgroundColor: "white",
          opacity: interpolate(frame, [5, 8, 11], [0, 0.08, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      />
    </AbsoluteFill>
  );
};
