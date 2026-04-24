/**
 * Deepgram TTS Client
 * Handles text-to-speech generation for video narration.
 */

import { DeepgramClient } from "@deepgram/sdk";

/**
 * Deepgram client instance.
 * Used to convert narration text to speech audio (MP3)
 * for each scene in the storyboard.
 *
 * API: deepgram.speak.v1.audio.generate()
 */
export const deepgram = new DeepgramClient({
  apiKey: process.env.DEEPGRAM_API_KEY!,
});

export default deepgram;
