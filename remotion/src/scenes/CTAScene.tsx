/**
 * CTAScene — EXPLOSIVE Ending
 *
 * Features:
 * - Background: blurred Puppeteer recording + brand color overlay
 * - Giant headline with BOUNCE spring (damping: 5)
 * - Subheadline typewriter effect
 * - CTA button with pulsing border animation
 * - Product name in bottom corner
 * - Confetti particle effect: 20 colored squares falling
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
  staticFile,
  random,
} from "remotion";
import type { SceneProps } from "../types";

// Generate deterministic confetti particles
const CONFETTI_COUNT = 20;
const confettiParticles = Array.from({ length: CONFETTI_COUNT }, (_, i) => ({
  id: i,
  x: random(`confetti-x-${i}`) * 100,       // 0-100%
  speed: 0.3 + random(`confetti-s-${i}`) * 0.7,  // 0.3-1.0
  delay: Math.floor(random(`confetti-d-${i}`) * 30), // 0-30 frames
  size: 6 + Math.floor(random(`confetti-sz-${i}`) * 10), // 6-16px
  rotation: random(`confetti-r-${i}`) * 360,
  hue: Math.floor(random(`confetti-h-${i}`) * 360),
}));

export const CTAScene: React.FC<SceneProps> = ({
  scene,
  videoPath,
  audioPath,
  brandColor,
  accentColor,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Giant headline — very bouncy spring (low damping)
  const headlineScale = spring({
    frame,
    fps,
    config: { damping: 5, stiffness: 180 },
    from: 0.2,
    to: 1.0,
  });
  const headlineOpacity = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Subheadline typewriter
  const subText = scene.subheadline || "";
  const subTextLength = Math.max(1, subText.length);
  const typeProgress = interpolate(
    frame,
    [25, 25 + subTextLength * 1.5],
    [0, subTextLength],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const visibleSub = subText.slice(0, Math.floor(typeProgress));

  // CTA button — pulsing outline
  const outlineSize = interpolate(frame % 45, [0, 22, 45], [0, 12, 0]);
  const outlineOpacity = interpolate(frame % 45, [0, 15, 45], [0.8, 0.3, 0.8]);

  // CTA button entrance
  const ctaScale = spring({
    frame: frame - 40,
    fps,
    config: { damping: 10, stiffness: 200 },
    from: 0,
    to: 1,
  });

  // Product name fade in
  const brandOpacity = interpolate(frame, [50, 65], [0, 0.6], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0a0a" }}>
      {/* Background: blurred video + brand overlay */}
      {videoPath && (
        <AbsoluteFill style={{ filter: "blur(4px)", transform: "scale(1.05)" }}>
          <OffthreadVideo
            src={videoPath}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>
      )}

      {/* Brand color overlay */}
      <AbsoluteFill style={{ backgroundColor: `${brandColor}4D` }} />

      {/* Dark gradient center spotlight */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at center, transparent 20%, rgba(0,0,0,0.7) 100%)`,
        }}
      />

      {/* Confetti particles */}
      {confettiParticles.map((p) => {
        const particleFrame = Math.max(0, frame - p.delay);
        const fallProgress = interpolate(
          particleFrame,
          [0, durationInFrames * p.speed],
          [-10, 110],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
        );
        const particleOpacity = interpolate(
          fallProgress,
          [0, 20, 80, 110],
          [0, 1, 1, 0],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
        );
        const wobble = Math.sin(particleFrame * 0.15) * 15;
        const spin = particleFrame * 3 + p.rotation;

        return (
          <div
            key={p.id}
            style={{
              position: "absolute",
              left: `${p.x + wobble * 0.1}%`,
              top: `${fallProgress}%`,
              width: p.size,
              height: p.size,
              backgroundColor: `hsl(${p.hue}, 80%, 65%)`,
              borderRadius: p.id % 3 === 0 ? "50%" : 2,
              transform: `translateX(${wobble}px) rotate(${spin}deg)`,
              opacity: particleOpacity,
              pointerEvents: "none",
            }}
          />
        );
      })}

      {/* Content */}
      <AbsoluteFill
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 80,
          zIndex: 10,
        }}
      >
        {/* Giant bouncy headline */}
        <div
          style={{
            transform: `scale(${headlineScale})`,
            opacity: headlineOpacity,
            textAlign: "center",
          }}
        >
          <h2
            style={{
              fontSize: 76,
              fontWeight: 900,
              color: "#ffffff",
              fontFamily: "'Inter', sans-serif",
              lineHeight: 1.1,
              textShadow: "0 6px 40px rgba(0,0,0,0.5)",
              letterSpacing: -1,
            }}
          >
            {scene.headline}
          </h2>
        </div>

        {/* Typewriter subheadline */}
        {subText && (
          <div style={{ marginTop: 24, textAlign: "center", minHeight: 40 }}>
            <p
              style={{
                fontSize: 24,
                color: "rgba(255,255,255,0.8)",
                fontFamily: "'Inter', sans-serif",
                fontWeight: 400,
                lineHeight: 1.5,
              }}
            >
              {visibleSub}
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
        )}

        {/* CTA button with pulsing outline */}
        <div
          style={{
            marginTop: 40,
            transform: `scale(${Math.max(0, ctaScale)})`,
            position: "relative",
          }}
        >
          {/* Pulsing outline ring */}
          <div
            style={{
              position: "absolute",
              inset: -outlineSize,
              borderRadius: 16 + outlineSize,
              border: `2px solid ${brandColor}`,
              opacity: outlineOpacity,
              pointerEvents: "none",
            }}
          />

          {/* Button */}
          <div
            style={{
              padding: "18px 50px",
              background: `linear-gradient(135deg, ${brandColor}, ${accentColor})`,
              borderRadius: 14,
              boxShadow: `0 8px 30px ${brandColor}40`,
            }}
          >
            <span
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: "#ffffff",
                fontFamily: "'Inter', sans-serif",
                letterSpacing: 0.5,
              }}
            >
              Get Started Now →
            </span>
          </div>
        </div>
      </AbsoluteFill>

      {/* Brand / product name — bottom corner */}
      <div
        style={{
          position: "absolute",
          bottom: 40,
          right: 60,
          opacity: brandOpacity,
          zIndex: 10,
        }}
      >
        <span
          style={{
            fontSize: 18,
            fontWeight: 600,
            color: "rgba(255,255,255,0.6)",
            fontFamily: "'Inter', sans-serif",
            letterSpacing: 1,
          }}
        >
          {scene.headline.split(" ").slice(0, 2).join(" ")}
        </span>
      </div>

      {/* Audio */}
      {audioPath && <Audio src={audioPath} startFrom={0} />}
    </AbsoluteFill>
  );
};
