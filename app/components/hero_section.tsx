
"use client";

import { useHomepageVideo } from "../hooks/useHomepageVideo";

export default function HeroSection() {
  const {
    videoRef,
    isPlaying,
    setIsPlaying,
    soundEnabled,
    togglePlayback,
    toggleSound,
  } = useHomepageVideo();

  return (
<section className="relative overflow-hidden bg-slate-50 px-5 pb-20 pt-20 text-slate-900 transition-colors dark:bg-[#080f20] dark:text-white sm:px-6 sm:pt-24">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.22),transparent_60%)]" />

      <div className="relative mx-auto max-w-7xl">
        <div className="mx-auto mb-12 max-w-4xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-2 text-sm font-medium text-blue-700 dark:border-blue-400/30 dark:text-blue-300">
            <span className="h-2 w-2 rounded-full bg-blue-400" />
            AI-Powered Advertising Management
          </div>

          <h1 className="mb-6 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Why Pay More to Manage Your{" "}
            <span className="bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
              Google Ads?
            </span>
          </h1>

          <p className="mx-auto mb-9 max-w-3xl text-lg leading-8 text-slate-600 dark:text-slate-300 sm:text-xl">
            Meet AdCampin — your AI-powered advertising partner. Plan
            campaigns, create ads, manage your advertising and track
            performance, all from one platform.
          </p>

          <div className="flex flex-col justify-center gap-4 sm:flex-row">
            <a
              href="/signup"
              className="rounded-xl bg-blue-600 px-8 py-4 font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5 hover:bg-blue-500"
            >
              Get Started
            </a>

            <a
              href="/pricing"
              className="rounded-xl border border-slate-300 bg-white px-8 py-4 font-semibold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-600 dark:bg-white/5 dark:text-white dark:hover:border-blue-400 dark:hover:bg-white/10"
            >
              Explore Pricing
            </a>
          </div>

          <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
            Plans starting at{" "}
            <span className="font-semibold text-slate-900 dark:text-white">₹1,499/month</span>
            {" "}· 18% GST applicable for Indian customers
          </p>
        </div>

        <div className="relative mx-auto max-w-6xl">
          <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-blue-600/30 via-cyan-400/20 to-blue-600/30 blur-xl" />

          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/10 dark:border-white/15 dark:bg-[#101a30] dark:shadow-black/40">
            <video
              ref={videoRef}
              className="aspect-video w-full object-cover"
              src="/videos/adcampin-homepage.mp4"
              playsInline
              preload="auto"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              aria-label="AdCampin advertising platform commercial"
            />

            <div className="absolute inset-0 flex items-center justify-center">
              <button
                type="button"
                onClick={togglePlayback}
                aria-label={isPlaying ? "Pause video" : "Play video"}
                className="flex h-16 w-16 items-center justify-center rounded-full border border-white/30 bg-black/70 text-2xl text-white shadow-xl backdrop-blur transition hover:scale-110 hover:bg-blue-600"
              >
                {isPlaying ? "Ⅱ" : "▶"}
              </button>
            </div>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundEnabled ? "Mute video" : "Enable video sound"}
              aria-pressed={soundEnabled}
              className="absolute bottom-4 right-4 flex items-center gap-2 rounded-full border border-white/20 bg-black/70 px-4 py-2 text-sm font-medium text-white shadow-lg backdrop-blur transition hover:bg-black/90"
            >
              {soundEnabled ? "🔊 Sound On" : "🔇 Enable Sound"}
            </button>
          </div>
        </div>

        <div className="mx-auto mt-10 flex max-w-4xl flex-wrap justify-center gap-x-8 gap-y-4 text-sm text-slate-600 dark:text-slate-300">
          <span>✓ AI Campaign Planning</span>
          <span>✓ Ad Creation</span>
          <span>✓ Campaign Management</span>
          <span>✓ Performance Insights</span>
        </div>
      </div>
    </section>
  );
}
