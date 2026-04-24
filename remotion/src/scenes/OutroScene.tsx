/**
 * Scene 5 — OUTRO (6 seconds)
 *
 * Faint blurred browsers drift apart as exit animation.
 * Center: site URL fades in large, CTA text below.
 * Thin white horizontal line animates above URL.
 * Small branding watermark bottom-right.
 */

import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  Audio,
} from "remotion";
import type { SceneProps } from "../types";
import { BrowserMockup } from "../components/BrowserMockup";

const GHOST_BROWSERS = [
  { x: 20, y: 30, tiltY: -18, tiltX: 6, tiltZ: -1, driftX: -30 },
  { x: 580, y: 10, tiltY: -8, tiltX: 4, tiltZ: 1, driftX: 30 },
  { x: 10, y: 390, tiltY: -22, tiltX: 8, tiltZ: -2, driftX: -30 },
  { x: 570, y: 370, tiltY: -6, tiltX: 5, tiltZ: 2, driftX: 30 },
];

export const OutroScene: React.FC<SceneProps> = ({
  scene,
  videoPath,
  allVideoPaths,
  audioPath,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  // ─── Ghost browsers drift apart ───────────────────────────────
  const driftProgress = interpolate(frame, [0, durationInFrames], [0, 1], {
    extrapolateRight: "clamp",
  });

  // ─── Horizontal line (frame 5–30) ─────────────────────────────
  const lineWidth = interpolate(frame, [5, 30], [0, 200], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // ─── URL text (frame 10) ──────────────────────────────────────
  const urlOpacity = interpolate(frame, [10, 25], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // ─── CTA text (frame 25) ──────────────────────────────────────
  const ctaOpacity = interpolate(frame, [25, 40], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {audioPath && <Audio src={audioPath} startFrom={0} />}

      {/* Ghost browsers — faint, blurred, drifting */}
      {GHOST_BROWSERS.map((item, i) => {
        let currentVideo = videoPath;
        if (allVideoPaths && allVideoPaths.length > 0) {
          currentVideo = allVideoPaths[i % allVideoPaths.length];
        }

        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: item.x + item.driftX * driftProgress,
              top: item.y,
              opacity: 0.15,
              filter: "blur(4px)",
            }}
          >
            <BrowserMockup
              videoSrc={currentVideo}
            width={540}
            height={340}
            tiltX={item.tiltX}
            tiltY={item.tiltY}
            tiltZ={item.tiltZ}
            urlText=""
          />
        </div>
      );
    })}

      {/* Center content */}
      <AbsoluteFill
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: lineWidth,
            height: 1,
            backgroundColor: "#FFFFFF",
            marginBottom: 30,
          }}
        />

        <h1
          style={{
            fontSize: 56,
            fontWeight: 700,
            color: "#FFFFFF",
            fontFamily: "'Inter', 'SF Pro Display', sans-serif",
            opacity: urlOpacity,
            textAlign: "center",
            margin: 0,
          }}
        >
          {scene.headline}
        </h1>

        {scene.subheadline && (
          <p
            style={{
              fontSize: 28,
              fontWeight: 400,
              color: "#888888",
              fontFamily: "'Inter', sans-serif",
              opacity: ctaOpacity,
              marginTop: 16,
            }}
          >
            {scene.subheadline}
          </p>
        )}
      </AbsoluteFill>

      {/* Bottom-right branding */}
      <div
        style={{
          position: "absolute",
          bottom: 24,
          right: 32,
          opacity: 0.4,
        }}
      >
        <span
          style={{
            fontSize: 14,
            color: "#888888",
            fontFamily: "'Inter', sans-serif",
            fontWeight: 500,
          }}
        >
          Made with PromoGen
        </span>
      </div>
    </AbsoluteFill>
  );
};
