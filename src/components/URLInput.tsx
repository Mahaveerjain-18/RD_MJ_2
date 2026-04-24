"use client";

import { useState, useEffect, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function URLInput() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [credits, setCredits] = useState<number | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // Fetch user credits on mount
  useEffect(() => {
    async function fetchCredits() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        setIsLoggedIn(true);
        const { data } = await supabase
          .from("users")
          .select("credits")
          .eq("id", user.id)
          .single();

        if (data) setCredits(data.credits);
      } else {
        // TEMPORARY LOCAL AUTH BYPASS FOR E2E TESTING
        setIsLoggedIn(true);
        setCredits(10);
      }
    }
    fetchCredits();
  }, []);

  function validateUrl(value: string): string {
    if (!value.trim()) return "Please enter a URL";
    if (!value.startsWith("http://") && !value.startsWith("https://"))
      return "URL must start with http:// or https://";
    try {
      const parsed = new URL(value);
      const host = parsed.hostname.toLowerCase();
      if (
        host === "localhost" ||
        host.startsWith("127.") ||
        host.startsWith("192.168.") ||
        host === "0.0.0.0"
      )
        return "Please enter a public website URL";
    } catch {
      return "Please enter a valid URL";
    }
    return "";
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    // Client-side validation
    const validationError = validateUrl(url);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (!isLoggedIn) {
      setError("Please sign in to generate a video");
      return;
    }

    if (credits !== null && credits <= 0) {
      setError("No credits remaining. Purchase more to continue.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Something went wrong");
        setLoading(false);
        return;
      }

      // Redirect to video progress page
      router.push(`/video/${data.jobId}`);
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Credits badge */}
      {isLoggedIn && credits !== null && (
        <div className="flex justify-end mb-3">
          <span className="text-sm px-3 py-1 rounded-full bg-[#1a1a1a] border border-[#262626] text-[#737373]">
            {credits > 0 ? (
              <>
                <span className="text-[#818CF8] font-semibold">{credits}</span>{" "}
                credit{credits !== 1 ? "s" : ""} remaining
              </>
            ) : (
              <button
                onClick={() => router.push("/dashboard")}
                className="text-[#EC4899] hover:text-[#F472B6] font-medium transition-colors"
              >
                Buy Credits →
              </button>
            )}
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="relative">
        {/* Input container */}
        <div
          className={`
            relative flex items-center rounded-2xl border transition-all duration-300
            ${
              error
                ? "border-red-500/60 shadow-[0_0_20px_rgba(239,68,68,0.15)]"
                : "border-[#262626] hover:border-[#404040] focus-within:border-[#6366F1]/60 focus-within:shadow-[0_0_30px_rgba(99,102,241,0.15)]"
            }
            bg-[#141414]
          `}
        >
          {/* Globe icon */}
          <div className="pl-5 text-[#737373]">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M2 12h20" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
          </div>

          <input
            type="text"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError("");
            }}
            placeholder="https://your-product.com"
            className="
              flex-1 bg-transparent border-none outline-none px-4 py-5 text-lg
              text-white placeholder-[#525252] font-light tracking-wide
            "
            disabled={loading}
          />

          <button
            type="submit"
            disabled={loading || (credits !== null && credits <= 0)}
            className={`
              mr-2 px-6 py-3 rounded-xl font-semibold text-sm tracking-wide transition-all duration-300
              ${
                loading
                  ? "bg-[#6366F1]/50 text-white/50 cursor-wait"
                  : credits !== null && credits <= 0
                    ? "bg-[#262626] text-[#525252] cursor-not-allowed"
                    : "bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white hover:shadow-[0_0_25px_rgba(99,102,241,0.4)] hover:scale-[1.02] active:scale-[0.98]"
              }
            `}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg
                  className="animate-spin h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="3"
                    className="opacity-25"
                  />
                  <path
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                    fill="currentColor"
                    className="opacity-75"
                  />
                </svg>
                Starting...
              </span>
            ) : (
              "Generate Video"
            )}
          </button>
        </div>

        {/* Error message */}
        {error && (
          <p className="mt-3 text-red-400 text-sm pl-2 flex items-center gap-1.5">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
            </svg>
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
