/**
 * Remotion Root
 *
 * Registers the "PromoVideo" composition at 1920×1080, 30fps.
 * Uses 2-frame hard-cut transitions between scenes.
 */

import React from "react";
import { Composition } from "remotion";
import { PromoVideo } from "./PromoVideo";
import type { PromoVideoProps, StoryboardScene } from "./types";

const FPS = 30;
const HARD_CUT_FRAMES = 2; // 2 frames of black between scenes
const INTRO_FRAMES = 15; // 0.5 second branded intro

// Default storyboard for Remotion Studio preview
// Matches the 5-scene structure: Intro → Feature × 4 → Outro
const defaultProps: PromoVideoProps = {
  storyboard: {
    productName: "PromoGen Preview",
    tagline: "AI-Powered Video Generation",
    brandColor: "#6366F1",
    accentColor: "#EC4899",
    totalDurationSec: 48,
    backgroundMusic: "cinematic",
    isPaidUser: false,
    scenes: [
      {
        id: 1,
        type: "hook",
        durationSec: 8,
        narration: "Welcome to PromoGen. Create stunning videos instantly.",
        headline: "PROMOGEN",
        subheadline: "AI-Powered Video Generation",
        visualCue: "promogen.io",
        animationStyle: "fade_up",
        puppeteerTask: "Navigate to homepage, wait 2 seconds",
        highlightSelector: null,
      },
      {
        id: 2,
        type: "feature",
        durationSec: 10,
        narration: "Paste any URL. Get a professional video in minutes.",
        headline: "ONE URL",
        subheadline: "No editing. No templates. Just paste and go.",
        visualCue: "promogen.io/features",
        animationStyle: "slide_in_left",
        puppeteerTask: "Scroll to features section",
        highlightSelector: null,
      },
      {
        id: 3,
        type: "feature",
        durationSec: 12,
        narration: "AI extracts your brand, content, and visuals automatically.",
        headline: "SMART AI",
        subheadline: "Deep content extraction powered by Gemini",
        visualCue: "promogen.io/ai",
        animationStyle: "zoom_in",
        puppeteerTask: "Scroll down 500px",
        highlightSelector: null,
      },
      {
        id: 4,
        type: "demo",
        durationSec: 12,
        narration: "Watch the magic happen in real time. Fully automated.",
        headline: "SEE IT LIVE",
        subheadline: "Real-time rendering with Remotion",
        visualCue: "promogen.io/demo",
        animationStyle: "slide_in_right",
        puppeteerTask: "Scroll to demo video",
        highlightSelector: null,
      },
      {
        id: 5,
        type: "cta",
        durationSec: 6,
        narration: "Start creating for free. No credit card needed.",
        headline: "promogen.io",
        subheadline: "Get Started Free →",
        visualCue: "promogen.io",
        animationStyle: "bounce",
        puppeteerTask: "Scroll to bottom CTA",
        highlightSelector: null,
      },
    ],
  },
  sceneRecordings: [],
  voiceoverFiles: [],
};

/**
 * Calculate total composition frames from the storyboard.
 * Uses 2-frame hard cuts between scenes (not wipe transitions).
 */
function calculateTotalFrames(props: PromoVideoProps): number {
  if (!props.storyboard) return FPS * 10; // fallback: 10 seconds

  const sceneFrames = props.storyboard.scenes.reduce(
    (sum: number, scene: StoryboardScene) => sum + Math.ceil(scene.durationSec * FPS),
    0
  );

  // Add hard cut frames between scenes (not after the last one)
  const cutCount = Math.max(0, props.storyboard.scenes.length - 1);
  const totalCutFrames = cutCount * HARD_CUT_FRAMES;

  // Add intro + scene frames + cuts
  return INTRO_FRAMES + sceneFrames + totalCutFrames;
}

export const Root: React.FC = () => {
  const totalFrames = calculateTotalFrames(defaultProps);

  return (
    <>
      <Composition
        id="PromoVideo"
        component={PromoVideo as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={totalFrames}
        fps={FPS}
        width={1920}
        height={1080}
        defaultProps={defaultProps as unknown as Record<string, unknown>}
      />
    </>
  );
};
