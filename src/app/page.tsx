"use client";

import URLInput from "@/components/URLInput";

const FEATURES = [
  {
    icon: "🎬",
    title: "1080p HD",
    desc: "Cinematic quality output",
  },
  {
    icon: "⏱️",
    title: "60-90 Seconds",
    desc: "Perfect promo length",
  },
  {
    icon: "🎙️",
    title: "AI Voiceover",
    desc: "Natural narration",
  },
  {
    icon: "✨",
    title: "Animated",
    desc: "Premium motion design",
  },
];

const EXAMPLES = [
  { name: "SaaS Dashboard", color: "#6366F1" },
  { name: "E-Commerce Store", color: "#EC4899" },
  { name: "Developer Tool", color: "#10B981" },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen flex flex-col">
      {/* Nav */}
      <nav className="flex items-center justify-between px-8 py-5 border-b border-[#1a1a1a]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#6366F1] to-[#EC4899] flex items-center justify-center text-white text-sm font-bold">
            P
          </div>
          <span className="text-lg font-semibold tracking-tight">PromoGen</span>
        </div>
        <div className="flex items-center gap-6 text-sm text-[#737373]">
          <a href="#how-it-works" className="hover:text-white transition-colors">
            How it Works
          </a>
          <a href="/dashboard" className="hover:text-white transition-colors">
            Dashboard
          </a>
          <a
            href="/dashboard"
            className="px-4 py-2 rounded-lg bg-[#1a1a1a] border border-[#262626] text-white hover:bg-[#262626] transition-colors"
          >
            Sign In
          </a>
        </div>
      </nav>

      {/* Hero */}
      <section className="flex-1 flex flex-col items-center justify-center px-6 pt-20 pb-12">
        {/* Badge */}
        <div className="mb-8 px-4 py-1.5 rounded-full border border-[#262626] bg-[#141414] text-sm text-[#737373] flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
          AI-Powered Video Generation
        </div>

        {/* Headline */}
        <h1 className="text-5xl md:text-7xl font-extrabold text-center leading-[1.1] tracking-tight max-w-4xl mb-6">
          Turn any website into a{" "}
          <span className="gradient-text">stunning promo video</span>
        </h1>

        {/* Subheadline */}
        <p className="text-lg md:text-xl text-[#737373] text-center max-w-2xl mb-12 leading-relaxed">
          Paste a URL. Get a cinematic 60-second promotional video in 3 minutes.
          <br className="hidden md:block" />
          No editing skills needed. No templates. Just AI magic.
        </p>

        {/* URL Input */}
        <URLInput />

        {/* Trust signals */}
        <div className="flex flex-wrap items-center justify-center gap-6 mt-10 text-sm text-[#525252]">
          {FEATURES.map((f) => (
            <div key={f.title} className="flex items-center gap-2">
              <span className="text-base">{f.icon}</span>
              <span>
                <span className="text-[#a3a3a3] font-medium">{f.title}</span>{" "}
                <span className="hidden sm:inline">• {f.desc}</span>
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Example outputs */}
      <section className="px-6 pb-20">
        <p className="text-center text-sm text-[#525252] mb-8 uppercase tracking-widest font-medium">
          Example Outputs
        </p>
        <div className="flex justify-center gap-6 flex-wrap">
          {EXAMPLES.map((ex) => (
            <div
              key={ex.name}
              className="group relative w-80 h-48 rounded-2xl border border-[#1a1a1a] bg-[#141414] overflow-hidden transition-all duration-500 hover:border-[#262626] hover:scale-[1.02] hover:shadow-2xl cursor-pointer"
            >
              {/* Mock video preview */}
              <div
                className="absolute inset-0 opacity-20 group-hover:opacity-30 transition-opacity"
                style={{
                  background: `linear-gradient(135deg, ${ex.color}20, ${ex.color}05)`,
                }}
              />

              {/* Play icon */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center bg-white/10 backdrop-blur-md border border-white/10 group-hover:scale-110 transition-transform"
                  style={{ boxShadow: `0 0 30px ${ex.color}30` }}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="white"
                  >
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
              </div>

              {/* Label */}
              <div className="absolute bottom-4 left-4">
                <p className="text-sm font-medium text-white/80">{ex.name}</p>
                <p className="text-xs text-white/40">60s • 1080p</p>
              </div>

              {/* Shimmer lines */}
              <div className="absolute top-4 left-4 right-4 space-y-2">
                <div
                  className="h-2 rounded-full opacity-10"
                  style={{ background: ex.color, width: "60%" }}
                />
                <div
                  className="h-1.5 rounded-full opacity-5"
                  style={{ background: ex.color, width: "40%" }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className="px-6 py-20 border-t border-[#1a1a1a]"
      >
        <h2 className="text-3xl font-bold text-center mb-16">
          How it works
        </h2>
        <div className="max-w-4xl mx-auto grid md:grid-cols-3 gap-8">
          {[
            {
              step: "01",
              title: "Paste your URL",
              desc: "Drop in any website link — landing page, SaaS app, or product site.",
            },
            {
              step: "02",
              title: "AI creates your video",
              desc: "Our AI scrapes, scripts, records, narrates, and animates — fully automated.",
            },
            {
              step: "03",
              title: "Download & share",
              desc: "Get a polished 1080p MP4 ready for social media, ads, or your pitch deck.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="p-6 rounded-2xl border border-[#1a1a1a] bg-[#141414] hover:border-[#262626] transition-colors"
            >
              <span className="text-4xl font-black text-[#6366F1]/20 mb-4 block">
                {item.step}
              </span>
              <h3 className="text-lg font-semibold mb-2">{item.title}</h3>
              <p className="text-sm text-[#737373] leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="px-8 py-6 border-t border-[#1a1a1a] text-center text-sm text-[#525252]">
        © {new Date().getFullYear()} PromoGen. AI-powered video generation.
      </footer>
    </main>
  );
}
