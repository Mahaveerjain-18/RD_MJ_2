/**
 * Pipeline Step 3: Record Scenes
 *
 * Records each storyboard scene as a separate MP4 file using
 * Puppeteer + puppeteer-screen-recorder. Executes puppeteerTask
 * instructions (scroll, click, hover, wait) intelligently.
 *
 * Recordings run SEQUENTIALLY to avoid browser resource conflicts.
 */

import puppeteer, { Page } from "puppeteer";
import { PuppeteerScreenRecorder } from "puppeteer-screen-recorder";
import { Storyboard, StoryboardScene } from "../../src/types/storyboard";
import path from "path";
import fs from "fs";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface SceneRecording {
  sceneId: number;
  filePath: string;
  actualDurationSec: number;
}

// ─── Recorder Config ─────────────────────────────────────────────────────────

const RECORDER_CONFIG = {
  followNewTab: false,
  fps: 30,
  quality: 100,
  videoFrame: { width: 1920, height: 1080 },
  videoCrf: 18,
  videoCodec: "libx264",
  videoPreset: "ultrafast",
  aspectRatio: "16:9" as const,
};

// ─── CSS Injection ───────────────────────────────────────────────────────────

/**
 * CSS to hide common overlays that ruin clean recordings:
 * cookie banners, chat widgets, popups, modals, intercom, etc.
 */
const CLEANUP_CSS = `
  [class*="cookie"],
  [class*="Cookie"],
  [class*="popup"],
  [class*="Popup"],
  [class*="chat-widget"],
  [class*="chatWidget"],
  [class*="chat_widget"],
  [id*="intercom"],
  [id*="hubspot"],
  [id*="crisp"],
  [id*="drift"],
  [class*="banner"],
  [class*="Banner"],
  [class*="consent"],
  [class*="Consent"],
  [class*="modal-overlay"],
  [class*="overlay"],
  [role="dialog"],
  [aria-modal="true"],
  .fc-consent-root,
  #onetrust-banner-sdk,
  .cc-window,
  .cookie-notice {
    display: none !important;
    visibility: hidden !important;
    opacity: 0 !important;
    pointer-events: none !important;
  }
`;

/**
 * Build CSS to highlight a specific element with a brand-colored ring.
 */
function buildHighlightCSS(selector: string, brandColor: string): string {
  return `
    ${selector} {
      outline: 3px solid ${brandColor} !important;
      box-shadow: 0 0 20px ${brandColor}40 !important;
      transition: all 0.3s ease !important;
    }
  `;
}

// ─── Task Parser ─────────────────────────────────────────────────────────────

/**
 * Parse and execute a puppeteerTask instruction string.
 *
 * Understands natural-language patterns like:
 *   - "navigate to https://..."
 *   - "scroll to 800px" / "scroll down 500 pixels"
 *   - "click .demo-button" / "click on the signup button"
 *   - "hover over .pricing-card" / "hover .feature-card"
 *   - "pause for 2 seconds" / "wait 3 seconds"
 *   - "scroll to bottom" / "scroll to top"
 */
async function executePuppeteerTask(
  page: Page,
  task: string,
  fallbackUrl: string
): Promise<void> {
  const instructions = task
    .split(/[,;.]/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  for (const instruction of instructions) {
    try {
      // ── Navigate ──────────────────────────────────────────────
      const navMatch = instruction.match(
        /(?:navigate|go|open|visit|load)\s+(?:to\s+)?(?:the\s+)?(https?:\/\/[^\s]+)/i
      );
      if (navMatch) {
        console.log(`    → Navigate: ${navMatch[1]}`);
        await page.goto(navMatch[1], { waitUntil: "networkidle2", timeout: 20000 });
        continue;
      }

      // ── Scroll to pixel position ──────────────────────────────
      const scrollPxMatch = instruction.match(
        /scroll\s+(?:to\s+|down\s+)?(\d+)\s*(?:px|pixels?)?/
      );
      if (scrollPxMatch) {
        const px = parseInt(scrollPxMatch[1], 10);
        console.log(`    → Scroll to ${px}px`);
        await page.evaluate(
          (y: number) => window.scrollTo({ top: y, behavior: "smooth" }),
          px
        );
        await sleep(800); // Let smooth scroll settle
        continue;
      }

      // ── Scroll to bottom/top ──────────────────────────────────
      if (/scroll\s+(?:to\s+)?(?:the\s+)?bottom/.test(instruction)) {
        console.log("    → Scroll to bottom");
        await page.evaluate(() =>
          window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" })
        );
        await sleep(1000);
        continue;
      }
      if (/scroll\s+(?:to\s+)?(?:the\s+)?top/.test(instruction)) {
        console.log("    → Scroll to top");
        await page.evaluate(() =>
          window.scrollTo({ top: 0, behavior: "smooth" })
        );
        await sleep(800);
        continue;
      }

      // ── Scroll to element ─────────────────────────────────────
      const scrollElMatch = instruction.match(
        /scroll\s+(?:to|into view)\s+(?:the\s+)?['""]?([.#][^\s'"",]+)['""]?/
      );
      if (scrollElMatch) {
        const sel = scrollElMatch[1];
        console.log(`    → Scroll to element: ${sel}`);
        await safeScrollToSelector(page, sel);
        continue;
      }

      // ── Click ─────────────────────────────────────────────────
      const clickMatch = instruction.match(
        /click\s+(?:on\s+)?(?:the\s+)?['""]?([.#][^\s'"",]+)['""]?/
      );
      if (clickMatch) {
        const sel = clickMatch[1];
        console.log(`    → Click: ${sel}`);
        try {
          await page.waitForSelector(sel, { timeout: 3000 });
          await page.click(sel);
        } catch {
          console.warn(`      ⚠ Selector "${sel}" not clickable`);
        }
        continue;
      }

      // ── Hover ─────────────────────────────────────────────────
      const hoverMatch = instruction.match(
        /hover\s+(?:over\s+)?(?:the\s+)?['""]?([.#][^\s'"",]+)['""]?/
      );
      if (hoverMatch) {
        const sel = hoverMatch[1];
        console.log(`    → Hover: ${sel}`);
        try {
          await page.waitForSelector(sel, { timeout: 3000 });
          await page.hover(sel);
        } catch {
          console.warn(`      ⚠ Selector "${sel}" not hoverable`);
        }
        continue;
      }

      // ── Wait / Pause ──────────────────────────────────────────
      const waitMatch = instruction.match(
        /(?:pause|wait|delay)\s+(?:for\s+)?(\d+(?:\.\d+)?)\s*(?:seconds?|sec|s)/
      );
      if (waitMatch) {
        const sec = parseFloat(waitMatch[1]);
        console.log(`    → Wait ${sec}s`);
        await sleep(sec * 1000);
        continue;
      }

      // If nothing matched, ignore silently
    } catch (err) {
      console.warn(
        `    ⚠ Failed to execute instruction "${instruction}": ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function timer(label: string): () => number {
  const start = performance.now();
  return () => {
    const elapsed = (performance.now() - start) / 1000;
    console.log(`⏱  [record] ${label}: ${elapsed.toFixed(2)}s`);
    return elapsed;
  };
}

/**
 * Extract the first URL found in a puppeteerTask string.
 * Falls back to the original website URL if none found.
 */
function extractUrlFromTask(task: string, fallbackUrl: string): string {
  const match = task.match(/https?:\/\/[^\s"',;]+/);
  return match ? match[0] : fallbackUrl;
}

/**
 * Safely scroll to a CSS selector on the page.
 */
async function safeScrollToSelector(page: Page, selector: string): Promise<void> {
  try {
    await page.waitForSelector(selector, { timeout: 3000 });
    await page.evaluate((sel: string) => {
      const el = document.querySelector(sel);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, selector);
    await sleep(800);
  } catch {
    console.warn(`      ⚠ Selector "${selector}" not found, skipping scroll`);
  }
}

// ─── Main Function ───────────────────────────────────────────────────────────

/**
 * Record all storyboard scenes as individual MP4 files.
 *
 * @param storyboard — The AI-generated storyboard
 * @param originalUrl — The original website URL (fallback for navigation)
 * @returns Array of recording results with file paths and actual durations
 */
export async function recordAllScenes(
  storyboard: Storyboard,
  originalUrl: string,
  onSceneProgress?: (sceneIndex: number, totalScenes: number) => void
): Promise<SceneRecording[]> {
  const totalTimer = timer("Total scene recording");
  const assetsDir = path.join(process.cwd(), "tmp", "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  const brandColor = storyboard.brandColor || "#6366F1";
  const recordings: SceneRecording[] = [];

  console.log(
    `🎬 [record] Starting ${storyboard.scenes.length} scene recordings for "${storyboard.productName}"...`
  );

  // Launch a single browser instance, reuse across scenes
  const browser = await puppeteer.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--disable-web-security",
      "--window-size=1920,1080",
      "--hide-scrollbars",
    ],
  });

  try {
    // Process scenes SEQUENTIALLY
    for (let idx = 0; idx < storyboard.scenes.length; idx++) {
      const scene = storyboard.scenes[idx];

      // Report progress
      if (onSceneProgress) {
        onSceneProgress(idx, storyboard.scenes.length);
      }

      const sceneTimer = timer(`Scene ${scene.id} [${scene.type}]`);
      const filePath = path.join(assetsDir, `scene_${scene.id}.mp4`);
      const page = await browser.newPage();

      try {
        // ── Setup viewport ────────────────────────────────────────
        await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });

        // ── Navigate to the scene URL ─────────────────────────────
        const targetUrl = extractUrlFromTask(scene.puppeteerTask, originalUrl);
        console.log(`\n  📹 Scene ${scene.id} [${scene.type}] → ${targetUrl}`);

        await page.goto(targetUrl, {
          waitUntil: "networkidle2",
          timeout: 30000,
        });

        // ── Inject cleanup CSS (hide popups/banners/widgets) ──────
        await page.addStyleTag({ content: CLEANUP_CSS });

        // ── Inject highlight CSS if selector provided ─────────────
        if (scene.highlightSelector) {
          await page.addStyleTag({
            content: buildHighlightCSS(scene.highlightSelector, brandColor),
          });

          // Scroll the highlighted element into view
          await safeScrollToSelector(page, scene.highlightSelector);
        }

        // ── Start recording ───────────────────────────────────────
        const recorder = new PuppeteerScreenRecorder(page, RECORDER_CONFIG);
        await recorder.start(filePath);
        const recordStart = performance.now();

        // ── Execute puppeteerTask interactions ─────────────────────
        await executePuppeteerTask(page, scene.puppeteerTask, originalUrl);

        // ── Hold the recording for the remaining scene duration ───
        const elapsedMs = performance.now() - recordStart;
        const targetMs = scene.durationSec * 1000;
        const remainingMs = Math.max(targetMs - elapsedMs, 500);

        // Gentle drift-scroll during remaining hold time
        const scrollSteps = Math.floor(remainingMs / 100);
        for (let i = 0; i < scrollSteps; i++) {
          await page.evaluate(() => window.scrollBy(0, 1));
          await sleep(100);
        }

        // ── Stop recording ────────────────────────────────────────
        await recorder.stop();
        const actualDuration = sceneTimer();

        // ── Verify file ───────────────────────────────────────────
        if (!fs.existsSync(filePath)) {
          throw new Error(`Recording file not created: ${filePath}`);
        }

        const fileSize = fs.statSync(filePath).size;
        if (fileSize === 0) {
          throw new Error(`Recording file is empty (0 bytes): ${filePath}`);
        }

        console.log(
          `  ✅ Scene ${scene.id}: ${filePath} (${(fileSize / 1024 / 1024).toFixed(1)} MB, ${actualDuration.toFixed(1)}s)`
        );

        recordings.push({
          sceneId: scene.id,
          filePath,
          actualDurationSec: Math.round(actualDuration * 10) / 10,
        });
      } catch (sceneError) {
        console.error(
          `  ❌ Scene ${scene.id} failed: ${sceneError instanceof Error ? sceneError.message : String(sceneError)}`
        );
        // Continue to next scene — don't let one failure block the rest
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }

  // ── Final summary ──────────────────────────────────────────────────────────

  totalTimer();

  if (recordings.length === 0) {
    throw new Error(
      "All scene recordings failed — no MP4 files were produced. Check the logs above for per-scene errors."
    );
  }

  const failed = storyboard.scenes.length - recordings.length;
  if (failed > 0) {
    console.warn(
      `⚠️  [record] ${failed}/${storyboard.scenes.length} scenes failed to record — video will use available scenes.`
    );
  }

  console.log(
    `🎬 [record] Completed: ${recordings.length}/${storyboard.scenes.length} scenes recorded successfully.\n`
  );

  return recordings;
}
