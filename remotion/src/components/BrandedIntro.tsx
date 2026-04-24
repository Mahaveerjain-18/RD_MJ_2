/**
 * BrandedIntro — 0.5 second logo reveal
 *
 * Pure black screen with "PromoGen" text that fades in then out.
 * Prepended to every video as branding.
 */

import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
} from "remotion";

const INTRO_FRAMES = 15; // 0.5 seconds at 30fps

export const BrandedIntro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Fade in for first half, fade out for second half
  const midpoint = INTRO_FRAMES / 2;

  const opacity = interpolate(
    frame,
    [0, midpoint, INTRO_FRAMES],
    [0, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const scale = interpolate(
    frame,
    [0, midpoint, INTRO_FRAMES],
    [0.9, 1, 1.05],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // Suppress unused variable warning
  void fps;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#000",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          opacity,
          transform: `scale(${scale})`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 8,
        }}
      >
        {/* Logo icon */}
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 12,
            background: "linear-gradient(135deg, #6366F1, #EC4899)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 24,
            fontWeight: 700,
            color: "white",
            fontFamily: "'Inter', sans-serif",
          }}
        >
          P
        </div>

        {/* Brand name */}
        <span
          style={{
            fontSize: 28,
            fontWeight: 600,
            color: "white",
            fontFamily: "'Inter', sans-serif",
            letterSpacing: "-0.02em",
          }}
        >
          PromoGen
        </span>
      </div>
    </AbsoluteFill>
  );
};

export { INTRO_FRAMES };
