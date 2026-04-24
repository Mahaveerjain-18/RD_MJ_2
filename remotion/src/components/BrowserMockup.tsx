import React from "react";
import { Img, OffthreadVideo } from "remotion";

interface BrowserMockupProps {
  /** Path to a video file (.webm) from Puppeteer recording */
  videoSrc?: string;
  /** Path to a static screenshot image */
  imageSrc?: string;
  width: number;
  height: number;
  tiltX?: number;
  tiltY?: number;
  tiltZ?: number;
  style?: React.CSSProperties;
  /** Ken Burns vertical scroll offset in px */
  scrollOffset?: number;
  /** URL text to display in the address bar */
  urlText?: string;
}

export const BrowserMockup: React.FC<BrowserMockupProps> = ({
  videoSrc,
  imageSrc,
  width,
  height,
  tiltX = 0,
  tiltY = 0,
  tiltZ = 0,
  style = {},
  scrollOffset = 0,
  urlText = "example.com",
}) => {
  const titleBarHeight = 32;
  const screenHeight = height - titleBarHeight;

  return (
    <div
      style={{
        width,
        height,
        perspective: 1200,
        ...style,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          transform: `rotateX(${tiltX}deg) rotateY(${tiltY}deg) rotateZ(${tiltZ}deg)`,
          transformStyle: "preserve-3d",
          borderRadius: 8,
          overflow: "hidden",
          boxShadow:
            "0 40px 80px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.08)",
        }}
      >
        {/* Title bar */}
        <div
          style={{
            height: titleBarHeight,
            background: "#1c1c1c",
            borderRadius: "8px 8px 0 0",
            padding: "0 12px",
            display: "flex",
            alignItems: "center",
            position: "relative",
          }}
        >
          {/* Traffic light dots */}
          <div style={{ display: "flex", gap: 8 }}>
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: "50%",
                background: "#FF5F57",
              }}
            />
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: "50%",
                background: "#FEBC2E",
              }}
            />
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: "50%",
                background: "#28C840",
              }}
            />
          </div>

          {/* URL bar */}
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              transform: "translate(-50%, -50%)",
              width: "40%",
              height: 18,
              background: "#2c2c2c",
              borderRadius: 4,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span
              style={{
                color: "rgba(255,255,255,0.4)",
                fontSize: 10,
                fontFamily: "'Inter', sans-serif",
                fontWeight: 400,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                maxWidth: "90%",
              }}
            >
              {urlText}
            </span>
          </div>
        </div>

        {/* Screen area */}
        <div
          style={{
            width,
            height: screenHeight,
            overflow: "hidden",
            background: "#111",
          }}
        >
          {videoSrc ? (
            <OffthreadVideo
              src={videoSrc}
              style={{
                width: "100%",
                height: "120%",
                objectFit: "cover",
                objectPosition: "top",
                transform: `translateY(${scrollOffset}px)`,
              }}
            />
          ) : imageSrc ? (
            <Img
              src={imageSrc}
              style={{
                width: "100%",
                height: "120%",
                objectFit: "cover",
                objectPosition: "top",
                transform: `translateY(${scrollOffset}px)`,
              }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                background:
                  "linear-gradient(135deg, #1a1a1a 0%, #222 50%, #1a1a1a 100%)",
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};
