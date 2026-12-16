
"use client";

import Link from "next/link";
import { useHomepageVideo } from "../hooks/useHomepageVideo";

export default function CTASection() {
  const {
    videoRef,
    isPlaying,
    setIsPlaying,
    soundEnabled,
    togglePlayback,
    toggleSound,
  } = useHomepageVideo();

  return (
    <section className="bg-gray-50 px-6 py-20 dark:bg-[#0b1220]">
      <div className="mx-auto max-w-6xl">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-950 px-6 py-14 text-white shadow-2xl sm:px-10 sm:py-16 lg:px-14">
          {/* Decorative background effects */}
          <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-blue-400/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -right-20 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />

          <div className="relative grid items-center gap-12 lg:grid-cols-[1.2fr_0.8fr]">
            {/* CTA Content */}
            <div className="text-center lg:text-left">
              <span className="mb-6 inline-flex rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-blue-100 backdrop-blur">
                Smarter Advertising Starts Here
              </span>

              <h2 className="mb-6 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
                Ready to Advertise Smarter?
              </h2>

              <p className="mx-auto mb-10 max-w-2xl text-lg leading-8 text-blue-100 lg:mx-0 sm:text-xl">
                Stop struggling with complicated campaign setups.
                Plan campaigns, create ads, and manage your advertising
                with the power of AI — all in one place.
              </p>

              <div className="flex flex-col items-center justify-center gap-4 sm:flex-row lg:justify-start">
                <Link
                  href="/signup"
                  className="w-full rounded-xl bg-white px-9 py-4 text-center font-semibold text-blue-800 shadow-lg transition hover:-translate-y-1 hover:bg-blue-50 sm:w-auto"
                >
                  Get Started
                  <span className="ml-2">→</span>
                </Link>

                <Link
                  href="/pricing"
                  className="w-full rounded-xl border border-white/40 bg-white/10 px-9 py-4 text-center font-semibold text-white backdrop-blur transition hover:-translate-y-1 hover:bg-white/20 sm:w-auto"
                >
                  Explore Pricing
                </Link>
              </div>

              <p className="mt-8 text-sm text-blue-200">
                Plans starting at ₹1,499/month · No complicated setup
              </p>
            </div>

            {/* Circular Explainer Video */}
            <div className="flex justify-center lg:justify-end">
              <div className="relative h-64 w-64 shrink-0 rounded-full bg-gradient-to-br from-cyan-300 via-blue-400 to-indigo-400 p-1.5 shadow-[0_0_60px_rgba(96,165,250,0.3)] sm:h-72 sm:w-72">
                <div className="relative h-full w-full overflow-hidden rounded-full border-4 border-white/20 bg-slate-900">
                  <video
                    ref={videoRef}
                    src="/videos/cta.mp4"
                    className="h-full w-full object-cover"
                    playsInline
                    preload="auto"
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onEnded={() => setIsPlaying(false)}
                    aria-label="AdCampin call to action explainer video"
                  />

                  {/* Video Controls */}
                  <div className="absolute inset-x-0 bottom-5 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={togglePlayback}
                      aria-label={isPlaying ? "Pause video" : "Play video"}
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/60 text-white shadow-lg backdrop-blur transition hover:scale-110 hover:bg-black/80"
                    >
                      {isPlaying ? "Ⅱ" : "▶"}
                    </button>

                    <button
                      type="button"
                      onClick={toggleSound}
                      aria-label={soundEnabled ? "Mute video" : "Enable video sound"}
                      aria-pressed={soundEnabled}
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/60 text-lg text-white shadow-lg backdrop-blur transition hover:scale-110 hover:bg-black/80"
                    >
                      {soundEnabled ? "🔊" : "🔇"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}