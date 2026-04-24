/**
 * Pipeline Step 5: Render Video
 *
 * Uses Remotion's Node.js API to composite all scene recordings,
 * voiceovers, and animated overlays into the final 1080p MP4.
 *
 * After Remotion render, runs FFmpeg post-processing:
 *   - Audio/video fade-in and fade-out (0.5s each)
 *   - Audio level normalization
 *   - High-quality re-encode (CRF 18, slow preset)
 */

import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { Storyboard } from "../../src/types/storyboard";
import { SceneRecording } from "./recordScenes";
import { VoiceoverFile } from "./generateVoiceover";
import Ffmpeg from "fluent-ffmpeg";
import path from "path";
import fs from "fs";
import express from "express";
import { Server } from "http";

// ─── Types ───────────────────────────────────────────────────────────────────

interface RenderProgressCallback {
  (jobId: string, progress: number, stage: string): Promise<void>;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const TRANSITION_FRAMES = 15;
const FPS = 30;
const INTRO_FRAMES = 15; // Branded intro

// ─── Helpers ─────────────────────────────────────────────────────────────────

function timer(label: string): () => void {
  const start = performance.now();
  return () => {
    const elapsed = ((performance.now() - start) / 1000).toFixed(2);
    console.log(`⏱  [render] ${label}: ${elapsed}s`);
  };
}

/**
 * Calculate total composition frames including intro + scene transitions.
 */
function calculateTotalFrames(storyboard: Storyboard): number {
  const sceneFrames = storyboard.scenes.reduce(
    (sum, scene) => sum + Math.ceil(scene.durationSec * FPS),
    0
  );

  const transitionCount = Math.max(0, storyboard.scenes.length - 1);
  const totalTransitionFrames = transitionCount * TRANSITION_FRAMES;

  return INTRO_FRAMES + sceneFrames + totalTransitionFrames;
}

/**
 * Serve local files via Express to avoid Remotion local file security issues.
 */
function serveLocalAssets(dir: string): Promise<{ server: Server; url: string }> {
  return new Promise((resolve, reject) => {
    const app = express();
    app.use(express.static(dir));
    const server = app.listen(0, () => {
      const address = server.address();
      if (address && typeof address !== "string") {
        resolve({ server, url: `http://localhost:${address.port}` });
      } else {
        reject(new Error("Failed to start local asset server"));
      }
    });
  });
}

/**
 * Run FFmpeg post-processing: fade in/out for audio + video, normalize audio.
 */
function postProcess(
  inputPath: string,
  outputPath: string,
  totalDurationSec: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const fadeOutStart = Math.max(0, totalDurationSec - 0.5);

    Ffmpeg(inputPath)
      // Audio filters: fade in 0.5s, fade out 0.5s, normalize levels
      .audioFilters([
        "afade=t=in:st=0:d=0.5",
        `afade=t=out:st=${fadeOutStart}:d=0.5`,
        "loudnorm=I=-16:TP=-1.5:LRA=11",
      ])
      // Video filters: fade in 0.5s, fade out 0.5s
      .videoFilters([
        "fade=t=in:st=0:d=0.5",
        `fade=t=out:st=${fadeOutStart}:d=0.5`,
      ])
      // High-quality encoding
      .videoCodec("libx264")
      .addOutputOption("-crf", "18")
      .addOutputOption("-preset", "slow")
      .addOutputOption("-movflags", "+faststart")
      .audioCodec("aac")
      .audioBitrate("192k")
      .format("mp4")
      .on("start", (cmd: string) => {
        console.log(`🎞️  [render] FFmpeg post-processing started`);
        console.log(`   Command: ${cmd.slice(0, 200)}...`);
      })
      .on("progress", (progress: { percent?: number }) => {
        if (progress.percent) {
          process.stdout.write(
            `\r   FFmpeg: ${Math.round(progress.percent)}% complete`
          );
        }
      })
      .on("end", () => {
        console.log(`\n✅ [render] Post-processing complete: ${outputPath}`);
        resolve(outputPath);
      })
      .on("error", (err: Error) => {
        console.error(`❌ [render] FFmpeg error: ${err.message}`);
        reject(
          new Error(`FFmpeg post-processing failed: ${err.message}`)
        );
      })
      .save(outputPath);
  });
}

// ─── Bundle Cache ────────────────────────────────────────────────────────────

let cachedBundlePath: string | null = null;

/**
 * Bundle the Remotion project (cached across renders within the same worker).
 */
async function getBundlePath(): Promise<string> {
  if (cachedBundlePath && fs.existsSync(cachedBundlePath)) {
    console.log("📦 [render] Using cached Remotion bundle");
    return cachedBundlePath;
  }

  const bundleTimer = timer("Remotion bundle");
  console.log("📦 [render] Bundling Remotion project...");

  cachedBundlePath = await bundle({
    entryPoint: path.resolve(process.cwd(), "remotion", "src", "index.ts"),
    webpackOverride: (config) => config,
  });

  bundleTimer();
  return cachedBundlePath;
}

// ─── Main Function ───────────────────────────────────────────────────────────

/**
 * Render the final promo video using Remotion + FFmpeg post-processing.
 *
 * @param storyboard — The audio-synced storyboard (durations match voiceover)
 * @param sceneRecordings — Recorded scene MP4 files
 * @param voiceoverFiles — Generated voiceover MP3 files
 * @param jobId — Job ID for progress tracking
 * @param onProgress — Optional callback to report progress to Supabase
 * @returns Path to the final processed MP4 file
 */
export async function renderPromoVideo(
  storyboard: Storyboard,
  sceneRecordings: SceneRecording[],
  voiceoverFiles: VoiceoverFile[],
  jobId: string,
  onProgress?: RenderProgressCallback
): Promise<string> {
  const totalTimer = timer("Total video render pipeline");

  const outputDir = path.join(process.cwd(), "tmp", "output");
  const rawOutputPath = path.join(outputDir, `${jobId}_raw.mp4`);
  const finalOutputPath = path.join(outputDir, `${jobId}_final.mp4`);
  fs.mkdirSync(outputDir, { recursive: true });

  console.log(
    `\n🎬 [render] Starting render for "${storyboard.productName}" — ` +
    `${storyboard.scenes.length} scenes, ${storyboard.totalDurationSec}s total`
  );

  // ── Step 1: Bundle Remotion project ────────────────────────────────────────

  const bundleLocation = await getBundlePath();

  // ── Step 2: Prepare input props ────────────────────────────────────────────

  // Serve assets locally so Remotion can fetch them over HTTP instead of file://
  const assetsDir = path.join(process.cwd(), "tmp", "assets");
  const { server: assetServer, url: assetServerUrl } = await serveLocalAssets(assetsDir);
  console.log(`🌐 [render] Local asset server running at ${assetServerUrl}`);

  const inputProps = {
    storyboard,
    sceneRecordings: sceneRecordings.map((r) => ({
      sceneId: r.sceneId,
      videoPath: `${assetServerUrl}/${path.basename(r.filePath)}`,
      durationSec: r.actualDurationSec,
    })),
    voiceoverFiles: voiceoverFiles.map((v) => ({
      sceneId: v.sceneId,
      audioPath: `${assetServerUrl}/audio/${path.basename(v.audioPath)}`,
      durationMs: v.durationMs,
    })),
  };

  // ── Step 3: Select composition ─────────────────────────────────────────────

  const compositionTimer = timer("Composition selection");
  const totalFrames = calculateTotalFrames(storyboard);

  console.log(
    `🎯 [render] Composition: ${totalFrames} frames @ ${FPS}fps = ${(totalFrames / FPS).toFixed(1)}s`
  );

  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: "PromoVideo",
    inputProps,
  });

  compositionTimer();

  // ── Step 4: Render with Remotion ───────────────────────────────────────────

  const renderTimer = timer("Remotion render");
  console.log("🎬 [render] Rendering with Remotion (this may take a few minutes)...");

  let lastProgressLog = 0;

  await renderMedia({
    composition: {
      ...composition,
      durationInFrames: totalFrames,
      fps: FPS,
      width: 1920,
      height: 1080,
    },
    serveUrl: bundleLocation,
    codec: "h264",
    outputLocation: rawOutputPath,
    inputProps,
    imageFormat: "jpeg",
    jpegQuality: 95,
    concurrency: 2,
    videoBitrate: "8M",
    chromiumOptions: {
      enableMultiProcessOnLinux: true,
      disableWebSecurity: true,
    },
    onProgress: async ({ progress }) => {
      // Rendering is 60-95% of total pipeline progress
      const renderProgress = 60 + Math.floor(progress * 35);

      // Log every 10%
      const roundedProgress = Math.floor(progress * 10) * 10;
      if (roundedProgress > lastProgressLog) {
        lastProgressLog = roundedProgress;
        console.log(`   Render progress: ${Math.round(progress * 100)}%`);
      }

      // Report to Supabase
      if (onProgress) {
        try {
          await onProgress(jobId, renderProgress, "Rendering video...");
        } catch {
          // Non-critical — don't interrupt render
        }
      }
    },
  });

  renderTimer();

  // Verify raw output
  if (!fs.existsSync(rawOutputPath)) {
    throw new Error(`Remotion render produced no output file: ${rawOutputPath}`);
  }

  const rawSize = fs.statSync(rawOutputPath).size;
  console.log(
    `📦 [render] Raw render: ${rawOutputPath} (${(rawSize / 1024 / 1024).toFixed(1)} MB)`
  );

  // ── Step 5: FFmpeg post-processing ─────────────────────────────────────────

  const ffmpegTimer = timer("FFmpeg post-processing");

  if (onProgress) {
    await onProgress(jobId, 95, "Polishing final video...");
  }

  try {
    await postProcess(rawOutputPath, finalOutputPath, storyboard.totalDurationSec);
    ffmpegTimer();

    // Clean up raw file
    fs.unlinkSync(rawOutputPath);

    const finalSize = fs.statSync(finalOutputPath).size;
    console.log(
      `✅ [render] Final video: ${finalOutputPath} (${(finalSize / 1024 / 1024).toFixed(1)} MB)`
    );
  } catch (ffmpegError) {
    // If post-processing fails, fall back to raw output
    console.warn(
      `⚠️  [render] FFmpeg post-processing failed, using raw output: ${
        ffmpegError instanceof Error ? ffmpegError.message : String(ffmpegError)
      }`
    );
    ffmpegTimer();

    // Rename raw to final
    fs.renameSync(rawOutputPath, finalOutputPath);
  }

  assetServer.close();
  totalTimer();

  console.log(`\n🎉 [render] Video render complete: ${finalOutputPath}\n`);
  return finalOutputPath;
}
