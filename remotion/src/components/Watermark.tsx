/**
 * Watermark — Free tier branding
 *
 * Small semi-transparent "PromoGen" text in bottom-right corner.
 * Only visible for non-paid users.
 */

import React from "react";
import { AbsoluteFill } from "remotion";

export const Watermark: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        top: "auto",
        left: "auto",
        bottom: 16,
        right: 24,
        width: "auto",
        height: "auto",
        pointerEvents: "none",
      }}
    >
      <span
        style={{
          fontSize: 14,
          fontFamily: "'Inter', sans-serif",
          fontWeight: 500,
          color: "rgba(255, 255, 255, 0.4)",
          letterSpacing: "0.02em",
          userSelect: "none",
        }}
      >
        PromoGen
      </span>
    </AbsoluteFill>
  );
};
