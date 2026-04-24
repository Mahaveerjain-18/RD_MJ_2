/**
 * Pipeline Step 1: Scrape Website
 *
 * Uses Firecrawl API to extract structured content from the target URL.
 * Performs three operations in parallel:
 *   1. Scrape homepage with markdown + screenshot + JSON extraction
 *   2. Crawl up to 5 sub-pages for additional content
 * Then saves the screenshot to disk for Remotion.
 */

import FirecrawlApp from "@mendable/firecrawl-js";
import fs from "fs";
import path from "path";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ExtractedData {
  productName: string;
  tagline: string;
  features: Array<{ name: string; description: string }>;
  pricing: Array<{ tier: string; price: string; benefits: string[] }>;
  cta: string;
  targetAudience: string;
  brandColors: string[];
  companyName: string;
}

export interface ScrapeResult {
  /** Full homepage markdown content */
  markdown: string;
  /** Combined markdown from crawled sub-pages */
  subPageMarkdown: string;
  /** Base64-encoded PNG screenshot of the homepage */
  screenshot: string;
  /** Structured data extracted via Firecrawl JSON format */
  extractedData: ExtractedData;
  /** Local path where the screenshot PNG was saved */
  screenshotPath: string;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const JSON_EXTRACTION_PROMPT = `Extract the following information from this webpage:
- productName: The name of the product or service
- tagline: The main tagline or value proposition (one sentence)
- features: The top 6-8 key features, each with a "name" and a one-sentence "description"
- pricing: All pricing tiers, each with "tier" (plan name), "price" (e.g. "$29/mo"), and "benefits" (array of key benefits included)
- cta: The primary call-to-action button text
- targetAudience: Who this product is for (one sentence)
- brandColors: Array of hex color codes used prominently on the page
- companyName: The company or organization name`;

const JSON_EXTRACTION_SCHEMA = {
  type: "object",
  properties: {
    productName: { type: "string" },
    tagline: { type: "string" },
    features: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          description: { type: "string" },
        },
        required: ["name", "description"],
      },
    },
    pricing: {
      type: "array",
      items: {
        type: "object",
        properties: {
          tier: { type: "string" },
          price: { type: "string" },
          benefits: { type: "array", items: { type: "string" } },
        },
        required: ["tier", "price", "benefits"],
      },
    },
    cta: { type: "string" },
    targetAudience: { type: "string" },
    brandColors: { type: "array", items: { type: "string" } },
    companyName: { type: "string" },
  },
  required: [
    "productName",
    "tagline",
    "features",
    "pricing",
    "cta",
    "targetAudience",
    "brandColors",
    "companyName",
  ],
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function timer(label: string): () => void {
  const start = performance.now();
  return () => {
    const elapsed = ((performance.now() - start) / 1000).toFixed(2);
    console.log(`⏱  [scrape] ${label}: ${elapsed}s`);
  };
}

/**
 * Provide sensible defaults for any missing extracted data fields,
 * so downstream consumers never receive undefined values.
 */
function sanitizeExtractedData(raw: Record<string, unknown>): ExtractedData {
  return {
    productName: (raw.productName as string) || "Unknown Product",
    tagline: (raw.tagline as string) || "",
    features: Array.isArray(raw.features)
      ? (raw.features as Array<{ name: string; description: string }>).slice(0, 8)
      : [],
    pricing: Array.isArray(raw.pricing)
      ? (raw.pricing as Array<{ tier: string; price: string; benefits: string[] }>)
      : [],
    cta: (raw.cta as string) || "Get Started",
    targetAudience: (raw.targetAudience as string) || "",
    brandColors: Array.isArray(raw.brandColors)
      ? (raw.brandColors as string[])
      : [],
    companyName: (raw.companyName as string) || "",
  };
}

// ─── Main Function ───────────────────────────────────────────────────────────

/**
 * Scrape a website URL and return structured data ready for Gemini.
 *
 * @param url — The target website URL to scrape
 * @returns ScrapeResult with markdown, screenshot, extracted data, and sub-page content
 * @throws Error with descriptive context if any step fails
 */
export async function scrapeWebsite(url: string): Promise<ScrapeResult> {
  const totalTimer = timer("Total scrape pipeline");

  // Validate URL
  try {
    new URL(url);
  } catch {
    throw new Error(`Invalid URL provided: "${url}" — must be a fully qualified URL (e.g. https://example.com)`);
  }

  const firecrawl = new FirecrawlApp({
    apiKey: process.env.FIRECRAWL_API_KEY!,
  });

  // ── Step 1: Scrape homepage (markdown + screenshot + JSON extraction) ──────

  const scrapeTimer = timer("Homepage scrape (markdown + screenshot + JSON)");

  let homepageDoc;
  try {
    homepageDoc = await firecrawl.scrape(url, {
      formats: [
        "markdown",
        {
          type: "screenshot",
          fullPage: true,
          quality: 90,
        },
        {
          type: "json",
          prompt: JSON_EXTRACTION_PROMPT,
          schema: JSON_EXTRACTION_SCHEMA,
        },
      ],
      timeout: 60000,
      onlyMainContent: false,
    });
  } catch (error) {
    throw new Error(
      `Firecrawl failed to scrape "${url}": ${error instanceof Error ? error.message : String(error)}`
    );
  }

  scrapeTimer();

  // Validate that we got content
  if (!homepageDoc) {
    throw new Error(
      `Firecrawl returned no document for "${url}" — the site may be unreachable, behind a login wall, or blocking scrapers.`
    );
  }

  if (!homepageDoc.markdown && !homepageDoc.screenshot) {
    throw new Error(
      `Firecrawl returned an empty document for "${url}" — no markdown content and no screenshot were captured.`
    );
  }

  const markdown = homepageDoc.markdown || "";
  const screenshot = (homepageDoc.screenshot as string) || "";
  const rawExtracted = (homepageDoc.json as Record<string, unknown>) || {};
  const extractedData = sanitizeExtractedData(rawExtracted);

  console.log(
    `📄 [scrape] Homepage: ${markdown.length} chars markdown, ` +
    `screenshot: ${screenshot ? "✓" : "✗"}, ` +
    `extracted ${extractedData.features.length} features, ` +
    `${extractedData.pricing.length} pricing tiers`
  );

  // ── Step 2: Crawl sub-pages ────────────────────────────────────────────────

  const crawlTimer = timer("Sub-page crawl");
  let subPageMarkdown = "";

  try {
    const crawlResult = await firecrawl.crawl(url, {
      limit: 5,
      maxDiscoveryDepth: 1,
      includePaths: [
        "**/features*",
        "**/pricing*",
        "**/about*",
        "**/product*",
        "**/solutions*",
      ],
      scrapeOptions: {
        formats: ["markdown"],
        onlyMainContent: true,
      },
      timeout: 120,
      pollInterval: 3,
    });

    if (crawlResult && crawlResult.data && crawlResult.data.length > 0) {
      subPageMarkdown = crawlResult.data
        .filter((doc) => doc.markdown)
        .map((doc) => {
          const pageUrl = doc.metadata?.sourceURL || doc.metadata?.url || "unknown page";
          return `\n\n---\n## Sub-page: ${pageUrl}\n\n${doc.markdown}`;
        })
        .join("\n");

      console.log(
        `📑 [scrape] Crawled ${crawlResult.data.length} sub-pages, ` +
        `${subPageMarkdown.length} chars total`
      );
    } else {
      console.log("📑 [scrape] No sub-pages found or crawl returned empty — continuing with homepage only");
    }
  } catch (error) {
    // Sub-page crawl is non-critical — log warning and continue
    console.warn(
      `⚠️  [scrape] Sub-page crawl failed (non-critical): ${error instanceof Error ? error.message : String(error)}`
    );
  }

  crawlTimer();

  // ── Step 3: Save screenshot to disk ────────────────────────────────────────

  const screenshotTimer = timer("Save screenshot to disk");
  const assetsDir = path.join(process.cwd(), "tmp", "assets");
  const screenshotPath = path.join(assetsDir, "screenshot.png");

  try {
    fs.mkdirSync(assetsDir, { recursive: true });

    if (screenshot) {
      // Firecrawl returns base64-encoded screenshot data
      // Strip potential data URI prefix (e.g. "data:image/png;base64,")
      const base64Data = screenshot.includes(",")
        ? screenshot.split(",")[1]
        : screenshot;

      const buffer = Buffer.from(base64Data, "base64");
      fs.writeFileSync(screenshotPath, buffer);
      console.log(`📸 [scrape] Screenshot saved: ${screenshotPath} (${(buffer.length / 1024).toFixed(1)} KB)`);
    } else {
      console.warn("⚠️  [scrape] No screenshot captured — Remotion will use a fallback");
    }
  } catch (error) {
    console.warn(
      `⚠️  [scrape] Failed to save screenshot (non-critical): ${error instanceof Error ? error.message : String(error)}`
    );
  }

  screenshotTimer();
  totalTimer();

  // ── Return result ──────────────────────────────────────────────────────────

  return {
    markdown,
    subPageMarkdown,
    screenshot,
    extractedData,
    screenshotPath,
  };
}
