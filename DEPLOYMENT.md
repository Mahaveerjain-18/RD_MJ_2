# PromoGen — Deployment Guide

Complete step-by-step instructions to deploy the PromoGen video generation platform.

---

## Architecture Overview

```
┌──────────────────┐     ┌──────────────┐     ┌──────────────────┐
│   Vercel          │────▶│  Supabase    │◀────│  Railway Worker  │
│   (Next.js)       │     │  (DB + Auth) │     │  (BullMQ + FFmpeg)│
│                   │     │              │     │                  │
│  - Landing page   │     │  - users     │     │  - Scrape        │
│  - Dashboard      │     │  - jobs      │     │  - AI Script     │
│  - API routes     │     │  - payments  │     │  - Puppeteer     │
│  - Progress UI    │     │  - Storage   │     │  - Deepgram TTS  │
└───────┬───────────┘     └──────────────┘     │  - Remotion      │
        │                                       │  - FFmpeg        │
        │              ┌──────────────┐         └───────┬──────────┘
        └─────────────▶│  Upstash     │◀────────────────┘
                       │  (Redis)     │
                       │  - BullMQ    │
                       └──────────────┘
```

---

## 1. Supabase Setup

### Create Project
1. Go to [supabase.com](https://supabase.com) → New Project
2. Note your **Project URL** and **Anon Key** (Settings → API)
3. Note your **Service Role Key** (Settings → API → service_role)

### Run Database Migration
In Supabase SQL Editor, run:

```sql
-- File: supabase/migrations/001_initial.sql
-- This creates the users, jobs, and payments tables
```

Copy the contents of `supabase/migrations/001_initial.sql` into the SQL editor and execute.

### Enable Realtime
1. Go to Database → Replication
2. Enable Realtime for the **jobs** table
3. This powers the live progress UI

### Create Storage Bucket
1. Go to Storage → New Bucket
2. Name: `promo-videos`
3. Set to **Public** or use signed URLs (our API uses signed URLs)
4. File size limit: 500MB

### Configure RLS (Row Level Security)
The migration includes RLS policies, but verify:
- `users`: Users can read/update their own row
- `jobs`: Users can read their own jobs
- `payments`: Users can read their own payments

---

## 2. Get API Keys

### Firecrawl (Web Scraping)
1. Go to [firecrawl.dev](https://firecrawl.dev)
2. Sign up → API Keys → Create Key
3. Free tier: 500 pages/month

### Google Gemini (AI Storyboard)
1. Go to [aistudio.google.com](https://aistudio.google.com)
2. Get API Key → Create key
3. Use model: `gemini-1.5-pro`

### Deepgram (Text-to-Speech)
1. Go to [deepgram.com](https://deepgram.com)
2. Sign up → Settings → API Keys → Create Key
3. Free tier: $200 credit
4. Model used: `aura-asteria-en`

### Razorpay (Payments) — Optional
1. Go to [razorpay.com](https://razorpay.com)
2. Sign up → Settings → API Keys
3. Create a webhook:
   - URL: `https://your-domain.com/api/webhook/razorpay`
   - Events: `payment.captured`
   - Note the webhook secret

### Upstash Redis (Job Queue)
1. Go to [upstash.com](https://upstash.com)
2. Create a Redis database
3. Copy the **Redis REST URL** (starts with `rediss://`)

---

## 3. Deploy Next.js Frontend to Vercel

### Connect Repository
1. Go to [vercel.com](https://vercel.com) → Import Project
2. Connect your GitHub repository
3. Framework: **Next.js** (auto-detected)

### Set Environment Variables
In Vercel → Settings → Environment Variables, add:

| Variable | Value | Where to get it |
|----------|-------|-----------------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxx.supabase.co` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJ...` | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJ...` | Supabase → Settings → API |
| `UPSTASH_REDIS_URL` | `rediss://...` | Upstash dashboard |
| `RAZORPAY_WEBHOOK_SECRET` | `whsec_...` | Razorpay webhook settings |

### Deploy
```bash
vercel --prod
```

---

## 4. Deploy Worker to Railway

### Create Service
1. Go to [railway.app](https://railway.app) → New Project
2. Connect your GitHub repository
3. Select **Dockerfile.worker** as the Dockerfile

### Set Environment Variables
In Railway → Variables, add:

| Variable | Value |
|----------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Same as Vercel |
| `SUPABASE_SERVICE_ROLE_KEY` | Same as Vercel |
| `UPSTASH_REDIS_URL` | Same as Vercel |
| `FIRECRAWL_API_KEY` | From Firecrawl dashboard |
| `GEMINI_API_KEY` | From Google AI Studio |
| `DEEPGRAM_API_KEY` | From Deepgram dashboard |
| `PUPPETEER_EXECUTABLE_PATH` | `/usr/bin/chromium` |
| `HEALTH_PORT` | `3001` |

### Configure
- **Start Command**: `node worker/dist/index.js`
- **Health Check**: `/health` on port `3001`
- **Restart Policy**: On failure (max 5 retries)

### Deploy
Railway auto-deploys on push. Or manually:
```bash
railway up
```

---

## 5. Connect Everything

### Verify Redis Connection
Both Vercel (API routes) and Railway (worker) must connect to the **same** Upstash Redis instance. The API pushes jobs, the worker consumes them.

### Verify Supabase Connection
- Frontend uses `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` (client-side, RLS)
- API routes use `SUPABASE_SERVICE_ROLE_KEY` (server-side, bypasses RLS)
- Worker uses `SUPABASE_SERVICE_ROLE_KEY` for job status updates

### Test Health Check
```bash
curl https://your-railway-url.up.railway.app/health
# Expected: {"status":"ok","uptime":123,"queueDepth":0,"timestamp":"..."}
```

---

## 6. Test First Video Generation

### Option A: Using the UI
1. Open your Vercel URL
2. Sign up / log in
3. Paste a URL (e.g., `https://supabase.com`)
4. Click "Generate Video"
5. Watch the progress ring fill up
6. Download the final MP4

### Option B: Using the E2E Test Script
```bash
# Set up auth (get your session cookie from browser DevTools)
export E2E_AUTH_COOKIE="sb-xxx-auth-token=..."
export E2E_BASE_URL="https://your-vercel-url.vercel.app"

# Run the test
npm run test:e2e
```

### Option C: Using cURL
```bash
# Generate
curl -X POST https://your-url.vercel.app/api/generate \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-xxx-auth-token=..." \
  -d '{"url": "https://supabase.com"}'

# Poll status (replace JOB_ID)
curl https://your-url.vercel.app/api/status/JOB_ID \
  -H "Cookie: sb-xxx-auth-token=..."

# Download
curl https://your-url.vercel.app/api/download/JOB_ID \
  -H "Cookie: sb-xxx-auth-token=..."
```

---

## 7. Troubleshooting

### Worker not picking up jobs
- Check Redis connection: both Vercel and Railway must use the same `UPSTASH_REDIS_URL`
- Check worker logs: `railway logs`
- Hit health endpoint: `curl <railway-url>/health`

### Puppeteer crashes
- Ensure `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium` is set
- Railway needs at least 1GB RAM for Puppeteer
- Check for missing system libs in Dockerfile

### Remotion render fails
- FFmpeg must be installed (included in Dockerfile)
- Ensure temp directory `/tmp/assets/` is writable
- Check for OOM: Remotion needs ~2GB RAM for 1080p rendering

### Supabase Realtime not working
- Verify Realtime is enabled for the `jobs` table
- Check that RLS policies allow the user to read their own jobs
- Browser console should show Supabase channel subscription

### Payment webhook not firing
- Verify webhook URL is correct: `https://your-domain.com/api/webhook/razorpay`
- Check Razorpay dashboard → Webhooks → Recent deliveries
- Ensure `RAZORPAY_WEBHOOK_SECRET` matches

---

## 8. Environment Variables Summary

```bash
# ─── Supabase ─────────────────────────────────────
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# ─── Redis (Upstash) ─────────────────────────────
UPSTASH_REDIS_URL=rediss://default:xxx@xxx.upstash.io:6379

# ─── AI Services ─────────────────────────────────
FIRECRAWL_API_KEY=fc-xxx
GEMINI_API_KEY=AIza...
DEEPGRAM_API_KEY=xxx

# ─── Payments (optional) ─────────────────────────
RAZORPAY_WEBHOOK_SECRET=whsec_xxx

# ─── Worker ──────────────────────────────────────
PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
HEALTH_PORT=3001
```

---

## Resource Recommendations

| Service | Plan | Cost |
|---------|------|------|
| **Vercel** | Hobby (free) | $0/mo |
| **Supabase** | Free tier | $0/mo |
| **Upstash Redis** | Free tier (10K commands/day) | $0/mo |
| **Railway** | Developer ($5 credit) | ~$5/mo |
| **Firecrawl** | Free (500 pages/mo) | $0/mo |
| **Gemini** | Free tier (60 RPM) | $0/mo |
| **Deepgram** | $200 free credit | $0 initially |

**Total estimated cost: ~$5/month** (Railway compute for the worker)
