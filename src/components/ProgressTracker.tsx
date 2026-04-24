"use client";

import { useEffect, useState } from "react";
import { JobStatus } from "@/types/job";

interface ProgressTrackerProps {
  jobId: string;
  onComplete?: (videoUrl: string) => void;
  onError?: (error: string) => void;
}

const PIPELINE_STEPS: { status: JobStatus; label: string; icon: string }[] = [
  { status: "queued", label: "Queued", icon: "⏳" },
  { status: "scraping", label: "Scraping Website", icon: "🌐" },
  { status: "scripting", label: "AI Storyboard", icon: "🧠" },
  { status: "recording", label: "Recording Scenes", icon: "🎬" },
  { status: "voiceover", label: "Generating Voiceover", icon: "🎙️" },
  { status: "rendering", label: "Rendering Video", icon: "🎞️" },
  { status: "uploading", label: "Uploading", icon: "☁️" },
  { status: "done", label: "Complete!", icon: "✅" },
];

/**
 * ProgressTracker Component
 * Real-time progress indicator that polls the job status API
 * and displays a cinematic pipeline visualization.
 */
export default function ProgressTracker({ jobId, onComplete, onError }: ProgressTrackerProps) {
  const [currentStatus, setCurrentStatus] = useState<JobStatus>("queued");
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState("Waiting in queue...");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!jobId) return;

    const pollInterval = setInterval(async () => {
      try {
        const res = await fetch(`/api/status/${jobId}`);
        if (!res.ok) throw new Error("Failed to fetch status");

        const data = await res.json();
        setCurrentStatus(data.status);
        setProgress(data.progress);
        setCurrentStep(data.currentStage || "Processing...");

        if (data.status === "done") {
          clearInterval(pollInterval);
          onComplete?.(data.videoUrl);
        }

        if (data.status === "failed") {
          clearInterval(pollInterval);
          setError(data.errorMessage || "An unknown error occurred");
          onError?.(data.errorMessage);
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    }, 2000);

    return () => clearInterval(pollInterval);
  }, [jobId, onComplete, onError]);

  const currentStepIndex = PIPELINE_STEPS.findIndex((s) => s.status === currentStatus);

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="bg-gray-900/80 backdrop-blur-xl rounded-2xl border border-white/10 p-8">
        {/* Progress bar */}
        <div className="relative mb-8">
          <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-cyan-400 rounded-full transition-all duration-700 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-right text-sm text-gray-400 mt-2">{progress}%</p>
        </div>

        {/* Current step label */}
        <p className="text-center text-lg text-white font-medium mb-6">{currentStep}</p>

        {/* Pipeline steps */}
        <div className="space-y-3">
          {PIPELINE_STEPS.map((step, idx) => {
            const isActive = idx === currentStepIndex;
            const isCompleted = idx < currentStepIndex;
            const isPending = idx > currentStepIndex;

            return (
              <div
                key={step.status}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-500 ${
                  isActive
                    ? "bg-violet-500/10 border border-violet-500/30 scale-[1.02]"
                    : isCompleted
                    ? "bg-green-500/5 border border-green-500/10 opacity-60"
                    : "bg-gray-800/30 border border-transparent opacity-30"
                }`}
              >
                <span className="text-xl">{step.icon}</span>
                <span
                  className={`font-medium ${
                    isActive ? "text-violet-300" : isCompleted ? "text-green-400" : "text-gray-500"
                  }`}
                >
                  {step.label}
                </span>
                {isActive && (
                  <div className="ml-auto">
                    <div className="w-5 h-5 border-2 border-violet-400 border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
                {isCompleted && (
                  <span className="ml-auto text-green-400 text-sm">✓</span>
                )}
              </div>
            );
          })}
        </div>

        {/* Error display */}
        {error && (
          <div className="mt-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
            <p className="text-red-400 text-sm">{error}</p>
          </div>
        )}
      </div>
    </div>
  );
}
