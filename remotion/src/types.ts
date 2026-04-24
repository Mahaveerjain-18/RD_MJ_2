/**
 * Remotion Video Types
 *
 * Re-exports storyboard types and defines Remotion-specific
 * prop interfaces for the video composition pipeline.
 */

import type {
  Storyboard,
  StoryboardScene,
  SceneType,
  AnimationStyle,
  MusicStyle,
} from "../../src/types/storyboard";

// Re-export for scene components
export type { Storyboard, StoryboardScene, SceneType, AnimationStyle, MusicStyle };

// ─── Remotion-Specific Types ─────────────────────────────────────────────────

export interface SceneRecordingProp {
  sceneId: number;
  videoPath: string;
  durationSec: number;
}

export interface VoiceoverProp {
  sceneId: number;
  audioPath: string;
  durationMs: number;
}

export interface PromoVideoProps {
  storyboard: Storyboard | null;
  sceneRecordings: SceneRecordingProp[];
  voiceoverFiles: VoiceoverProp[];
}

/** Props passed to every scene component */
export interface SceneProps {
  scene: StoryboardScene;
  videoPath?: string;
  allVideoPaths?: string[]; // Used for multi-browser scenes (grid, dual)
  audioPath?: string;
  brandColor: string;
  accentColor: string;
}
