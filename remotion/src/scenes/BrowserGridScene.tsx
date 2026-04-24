/**
 * Scene 4 — BROWSER GRID 2×2 (12 seconds)
 *
 * 4 browser mockups in a 2×2 grid, each slightly tilted differently.
 * Staggered entrance with 12-frame delays.
 * Bold text on the far right side (3 staggered lines).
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

const GRID_ITEMS = [
  { x: 20, y: 30, tiltY: -18, tiltX: 6, tiltZ: -1, delay: 0 },
  { x: 580, y: 10, tiltY: -8, tiltX: 4, tiltZ: 1, delay: 12 },
  { x: 10, y: 390, tiltY: -22, tiltX: 8, tiltZ: -2, delay: 24 },
  { x: 570, y: 370, tiltY: -6, tiltX: 5, tiltZ: 2, delay: 36 },
];

export const BrowserGridScene: React.FC<SceneProps> = ({
  scene,
  videoPath,
  allVideoPaths,
  audioPath,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Split headline into 3 lines for staggered text
  const headlineWords = scene.headline.toUpperCase().split(" ");
  const lines: string[] = [];
  const wordsPerLine = Math.ceil(headlineWords.length / 3);
  for (let i = 0; i < 3; i++) {
    lines.push(
      headlineWords.slice(i * wordsPerLine, (i + 1) * wordsPerLine).join(" ")
    );
  }

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {audioPath && <Audio src={audioPath} startFrom={0} />}

      {/* 2×2 Browser grid */}
      {GRID_ITEMS.map((item, i) => {
        const entranceProgress = spring({
          frame: frame - item.delay,
          fps,
          config: { stiffness: 70, damping: 16 },
          from: 0,
          to: 1,
        });

        const scale = interpolate(entranceProgress, [0, 1], [0.6, 1.0]);
        const opacity = interpolate(entranceProgress, [0, 1], [0, 1]);
        const yOffset = interpolate(entranceProgress, [0, 1], [-40, 0]);

        const floatY =
          Math.sin(((frame + i * 20) / fps) * Math.PI * 0.4) * 10;

        // Pick a unique video path if available
        let currentVideo = videoPath;
        if (allVideoPaths && allVideoPaths.length > 0) {
          currentVideo = allVideoPaths[i % allVideoPaths.length];
        }

        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: item.x,
              top: item.y + yOffset + floatY,
              transform: `scale(${scale})`,
              opacity,
            }}
          >
            <BrowserMockup
              videoSrc={currentVideo}
              width={540}
              height={340}
              tiltX={item.tiltX}
              tiltY={item.tiltY}
              tiltZ={item.tiltZ}
              urlText={scene.displayUrl || "example.com"}
            />
          </div>
        );
      })}

      {/* Bold text on the far right */}
      <div
        style={{
          position: "absolute",
          right: 40,
          top: "50%",
          transform: "translateY(-50%)",
          width: "18%",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        {lines.map((line, i) => {
          const lineDelay = 50 + i * 12;
          const lineOpacity = interpolate(
            frame,
            [lineDelay, lineDelay + 20],
            [0, 1],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          );
          const lineX = interpolate(
            frame,
            [lineDelay, lineDelay + 20],
            [40, 0],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          );

          return (
            <span
              key={i}
              style={{
                fontSize: 80,
                fontWeight: 900,
                color: "#FFFFFF",
                fontFamily: "'Inter', 'SF Pro Display', sans-serif",
                lineHeight: 0.95,
                opacity: lineOpacity,
                transform: `translateX(${lineX}px)`,
                display: "block",
              }}
            >
              {line}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
