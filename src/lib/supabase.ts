/**
 * Supabase Client Configuration
 * Provides browser-side, server-side, and Realtime-enabled Supabase clients.
 *
 * - `supabase`      → Browser-side client (anon key, respects RLS)
 * - `supabaseAdmin` → Server-side client (service role key, bypasses RLS)
 *
 * Realtime is enabled on the `jobs` table so the frontend
 * can subscribe to live status/progress changes.
 */

import { createClient, SupabaseClient } from "@supabase/supabase-js";

// ─── Environment Variables ───────────────────────────────────────────────────

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "placeholder-service-key";

// ─── Browser Client (Anon Key) ──────────────────────────────────────────────

/**
 * Browser-side Supabase client.
 * Uses the anon key and respects Row Level Security.
 * Safe to use in client components.
 *
 * Realtime is enabled so components can subscribe to
 * live changes on the `jobs` table via Postgres Changes.
 */
export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

// ─── Server / Admin Client (Service Role Key) ───────────────────────────────

/**
 * Server-side Supabase client.
 * Uses the service role key and BYPASSES Row Level Security.
 * Use ONLY in:
 *   - Next.js API routes
 *   - Server components
 *   - Worker processes
 */
export const supabaseAdmin: SupabaseClient = createClient(
  supabaseUrl,
  supabaseServiceRoleKey,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);

// ─── Typed Database Helpers ──────────────────────────────────────────────────

/**
 * Subscribe to real-time job status updates.
 * Uses Supabase Realtime Postgres Changes.
 *
 * @param jobId  - The job UUID to listen to
 * @param onUpdate - Callback fired on every UPDATE to the row
 * @returns The Realtime channel (call `.unsubscribe()` to clean up)
 */
export function subscribeToJobUpdates(
  jobId: string,
  onUpdate: (payload: Record<string, unknown>) => void
) {
  const channel = supabase
    .channel(`job-${jobId}`)
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "jobs",
        filter: `id=eq.${jobId}`,
      },
      (payload) => {
        onUpdate(payload.new as Record<string, unknown>);
      }
    )
    .subscribe();

  return channel;
}
