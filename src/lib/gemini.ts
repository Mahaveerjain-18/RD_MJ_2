/**
 * Google Gemini AI Client
 * Handles communication with Gemini 1.5 Pro for storyboard generation.
 */

import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY!;

const genAI = new GoogleGenerativeAI(apiKey);

/**
 * Get the Gemini 1.5 Pro model instance.
 * Used for generating storyboard JSON from scraped website content.
 */
export const geminiModel = genAI.getGenerativeModel({
  model: "gemini-1.5-pro",
  generationConfig: {
    temperature: 0.7,
    topP: 0.95,
    topK: 40,
    maxOutputTokens: 8192,
    responseMimeType: "application/json",
  },
});

export default genAI;
