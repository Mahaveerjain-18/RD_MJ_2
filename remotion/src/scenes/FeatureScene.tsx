/**
 * FeatureScene — Feature Showcase
 *
 * Split-screen layout:
 * - Left 60%: Puppeteer recording with slow zoom (1.0 → 1.05)
 * - Right 40%: Dark card with feature number, name, typewriter description
 * - Pulsing highlight ring if highlightSelector is set
 * - Animated horizontal rule under the title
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

export const FeatureScene: React.FC<SceneProps> = ({
  scene,
  videoPath,
  audioPath,
  brandColor,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Feature number (extract from scene.id or default)
  const featureNum = String(scene.id).padStart(2, "0");

  // Number fade in
  const numOpacity = interpolate(frame, [5, 15], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const numScale = spring({
    frame: frame - 5,
    fps,
    config: { damping: 15, stiffness: 120 },
    from: 0.5,
    to: 1.0,
  });

  // Title slide in from right
  const titleX = spring({
    frame: frame - 10,
    fps,
    config: { damping: 14, stiffness: 150 },
    from: 200,
    to: 0,
  });
  const titleOpacity = interpolate(frame, [10, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Typewriter effect for description
  const descText = scene.subheadline || "";
  const descLength = Math.max(1, descText.length);
  const typewriterProgress = interpolate(
    frame,
    [20, 20 + descLength * 1.2],
    [0, descLength],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const visibleDesc = descText.slice(0, Math.floor(typewriterProgress));

  // Horizontal rule animation
  const hrWidth = interpolate(frame, [18, 35], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Background video zoom
  const videoScale = interpolate(frame, [0, durationInFrames], [1.0, 1.05], {
    extrapolateRight: "clamp",
  });

  // Pulsing highlight ring opacity (for elements)
  const pulseOpacity = interpolate(
    frame % 30,
    [0, 15, 30],
    [0.4, 0.9, 0.4]
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0a0a" }}>
      {/* Left 60%: Video recording */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: "60%",
          height: "100%",
          overflow: "hidden",
        }}
      >
        {videoPath && (
          <div style={{ transform: `scale(${videoScale})`, width: "100%", height: "100%" }}>
            <OffthreadVideo
              src={videoPath}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>
        )}

        {/* Subtle gradient edge */}
        <div
          style={{
            position: "absolute",
            right: 0,
            top: 0,
            width: 120,
            height: "100%",
            background: "linear-gradient(90deg, transparent, #0a0a0a)",
          }}
        />

        {/* Highlight ring indicator */}
        {scene.highlightSelector && (
          <div
            style={{
              position: "absolute",
              top: "40%",
              left: "40%",
              width: 200,
              height: 120,
              border: `3px solid ${brandColor}`,
              borderRadius: 12,
              boxShadow: `0 0 30px ${brandColor}50`,
              opacity: pulseOpacity,
              pointerEvents: "none",
            }}
          />
        )}
      </div>

      {/* Right 40%: Feature info card */}
      <div
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          width: "40%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 60px",
          backgroundColor: "#0a0a0a",
        }}
      >
        {/* Feature number */}
        <div
          style={{
            opacity: numOpacity,
            transform: `scale(${numScale})`,
            transformOrigin: "left center",
          }}
        >
          <span
            style={{
              fontSize: 120,
              fontWeight: 900,
              color: brandColor,
              fontFamily: "'Inter', monospace",
              lineHeight: 1,
              opacity: 0.3,
            }}
          >
            {featureNum}
          </span>
        </div>

        {/* Feature headline */}
        <div
          style={{
            transform: `translateX(${titleX}px)`,
            opacity: titleOpacity,
            marginTop: -20,
          }}
        >
          <h2
            style={{
              fontSize: 42,
              fontWeight: 800,
              color: "#ffffff",
              fontFamily: "'Inter', sans-serif",
              lineHeight: 1.2,
              letterSpacing: -0.5,
            }}
          >
            {scene.headline}
          </h2>
        </div>

        {/* Animated horizontal rule */}
        <div
          style={{
            width: `${hrWidth}%`,
            maxWidth: 200,
            height: 3,
            background: `linear-gradient(90deg, ${brandColor}, transparent)`,
            marginTop: 16,
            marginBottom: 20,
            borderRadius: 2,
          }}
        />

        {/* Typewriter description */}
        <p
          style={{
            fontSize: 22,
            color: "rgba(255,255,255,0.7)",
            fontFamily: "'Inter', sans-serif",
            lineHeight: 1.6,
            fontWeight: 400,
            minHeight: 60,
          }}
        >
          {visibleDesc}
          <span
            style={{
              opacity: frame % 16 < 8 ? 1 : 0,
              color: brandColor,
              fontWeight: 700,
            }}
          >
            |
          </span>
        </p>
      </div>

      {/* Audio */}
      {audioPath && <Audio src={audioPath} startFrom={0} />}
    </AbsoluteFill>
  );
};
