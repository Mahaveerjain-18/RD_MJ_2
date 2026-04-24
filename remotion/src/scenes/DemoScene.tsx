/**
 * DemoScene — Full-Screen Product Demo
 *
 * Features:
 * - Full-screen Puppeteer recording with subtle 1.03x zoom
 * - Bottom-third overlay gradient (transparent → dark)
 * - Headline + subheadline with slide-up animation
 * - Animated cursor highlight circle following a path
 * - Voiceover audio
 */

import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  spring,
  interpolate,
  OffthreadVideo,
  Audio,
} from "remotion";
import type { SceneProps } from "../types";

export const DemoScene: React.FC<SceneProps> = ({
  scene,
  videoPath,
  audioPath,
  brandColor,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Subtle zoom on full-screen recording
  const videoScale = interpolate(frame, [0, durationInFrames], [1.0, 1.03], {
    extrapolateRight: "clamp",
  });

  // Bottom-third text: slide up
  const textY = spring({
    frame: frame - 10,
    fps,
    config: { damping: 16, stiffness: 120 },
    from: 60,
    to: 0,
  });
  const textOpacity = interpolate(frame, [10, 25], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Cursor highlight: animated path across screen
  const cursorX = interpolate(
    frame,
    [0, durationInFrames * 0.3, durationInFrames * 0.6, durationInFrames],
    [30, 55, 45, 70],
    { extrapolateRight: "clamp" }
  );
  const cursorY = interpolate(
    frame,
    [0, durationInFrames * 0.25, durationInFrames * 0.5, durationInFrames * 0.75, durationInFrames],
    [35, 45, 30, 55, 40],
    { extrapolateRight: "clamp" }
  );
  const cursorOpacity = interpolate(frame, [0, 15, durationInFrames - 10, durationInFrames], [0, 0.7, 0.7, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const cursorPulse = interpolate(frame % 30, [0, 15, 30], [1, 1.3, 1]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0a0a" }}>
      {/* Full-screen video */}
      {videoPath && (
        <AbsoluteFill style={{ transform: `scale(${videoScale})` }}>
          <OffthreadVideo
            src={videoPath}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>
      )}

      {/* Cursor highlight circle */}
      <div
        style={{
          position: "absolute",
          left: `${cursorX}%`,
          top: `${cursorY}%`,
          width: 40,
          height: 40,
          borderRadius: "50%",
          border: `2px solid ${brandColor}`,
          boxShadow: `0 0 20px ${brandColor}60, 0 0 40px ${brandColor}30`,
          opacity: cursorOpacity,
          transform: `translate(-50%, -50%) scale(${cursorPulse})`,
          pointerEvents: "none",
        }}
      />

      {/* Bottom-third gradient overlay */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: "35%",
          background: "linear-gradient(transparent, rgba(0,0,0,0.85))",
        }}
      />

      {/* Bottom-third text */}
      <div
        style={{
          position: "absolute",
          bottom: 60,
          left: 80,
          right: 80,
          opacity: textOpacity,
          transform: `translateY(${textY}px)`,
        }}
      >
        <h2
          style={{
            fontSize: 44,
            fontWeight: 800,
            color: "#ffffff",
            fontFamily: "'Inter', sans-serif",
            marginBottom: 10,
            textShadow: "0 2px 20px rgba(0,0,0,0.5)",
          }}
        >
          {scene.headline}
        </h2>
        {scene.subheadline && (
          <p
            style={{
              fontSize: 22,
              color: "rgba(255,255,255,0.75)",
              fontFamily: "'Inter', sans-serif",
              fontWeight: 400,
              lineHeight: 1.5,
            }}
          >
            {scene.subheadline}
          </p>
        )}
      </div>

      {/* Audio */}
      {audioPath && <Audio src={audioPath} startFrom={0} />}
    </AbsoluteFill>
  );
};
