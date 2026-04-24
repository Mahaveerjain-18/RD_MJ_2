"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

// ─── Stage Messages ──────────────────────────────────────────────────────────

function getStageMessage(progress: number): string {
  if (progress < 20) return "Analyzing your product...";
  if (progress < 40) return "Writing a killer script...";
  if (progress < 60) return "Filming your product...";
  if (progress < 80) return "Adding the magic...";
  return "Almost there...";
}

function getStageEmoji(progress: number): string {
  if (progress < 20) return "🔍";
  if (progress < 40) return "✍️";
  if (progress < 60) return "🎬";
  if (progress < 80) return "✨";
  return "🚀";
}

// ─── Progress Ring ───────────────────────────────────────────────────────────

function ProgressRing({ progress }: { progress: number }) {
  const radius = 90;
  const stroke = 6;
  const normalizedRadius = radius - stroke / 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className="relative w-52 h-52">
      <svg width="208" height="208" className="transform -rotate-90">
        {/* Background track */}
        <circle
          stroke="#1a1a1a"
          fill="transparent"
          strokeWidth={stroke}
          r={normalizedRadius}
          cx="104"
          cy="104"
        />
        {/* Progress arc */}
        <circle
          stroke="url(#progressGradient)"
          fill="transparent"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          r={normalizedRadius}
          cx="104"
          cy="104"
          className="transition-all duration-700 ease-out"
        />
        <defs>
          <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>
      </svg>

      {/* Percentage */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold tracking-tight">{progress}%</span>
        <span className="text-xs text-[#737373] mt-1">complete</span>
      </div>

      {/* Glow */}
      <div
        className="absolute inset-0 rounded-full opacity-20 blur-2xl"
        style={{
          background: `conic-gradient(from 0deg, #6366F1, #EC4899, transparent ${progress * 3.6}deg)`,
        }}
      />
    </div>
  );
}

// ─── Preview Placeholders ────────────────────────────────────────────────────

function PreviewScenes() {
  const colors = ["#6366F1", "#8B5CF6", "#EC4899", "#F59E0B", "#10B981", "#6366F1"];
  return (
    <div className="flex gap-3 mt-10 overflow-hidden">
      {colors.map((color, i) => (
        <div
          key={i}
          className="w-32 h-20 rounded-xl flex-shrink-0 animate-pulse"
          style={{
            background: `linear-gradient(135deg, ${color}15, ${color}08)`,
            border: `1px solid ${color}20`,
            animationDelay: `${i * 200}ms`,
          }}
        />
      ))}
    </div>
  );
}

// ─── Storyboard Scenes List ──────────────────────────────────────────────────

interface StoryboardScene {
  id: number;
  type: string;
  headline: string;
  narration: string;
  durationSec: number;
}

function ScenesList({ scenes }: { scenes: StoryboardScene[] }) {
  return (
    <div className="w-full max-w-2xl mt-12">
      <h3 className="text-lg font-semibold mb-4 text-[#a3a3a3]">
        What&apos;s in your video
      </h3>
      <div className="space-y-3">
        {scenes.map((scene, i) => (
          <div
            key={scene.id}
            className="flex items-start gap-4 p-4 rounded-xl border border-[#1a1a1a] bg-[#141414] hover:border-[#262626] transition-colors"
          >
            <span className="text-2xl font-black text-[#6366F1]/30 min-w-[32px]">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs px-2 py-0.5 rounded-full bg-[#6366F1]/10 text-[#818CF8] font-medium uppercase">
                  {scene.type}
                </span>
                <span className="text-xs text-[#525252]">
                  {scene.durationSec}s
                </span>
              </div>
              <p className="text-sm font-medium text-white/90">{scene.headline}</p>
              <p className="text-xs text-[#737373] mt-1 line-clamp-2">
                {scene.narration}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

interface JobData {
  id: string;
  status: string;
  progress: number;
  current_stage: string;
  video_url: string | null;
  error_message: string | null;
  storyboard: string | null;
  created_at: string;
}

export default function VideoPage() {
  const params = useParams();
  const router = useRouter();
  const jobId = params.jobId as string;

  const [job, setJob] = useState<JobData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const startTimeRef = useRef<number>(Date.now());

  // Polling fetch instead of Supabase client to bypass RLS
  const fetchJob = useCallback(async () => {
    try {
      const res = await fetch(`/api/status/${jobId}`);
      if (res.ok) {
        const data = await res.json();
        setJob(data as JobData);
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [jobId]);

  useEffect(() => {
    fetchJob();
    
    // Poll every 2 seconds instead of realtime subscriptions
    const interval = setInterval(() => {
      fetchJob();
    }, 2000);

    return () => clearInterval(interval);
  }, [fetchJob]);

  // Estimated time remaining
  const estimatedTimeRemaining = useCallback(() => {
    if (!job || job.progress <= 0) return "Calculating...";
    const elapsed = (Date.now() - startTimeRef.current) / 1000;
    const rate = job.progress / elapsed;
    if (rate <= 0) return "Calculating...";
    const remaining = (100 - job.progress) / rate;
    if (remaining < 60) return `~${Math.ceil(remaining)}s remaining`;
    return `~${Math.ceil(remaining / 60)}m remaining`;
  }, [job]);

  async function handleDownload() {
    setDownloading(true);
    try {
      const res = await fetch(`/api/download/${jobId}`);
      const data = await res.json();
      if (data.downloadUrl) {
        window.open(data.downloadUrl, "_blank");
      }
    } catch {
      // Handle error
    }
    setDownloading(false);
  }

  function handleCopyLink() {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  // ── Loading state ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-[#6366F1] border-t-transparent rounded-full" />
      </main>
    );
  }

  // ── Job not found ──────────────────────────────────────────────────────────
  if (!job) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-xl font-semibold text-[#737373]">Job not found</p>
        <button
          onClick={() => router.push("/")}
          className="px-6 py-2 rounded-xl bg-[#1a1a1a] border border-[#262626] hover:bg-[#262626] transition-colors"
        >
          Go Home
        </button>
      </main>
    );
  }

  const isComplete = job.status === "done" && job.video_url;
  const isFailed = job.status === "failed";
  const storyboard = job.storyboard ? JSON.parse(job.storyboard) : null;

  // ── FAILED STATE ───────────────────────────────────────────────────────────
  if (isFailed) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-6">
        <div className="text-6xl mb-6">😔</div>
        <h1 className="text-2xl font-bold mb-3">Generation Failed</h1>
        <p className="text-[#737373] text-center max-w-md mb-8">
          {job.error_message || "Something went wrong. Please try again."}
        </p>
        <button
          onClick={() => router.push("/")}
          className="px-8 py-3 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-semibold hover:shadow-[0_0_25px_rgba(99,102,241,0.4)] transition-all"
        >
          Try Again
        </button>
      </main>
    );
  }

  // ── COMPLETE STATE ─────────────────────────────────────────────────────────
  if (isComplete) {
    return (
      <main className="min-h-screen flex flex-col items-center px-6 py-12">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="text-4xl mb-4">🎉</div>
          <h1 className="text-3xl font-bold mb-2">Your Video is Ready!</h1>
          <p className="text-[#737373]">
            {storyboard?.productName
              ? `Promo video for ${storyboard.productName}`
              : "Your promo video has been generated"}
          </p>
        </div>

        {/* Video Player */}
        <div className="w-full max-w-3xl rounded-2xl overflow-hidden border border-[#1a1a1a] bg-black shadow-2xl">
          <video
            src={job.video_url!}
            controls
            autoPlay
            className="w-full aspect-video"
            poster=""
          />
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-4 mt-8">
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="px-8 py-3 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-semibold hover:shadow-[0_0_25px_rgba(99,102,241,0.4)] hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center gap-2"
          >
            {downloading ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                  <path d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" fill="currentColor" className="opacity-75" />
                </svg>
                Preparing...
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Download HD Video
              </>
            )}
          </button>

          <button
            onClick={handleCopyLink}
            className="px-6 py-3 rounded-xl border border-[#262626] bg-[#141414] text-white hover:bg-[#1a1a1a] transition-colors flex items-center gap-2"
          >
            {copied ? (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Copied!
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8" />
                  <polyline points="16 6 12 2 8 6" />
                  <line x1="12" y1="2" x2="12" y2="15" />
                </svg>
                Share
              </>
            )}
          </button>

          <button
            onClick={() => router.push("/")}
            className="px-6 py-3 rounded-xl border border-[#262626] bg-[#141414] text-[#737373] hover:text-white hover:bg-[#1a1a1a] transition-colors"
          >
            Generate Another
          </button>
        </div>

        {/* Storyboard scenes */}
        {storyboard?.scenes && <ScenesList scenes={storyboard.scenes} />}
      </main>
    );
  }

  // ── IN PROGRESS STATE ──────────────────────────────────────────────────────
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6">
      {/* Emoji */}
      <div className="text-4xl mb-6">{getStageEmoji(job.progress)}</div>

      {/* Progress Ring */}
      <ProgressRing progress={job.progress} />

      {/* Stage */}
      <div className="text-center mt-8">
        <p className="text-xl font-semibold mb-2">{getStageMessage(job.progress)}</p>
        <p className="text-sm text-[#737373]">{job.current_stage}</p>
      </div>

      {/* Time remaining */}
      <p className="text-xs text-[#525252] mt-4">
        {estimatedTimeRemaining()}
      </p>

      {/* Preview scenes */}
      <PreviewScenes />

      {/* Status badge */}
      <div className="mt-8 px-4 py-2 rounded-full bg-[#141414] border border-[#1a1a1a] text-xs text-[#737373] flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-[#6366F1] animate-pulse" />
        Processing • Job {jobId.slice(0, 8)}...
      </div>
    </main>
  );
}
