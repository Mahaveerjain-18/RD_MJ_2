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

  // Kinetic typography for headline
  const words = scene.headline.split(" ");
  const headlineScale = spring({
    frame: frame - 5,
    fps,
    config: { damping: 14, stiffness: 250, mass: 0.8 },
    from: 0.5,
    to: 1.0,
  });

  // 3D Grid Entrance Animation
  const gridRotateY = interpolate(frame, [0, durationInFrames], [-25, -15], { extrapolateRight: "clamp" });
  const gridRotateX = interpolate(frame, [0, durationInFrames], [15, 5], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {/* Background ambient glow */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 70% 50%, ${brandColor}40 0%, transparent 60%)`,
        }}
      />

      {/* 3D Grid Collage (The "Multiple Images" effect) */}
      <AbsoluteFill
        style={{
          perspective: 1500,
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          paddingRight: 100,
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 20,
            width: 1200,
            height: 800,
            transform: `rotateY(${gridRotateY}deg) rotateX(${gridRotateX}deg) translateZ(-200px)`,
            transformStyle: "preserve-3d",
          }}
        >
          {[0, 1, 2, 3].map((i) => {
            // Staggered fly-in for each grid item
            const itemZ = spring({
              frame: frame - i * 5,
              fps,
              config: { damping: 12, stiffness: 150 },
              from: 2000,
              to: 0,
            });
            const itemOpacity = interpolate(frame - i * 5, [0, 10], [0, 1], { extrapolateRight: "clamp", extrapolateLeft: "clamp" });

            return (
              <div
                key={i}
                style={{
                  width: "100%",
                  height: "100%",
                  backgroundColor: "#111",
                  borderRadius: 16,
                  overflow: "hidden",
                  transform: `translateZ(${itemZ}px)`,
                  opacity: itemOpacity,
                  boxShadow: "0 20px 50px rgba(0,0,0,0.8)",
                  border: `2px solid rgba(255,255,255,0.1)`,
                }}
              >
                {videoPath ? (
                  <OffthreadVideo
                    src={videoPath}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      transform: `scale(${1 + i * 0.1})`, // slight scale variation per item
                    }}
                  />
                ) : (
                  <div style={{ width: "100%", height: "100%", background: "#222" }} />
                )}
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

      {/* Dark overlay to ensure text is readable on the left side */}
      <AbsoluteFill
        style={{
          background: "linear-gradient(90deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.8) 40%, transparent 100%)",
        }}
      />

      {/* Voiceover */}
      {audioPath && <Audio src={audioPath} startFrom={0} />}

      {/* Kinetic Typography Left Column */}
      <AbsoluteFill
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 100px",
          width: "50%",
        }}
      >
        <div style={{ transform: `scale(${headlineScale})`, transformOrigin: "left center" }}>
          {words.map((word, i) => {
            const yOffset = spring({
              frame: frame - i * 3,
              fps,
              config: { damping: 14, stiffness: 200 },
              from: 150,
              to: 0,
            });

            return (
              <div key={i} style={{ overflow: "hidden", paddingBottom: 10, display: "inline-block", marginRight: 20 }}>
                <span
                  style={{
                    fontSize: 90,
                    fontWeight: 900,
                    color: "#ffffff",
                    fontFamily: "'Inter', 'SF Pro Display', sans-serif",
                    display: "inline-block",
                    transform: `translateY(${yOffset}%)`,
                    letterSpacing: -2,
                    lineHeight: 1,
                  }}
                >
                  {word}
                </span>
              </div>
            );
          })}
        </div>

        {scene.subheadline && (
          <div style={{ overflow: "hidden", marginTop: 30 }}>
            <p
              style={{
                fontSize: 32,
                color: brandColor,
                fontFamily: "'Inter', sans-serif",
                fontWeight: 600,
                transform: `translateY(${spring({ frame: frame - 15, fps, config: { damping: 14 }, from: 100, to: 0 })}%)`,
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
