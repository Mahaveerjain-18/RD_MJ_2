"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Job {
  id: string;
  url: string;
  status: string;
  progress: number;
  current_stage: string;
  video_url: string | null;
  storyboard: string | null;
  created_at: string;
}

// ─── Status Badge ────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { bg: string; text: string; dot: string }> = {
    queued: { bg: "bg-yellow-500/10", text: "text-yellow-400", dot: "bg-yellow-400" },
    scraping: { bg: "bg-blue-500/10", text: "text-blue-400", dot: "bg-blue-400" },
    scripting: { bg: "bg-purple-500/10", text: "text-purple-400", dot: "bg-purple-400" },
    recording: { bg: "bg-indigo-500/10", text: "text-indigo-400", dot: "bg-indigo-400" },
    voiceover: { bg: "bg-pink-500/10", text: "text-pink-400", dot: "bg-pink-400" },
    rendering: { bg: "bg-orange-500/10", text: "text-orange-400", dot: "bg-orange-400" },
    uploading: { bg: "bg-cyan-500/10", text: "text-cyan-400", dot: "bg-cyan-400" },
    done: { bg: "bg-green-500/10", text: "text-green-400", dot: "bg-green-400" },
    failed: { bg: "bg-red-500/10", text: "text-red-400", dot: "bg-red-400" },
  };

  const c = config[status] || config.queued;
  const isActive = !["done", "failed"].includes(status);

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${c.bg} ${c.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot} ${isActive ? "animate-pulse" : ""}`} />
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

// ─── Job Card ────────────────────────────────────────────────────────────────

function JobCard({ job, onClick }: { job: Job; onClick: () => void }) {
  const storyboard = job.storyboard ? JSON.parse(job.storyboard) : null;
  const productName = storyboard?.productName || new URL(job.url).hostname;
  const brandColor = storyboard?.brandColor || "#6366F1";
  const date = new Date(job.created_at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div
      onClick={onClick}
      className="group relative rounded-2xl border border-[#1a1a1a] bg-[#141414] overflow-hidden cursor-pointer transition-all duration-300 hover:border-[#262626] hover:shadow-xl hover:scale-[1.01]"
    >
      {/* Thumbnail / preview */}
      <div className="h-40 relative overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(135deg, ${brandColor}15, ${brandColor}05, #141414)`,
          }}
        />

        {/* Status overlay */}
        {job.status === "done" && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-white/10 backdrop-blur-md border border-white/10 flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
          </div>
        )}

        {job.status !== "done" && job.status !== "failed" && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div className="text-2xl font-bold text-white/60">{job.progress}%</div>
              <div className="text-xs text-white/30 mt-1">{job.current_stage}</div>
            </div>
          </div>
        )}

        {job.status === "failed" && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-3xl">❌</span>
          </div>
        )}

        {/* Gradient overlay for text */}
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-[#141414] to-transparent" />
      </div>

      {/* Info */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-white/90 truncate flex-1 mr-2">
            {productName}
          </h3>
          <StatusBadge status={job.status} />
        </div>

        <div className="flex items-center justify-between">
          <p className="text-xs text-[#525252] truncate flex-1">{job.url}</p>
          <p className="text-xs text-[#525252] ml-2 flex-shrink-0">{date}</p>
        </div>
      </div>
    </div>
  );
}

// ─── Main Dashboard ──────────────────────────────────────────────────────────

export default function DashboardPage() {
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [credits, setCredits] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);

  useEffect(() => {
    async function loadData() {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      const mockUser = {
        id: "263f59ed-4be5-4222-9b6b-0cc30ad46f43",
        email: "test@promogen.com"
      };
      
      const targetUser = authUser || mockUser;

      setUser({ id: targetUser.id, email: targetUser.email || "" });

      // Fetch credits
      const { data: userData } = await supabase
        .from("users")
        .select("credits")
        .eq("id", targetUser.id)
        .single();

      if (userData) setCredits(userData.credits);

      // Fetch jobs
      const { data: jobsData } = await supabase
        .from("jobs")
        .select("*")
        .eq("user_id", targetUser.id)
        .order("created_at", { ascending: false });

      if (jobsData) setJobs(jobsData as Job[]);
      setLoading(false);
    }

    loadData();
  }, []);

  // ── Not logged in ──────────────────────────────────────────────────────────
  if (!loading && !user) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-6">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#EC4899] flex items-center justify-center text-white text-2xl font-bold mb-6">
          P
        </div>
        <h1 className="text-2xl font-bold mb-3">Sign in to PromoGen</h1>
        <p className="text-[#737373] text-center max-w-sm mb-8">
          Sign in with your account to view your videos and generate new ones.
        </p>
        <button
          onClick={() => router.push("/")}
          className="px-8 py-3 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-semibold hover:shadow-[0_0_25px_rgba(99,102,241,0.4)] transition-all"
        >
          Go to Home
        </button>
      </main>
    );
  }

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-[#6366F1] border-t-transparent rounded-full" />
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      {/* Header */}
      <header className="border-b border-[#1a1a1a] px-8 py-5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/")}
              className="flex items-center gap-2"
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#6366F1] to-[#EC4899] flex items-center justify-center text-white text-sm font-bold">
                P
              </div>
              <span className="text-lg font-semibold tracking-tight">
                PromoGen
              </span>
            </button>
          </div>

          <div className="flex items-center gap-4">
            {/* Credits */}
            <div className="px-4 py-2 rounded-xl bg-[#141414] border border-[#1a1a1a] flex items-center gap-2">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#6366F1"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M12 6v12" />
                <path d="M6 12h12" />
              </svg>
              <span className="text-sm">
                <span className="text-[#818CF8] font-bold">{credits ?? 0}</span>{" "}
                <span className="text-[#737373]">credits</span>
              </span>
            </div>

            {/* User email */}
            <span className="text-sm text-[#525252]">
              {user?.email}
            </span>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-8 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold">Your Videos</h1>
            <p className="text-sm text-[#737373] mt-1">
              {jobs.length} video{jobs.length !== 1 ? "s" : ""} generated
            </p>
          </div>
          <button
            onClick={() => router.push("/")}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-sm font-semibold hover:shadow-[0_0_25px_rgba(99,102,241,0.4)] hover:scale-[1.02] active:scale-[0.98] transition-all"
          >
            + New Video
          </button>
        </div>

        {/* Empty state */}
        {jobs.length === 0 && (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">🎬</div>
            <h2 className="text-xl font-semibold mb-2 text-[#a3a3a3]">
              No videos yet
            </h2>
            <p className="text-sm text-[#525252] mb-6">
              Generate your first promo video by pasting a URL.
            </p>
            <button
              onClick={() => router.push("/")}
              className="px-8 py-3 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-semibold hover:shadow-[0_0_25px_rgba(99,102,241,0.4)] transition-all"
            >
              Create Your First Video
            </button>
          </div>
        )}

        {/* Job Grid */}
        {jobs.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {jobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                onClick={() => router.push(`/video/${job.id}`)}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
