/**
 * Remotion Root
 *
 * Registers the "PromoVideo" composition at 1920×1080, 30fps.
 * Calculates total frames from storyboard.totalDurationSec + transitions.
 */

import React from "react";
import { Composition } from "remotion";
import { PromoVideo } from "./PromoVideo";
import type { PromoVideoProps, StoryboardScene } from "./types";

const FPS = 30;
const TRANSITION_FRAMES = 15;
const INTRO_FRAMES = 15; // 0.5 second branded intro

// Default storyboard for Remotion Studio preview
const defaultProps: PromoVideoProps = {
  storyboard: {
    productName: "PromoGen Preview",
    tagline: "AI-Powered Video Generation",
    brandColor: "#6366F1",
    accentColor: "#EC4899",
    totalDurationSec: 10,
    backgroundMusic: "cinematic",
    isPaidUser: false,
    scenes: [
      {
        id: 1,
        type: "hook",
        durationSec: 4,
        narration: "Welcome to the future of video creation.",
        headline: "Create Stunning Videos",
        subheadline: "Powered by artificial intelligence",
        visualCue: "Show landing page hero section",
        animationStyle: "fade_up",
        puppeteerTask: "Navigate to homepage, wait 2 seconds",
        highlightSelector: null,
      },
      {
        id: 2,
        type: "feature",
        durationSec: 3,
        narration: "Just paste a URL and get a video.",
        headline: "One URL. One Video.",
        subheadline: "No editing required",
        visualCue: "Show URL input",
        animationStyle: "slide_in_left",
        puppeteerTask: "Scroll to features section",
        highlightSelector: null,
      },
      {
        id: 3,
        type: "cta",
        durationSec: 3,
        narration: "Try it now for free.",
        headline: "Start Creating Today",
        subheadline: "Three free videos, no credit card needed",
        visualCue: "Show CTA button",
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
 * Includes 15-frame transitions between each scene.
 */
function calculateTotalFrames(props: PromoVideoProps): number {
  if (!props.storyboard) return FPS * 10; // fallback: 10 seconds

  const sceneFrames = props.storyboard.scenes.reduce(
    (sum: number, scene: StoryboardScene) => sum + Math.ceil(scene.durationSec * FPS),
    0
  );

  // Add transition frames between scenes (not after the last one)
  const transitionCount = Math.max(0, props.storyboard.scenes.length - 1);
  const totalTransitionFrames = transitionCount * TRANSITION_FRAMES;

  // Add intro + transitions
  return INTRO_FRAMES + sceneFrames + totalTransitionFrames;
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
