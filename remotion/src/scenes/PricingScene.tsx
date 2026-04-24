/**
 * PricingScene — Pricing Display
 *
 * Features:
 * - Puppeteer recording as background (showing pricing page)
 * - Headline drops in from top
 * - "Most Popular" badge bounces in (damping: 8, stiffness: 300)
 * - Price number counts up from 0
 * - CTA text pulses with opacity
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

export const PricingScene: React.FC<SceneProps> = ({
  scene,
  videoPath,
  audioPath,
  brandColor,
  accentColor,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Headline drops from top
  const headlineY = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 160 },
    from: -80,
    to: 0,
  });
  const headlineOpacity = interpolate(frame, [0, 15], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // "Most Popular" badge — super bouncy spring
  const badgeScale = spring({
    frame: frame - 20,
    fps,
    config: { damping: 8, stiffness: 300 },
    from: 0,
    to: 1,
  });
  const badgeOpacity = interpolate(frame, [18, 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Price count-up: extract numeric portion from headline or subheadline
  const priceMatch = (scene.subheadline || scene.headline).match(/\d+/);
  const targetPrice = priceMatch ? parseInt(priceMatch[0], 10) : 99;
  const countUpValue = Math.floor(
    interpolate(frame, [25, 55], [0, targetPrice], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );

  // CTA pulse: opacity oscillates between 0.7 and 1.0
  const ctaPulse = interpolate(frame % 40, [0, 20, 40], [0.7, 1.0, 0.7]);

  // Video scale
  const videoScale = interpolate(frame, [0, durationInFrames], [1.0, 1.04], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0a0a" }}>
      {/* Background video */}
      {videoPath && (
        <AbsoluteFill style={{ transform: `scale(${videoScale})` }}>
          <OffthreadVideo
            src={videoPath}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>
      )}

      {/* Dark overlay */}
      <AbsoluteFill style={{ backgroundColor: "rgba(0, 0, 0, 0.6)" }} />

      {/* Content */}
      <AbsoluteFill
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 80,
        }}
      >
        {/* Headline */}
        <div
          style={{
            opacity: headlineOpacity,
            transform: `translateY(${headlineY}px)`,
            marginBottom: 40,
            textAlign: "center",
          }}
        >
          <h2
            style={{
              fontSize: 56,
              fontWeight: 800,
              color: "#ffffff",
              fontFamily: "'Inter', sans-serif",
              textShadow: "0 4px 30px rgba(0,0,0,0.4)",
            }}
          >
            {scene.headline}
          </h2>
        </div>

        {/* Pricing card */}
        <div
          style={{
            position: "relative",
            backgroundColor: "rgba(255,255,255,0.06)",
            border: `1px solid rgba(255,255,255,0.12)`,
            borderRadius: 24,
            padding: "50px 70px",
            textAlign: "center",
            backdropFilter: "blur(20px)",
            minWidth: 350,
          }}
        >
          {/* "Most Popular" badge */}
          <div
            style={{
              position: "absolute",
              top: -16,
              left: "50%",
              transform: `translateX(-50%) scale(${badgeScale})`,
              opacity: badgeOpacity,
              background: `linear-gradient(135deg, ${brandColor}, ${accentColor})`,
              color: "#fff",
              fontSize: 14,
              fontWeight: 700,
              fontFamily: "'Inter', sans-serif",
              padding: "6px 24px",
              borderRadius: 20,
              letterSpacing: 0.5,
              textTransform: "uppercase",
            }}
          >
            Most Popular
          </div>

          {/* Price counter */}
          <div style={{ marginTop: 10 }}>
            <span
              style={{
                fontSize: 18,
                color: "rgba(255,255,255,0.5)",
                fontFamily: "'Inter', sans-serif",
                verticalAlign: "top",
                lineHeight: "40px",
              }}
            >
              $
            </span>
            <span
              style={{
                fontSize: 72,
                fontWeight: 900,
                color: "#ffffff",
                fontFamily: "'Inter', sans-serif",
                lineHeight: 1,
              }}
            >
              {countUpValue}
            </span>
            <span
              style={{
                fontSize: 18,
                color: "rgba(255,255,255,0.5)",
                fontFamily: "'Inter', sans-serif",
              }}
            >
              /mo
            </span>
          </div>

          {/* Subheadline / feature list */}
          {scene.subheadline && (
            <p
              style={{
                fontSize: 18,
                color: "rgba(255,255,255,0.6)",
                fontFamily: "'Inter', sans-serif",
                marginTop: 16,
                lineHeight: 1.5,
              }}
            >
              {scene.subheadline}
            </p>
          )}

          {/* CTA preview */}
          <div
            style={{
              marginTop: 30,
              padding: "14px 40px",
              background: `linear-gradient(135deg, ${brandColor}, ${accentColor})`,
              borderRadius: 12,
              display: "inline-block",
              opacity: ctaPulse,
            }}
          >
            <span
              style={{
                fontSize: 16,
                fontWeight: 700,
                color: "#ffffff",
                fontFamily: "'Inter', sans-serif",
                letterSpacing: 0.5,
              }}
            >
              Get Started →
            </span>
          </div>
        </div>
      </AbsoluteFill>

      {/* Audio */}
      {audioPath && <Audio src={audioPath} startFrom={0} />}
    </AbsoluteFill>
  );
};
