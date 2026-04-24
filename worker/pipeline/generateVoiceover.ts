/**
 * Pipeline Step 4: Generate Voiceover
 *
 * Converts each scene's narration text into a natural-sounding MP3 file
 * using Deepgram's TTS API (aura-asteria-en model).
 *
 * After generating all audio:
 *   1. Reads actual audio duration from MP3 metadata
 *   2. Updates storyboard scene durations to match real audio + buffer
 *   3. Generates a silence gap file for scene transitions
 *   4. Returns the updated storyboard and audio file map
 */

import { DeepgramClient } from "@deepgram/sdk";
import { parseFile } from "music-metadata";
import { Storyboard } from "../../src/types/storyboard";
import path from "path";
import fs from "fs";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface VoiceoverFile {
  sceneId: number;
  audioPath: string;
  durationMs: number;
}

export interface VoiceoverResult {
  /** Storyboard with durations updated to match real audio lengths */
  updatedStoryboard: Storyboard;
  /** Per-scene audio file info */
  voiceoverFiles: VoiceoverFile[];
  /** Path to the 0.3s silence MP3 for transitions */
  silenceGapPath: string;
}

// ─── Constants ───────────────────────────────────────────────────────────────

/** Extra buffer (seconds) added to each scene beyond the audio duration */
const DURATION_BUFFER_SEC = 0.5;

/** Duration of silence gap between scenes (seconds) */
const SILENCE_GAP_SEC = 0.3;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function timer(label: string): () => void {
  const start = performance.now();
  return () => {
    const elapsed = ((performance.now() - start) / 1000).toFixed(2);
    console.log(`⏱  [voiceover] ${label}: ${elapsed}s`);
  };
}

/**
 * Read the duration of an MP3 file in milliseconds using music-metadata.
 * Falls back to estimating from file size if metadata parsing fails.
 */
async function getAudioDurationMs(filePath: string): Promise<number> {
  try {
    const metadata = await parseFile(filePath, { duration: true });
    const durationSec = metadata.format.duration;
    if (durationSec && durationSec > 0) {
      return Math.round(durationSec * 1000);
    }
  } catch (err) {
    console.warn(
      `⚠️  [voiceover] Could not read metadata for ${path.basename(filePath)}: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  // Fallback: estimate from file size assuming ~128kbps MP3
  const fileSize = fs.statSync(filePath).size;
  const estimatedMs = Math.round((fileSize * 8) / 128); // 128kbps
  console.warn(
    `⚠️  [voiceover] Estimating duration from file size: ${estimatedMs}ms`
  );
  return estimatedMs;
}

/**
 * Generate a silent MP3 file of the given duration using raw PCM silence
 * encoded as minimal MP3 frames. For short gaps we create a tiny file
 * that most players/Remotion will handle as silence.
 */
function generateSilenceFile(outputPath: string, _durationSec: number): void {
  // A minimal valid MP3 file consisting of MPEG audio frame headers
  // with zero audio samples (silence). This creates a ~0.3s silent MP3.
  // Each MPEG1 Layer 3 frame at 128kbps, 44100Hz is 417 bytes and 26.12ms.
  // For 0.3 seconds we need ~12 frames.
  const frameCount = Math.ceil((_durationSec / 0.02612));

  // MPEG1 Layer 3, 128kbps, 44100Hz, stereo, no padding
  // Frame header: FF FB 90 00
  const frameHeader = Buffer.from([0xff, 0xfb, 0x90, 0x00]);
  const frameDataSize = 417 - 4; // Total frame size minus header
  const frameData = Buffer.alloc(frameDataSize, 0x00);

  const frames: Buffer[] = [];
  for (let i = 0; i < frameCount; i++) {
    frames.push(frameHeader, frameData);
  }

  fs.writeFileSync(outputPath, Buffer.concat(frames));
}

// ─── Main Function ───────────────────────────────────────────────────────────

/**
 * Generate voiceover audio for all storyboard scenes using Deepgram TTS.
 *
 * @param storyboard — The AI-generated storyboard
 * @returns Updated storyboard (with real durations) + audio file map
 */
export async function generateAllVoiceovers(
  storyboard: Storyboard
): Promise<VoiceoverResult> {
  const totalTimer = timer("Total voiceover generation");

  const audioDir = path.join(process.cwd(), "tmp", "assets", "audio");
  fs.mkdirSync(audioDir, { recursive: true });

  const deepgram = new DeepgramClient({
    apiKey: process.env.DEEPGRAM_API_KEY!,
  });

  const voiceoverFiles: VoiceoverFile[] = [];
  const updatedScenes = [...storyboard.scenes];

  console.log(
    `🎙️  [voiceover] Generating ${storyboard.scenes.length} voiceovers for "${storyboard.productName}"...`
  );

  // ── Generate voiceover for each scene ──────────────────────────────────────

  for (let i = 0; i < storyboard.scenes.length; i++) {
    const scene = storyboard.scenes[i];
    const sceneTimer = timer(`Scene ${scene.id} [${scene.type}]`);
    const outputPath = path.join(audioDir, `scene_${scene.id}.mp3`);

    try {
      console.log(
        `  🎙️  Scene ${scene.id}: "${scene.narration.slice(0, 60)}${scene.narration.length > 60 ? "..." : ""}"`
      );

      // ── Call Deepgram TTS API ─────────────────────────────────────
      const response = await deepgram.speak.v1.audio.generate({
        text: scene.narration,
        model: "aura-asteria-en"
      });

      // ── Write audio to disk ───────────────────────────────────────
      const audioBuffer = Buffer.from(await response.arrayBuffer());

      if (audioBuffer.length === 0) {
        throw new Error("Deepgram returned empty audio buffer");
      }

      fs.writeFileSync(outputPath, audioBuffer);

      // ── Read actual duration from MP3 metadata ────────────────────
      const durationMs = await getAudioDurationMs(outputPath);

      voiceoverFiles.push({
        sceneId: scene.id,
        audioPath: outputPath,
        durationMs,
      });

      // ── Update scene duration to match real audio (respecting minimum AI duration) ───
      const audioDurationSec = durationMs / 1000;
      const realDurationSec = Math.round((audioDurationSec + DURATION_BUFFER_SEC) * 10) / 10;
      
      // Use the longer of the two: the actual audio length or what the AI requested
      const finalDurationSec = Math.max(scene.durationSec, realDurationSec);

      updatedScenes[i] = {
        ...scene,
        durationSec: finalDurationSec,
      };

      console.log(
        `  ✅ Scene ${scene.id}: ${(audioBuffer.length / 1024).toFixed(1)} KB, ` +
        `${(durationMs / 1000).toFixed(2)}s audio → ${realDurationSec}s scene duration`
      );

      sceneTimer();

      // Brief delay between API calls to avoid rate limiting
      if (i < storyboard.scenes.length - 1) {
        await sleep(200);
      }
    } catch (error) {
      sceneTimer();
      console.error(
        `  ❌ Scene ${scene.id} voiceover failed: ${error instanceof Error ? error.message : String(error)}`
      );
      throw new Error(
        `Voiceover generation failed for scene ${scene.id}: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
    }
  }

  // ── Generate silence gap file ──────────────────────────────────────────────

  const silenceGapPath = path.join(audioDir, "silence_gap.mp3");
  try {
    generateSilenceFile(silenceGapPath, SILENCE_GAP_SEC);
    console.log(
      `  🔇 Silence gap generated: ${silenceGapPath} (${SILENCE_GAP_SEC}s)`
    );
  } catch (error) {
    console.warn(
      `  ⚠️ Silence gap generation failed (non-critical): ${error instanceof Error ? error.message : String(error)}`
    );
  }

  // ── Recalculate total duration ─────────────────────────────────────────────

  const totalDurationSec = updatedScenes.reduce(
    (sum, scene) => sum + scene.durationSec,
    0
  );

  const updatedStoryboard: Storyboard = {
    ...storyboard,
    scenes: updatedScenes,
    totalDurationSec: Math.round(totalDurationSec * 10) / 10,
  };

  console.log(
    `\n🎙️  [voiceover] Complete: ${voiceoverFiles.length} audio files, ` +
    `total duration: ${updatedStoryboard.totalDurationSec}s ` +
    `(was ${storyboard.totalDurationSec}s before audio sync)\n`
  );

  totalTimer();

  return {
    updatedStoryboard,
    voiceoverFiles,
    silenceGapPath,
  };
}
