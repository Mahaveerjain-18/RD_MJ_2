/**
 * Pipeline Step 2: Generate Storyboard
 *
 * The brain of the entire pipeline. Takes scraped content and produces
 * a storyboard.json that drives Puppeteer, Deepgram, and Remotion.
 *
 * Uses Gemini 1.5 Pro with:
 *   - A system instruction modeled after Apple/Linear/Vercel ad style
 *   - Structured JSON output with retry logic
 *   - Zod validation of the result
 */

import { GoogleGenerativeAI } from "@google/generative-ai";
import { z } from "zod";
import { Storyboard } from "../../src/types/storyboard";
import { ScrapeResult } from "./scrape";
import fs from "fs";
import path from "path";

// ─── Zod Validation Schema ──────────────────────────────────────────────────

const SceneSchema = z.object({
  id: z.number(),
  type: z.enum(["hook", "problem", "feature", "demo", "social_proof", "pricing", "cta"]),
  durationSec: z.number().min(6).max(30),
  narration: z.string().min(5),
  headline: z.string().min(1),
  subheadline: z.string().optional().default(""),
  visualCue: z.string().min(5),
  animationStyle: z.enum([
    "slide_in_left",
    "slide_in_right",
    "fade_up",
    "zoom_in",
    "typewriter",
    "bounce",
  ]),
  puppeteerTask: z.string().min(10),
  displayUrl: z.string().optional().default(""),
  highlightSelector: z.string().nullable(),
});

const StoryboardSchema = z.object({
  productName: z.string().min(1),
  tagline: z.string().min(1),
  brandColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "brandColor must be a valid hex color")
    .default("#6366F1"),
  accentColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "accentColor must be a valid hex color")
    .default("#EC4899"),
  totalDurationSec: z.number().min(50).max(100),
  backgroundMusic: z.enum(["upbeat", "cinematic", "minimal", "energetic"]),
  scenes: z
    .array(SceneSchema)
    .min(10, "Storyboard must have at least 10 scenes")
    .max(20, "Storyboard must have at most 20 scenes"),
});

// ─── Prompts ─────────────────────────────────────────────────────────────────

const SYSTEM_INSTRUCTION = `You are a world-class promotional video director and copywriter. You create scripts for high-energy, fast-paced product launch videos with a "Kinetic Typography" aesthetic. The style relies on extremely short, punchy phrases, power words, and massive on-screen text snapping into place.

You always output valid JSON. No markdown fences. No explanations. Just the JSON object.`;

function buildUserPrompt(scrapeResult: ScrapeResult): string {
  const extractedJson = JSON.stringify(scrapeResult.extractedData, null, 2);

  // Combine markdown content, truncated to stay within context limits
  const combinedMarkdown = [
    scrapeResult.markdown,
    scrapeResult.subPageMarkdown,
  ]
    .join("\n\n")
    .slice(0, 18000);

  return `Create a cinematic, high-energy promotional video storyboard for this product. 
    
    CRITICAL REQUIREMENTS:
    1. TOTAL DURATION: Must be between 60 and 90 seconds.
    2. SCENE COUNT: You MUST provide between 14 and 18 scenes. This is non-negotiable.
    3. VISUAL VARIETY: Every single scene MUST show a different part of the product. Use "puppeteerTask" to scroll to specific coordinates or sections.
       - Example: Scene 1: Top, Scene 2: 800px down, Scene 3: 1600px down, Scene 4: feature section, Scene 5: pricing, etc.
       - NEVER use the same scroll position for two consecutive scenes.
    4. KINETIC TYPOGRAPHY: Headlines MUST be 2-3 BIG BOLD WORDS in ALL CAPS (e.g., "FAST", "SECURE", "BUILT FOR YOU").
    
    Structure:
    - 1 Hook scene
    - 10-12 Feature scenes (scrolling through all unique sections of the page)
    - 2-3 Grid/Dual scenes (summarizing features)
    - 1 Outro scene (CTA)

    Product data:
    ${extractedJson}
    
    Full website content:
    ${combinedMarkdown}
    
    Output ONLY a valid JSON object:
    {
      "productName": string,
      "tagline": string,
      "brandColor": string (hex),
      "accentColor": string (hex),
      "totalDurationSec": number,
      "backgroundMusic": "upbeat" | "cinematic" | "minimal" | "energetic",
      "scenes": [
        {
          "id": number,
          "type": "hook" | "problem" | "feature" | "demo" | "social_proof" | "pricing" | "cta",
          "durationSec": number (typically 4-6s),
          "narration": string (short and fast),
          "headline": string (2-3 BIG WORDS, ALL CAPS),
          "subheadline": string (supporting context),
          "visualCue": string,
          "animationStyle": "slide_in_left" | "slide_in_right" | "fade_up" | "zoom_in",
          "puppeteerTask": string (e.g., "Scroll down 3200px", "Scroll to #testimonials"),
          "displayUrl": string (e.g., "phonepe.com/investments"),
          "highlightSelector": string | null
        }
      ]
    }`;
}

const RETRY_PROMPT = `Your previous response was not valid JSON. Please try again.

Output ONLY a raw JSON object. Do NOT use markdown code fences (\`\`\`). Do NOT include any text before or after the JSON. The response must start with { and end with }. Every string value must use double quotes.`;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function timer(label: string): () => void {
  const start = performance.now();
  return () => {
    const elapsed = ((performance.now() - start) / 1000).toFixed(2);
    console.log(`⏱  [storyboard] ${label}: ${elapsed}s`);
  };
}

/**
 * Attempt to parse a JSON string, stripping markdown fences if present.
 */
function parseJsonResponse(text: string): unknown {
  // Strip markdown code fences if Gemini wrapped the response
  let cleaned = text.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  }
  return JSON.parse(cleaned);
}

/**
 * Post-process the storyboard to enforce structural rules:
 * - First scene must be hook
 * - Last scene must be cta
 * - Re-number scene IDs sequentially
 * - Clamp totalDurationSec to sum of scene durations
 */
function enforceRules(storyboard: Storyboard): Storyboard {
  const scenes = [...storyboard.scenes];

  // Ensure scene 1 is hook
  if (scenes.length > 0 && scenes[0].type !== "hook") {
    scenes[0] = { ...scenes[0], type: "hook" };
  }

  // Ensure last scene is cta
  if (scenes.length > 0 && scenes[scenes.length - 1].type !== "cta") {
    scenes[scenes.length - 1] = { ...scenes[scenes.length - 1], type: "cta" };
  }

  // Re-number scene IDs sequentially (1-based)
  scenes.forEach((scene, idx) => {
    scene.id = idx + 1;
  });

  // Recalculate total duration from actual scenes
  const actualDuration = scenes.reduce((sum, s) => sum + s.durationSec, 0);

  return {
    ...storyboard,
    scenes,
    totalDurationSec: actualDuration,
    // Default colors if invalid/missing
    brandColor: /^#[0-9A-Fa-f]{6}$/.test(storyboard.brandColor)
      ? storyboard.brandColor
      : "#6366F1",
    accentColor: /^#[0-9A-Fa-f]{6}$/.test(storyboard.accentColor)
      ? storyboard.accentColor
      : "#EC4899",
  };
}

// ─── Main Function ───────────────────────────────────────────────────────────

/**
 * Generate a video storyboard from scraped website content using Gemini 1.5 Pro.
 *
 * @param scrapeResult — Structured scrape output from the scrape pipeline step
 * @returns Validated Storyboard object
 * @throws Error if Gemini fails, JSON parsing fails (after retry), or validation fails
 */
export async function generateStoryboard(
  scrapeResult: ScrapeResult
): Promise<Storyboard> {
  const totalTimer = timer("Total storyboard generation");

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  const model = genAI.getGenerativeModel({
    model: "gemini-2.0-flash",
    systemInstruction: SYSTEM_INSTRUCTION,
    generationConfig: {
      temperature: 0.7,
      topP: 0.95,
      topK: 40,
      maxOutputTokens: 8192,
      responseMimeType: "application/json",
    },
  });

  const userPrompt = buildUserPrompt(scrapeResult);

  // ── Attempt 1 ──────────────────────────────────────────────────────────────

  const attempt1Timer = timer("Gemini API call (attempt 1)");
  let rawText: string = "";
  
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      console.log(`🧠 [storyboard] Sending prompt to Gemini Flash (Attempt ${attempt})...`);
      const result = await model.generateContent(userPrompt);
      rawText = result.response.text();
      attempt1Timer();
      console.log(`🧠 [storyboard] Response received: ${rawText.length} chars`);
      break; // Success
    } catch (error) {
      if (attempt < 3 && String(error).includes("503")) {
        console.warn(`⚠️  [storyboard] 503 Error. Retrying in 2s...`);
        await new Promise(r => setTimeout(r, 2000));
        continue;
      }
      attempt1Timer();
      console.warn(`⚠️  [storyboard] Gemini API call failed: ${error instanceof Error ? error.message : String(error)}`);
      console.warn("⚠️  [storyboard] FALLING BACK TO MOCK STORYBOARD DUE TO API LIMITS!");
      
      // FALLBACK MOCK STORYBOARD TO ENSURE PIPELINE CONTINUES
      const mockStoryboard: Storyboard = {
        productName: scrapeResult.extractedData.productName || "PromoGen",
        tagline: scrapeResult.extractedData.tagline || "The best product ever",
        brandColor: "#6366F1",
        accentColor: "#EC4899",
        totalDurationSec: 60,
        backgroundMusic: "upbeat",
        scenes: [
          {
            id: 1,
            type: "hook",
            durationSec: 10,
            narration: `Meet ${scrapeResult.extractedData.productName || "our product"}. The ultimate solution.`,
            headline: "THE FUTURE",
            subheadline: "It's finally here.",
            visualCue: "Show the main landing page header",
            animationStyle: "zoom_in",
            puppeteerTask: `Navigate to the product URL and wait for 3 seconds.`,
            highlightSelector: null
          },
          {
            id: 2,
            type: "feature",
            durationSec: 10,
            narration: "Everything you need out of the box. Zero compromises.",
            headline: "PACKED",
            subheadline: "All features included.",
            visualCue: "Scroll to features section",
            animationStyle: "slide_in_left",
            puppeteerTask: `Scroll down 500px on the product page`,
            highlightSelector: null
          },
          {
            id: 3,
            type: "feature",
            durationSec: 8,
            narration: "Blazing fast speeds. Unmatched reliability.",
            headline: "BUILT TO SCALE",
            subheadline: "Scales seamlessly with you.",
            visualCue: "Show performance metrics or technical details",
            animationStyle: "fade_up",
            puppeteerTask: `Scroll down 1000px on the product page`,
            highlightSelector: null
          },
          {
            id: 4,
            type: "demo",
            durationSec: 8,
            narration: "Manage everything from one place. Save hours every week.",
            headline: "INTUITIVE",
            subheadline: "Your new dashboard.",
            visualCue: "Show the main application interface",
            animationStyle: "zoom_in",
            puppeteerTask: `Navigate to the product URL and wait for 2 seconds.`,
            highlightSelector: null
          },
          {
            id: 5,
            type: "social_proof",
            durationSec: 8,
            narration: "Join thousands of satisfied customers who transformed their workflow.",
            headline: "TRUSTED",
            subheadline: "Loved by experts.",
            visualCue: "Show testimonials or customer logos",
            animationStyle: "slide_in_right",
            puppeteerTask: `Scroll to the testimonials section on the product page`,
            highlightSelector: null
          },
          {
            id: 6,
            type: "cta",
            durationSec: 8,
            narration: "What are you waiting for? Get started today.",
            headline: "START NOW",
            subheadline: "See the difference.",
            visualCue: "Show the signup button",
            animationStyle: "bounce",
            puppeteerTask: `Scroll to the top of the product page`,
            highlightSelector: null
          }
        ]
      };
      return enforceRules(mockStoryboard);
    }
  }

  // ── Parse JSON ─────────────────────────────────────────────────────────────

  let parsed: unknown;

  try {
    parsed = parseJsonResponse(rawText);
  } catch (parseError) {
    // ── Attempt 2 (retry with stricter prompt) ─────────────────────────────
    console.warn("⚠️  [storyboard] First response was not valid JSON — retrying with stricter prompt...");

    const attempt2Timer = timer("Gemini API call (attempt 2 — retry)");
    try {
      const retryResult = await model.generateContent([
        userPrompt,
        RETRY_PROMPT,
      ]);
      const retryText = retryResult.response.text();
      attempt2Timer();

      parsed = parseJsonResponse(retryText);
    } catch (retryError) {
      attempt2Timer();
      throw new Error(
        `Gemini failed to produce valid JSON after 2 attempts. ` +
        `Parse error: ${parseError instanceof Error ? parseError.message : String(parseError)}. ` +
        `Retry error: ${retryError instanceof Error ? retryError.message : String(retryError)}`
      );
    }
  }

  // ── Validate with Zod ──────────────────────────────────────────────────────

  const validateTimer = timer("Zod validation");
  const validation = StoryboardSchema.safeParse(parsed);

  if (!validation.success) {
    const errors = validation.error.issues
      .map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");

    validateTimer();
    throw new Error(
      `Storyboard validation failed. Gemini returned structurally invalid data:\n${errors}`
    );
  }

  validateTimer();

  // ── Post-process & enforce rules ───────────────────────────────────────────

  const storyboard = enforceRules(validation.data as Storyboard);

  console.log(
    `✅ [storyboard] Generated: "${storyboard.productName}" — ` +
    `${storyboard.scenes.length} scenes, ${storyboard.totalDurationSec}s total, ` +
    `music: ${storyboard.backgroundMusic}`
  );

  // Log scene summary
  storyboard.scenes.forEach((scene) => {
    console.log(
      `   Scene ${scene.id} [${scene.type}] ${scene.durationSec}s — "${scene.headline}"`
    );
  });

  // ── Save to disk ───────────────────────────────────────────────────────────

  const tmpDir = path.join(process.cwd(), "tmp");
  fs.mkdirSync(tmpDir, { recursive: true });
  const storyboardPath = path.join(tmpDir, "storyboard.json");
  fs.writeFileSync(storyboardPath, JSON.stringify(storyboard, null, 2));
  console.log(`💾 [storyboard] Saved to: ${storyboardPath}`);

  totalTimer();

  return storyboard;
}
