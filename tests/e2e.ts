/**
 * End-to-End Test — PromoGen Video Pipeline
 *
 * Tests the full flow:
 *   1. POST /api/generate with a real URL
 *   2. Poll /api/status until done
 *   3. GET /api/download for signed URL
 *   4. Verify the MP4 file is > 1MB
 *
 * Usage: npx ts-node tests/e2e.ts
 *
 * Prerequisites:
 *   - Next.js dev server running (npm run dev)
 *   - Worker running (npm run worker)
 *   - All environment variables configured
 *   - Supabase tables created
 *   - Valid auth session (set TEST_AUTH_COOKIE below)
 */

const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:3000";
const TARGET_URL = process.env.E2E_TARGET_URL || "https://supabase.com";
const POLL_INTERVAL_MS = 5000; // 5 seconds
const MAX_POLL_ATTEMPTS = 120; // 10 minutes max
const AUTH_COOKIE = process.env.E2E_AUTH_COOKIE || "";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function timestamp(): string {
  return new Date().toISOString().replace("T", " ").slice(0, 19);
}

function log(msg: string): void {
  console.log(`[${timestamp()}] ${msg}`);
}

function logError(msg: string): void {
  console.error(`[${timestamp()}] ❌ ${msg}`);
}

function logSuccess(msg: string): void {
  console.log(`[${timestamp()}] ✅ ${msg}`);
}

function logStage(msg: string): void {
  console.log(`[${timestamp()}] 🔄 ${msg}`);
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatDuration(ms: number): string {
  const secs = Math.floor(ms / 1000);
  const mins = Math.floor(secs / 60);
  const remainSecs = secs % 60;
  if (mins > 0) return `${mins}m ${remainSecs}s`;
  return `${secs}s`;
}

// ─── API Helpers ─────────────────────────────────────────────────────────────

const headers: Record<string, string> = {
  "Content-Type": "application/json",
};
if (AUTH_COOKIE) {
  headers["Cookie"] = AUTH_COOKIE;
}

async function apiPost(path: string, body: object): Promise<{ status: number; data: Record<string, unknown> }> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function apiGet(path: string): Promise<{ status: number; data: Record<string, unknown> }> {
  const res = await fetch(`${BASE_URL}${path}`, { headers });
  const data = await res.json();
  return { status: res.status, data };
}

// ─── Test Stages ─────────────────────────────────────────────────────────────

async function testGenerate(): Promise<string> {
  log("━━━ STAGE 1: Generate Video ━━━");
  log(`Sending POST /api/generate with URL: ${TARGET_URL}`);

  const { status, data } = await apiPost("/api/generate", { url: TARGET_URL });

  if (status !== 201) {
    logError(`Generate failed with status ${status}`);
    logError(`Response: ${JSON.stringify(data)}`);

    if (status === 401) {
      logError("Authentication required. Set E2E_AUTH_COOKIE environment variable.");
    }
    if (status === 402) {
      logError("No credits remaining. Add credits to your account.");
    }

    throw new Error(`Generate API returned ${status}`);
  }

  const jobId = data.jobId as string;
  logSuccess(`Job created: ${jobId}`);
  log(`Credits remaining: ${data.creditsRemaining}`);

  return jobId;
}

async function testPollStatus(jobId: string): Promise<void> {
  log("\n━━━ STAGE 2: Poll Status ━━━");

  let lastStatus = "";
  let lastProgress = -1;

  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
    const { status, data } = await apiGet(`/api/status/${jobId}`);

    if (status !== 200) {
      logError(`Status poll failed: ${status}`);
      throw new Error(`Status API returned ${status}`);
    }

    const jobStatus = data.status as string;
    const progress = data.progress as number;
    const stage = data.currentStage as string;

    // Log only on change
    if (jobStatus !== lastStatus || progress !== lastProgress) {
      logStage(
        `Status: ${jobStatus.toUpperCase()} | Progress: ${progress}% | Stage: ${stage || "—"}`
      );
      lastStatus = jobStatus;
      lastProgress = progress;
    }

    // Check terminal states
    if (jobStatus === "done") {
      logSuccess("Video generation completed!");
      return;
    }

    if (jobStatus === "failed") {
      logError(`Job failed: ${data.errorMessage}`);
      throw new Error(`Job failed: ${data.errorMessage}`);
    }

    await sleep(POLL_INTERVAL_MS);
  }

  throw new Error("Timed out waiting for job completion");
}

async function testDownload(jobId: string): Promise<void> {
  log("\n━━━ STAGE 3: Download Video ━━━");

  const { status, data } = await apiGet(`/api/download/${jobId}`);

  if (status !== 200) {
    logError(`Download API failed: ${status}`);
    logError(`Response: ${JSON.stringify(data)}`);
    throw new Error(`Download API returned ${status}`);
  }

  const downloadUrl = data.downloadUrl as string;
  log(`Download URL: ${downloadUrl.slice(0, 80)}...`);
  log(`Expires at: ${data.expiresAt}`);

  // Verify the file is accessible and > 1MB
  log("Verifying MP4 file...");

  const fileRes = await fetch(downloadUrl);

  if (!fileRes.ok) {
    logError(`MP4 file not accessible: ${fileRes.status}`);
    throw new Error(`MP4 download returned ${fileRes.status}`);
  }

  const contentLength = fileRes.headers.get("content-length");
  const sizeBytes = contentLength ? parseInt(contentLength, 10) : 0;
  const sizeMB = (sizeBytes / (1024 * 1024)).toFixed(2);

  if (sizeBytes < 1024 * 1024) {
    logError(`MP4 file too small: ${sizeMB} MB (expected > 1MB)`);
    throw new Error("MP4 file is smaller than 1MB");
  }

  logSuccess(`MP4 file verified: ${sizeMB} MB`);
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function runE2E(): Promise<void> {
  console.log("\n╔════════════════════════════════════════════════╗");
  console.log("║   PromoGen E2E Test — Full Pipeline            ║");
  console.log("╚════════════════════════════════════════════════╝\n");

  const startTime = Date.now();

  try {
    // Verify server is reachable
    log("Checking server connectivity...");
    try {
      await fetch(`${BASE_URL}`);
      logSuccess(`Server reachable at ${BASE_URL}`);
    } catch {
      logError(`Cannot reach server at ${BASE_URL}`);
      logError("Make sure the Next.js dev server is running (npm run dev)");
      process.exit(1);
    }

    // Run test stages
    const jobId = await testGenerate();
    await testPollStatus(jobId);
    await testDownload(jobId);

    // Summary
    const elapsed = Date.now() - startTime;
    console.log("\n╔════════════════════════════════════════════════╗");
    console.log("║   ✅ ALL TESTS PASSED                          ║");
    console.log(`║   Total time: ${formatDuration(elapsed).padEnd(33)}║`);
    console.log("╚════════════════════════════════════════════════╝\n");
  } catch (error) {
    const elapsed = Date.now() - startTime;
    console.log("\n╔════════════════════════════════════════════════╗");
    console.log("║   ❌ TEST FAILED                               ║");
    console.log(`║   After: ${formatDuration(elapsed).padEnd(38)}║`);
    console.log("╚════════════════════════════════════════════════╝");
    console.error("\n", error);
    process.exit(1);
  }
}

runE2E();
