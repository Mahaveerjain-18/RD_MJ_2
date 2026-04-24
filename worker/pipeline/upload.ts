/**
 * Pipeline Step 6: Upload Video
 * Uploads the rendered MP4 to Supabase Storage
 * and returns the public URL.
 */

import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

export async function uploadVideo(
  videoPath: string,
  jobId: string
): Promise<string> {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const videoBuffer = fs.readFileSync(videoPath);
    const storagePath = `videos/${jobId}/output.mp4`;

    const { error: uploadError } = await supabase.storage
      .from("promo-videos")
      .upload(storagePath, videoBuffer, {
        contentType: "video/mp4",
        upsert: true,
      });

    if (uploadError) {
      throw new Error(`Upload failed: ${uploadError.message}`);
    }

    // Get the public URL
    const { data: urlData } = supabase.storage
      .from("promo-videos")
      .getPublicUrl(storagePath);

    console.log(`Video uploaded to: ${urlData.publicUrl}`);

    // Clean up temp files
    try {
      const tmpDir = path.join(process.cwd(), "tmp", jobId);
      fs.rmSync(tmpDir, { recursive: true, force: true });
      console.log(`Cleaned up temp files for job ${jobId}`);
    } catch (cleanupError) {
      console.warn("Temp cleanup failed:", cleanupError);
    }

    return urlData.publicUrl;
  } catch (error) {
    console.error("Upload error:", error);
    throw new Error(
      `Upload failed: ${error instanceof Error ? error.message : "Unknown error"}`
    );
  }
}
