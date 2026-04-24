/**
 * Firecrawl Client
 * Handles web scraping via the Firecrawl API to extract
 * structured content from target URLs.
 */

import FirecrawlApp from "@mendable/firecrawl-js";

const apiKey = process.env.FIRECRAWL_API_KEY!;

/**
 * Firecrawl client instance.
 * Used to scrape target URLs and extract markdown content,
 * metadata, and structured data for storyboard generation.
 */
export const firecrawl = new FirecrawlApp({ apiKey });

export default firecrawl;
