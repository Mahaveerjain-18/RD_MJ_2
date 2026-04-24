/**
 * Storyboard Types
 *
 * Defines the structure of the AI-generated storyboard JSON
 * that drives the ENTIRE video production pipeline.
 *
 * This is the contract between:
 *   Gemini (generates it) → Puppeteer (records scenes) →
 *   Deepgram (narrates it) → Remotion (renders it)
 *
 * Keep in sync with: worker/pipeline/generateStoryboard.ts (Zod schema)
 */

// ─── Scene Types ─────────────────────────────────────────────────────────────

export type SceneType =
  | "hook"
  | "problem"
  | "feature"
  | "demo"
  | "social_proof"
  | "pricing"
  | "cta";

export type AnimationStyle =
  | "slide_in_left"
  | "slide_in_right"
  | "fade_up"
  | "zoom_in"
  | "typewriter"
  | "bounce";

export type MusicStyle = "upbeat" | "cinematic" | "minimal" | "energetic";

// ─── Scene ───────────────────────────────────────────────────────────────────

export interface StoryboardScene {
  /** Scene number (1-based) */
  id: number;

  /** Scene type — determines Remotion component and visual treatment */
  type: SceneType;

  /** Duration of this scene in seconds */
  durationSec: number;

  /** Voiceover narration (15-25 words, punchy, no filler) */
  narration: string;

  /** Bold headline overlay (3-6 words) */
  headline: string;

  /** Optional subheadline (8-12 words) */
  subheadline?: string;

  /** Instruction for what Puppeteer should record on screen */
  visualCue: string;

  /** Text overlay animation style */
  animationStyle: AnimationStyle;

  /**
   * Detailed Puppeteer instruction:
   * which page to navigate to, what to scroll to,
   * what to click, how long to pause
   */
  puppeteerTask: string;

  /** CSS selector to highlight during recording (or null) */
  highlightSelector: string | null;

  /** Professional URL to display in the browser address bar */
  displayUrl?: string;
}

// ─── Storyboard ──────────────────────────────────────────────────────────────

export interface Storyboard {
  /** Product / brand name */
  productName: string;

  /** Compelling one-line tagline */
  tagline: string;

  /** Primary brand color (hex) */
  brandColor: string;

  /** Complementary accent color (hex) */
  accentColor: string;

  /** Total video duration in seconds (60-90) */
  totalDurationSec: number;

  /** Background music mood */
  backgroundMusic: MusicStyle;

  /** Whether the user is on a paid plan (hides watermark) */
  isPaidUser?: boolean;

  /** Ordered list of 6-8 scenes */
  scenes: StoryboardScene[];
}
