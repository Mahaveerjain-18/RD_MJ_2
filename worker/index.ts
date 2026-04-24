/**
 * Worker Server — Main Entry Point
 *
 * The heart of PromoGen. Connects to Redis/BullMQ, listens for
 * video generation jobs, and runs the full pipeline:
 *
 *   Scrape → Storyboard → Record → Voiceover → Render → Upload
 *
 * Runs as a separate Node.js process deployed to Railway.
 * Processes ONE job at a time (concurrency: 1) with a 30-minute timeout.
 */

import { Worker, Job, Queue } from "bullmq";
import IORedis from "ioredis";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { startHealthServer } from "./health";

import { scrapeWebsite } from "./pipeline/scrape";
import { generateStoryboard } from "./pipeline/generateStoryboard";
import { recordAllScenes } from "./pipeline/recordScenes";
import { generateAllVoiceovers } from "./pipeline/generateVoiceover";
import { renderPromoVideo } from "./pipeline/renderVideo";
import { uploadVideo } from "./pipeline/upload";

dotenv.config({ path: ".env.local" });

// ─── Redis Connection ────────────────────────────────────────────────────────

const connection = new IORedis(process.env.UPSTASH_REDIS_URL!, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  tls: {
    rejectUnauthorized: false,
  },
});

connection.on("connect", () => console.log("✅ Redis connected"));
connection.on("error", (err) => console.error("❌ Redis error:", err.message));

// ─── Types ───────────────────────────────────────────────────────────────────

interface JobData {
  jobId: string;
  targetUrl: string;
}

// ─── Supabase Job Status Helper ──────────────────────────────────────────────

/**
 * Update job status in Supabase via REST API.
 * Uses the service role key to bypass RLS.
 */
async function updateJobStatus(
  jobId: string,
  status: string,
  progress: number,
  currentStage: string,
  extra: Record<string, unknown> = {}
): Promise<void> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/jobs?id=eq.${jobId}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
          Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY!}`,
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          status,
          progress,
          current_stage: currentStage,
          updated_at: new Date().toISOString(),
          ...extra,
        }),
      }
    );

    if (!response.ok) {
      console.error(
        `⚠️  Failed to update job ${jobId}: ${response.status} ${response.statusText}`
      );
    }
  } catch (error) {
    console.error(
      `⚠️  Error updating job ${jobId}:`,
      error instanceof Error ? error.message : String(error)
    );
  }
}

// ─── Cleanup Helper ──────────────────────────────────────────────────────────

/**
 * Remove all temporary files created during the pipeline.
 */
function cleanupTempFiles(): void {
  const tmpDir = path.join(process.cwd(), "tmp");
  try {
    if (fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      console.log("🧹 [cleanup] Temp files removed");
    }
  } catch (err) {
    console.warn(
      `⚠️  [cleanup] Failed: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}

// ─── Pipeline ────────────────────────────────────────────────────────────────

/**
 * Run the full video generation pipeline.
 *
 * Stages: scraping → scripting → recording → voiceover → rendering → uploading
 */
async function runPipeline(jobId: string, url: string): Promise<string> {
  const pipelineStart = performance.now();

  console.log(`\n${"═".repeat(60)}`);
  console.log(`🚀 PIPELINE START — Job: ${jobId}`);
  console.log(`   URL: ${url}`);
  console.log(`   Time: ${new Date().toISOString()}`);
  console.log(`${"═".repeat(60)}\n`);

  // ── STAGE 1: SCRAPING (0→15) ───────────────────────────────────────────────

  await updateJobStatus(jobId, "scraping", 5, "Analyzing your website...");
  console.log("📡 STAGE 1: Scraping website...");

  const scrapeResult = await scrapeWebsite(url);

  await updateJobStatus(jobId, "scraping", 15, "Website analyzed successfully");
  console.log(
    `✅ STAGE 1 COMPLETE — ${scrapeResult.markdown.length} chars content, ` +
    `${scrapeResult.extractedData.features.length} features extracted\n`
  );

  // ── STAGE 2: SCRIPTING (15→25) ─────────────────────────────────────────────

  await updateJobStatus(jobId, "scripting", 18, "Writing your video script with AI...");
  console.log("🧠 STAGE 2: Generating storyboard with Gemini...");

  const storyboard = await generateStoryboard(scrapeResult);

  await updateJobStatus(
    jobId,
    "scripting",
    25,
    `Script ready — ${storyboard.scenes.length} scenes`,
    { storyboard: JSON.stringify(storyboard) }
  );
  console.log(
    `✅ STAGE 2 COMPLETE — "${storyboard.productName}": ` +
    `${storyboard.scenes.length} scenes, ${storyboard.totalDurationSec}s total\n`
  );

  // ── STAGE 3: RECORDING (25→50) ─────────────────────────────────────────────

  await updateJobStatus(jobId, "recording", 25, "Starting screen recordings...");
  console.log("📹 STAGE 3: Recording scenes with Puppeteer...");

  const sceneRecordings = await recordAllScenes(
    storyboard,
    url,
    (sceneIndex, total) => {
      const recordProgress = 25 + Math.floor(((sceneIndex + 1) / total) * 25);
      updateJobStatus(
        jobId,
        "recording",
        recordProgress,
        `Recording scene ${sceneIndex + 1} of ${total}`
      );
    }
  );

  await updateJobStatus(jobId, "recording", 50, `${sceneRecordings.length} scenes recorded`);
  console.log(
    `✅ STAGE 3 COMPLETE — ${sceneRecordings.length}/${storyboard.scenes.length} scenes recorded\n`
  );

  // ── STAGE 4: VOICEOVER (50→60) ─────────────────────────────────────────────

  await updateJobStatus(jobId, "voiceover", 52, "Generating professional voiceover...");
  console.log("🎙️  STAGE 4: Generating voiceovers with Deepgram...");

  const voiceoverResult = await generateAllVoiceovers(storyboard);

  await updateJobStatus(jobId, "voiceover", 60, "Voiceover complete");
  console.log(
    `✅ STAGE 4 COMPLETE — ${voiceoverResult.voiceoverFiles.length} audio files, ` +
    `synced duration: ${voiceoverResult.updatedStoryboard.totalDurationSec}s\n`
  );

  // ── STAGE 5: RENDERING (60→95) ─────────────────────────────────────────────

  await updateJobStatus(jobId, "rendering", 62, "Compositing your video...");
  console.log("🎬 STAGE 5: Rendering with Remotion + FFmpeg...");

  const videoPath = await renderPromoVideo(
    voiceoverResult.updatedStoryboard,
    sceneRecordings,
    voiceoverResult.voiceoverFiles,
    jobId,
    async (id, progress, stage) => {
      await updateJobStatus(id, "rendering", progress, stage);
    }
  );

  await updateJobStatus(jobId, "rendering", 95, "Video rendered");
  console.log(`✅ STAGE 5 COMPLETE — ${videoPath}\n`);

  // ── STAGE 6: UPLOADING (95→100) ────────────────────────────────────────────

  await updateJobStatus(jobId, "uploading", 97, "Uploading your video...");
  console.log("☁️  STAGE 6: Uploading to Supabase Storage...");

  const videoUrl = await uploadVideo(videoPath, jobId);

  await updateJobStatus(jobId, "done", 100, "Your video is ready!", {
    video_url: videoUrl,
    storyboard: JSON.stringify(voiceoverResult.updatedStoryboard),
  });

  const totalElapsed = ((performance.now() - pipelineStart) / 1000).toFixed(1);

  console.log(`\n${"═".repeat(60)}`);
  console.log(`🎉 PIPELINE COMPLETE — Job: ${jobId}`);
  console.log(`   Video URL: ${videoUrl}`);
  console.log(`   Total time: ${totalElapsed}s`);
  console.log(`${"═".repeat(60)}\n`);

  return videoUrl;
}

// ─── BullMQ Worker ───────────────────────────────────────────────────────────

const worker = new Worker<JobData>(
  "video-generation",
  async (job: Job<JobData>) => {
    const { jobId, targetUrl } = job.data;

    try {
      const videoUrl = await runPipeline(jobId, targetUrl);
      return { videoUrl };
    } catch (error) {
      console.error(`\n❌ PIPELINE FAILED — Job: ${jobId}`);
      console.error(
        `   Error: ${error instanceof Error ? error.message : String(error)}`
      );

      // Update job as failed in Supabase
      await updateJobStatus(jobId, "failed", 0, "Generation failed", {
        error_message:
          error instanceof Error ? error.message : "Unknown error occurred",
      });

      throw error;
    } finally {
      // Always clean up temp files
      cleanupTempFiles();
    }
  },
  {
    connection,
    concurrency: 1, // Process ONE job at a time
    lockDuration: 1800000, // 30-minute lock (matches timeout)
    limiter: {
      max: 3,
      duration: 60000, // Max 3 jobs per minute
    },
  }
);

// ─── Worker Events ───────────────────────────────────────────────────────────

worker.on("completed", (job) => {
  console.log(`✅ Worker: Job ${job.id} completed successfully`);
});

worker.on("failed", (job, err) => {
  console.error(`❌ Worker: Job ${job?.id} failed — ${err.message}`);
});

worker.on("error", (err) => {
  console.error("❌ Worker error:", err.message);
});

worker.on("stalled", (jobId) => {
  console.warn(`⚠️  Worker: Job ${jobId} stalled — will be retried`);
});

// ─── Health Check Server ─────────────────────────────────────────────────────

const healthQueue = new Queue("video-generation", { connection });
const healthServer = startHealthServer(healthQueue);

// ─── Graceful Shutdown ───────────────────────────────────────────────────────

async function shutdown(signal: string): Promise<void> {
  console.log(`\n🛑 Received ${signal} — shutting down gracefully...`);
  healthServer.close();
  await worker.close();
  await healthQueue.close();
  await connection.quit();
  console.log("👋 Worker shut down. Goodbye!");
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

// ─── Startup ─────────────────────────────────────────────────────────────────

console.log(`\n${"─".repeat(60)}`);
console.log("🎬 PromoGen Worker v1.0");
console.log("   Queue: video-generation");
console.log("   Concurrency: 1");
console.log("   Job timeout: 30 minutes");
console.log(`   Started: ${new Date().toISOString()}`);
console.log(`${"─".repeat(60)}`);
console.log("⏳ Waiting for jobs...\n");
