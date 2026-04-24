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

  // Massive entry scale — quintic-out style spring
  const headlineScale = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 300, mass: 0.8 },
    from: 0.4,
    to: 1.0,
  });

  // Background heavy zoom
  const bgScale = interpolate(frame, [0, durationInFrames], [1.0, 1.25], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {/* Background: Puppeteer recording */}
      {videoPath && (
        <AbsoluteFill style={{ transform: `scale(${bgScale})` }}>
          <OffthreadVideo
            src={videoPath}
            style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.7 }}
          />
        </AbsoluteFill>
      )}

      {/* Extreme dark gradient for text contrast */}
      <AbsoluteFill
        style={{
          background: "linear-gradient(90deg, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.4) 60%, transparent 100%)",
        }}
      />

      {/* Voiceover audio */}
      {audioPath && <Audio src={audioPath} startFrom={0} />}

      {/* Content: Left aligned for Kinetic style */}
      <AbsoluteFill
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 100px",
        }}
      >
        {/* Kinetic Staggered headline */}
        <div
          style={{
            transform: `scale(${headlineScale})`,
            transformOrigin: "left center",
            display: "flex",
            flexWrap: "wrap",
            gap: "24px 16px",
            width: "60%",
          }}
        >
          {words.map((word, i) => {
            const wordDelay = i * 3;
            // Mask reveal spring
            const yOffset = spring({
              frame: frame - wordDelay,
              fps,
              config: { damping: 15, stiffness: 200 },
              from: 150,
              to: 0,
            });

            return (
              <div key={`${word}-${i}`} style={{ overflow: "hidden", paddingBottom: 10 }}>
                <span
                  style={{
                    fontSize: 110,
                    fontWeight: 900,
                    color: "#ffffff",
                    fontFamily: "'Inter', 'SF Pro Display', sans-serif",
                    display: "inline-block",
                    transform: `translateY(${yOffset}%)`,
                    textShadow: "0 10px 40px rgba(0,0,0,0.8)",
                    letterSpacing: -2,
                    lineHeight: 0.9,
                  }}
                >
                  {word}
                </span>
              </div>
            );
          })}
        </div>

        {/* Brand color accent box */}
        <div
          style={{
            width: spring({ frame: frame - 15, fps, config: { damping: 15 }, from: 0, to: 150 }),
            height: 8,
            marginTop: 40,
            backgroundColor: brandColor,
            borderRadius: 4,
            boxShadow: `0 0 20px ${brandColor}`,
          }}
        />

        {/* Subheadline snap-in */}
        {scene.subheadline && (
          <div style={{ overflow: "hidden", marginTop: 30, width: "50%" }}>
            <p
              style={{
                fontSize: 32,
                color: "rgba(255,255,255,0.8)",
                fontFamily: "'Inter', sans-serif",
                fontWeight: 500,
                lineHeight: 1.4,
                transform: `translateY(${spring({ frame: frame - 20, fps, config: { damping: 14 }, from: 100, to: 0 })}%)`,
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
