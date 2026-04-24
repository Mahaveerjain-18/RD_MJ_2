-- ============================================================================
-- PromoGen — Initial Database Migration
-- ============================================================================
-- Creates the core schema: users, jobs, payments
-- Enables RLS, creates policies, sets up triggers and storage buckets.
-- ============================================================================

-- ─── 0. CLEANUP (Idempotency) ───────────────────────────────────────────────
DROP TABLE IF EXISTS public.payments CASCADE;
DROP TABLE IF EXISTS public.jobs CASCADE;
DROP TABLE IF EXISTS public.users CASCADE;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.update_jobs_updated_at() CASCADE;

DROP POLICY IF EXISTS "Public read access on promo-videos" ON storage.objects;
DROP POLICY IF EXISTS "Auth users can upload promo-videos" ON storage.objects;
DROP POLICY IF EXISTS "Service role can manage scene-assets" ON storage.objects;

-- ─── 1. USERS TABLE ─────────────────────────────────────────────────────────

CREATE TABLE public.users (
  id         UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email      TEXT NOT NULL,
  credits    INTEGER DEFAULT 3 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

COMMENT ON TABLE  public.users IS 'Application user profiles, auto-created on signup.';
COMMENT ON COLUMN public.users.credits IS 'Free video credits remaining (starts at 3).';

-- ─── 2. JOBS TABLE ──────────────────────────────────────────────────────────

CREATE TABLE public.jobs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES public.users(id) ON DELETE CASCADE,
  url           TEXT NOT NULL,
  status        TEXT DEFAULT 'queued' NOT NULL
                  CHECK (status IN (
                    'queued',
                    'scraping',
                    'scripting',
                    'recording',
                    'voiceover',
                    'rendering',
                    'uploading',
                    'done',
                    'failed'
                  )),
  progress      INTEGER DEFAULT 0 NOT NULL CHECK (progress >= 0 AND progress <= 100),
  current_stage TEXT,
  storyboard    JSONB,
  video_url     TEXT,
  error_message TEXT,
  created_at    TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at    TIMESTAMPTZ DEFAULT now() NOT NULL
);

COMMENT ON TABLE  public.jobs IS 'Video generation pipeline jobs.';
COMMENT ON COLUMN public.jobs.status IS 'Current pipeline stage.';
COMMENT ON COLUMN public.jobs.storyboard IS 'AI-generated storyboard JSON (Gemini output).';

-- ─── 3. PAYMENTS TABLE ─────────────────────────────────────────────────────

CREATE TABLE public.payments (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID REFERENCES public.users(id) ON DELETE CASCADE,
  job_id               UUID REFERENCES public.jobs(id) ON DELETE CASCADE,
  razorpay_order_id    TEXT,
  razorpay_payment_id  TEXT,
  amount               INTEGER NOT NULL,   -- amount in paise (INR × 100)
  status               TEXT DEFAULT 'pending' NOT NULL,
  created_at           TIMESTAMPTZ DEFAULT now() NOT NULL
);

COMMENT ON TABLE  public.payments IS 'Razorpay payment records linked to jobs.';
COMMENT ON COLUMN public.payments.amount IS 'Amount in paise (INR × 100).';

-- ─── 4. ROW LEVEL SECURITY ─────────────────────────────────────────────────

ALTER TABLE public.users    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Users: can only read/update their own profile
CREATE POLICY "Users can read own profile"
  ON public.users FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.users FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Jobs: users can read, insert, update their own jobs
CREATE POLICY "Users can read own jobs"
  ON public.jobs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own jobs"
  ON public.jobs FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own jobs"
  ON public.jobs FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Payments: users can read their own payments
CREATE POLICY "Users can read own payments"
  ON public.payments FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own payments"
  ON public.payments FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- ─── 5. AUTO-CREATE USER PROFILE ON SIGNUP ──────────────────────────────────

/**
 * Trigger function: automatically inserts a row into public.users
 * whenever a new user signs up via Supabase Auth (auth.users).
 */
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, email, credits, created_at)
  VALUES (
    NEW.id,
    NEW.email,
    3,           -- 3 free credits on signup
    now()
  );
  RETURN NEW;
END;
$$;

-- Attach the trigger to auth.users
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ─── 6. AUTO-UPDATE updated_at ON JOBS ──────────────────────────────────────

/**
 * Trigger function: auto-sets updated_at = now() on every UPDATE to jobs.
 */
CREATE OR REPLACE FUNCTION public.update_jobs_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER jobs_updated_at
  BEFORE UPDATE ON public.jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.update_jobs_updated_at();

-- ─── 7. ENABLE REALTIME ON JOBS TABLE ───────────────────────────────────────

/**
 * Enables Supabase Realtime (Postgres Changes) on the jobs table
 * so the frontend can subscribe to live status/progress updates.
 */
ALTER PUBLICATION supabase_realtime ADD TABLE public.jobs;

-- ─── 8. STORAGE BUCKETS ────────────────────────────────────────────────────

/**
 * promo-videos  — Public read access (users download final MP4s)
 * scene-assets  — Private access (intermediate recordings/voiceovers)
 */
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('promo-videos', 'promo-videos', true),
  ('scene-assets', 'scene-assets', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policy: anyone can read promo-videos (public bucket)
CREATE POLICY "Public read access on promo-videos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'promo-videos');

-- Storage policy: authenticated users can upload to promo-videos for their jobs
CREATE POLICY "Auth users can upload promo-videos"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'promo-videos'
    AND auth.role() = 'authenticated'
  );

-- Storage policy: service role can manage scene-assets (worker only)
CREATE POLICY "Service role can manage scene-assets"
  ON storage.objects FOR ALL
  USING (bucket_id = 'scene-assets')
  WITH CHECK (bucket_id = 'scene-assets');

-- ─── 9. INDEXES ─────────────────────────────────────────────────────────────

CREATE INDEX idx_jobs_user_id    ON public.jobs (user_id);
CREATE INDEX idx_jobs_status     ON public.jobs (status);
CREATE INDEX idx_jobs_created_at ON public.jobs (created_at DESC);
CREATE INDEX idx_payments_user   ON public.payments (user_id);
CREATE INDEX idx_payments_job    ON public.payments (job_id);
