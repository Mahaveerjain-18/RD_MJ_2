/**
 * HookScene — DRAMATIC Opening
 *
 * Features:
 * - Full-screen dark bg with Puppeteer recording as <OffthreadVideo>
 * - Dark overlay for text readability
 * - Staggered word reveal (each word 4 frames apart)
 * - MASSIVE spring() scale on headline (0.3 → 1.0)
 * - Brand color bottom border sweeps left-to-right
 * - Tagline fades in at frame 30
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

export const HookScene: React.FC<SceneProps> = ({
  scene,
  videoPath,
  audioPath,
  brandColor,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Split headline into words for staggered reveal
  const words = scene.headline.split(" ");

  // Overall headline scale — massive spring entry
  const headlineScale = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 200 },
    from: 0.3,
    to: 1.0,
  });

  // Brand color bottom line sweep: 0% to 100% width
  const lineSweep = interpolate(frame, [15, 45], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Tagline fade in at frame 30
  const taglineOpacity = spring({
    frame: frame - 30,
    fps,
    config: { damping: 20, stiffness: 100 },
  });
  const taglineY = interpolate(frame, [30, 50], [20, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Subtle zoom on background video
  const bgScale = interpolate(frame, [0, durationInFrames], [1.0, 1.08], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0a0a" }}>
      {/* Background: Puppeteer recording */}
      {videoPath && (
        <AbsoluteFill style={{ transform: `scale(${bgScale})` }}>
          <OffthreadVideo
            src={videoPath}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>
      )}

      {/* Dark overlay */}
      <AbsoluteFill
        style={{ backgroundColor: "rgba(0, 0, 0, 0.55)" }}
      />

      {/* Voiceover audio */}
      {audioPath && <Audio src={audioPath} startFrom={0} />}

      {/* Content */}
      <AbsoluteFill
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 100,
        }}
      >
        {/* Staggered headline */}
        <div
          style={{
            transform: `scale(${headlineScale})`,
            textAlign: "center",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: 16,
          }}
        >
          {words.map((word, i) => {
            const wordDelay = i * 4;
            const wordOpacity = interpolate(
              frame,
              [wordDelay, wordDelay + 8],
              [0, 1],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            );
            const wordY = interpolate(
              frame,
              [wordDelay, wordDelay + 8],
              [30, 0],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            );

            return (
              <span
                key={`${word}-${i}`}
                style={{
                  fontSize: 82,
                  fontWeight: 900,
                  color: "#ffffff",
                  fontFamily: "'Inter', 'SF Pro Display', sans-serif",
                  opacity: wordOpacity,
                  transform: `translateY(${wordY}px)`,
                  textShadow: "0 4px 40px rgba(0,0,0,0.6)",
                  letterSpacing: -1,
                }}
              >
                {word}
              </span>
            );
          })}
        </div>

        {/* Brand color sweep line */}
        <div
          style={{
            width: 600,
            height: 4,
            marginTop: 30,
            background: `linear-gradient(90deg, ${brandColor}, ${brandColor}88)`,
            clipPath: `inset(0 ${100 - lineSweep}% 0 0)`,
            borderRadius: 2,
          }}
        />

        {/* Tagline */}
        {scene.subheadline && (
          <div
            style={{
              opacity: Math.max(0, taglineOpacity),
              transform: `translateY(${taglineY}px)`,
              marginTop: 30,
              textAlign: "center",
            }}
          >
            <p
              style={{
                fontSize: 28,
                color: "rgba(255,255,255,0.75)",
                fontFamily: "'Inter', sans-serif",
                fontWeight: 400,
                maxWidth: 700,
                lineHeight: 1.5,
                letterSpacing: 0.3,
              }}
            >
              {scene.subheadline}
            </p>
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
