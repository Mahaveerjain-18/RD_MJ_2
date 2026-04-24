/**
 * Scene 3 — DUAL BROWSERS, STAGGERED (12 seconds)
 *
 * Two browser mockups in an asymmetric composition.
 * Left browser top-left, right browser top-right (staggered entry).
 * Text positioned between/below the browsers, bottom-center.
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

export const DualBrowserScene: React.FC<SceneProps> = ({
  scene,
  videoPath,
  allVideoPaths,
  audioPath,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // ─── Left browser entrance (frame 0–40) ────────────────────────
  const leftProgress = spring({
    frame,
    fps,
    config: { stiffness: 70, damping: 18 },
    from: 0,
    to: 1,
  });

  const leftX = interpolate(leftProgress, [0, 1], [-600, 30]);
  const leftY = interpolate(leftProgress, [0, 1], [-300, 60]);
  const leftOpacity = interpolate(leftProgress, [0, 1], [0, 1]);
  const leftScale = interpolate(leftProgress, [0, 1], [0.7, 1.0]);

  // ─── Right browser entrance (frame 15–55, delayed) ────────────
  const rightProgress = spring({
    frame: frame - 15,
    fps,
    config: { stiffness: 70, damping: 18 },
    from: 0,
    to: 1,
  });

  const rightX = interpolate(rightProgress, [0, 1], [1400, 590]);
  const rightY = interpolate(rightProgress, [0, 1], [-200, 30]);
  const rightOpacity = interpolate(rightProgress, [0, 1], [0, 1]);
  const rightScale = interpolate(rightProgress, [0, 1], [0.7, 1.0]);

  // ─── Perpetual float for both ──────────────────────────────────
  const float1 = Math.sin((frame / fps) * Math.PI * 0.4) * 10;
  const float2 = Math.sin(((frame + 15) / fps) * Math.PI * 0.4) * 8;

  // ─── Text entrance (frame 40+) ────────────────────────────────
  const textOpacity = interpolate(frame, [40, 55], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const textY = interpolate(frame, [40, 55], [20, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Try to use different videos for the dual browsers
  let leftVideo = videoPath;
  let rightVideo = videoPath;
  if (allVideoPaths && allVideoPaths.length >= 2) {
    leftVideo = allVideoPaths[0];
    rightVideo = allVideoPaths[1] !== leftVideo ? allVideoPaths[1] : allVideoPaths[allVideoPaths.length - 1];
  }

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {audioPath && <Audio src={audioPath} startFrom={0} />}

      {/* Left browser (top-left) */}
      <div
        style={{
          position: "absolute",
          left: leftX,
          top: leftY + float1,
          transform: `scale(${leftScale})`,
          opacity: leftOpacity,
        }}
      >
        <BrowserMockup
          videoSrc={leftVideo}
          width={580}
          height={360}
          tiltX={8}
          tiltY={-20}
          tiltZ={-2}
          urlText={scene.displayUrl || "example.com"}
        />
      </div>

      {/* Right browser (top-right, slightly higher) */}
      <div
        style={{
          position: "absolute",
          left: rightX,
          top: rightY + float2,
          transform: `scale(${rightScale})`,
          opacity: rightOpacity,
        }}
      >
        <BrowserMockup
          videoSrc={rightVideo}
          width={560}
          height={350}
          tiltX={5}
          tiltY={-8}
          tiltZ={1}
          urlText={scene.displayUrl || "example.com"}
        />
      </div>

      {/* Text: bottom-center */}
      <div
        style={{
          position: "absolute",
          bottom: 80,
          left: "50%",
          transform: `translateX(-50%) translateY(${textY}px)`,
          opacity: textOpacity,
          textAlign: "center",
          width: "60%",
        }}
      >
        <h2
          style={{
            fontSize: 64,
            fontWeight: 900,
            color: "#FFFFFF",
            fontFamily: "'Inter', 'SF Pro Display', sans-serif",
            textTransform: "uppercase",
            lineHeight: 1.0,
            margin: 0,
          }}
        >
          {scene.headline}
        </h2>
        {scene.subheadline && (
          <p
            style={{
              fontSize: 18,
              fontWeight: 400,
              color: "#aaaaaa",
              fontFamily: "'Inter', sans-serif",
              marginTop: 16,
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
