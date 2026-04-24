/**
 * AnimatedCaptions — Word-by-word subtitle overlay
 *
 * Shows the narration text as animated subtitles at the bottom of each scene.
 * Highlights the current word being spoken based on timing calculations.
 */

import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
} from "remotion";

interface AnimatedCaptionsProps {
  text: string;
  durationInFrames: number;
}

export const AnimatedCaptions: React.FC<AnimatedCaptionsProps> = ({
  text,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!text || text.trim().length === 0) return null;

  const words = text.split(/\s+/);
  const totalWords = words.length;

  // Calculate which word is currently being spoken
  const wordsPerFrame = totalWords / durationInFrames;
  const currentWordIndex = Math.min(
    Math.floor(frame * wordsPerFrame),
    totalWords - 1
  );

  // Fade in at start (first 10 frames), fade out at end (last 10 frames)
  const opacity = interpolate(
    frame,
    [0, 10, durationInFrames - 10, durationInFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // Subtle slide up
  const translateY = interpolate(
    frame,
    [0, 10],
    [8, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // Suppress unused variable warning
  void fps;

  return (
    <AbsoluteFill
      style={{
        top: "auto",
        bottom: 0,
        height: "auto",
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-end",
        paddingBottom: 48,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          opacity,
          transform: `translateY(${translateY}px)`,
          background: "rgba(0, 0, 0, 0.75)",
          backdropFilter: "blur(8px)",
          borderRadius: 12,
          padding: "10px 20px",
          maxWidth: "80%",
          textAlign: "center",
          border: "1px solid rgba(255, 255, 255, 0.08)",
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: 16,
            lineHeight: 1.6,
            fontFamily: "'Inter', sans-serif",
            color: "rgba(255, 255, 255, 0.9)",
            letterSpacing: "0.01em",
          }}
        >
          {words.map((word, i) => (
            <span
              key={`${word}-${i}`}
              style={{
                fontWeight: i === currentWordIndex ? 700 : 400,
                color:
                  i === currentWordIndex
                    ? "#ffffff"
                    : "rgba(255, 255, 255, 0.65)",
                transition: "all 0.1s ease",
              }}
            >
              {word}
              {i < totalWords - 1 ? " " : ""}
            </span>
          ))}
        </p>
      </div>
    </AbsoluteFill>
  );
};
