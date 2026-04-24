/**
 * Scene 1 — INTRO (8 seconds / 240 frames)
 *
 * Single large browser mockup slides in from left with 3D tilt.
 * Site name appears on right with staggered letter animation.
 * Tagline fades in below. Browser has perpetual gentle float.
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

export const IntroScene: React.FC<SceneProps> = ({
  scene,
  videoPath,
  audioPath,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // ─── Browser entrance spring (frame 0–40) ──────────────────────
  const slideProgress = spring({
    frame,
    fps,
    config: { stiffness: 60, damping: 18 },
    from: 0,
    to: 1,
  });

  const browserX = interpolate(slideProgress, [0, 1], [-1200, 40]);
  const browserScale = interpolate(slideProgress, [0, 1], [0.7, 1.0]);
  const browserTiltY = interpolate(slideProgress, [0, 1], [-25, -12]);
  const browserTiltX = interpolate(slideProgress, [0, 1], [8, 6]);
  const browserTiltZ = interpolate(slideProgress, [0, 1], [-3, -2]);

  // ─── Perpetual float ───────────────────────────────────────────
  const floatY = Math.sin((frame / fps) * Math.PI * 0.4) * 10;
  const floatTiltY = -12 + Math.sin((frame / fps) * Math.PI * 0.3) * 2;

  const finalTiltY = slideProgress < 0.95 ? browserTiltY : floatTiltY;
  const finalY = 80 + (slideProgress >= 0.95 ? floatY : 0);

  // ─── Site name letter stagger (frame 40–80) ────────────────────
  const siteName = scene.headline.toUpperCase();
  const letters = siteName.split("");

  // ─── Tagline fade (frame 80–100) ──────────────────────────────
  const taglineOpacity = interpolate(frame, [80, 100], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // ─── Ken Burns scroll on browser screenshot ────────────────────
  const scrollOffset = interpolate(frame, [0, durationInFrames], [0, -60], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {/* Voiceover */}
      {audioPath && <Audio src={audioPath} startFrom={0} />}

      {/* Browser mockup */}
      <div
        style={{
          position: "absolute",
          left: browserX,
          top: finalY,
          transform: `scale(${browserScale})`,
          transformOrigin: "center center",
        }}
      >
        <BrowserMockup
          videoSrc={videoPath}
          width={820}
          height={520}
          tiltX={browserTiltX}
          tiltY={finalTiltY}
          tiltZ={browserTiltZ}
          scrollOffset={scrollOffset}
          urlText={scene.displayUrl || "example.com"}
        />
      </div>

      {/* Right side: Site name (staggered letter reveal) */}
      <div
        style={{
          position: "absolute",
          right: 40,
          top: "50%",
          transform: "translateY(-50%)",
          width: "35%",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-start" }}>
          {letters.map((letter, i) => {
            const letterDelay = 40 + i * 2;
            const letterOpacity = interpolate(
              frame,
              [letterDelay, letterDelay + 10],
              [0, 1],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            );
            const letterY = interpolate(
              frame,
              [letterDelay, letterDelay + 10],
              [40, 0],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            );

            return (
              <span
                key={i}
                style={{
                  fontSize: 100,
                  fontWeight: 900,
                  color: "#FFFFFF",
                  fontFamily: "'Inter', 'SF Pro Display', sans-serif",
                  lineHeight: 0.85,
                  opacity: letterOpacity,
                  transform: `translateY(${letterY}px)`,
                  display: "inline-block",
                  letterSpacing: letter === " " ? "0.2em" : "-0.04em",
                  textShadow: "0 0 40px rgba(255,255,255,0.1)",
                }}
              >
                {letter === " " ? "\u00A0" : letter}
              </span>
            );
          })}
        </div>

        {scene.subheadline && (
          <p
            style={{
              fontSize: 24,
              fontWeight: 400,
              color: "#888888",
              fontFamily: "'Inter', sans-serif",
              marginTop: 24,
              opacity: taglineOpacity,
              lineHeight: 1.4,
            }}
          >
            {scene.subheadline}
          </p>
        )}
      </div>
    </AbsoluteFill>
  );
};
