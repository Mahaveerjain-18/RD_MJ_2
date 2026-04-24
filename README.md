# 🎬 PromoGen

> **AI-Powered Promotional Video Generator** — Paste any website URL, get a cinematic 1080p promo video in ~3 minutes.

PromoGen is a SaaS platform that transforms any website into a fully animated, professionally narrated promotional video. The entire pipeline — from web scraping to final MP4 — is automated using AI.

---

## 🏗️ Architecture

```
User pastes URL
       │
       ▼
┌─────────────────────────────────────────────────────────────┐
│  Next.js Frontend (App Router)                              │
│  ┌──────────┐  ┌──────────────┐  ┌───────────────────────┐  │
│  │ Landing   │  │  Dashboard   │  │  Video Result Page    │  │
│  │ + URLInput│  │  (History)   │  │  + ProgressTracker    │  │
│  └────┬─────┘  └──────────────┘  │  + VideoPlayer        │  │
│       │                          └───────────────────────┘  │
│       ▼                                                     │
│  ┌──────────────────────┐                                   │
│  │ POST /api/generate   │──── Creates job in Supabase       │
│  │ GET  /api/status/:id │──── Polls job status              │
│  │ GET  /api/download/:id│──── Signed download URL          │
│  │ POST /api/webhook/rp │──── Razorpay payment webhook      │
│  └──────────┬───────────┘                                   │
└─────────────┼───────────────────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────────────────┐
│  BullMQ Job Queue (Upstash Redis)                           │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│  Worker Server (Railway)                                    │
│                                                             │
│  Pipeline Steps:                                            │
│  1. 🌐 Scrape ─────────── Firecrawl API                    │
│  2. 🧠 Storyboard ─────── Gemini 1.5 Pro                   │
│  3. 🎬 Record Scenes ──── Puppeteer + Screen Recorder       │
│  4. 🎙️ Voiceover ──────── Deepgram TTS                     │
│  5. 🎞️ Render Video ───── Remotion (renderMedia)           │
│  6. ☁️ Upload ──────────── Supabase Storage                 │
└─────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack

| Layer            | Technology                          |
|------------------|-------------------------------------|
| Frontend         | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| Backend          | Next.js API Routes                  |
| Database + Auth  | Supabase (PostgreSQL + Auth)        |
| File Storage     | Supabase Storage                    |
| Job Queue        | BullMQ + Upstash Redis              |
| Worker Server    | Node.js on Railway                  |
| Web Scraping     | Firecrawl API                       |
| AI Brain         | Google Gemini 1.5 Pro               |
| Screen Recording | Puppeteer + puppeteer-screen-recorder |
| Voiceover        | Deepgram TTS API                    |
| Video Rendering  | Remotion (renderMedia)              |
| Payments         | Razorpay                            |

---

## 📁 Project Structure

```
promogen/
├── src/
│   ├── app/
│   │   ├── page.tsx                    # Landing page + URL input
│   │   ├── dashboard/page.tsx          # User's video history
│   │   ├── video/[jobId]/page.tsx      # Video result + progress page
│   │   └── api/
│   │       ├── generate/route.ts       # POST - Create video gen job
│   │       ├── status/[jobId]/route.ts # GET  - Poll job status
│   │       ├── download/[jobId]/route.ts # GET - Get download URL
│   │       └── webhook/razorpay/route.ts # POST - Payment webhook
│   ├── components/
│   │   ├── URLInput.tsx                # URL input with validation
│   │   ├── ProgressTracker.tsx         # Real-time pipeline progress
│   │   └── VideoPlayer.tsx            # Custom video player
│   ├── lib/
│   │   ├── supabase.ts                # Supabase client config
│   │   ├── gemini.ts                  # Gemini AI client
│   │   ├── firecrawl.ts              # Firecrawl scraping client
│   │   ├── deepgram.ts               # Deepgram TTS client
│   │   └── queue.ts                   # BullMQ queue config
│   └── types/
│       ├── storyboard.ts              # Storyboard type definitions
│       └── job.ts                     # Job type definitions
├── worker/
│   ├── index.ts                       # Main worker process
│   └── pipeline/
│       ├── scrape.ts                  # Step 1: Web scraping
│       ├── generateStoryboard.ts      # Step 2: AI storyboard
│       ├── recordScenes.ts            # Step 3: Screen recording
│       ├── generateVoiceover.ts       # Step 4: TTS voiceover
│       ├── renderVideo.ts             # Step 5: Remotion render
│       └── upload.ts                  # Step 6: Upload to storage
├── remotion/
│   └── src/
│       ├── index.ts                   # Remotion entry point
│       ├── Root.tsx                    # Composition definitions
│       ├── PromoVideo.tsx             # Main video composition
│       └── scenes/
│           ├── HookScene.tsx          # Opening hook scene
│           ├── FeatureScene.tsx        # Feature showcase scene
│           ├── PricingScene.tsx        # Pricing display scene
│           └── CTAScene.tsx           # Call-to-action closing scene
├── .env.local                         # Environment variables
├── package.json
├── tsconfig.json
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- npm
- FFmpeg installed locally (`brew install ffmpeg` on macOS)
- Redis (or Upstash Redis account)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy and fill in your API keys in `.env.local`:

```
FIRECRAWL_API_KEY=your_key
GEMINI_API_KEY=your_key
DEEPGRAM_API_KEY=your_key
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
UPSTASH_REDIS_URL=rediss://your-redis-url
UPSTASH_REDIS_TOKEN=your_token
RAZORPAY_KEY_ID=your_key_id
RAZORPAY_KEY_SECRET=your_secret
```

### 3. Set up Supabase

Create the `jobs` table in your Supabase project:

```sql
CREATE TABLE jobs (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  target_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  progress INTEGER DEFAULT 0,
  current_step TEXT DEFAULT 'Waiting in queue...',
  video_url TEXT,
  thumbnail_url TEXT,
  video_duration_seconds INTEGER,
  error_message TEXT,
  storyboard_json JSONB,
  is_paid BOOLEAN DEFAULT FALSE,
  payment_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);
```

Create a Storage bucket named `promogen-videos`.

### 4. Run the development server

```bash
npm run dev
```

### 5. Run the worker (separate terminal)

```bash
npx tsx worker/index.ts
```

---

## 📦 Pipeline Flow

1. **User Pastes URL** → Frontend sends POST to `/api/generate`
2. **Job Created** → Saved to Supabase + enqueued in BullMQ
3. **Worker Picks Up Job** → Executes 6-step pipeline:
   - **Scrape**: Firecrawl extracts website content as markdown
   - **Storyboard**: Gemini 1.5 Pro generates structured scene JSON
   - **Record**: Puppeteer opens site and records each scene viewport
   - **Voiceover**: Deepgram TTS generates MP3 narration per scene
   - **Render**: Remotion composites recordings + audio + overlays → MP4
   - **Upload**: Final video uploaded to Supabase Storage
4. **User Gets Video** → ProgressTracker polls until complete → VideoPlayer loads

---

## 📄 License

MIT
# RD_MJ_2
