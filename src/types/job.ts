/**
 * Job & Database Types
 * TypeScript interfaces that mirror the Supabase schema exactly.
 * Keep in sync with: supabase/migrations/001_initial.sql
 */

import { Storyboard } from "./storyboard";

// ─── Enums ───────────────────────────────────────────────────────────────────

/**
 * Matches the CHECK constraint on jobs.status.
 */
export type JobStatus =
  | "queued"
  | "scraping"
  | "scripting"
  | "recording"
  | "voiceover"
  | "rendering"
  | "uploading"
  | "done"
  | "failed";

/**
 * Matches payments.status column.
 */
export type PaymentStatus = "pending" | "captured" | "failed" | "refunded";

// ─── Database Row Types ──────────────────────────────────────────────────────

/**
 * Mirrors public.users table.
 */
export interface User {
  id: string;           // uuid, references auth.users
  email: string;
  credits: number;      // default 3
  created_at: string;   // timestamptz
}

/**
 * Mirrors public.jobs table.
 */
export interface Job {
  id: string;                  // uuid, default gen_random_uuid()
  user_id: string;             // uuid, references users(id)
  url: string;                 // target website URL
  status: JobStatus;           // default 'queued'
  progress: number;            // 0-100
  current_stage: string | null;
  storyboard: Storyboard | null;  // jsonb
  video_url: string | null;
  error_message: string | null;
  created_at: string;          // timestamptz
  updated_at: string;          // timestamptz
}

/**
 * Mirrors public.payments table.
 */
export interface Payment {
  id: string;                          // uuid, default gen_random_uuid()
  user_id: string;                     // uuid, references users(id)
  job_id: string;                      // uuid, references jobs(id)
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  amount: number;                      // in paise (INR × 100)
  status: PaymentStatus;               // default 'pending'
  created_at: string;                  // timestamptz
}

// ─── API Request / Response Types ────────────────────────────────────────────

/**
 * POST /api/generate — request body.
 */
export interface CreateJobRequest {
  url: string;
}

/**
 * GET /api/status/[jobId] — response body.
 */
export interface JobStatusResponse {
  id: string;
  status: JobStatus;
  progress: number;
  currentStage: string | null;
  videoUrl: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Realtime payload shape when subscribing to jobs table changes.
 */
export interface JobRealtimePayload {
  id: string;
  status: JobStatus;
  progress: number;
  current_stage: string | null;
  video_url: string | null;
  error_message: string | null;
  updated_at: string;
}

// ─── Pipeline Internal Types ─────────────────────────────────────────────────

/**
 * Data passed to the BullMQ worker when a job is enqueued.
 */
export interface JobQueuePayload {
  jobId: string;
  userId: string;
  targetUrl: string;
}
