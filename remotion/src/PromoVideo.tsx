/**
 * PromoVideo — Main Composition
 *
 * Sequences all scenes using <Series> with 15-frame transitions.
 * Includes: branded intro, background music with fades, animated captions,
 * watermark for free tier, and scene type routing.
 */

import React from "react";
import {
  AbsoluteFill,
  Series,
  useCurrentFrame,
  useVideoConfig,
  Audio,
  staticFile,
  interpolate,
} from "remotion";
import type {
  PromoVideoProps,
  Storyboard,
  StoryboardScene,
  SceneProps,
} from "./types";
import { HookScene } from "./scenes/HookScene";
import { FeatureScene } from "./scenes/FeatureScene";
import { DemoScene } from "./scenes/DemoScene";
import { PricingScene } from "./scenes/PricingScene";
import { CTAScene } from "./scenes/CTAScene";
import { Transition } from "./transitions/Transition";
import { BrandedIntro, INTRO_FRAMES } from "./components/BrandedIntro";
import { AnimatedCaptions } from "./components/AnimatedCaptions";
import { Watermark } from "./components/Watermark";

// ─── Scene Router ────────────────────────────────────────────────────────────

function getSceneComponent(
  scene: StoryboardScene,
  videoPath: string | undefined,
  audioPath: string | undefined,
  brandColor: string,
  accentColor: string
): React.ReactNode {
  const props: SceneProps = {
    scene,
    videoPath,
    audioPath,
    brandColor,
    accentColor,
  };

  switch (scene.type) {
    case "hook":
      return <HookScene {...props} />;
    case "feature":
      return <FeatureScene {...props} />;
    case "demo":
      return <DemoScene {...props} />;
    case "social_proof":
      return <FeatureScene {...props} />;
    case "problem":
      return <FeatureScene {...props} />;
    case "pricing":
      return <PricingScene {...props} />;
    case "cta":
      return <CTAScene {...props} />;
    default:
      return <FeatureScene {...props} />;
  }
}

// ─── Music Path Helper ───────────────────────────────────────────────────────

function getMusicPath(storyboard: Storyboard): string | null {
  const musicMap: Record<string, string> = {
    upbeat: "music/upbeat.mp3",
    cinematic: "music/cinematic.mp3",
    minimal: "music/minimal.mp3",
    energetic: "music/energetic.mp3",
  };

  return musicMap[storyboard.backgroundMusic] || null;
}

// ─── Background Music with Fades ─────────────────────────────────────────────

const FADE_FRAMES = 30; // 1 second fade in/out at 30fps

const BackgroundMusic: React.FC<{
  musicPath: string;
  totalDurationInFrames: number;
}> = ({ musicPath, totalDurationInFrames }) => {
  const frame = useCurrentFrame();

  // Volume with fade in and fade out
  const volume = interpolate(
    frame,
    [0, FADE_FRAMES, totalDurationInFrames - FADE_FRAMES, totalDurationInFrames],
    [0, 0.15, 0.15, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return <Audio src={staticFile(musicPath)} volume={volume} startFrom={0} />;
};

// ─── Scene Wrapper with Captions ─────────────────────────────────────────────

const SceneWithCaptions: React.FC<{
  scene: StoryboardScene;
  videoPath: string | undefined;
  audioPath: string | undefined;
  brandColor: string;
  accentColor: string;
  durationInFrames: number;
}> = ({ scene, videoPath, audioPath, brandColor, accentColor, durationInFrames }) => {
  return (
    <AbsoluteFill>
      {/* Scene content */}
      {getSceneComponent(scene, videoPath, audioPath, brandColor, accentColor)}

      {/* Animated subtitle captions */}
      <AnimatedCaptions
        text={scene.narration}
        durationInFrames={durationInFrames}
      />
    </AbsoluteFill>
  );
};

// ─── Constants ───────────────────────────────────────────────────────────────

const TRANSITION_FRAMES = 15; // 0.5 seconds at 30fps

// ─── Main Composition ────────────────────────────────────────────────────────

export const PromoVideo: React.FC<PromoVideoProps> = ({
  storyboard,
  sceneRecordings,
  voiceoverFiles,
}) => {
  const { fps, durationInFrames } = useVideoConfig();

  if (!storyboard) {
    return (
      <AbsoluteFill
        style={{
          backgroundColor: "#0a0a0a",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <p
          style={{
            color: "#fff",
            fontSize: 48,
            fontFamily: "'Inter', sans-serif",
            fontWeight: 300,
          }}
        >
          Loading storyboard...
        </p>
      </AbsoluteFill>
    );
  }

  const brandColor = storyboard.brandColor || "#6366F1";
  const accentColor = storyboard.accentColor || "#EC4899";
  const musicPath = getMusicPath(storyboard);
  const showWatermark = !storyboard.isPaidUser;

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0a0a" }}>
      {/* Background music with fade in/out */}
      {musicPath && (
        <BackgroundMusic
          musicPath={musicPath}
          totalDurationInFrames={durationInFrames}
        />
      )}

      {/* Main content series */}
      <Series>
        {/* Branded intro (0.5 seconds) */}
        <Series.Sequence durationInFrames={INTRO_FRAMES}>
          <BrandedIntro />
        </Series.Sequence>

        {/* Scene series with transitions */}
        {storyboard.scenes.map((scene: StoryboardScene, index: number) => {
          const sceneFrames = Math.ceil(scene.durationSec * fps);

          // Find matching recording and voiceover
          const recording = sceneRecordings.find(
            (r) => r.sceneId === scene.id
          );
          const voiceover = voiceoverFiles.find(
            (v) => v.sceneId === scene.id
          );

          const isLastScene = index === storyboard.scenes.length - 1;

          return (
            <React.Fragment key={scene.id}>
              {/* Scene content with captions */}
              <Series.Sequence durationInFrames={sceneFrames}>
                <SceneWithCaptions
                  scene={scene}
                  videoPath={recording?.videoPath}
                  audioPath={voiceover?.audioPath}
                  brandColor={brandColor}
                  accentColor={accentColor}
                  durationInFrames={sceneFrames}
                />
              </Series.Sequence>

              {/* Transition (not after last scene) */}
              {!isLastScene && (
                <Series.Sequence durationInFrames={TRANSITION_FRAMES}>
                  <Transition brandColor={brandColor} />
                </Series.Sequence>
              )}
            </React.Fragment>
          );
        })}
      </Series>

      {/* Watermark — visible throughout for free tier */}
      {showWatermark && <Watermark />}
    </AbsoluteFill>
  );
};
