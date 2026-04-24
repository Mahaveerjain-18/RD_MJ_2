/**
 * Scene 2 — SINGLE FEATURE, BROWSER TILT LEFT (10 seconds)
 *
 * Browser mockup on left 55%, text on right 45%.
 * Ken Burns scroll on screenshot. Accent line next to title.
 */

import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  spring,
  interpolate,
  Audio,
} from "remotion";
import type { SceneProps } from "../types";
import { BrowserMockup } from "../components/BrowserMockup";

export const SingleFeatureScene: React.FC<SceneProps> = ({
  scene,
  videoPath,
  audioPath,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // ─── Browser entrance (frame 0–35) ─────────────────────────────
  const entranceProgress = spring({
    frame,
    fps,
    config: { stiffness: 80, damping: 20 },
    from: 0,
    to: 1,
  });

  const browserX = interpolate(entranceProgress, [0, 1], [-700, 20]);
  const browserOpacity = interpolate(entranceProgress, [0, 1], [0, 1]);
  const browserScale = interpolate(entranceProgress, [0, 1], [0.75, 1.0]);
  const browserTiltY = interpolate(entranceProgress, [0, 1], [-35, -18]);
  const browserTiltX = interpolate(entranceProgress, [0, 1], [10, 6]);

  // ─── Perpetual float ───────────────────────────────────────────
  const floatY = Math.sin((frame / fps) * Math.PI * 0.4) * 10;

  // ─── Ken Burns scroll ──────────────────────────────────────────
  const scrollOffset = interpolate(frame, [0, durationInFrames], [0, -80], {
    extrapolateRight: "clamp",
  });

  // ─── Text entrance (frame 20–60) ──────────────────────────────
  const titleSpring = spring({
    frame: frame - 20,
    fps,
    config: { stiffness: 100, damping: 18 },
    from: 0,
    to: 1,
  });
  const titleX = interpolate(titleSpring, [0, 1], [80, 0]);
  const titleOpacity = interpolate(titleSpring, [0, 1], [0, 1]);

  const descOpacity = interpolate(frame, [50, 65], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const descY = interpolate(frame, [50, 65], [20, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // ─── Accent line (frame 30–50) ────────────────────────────────
  const accentHeight = interpolate(frame, [30, 50], [0, 60], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {audioPath && <Audio src={audioPath} startFrom={0} />}

      {/* Browser mockup — left side */}
      <div
        style={{
          position: "absolute",
          left: browserX,
          top: `calc(50% - 220px + ${floatY}px)`,
          transform: `scale(${browserScale})`,
          opacity: browserOpacity,
        }}
      >
        <BrowserMockup
          videoSrc={videoPath}
          width={700}
          height={440}
          tiltX={browserTiltX}
          tiltY={browserTiltY}
          tiltZ={0}
          scrollOffset={scrollOffset}
          urlText={scene.displayUrl || "example.com"}
        />
      </div>

      {/* Text — right side */}
      <div
        style={{
          position: "absolute",
          right: 40,
          top: "50%",
          transform: "translateY(-50%)",
          width: "45%",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
        }}
      >
        <div style={{ display: "flex", alignItems: "stretch", gap: 16 }}>
          <div
            style={{
              width: 3,
              height: accentHeight,
              backgroundColor: "#FFFFFF",
              borderRadius: 2,
              flexShrink: 0,
            }}
          />
          <h2
            style={{
              fontSize: 80,
              fontWeight: 900,
              color: "#FFFFFF",
              fontFamily: "'Inter', 'SF Pro Display', sans-serif",
              lineHeight: 0.95,
              textTransform: "uppercase",
              opacity: titleOpacity,
              transform: `translateX(${titleX}px)`,
              margin: 0,
              letterSpacing: "-0.02em",
            }}
          >
            {scene.headline}
          </h2>
        </div>

        {scene.subheadline && (
          <p
            style={{
              fontSize: 20,
              fontWeight: 400,
              color: "#aaaaaa",
              fontFamily: "'Inter', sans-serif",
              lineHeight: 1.5,
              marginTop: 24,
              maxWidth: 380,
              opacity: descOpacity,
              transform: `translateY(${descY}px)`,
            }}
          >
            {scene.subheadline}
          </p>
        )}
      </div>
    </AbsoluteFill>
  );
};
