/**
 * PromoVideo — Main Composition
 *
 * Sequences all scenes using <Series> with 2-frame hard-cut black transitions.
 * Includes: film grain overlay, progress bar, background music with fades,
 * animated captions, watermark for free tier, and scene type routing.
 *
 * Scene routing:
 *   hook → IntroScene (browser slide-in + letter stagger)
 *   feature (odd index) → SingleFeatureScene (browser left, text right)
 *   feature (even index) → DualBrowserScene (two staggered browsers)
 *   demo / social_proof → BrowserGridScene (2×2 grid)
 *   cta → OutroScene (ghost browsers + centered CTA)
 *   pricing → SingleFeatureScene (fallback)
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
import { IntroScene } from "./scenes/IntroScene";
import { SingleFeatureScene } from "./scenes/SingleFeatureScene";
import { DualBrowserScene } from "./scenes/DualBrowserScene";
import { BrowserGridScene } from "./scenes/BrowserGridScene";
import { OutroScene } from "./scenes/OutroScene";
import { BrandedIntro, INTRO_FRAMES } from "./components/BrandedIntro";
import { AnimatedCaptions } from "./components/AnimatedCaptions";
import { Watermark } from "./components/Watermark";
import { FilmGrain } from "./components/FilmGrain";
import { ProgressBar } from "./components/ProgressBar";

// ─── Scene Router ────────────────────────────────────────────────────────────

let featureCounter = 0;

function getSceneComponent(
  scene: StoryboardScene,
  videoPath: string | undefined,
  allVideoPaths: string[],
  audioPath: string | undefined,
  brandColor: string,
  accentColor: string,
  sceneIndex: number
): React.ReactNode {
  const props: SceneProps = {
    scene,
    videoPath,
    allVideoPaths,
    audioPath,
    brandColor,
    accentColor,
  };

  switch (scene.type) {
    case "hook":
      return <IntroScene {...props} />;
    case "feature":
    case "problem":
      // Alternate between SingleFeature and DualBrowser for visual variety
      if (sceneIndex % 2 === 1) {
        return <SingleFeatureScene {...props} />;
      }
      return <DualBrowserScene {...props} />;
    case "demo":
    case "social_proof":
      return <BrowserGridScene {...props} />;
    case "pricing":
      return <SingleFeatureScene {...props} />;
    case "cta":
      return <OutroScene {...props} />;
    default:
      return <SingleFeatureScene {...props} />;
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

// ─── Hard Cut Transition (2 frames of black) ────────────────────────────────

const HardCut: React.FC = () => {
  return <AbsoluteFill style={{ backgroundColor: "#000000" }} />;
};

// ─── Scene Wrapper with Captions ─────────────────────────────────────────────

const SceneWithCaptions: React.FC<{
  scene: StoryboardScene;
  videoPath: string | undefined;
  allVideoPaths: string[];
  audioPath: string | undefined;
  brandColor: string;
  accentColor: string;
  durationInFrames: number;
  sceneIndex: number;
}> = ({ scene, videoPath, allVideoPaths, audioPath, brandColor, accentColor, durationInFrames, sceneIndex }) => {
  return (
    <AbsoluteFill>
      {/* Scene content */}
      {getSceneComponent(scene, videoPath, allVideoPaths, audioPath, brandColor, accentColor, sceneIndex)}

      {/* Animated subtitle captions */}
      <AnimatedCaptions
        text={scene.narration}
        durationInFrames={durationInFrames}
      />
    </AbsoluteFill>
  );
};

// ─── Constants ───────────────────────────────────────────────────────────────

const HARD_CUT_FRAMES = 2; // 2 frames of black between scenes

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
          backgroundColor: "#000000",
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
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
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

        {/* Scene series with hard-cut transitions */}
        {storyboard.scenes.map((scene: StoryboardScene, index: number) => {
          const sceneFrames = Math.ceil(scene.durationSec * fps);

          // Find matching recording and voiceover
          const recording = sceneRecordings.find(
            (r) => r.sceneId === scene.id
          );
          const voiceover = voiceoverFiles.find(
            (v) => v.sceneId === scene.id
          );

          const allVideoPaths = sceneRecordings.map(r => r.videoPath);
          const isLastScene = index === storyboard.scenes.length - 1;

          return (
            <React.Fragment key={scene.id}>
              {/* Scene content with captions */}
              <Series.Sequence durationInFrames={sceneFrames}>
                <SceneWithCaptions
                  scene={scene}
                  videoPath={recording?.videoPath}
                  allVideoPaths={allVideoPaths}
                  audioPath={voiceover?.audioPath}
                  brandColor={brandColor}
                  accentColor={accentColor}
                  durationInFrames={sceneFrames}
                  sceneIndex={index}
                />
              </Series.Sequence>

              {/* Hard cut: 2 frames of pure black (not after last scene) */}
              {!isLastScene && (
                <Series.Sequence durationInFrames={HARD_CUT_FRAMES}>
                  <HardCut />
                </Series.Sequence>
              )}
            </React.Fragment>
          );
        })}
      </Series>

      {/* Film grain overlay — on top of everything */}
      <FilmGrain />

      {/* Progress bar — thin white line at bottom */}
      <ProgressBar />

      {/* Watermark — visible throughout for free tier */}
      {showWatermark && <Watermark />}
    </AbsoluteFill>
  );
};
