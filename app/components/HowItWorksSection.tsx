
"use client";

import { useHomepageVideo } from "../hooks/useHomepageVideo";

const steps = [
  {
    number: "01",
    title: "Connect Your Ad Account",
    description:
      "Connect your supported advertising account to get started with AdCampin.",
  },
  {
    number: "02",
    title: "Choose Your Campaign Objective",
    description:
      "Tell AdCampin what you want to achieve — more leads, sales, traffic or other supported goals.",
  },
  {
    number: "03",
    title: "Select Your Campaign Type",
    description:
      "Choose the campaign type that best matches your advertising objective.",
  },
  {
    number: "04",
    title: "Set Your Budget & Duration",
    description:
      "Decide how much you want to spend and how long your campaign should run.",
  },
  {
    number: "05",
    title: "Your Campaign Is Created!",
    description:
      "That's it! AdCampin builds your campaign based on your selections, ready for the next step.",
  },
];

export default function HowItWorksSection() {
  const {
    videoRef,
    isPlaying,
    setIsPlaying,
    soundEnabled,
    togglePlayback,
    toggleSound,
  } = useHomepageVideo();

  return (
    <section className="relative overflow-hidden bg-gray-50 py-24 text-gray-900 transition-colors dark:bg-[#0f172a] dark:text-white sm:py-28">
      <div className="pointer-events-none absolute left-1/2 top-0 h-80 w-80 -translate-x-1/2 rounded-full bg-blue-500/5 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-6">
        {/* Section heading */}
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-blue-700 dark:border-blue-400/20 dark:bg-blue-500/10 dark:text-blue-300">
            <span className="h-2 w-2 rounded-full bg-blue-500" />
            Simple. Smart. AI-powered.
          </span>

          <h2 className="mb-6 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
            From Idea to Campaign.
            <span className="block bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">
              In Just a Few Steps.
            </span>
          </h2>

          <p className="mx-auto max-w-2xl text-base leading-8 text-gray-600 dark:text-gray-400 sm:text-lg">
            Forget complicated campaign setups. Tell AdCampin what you want
            to achieve, set your budget, and let AI simplify the process.
          </p>
        </div>

        {/* Explainer video */}
        <div className="mx-auto mb-20 w-full max-w-[280px] sm:max-w-[320px]">
          <div className="relative aspect-square rounded-full bg-gradient-to-br from-blue-500 via-cyan-400 to-blue-700 p-[5px] shadow-2xl shadow-blue-500/20">
            <div className="relative h-full w-full overflow-hidden rounded-full border-4 border-white bg-[#101a30] dark:border-slate-800">
              <video
                ref={videoRef}
                className="h-full w-full object-cover"
                src="/videos/how-it-works.mp4"
                playsInline
                preload="auto"
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => setIsPlaying(false)}
                aria-label="How AdCampin creates an advertising campaign"
              />

              <div className="absolute inset-0 flex items-center justify-center">
                <button
                  type="button"
                  onClick={togglePlayback}
                  aria-label={isPlaying ? "Pause video" : "Play video"}
                  className="flex h-14 w-14 items-center justify-center rounded-full border border-white/40 bg-black/65 text-xl text-white shadow-xl backdrop-blur transition hover:scale-110 hover:bg-blue-600"
                >
                  {isPlaying ? "Ⅱ" : "▶"}
                </button>
              </div>

              <button
                type="button"
                onClick={toggleSound}
                aria-label={soundEnabled ? "Mute video" : "Enable video sound"}
                aria-pressed={soundEnabled}
                className="absolute bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/20 bg-black/70 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur transition hover:bg-black/90"
              >
                {soundEnabled ? "🔊 Sound On" : "🔇 Enable Sound"}
              </button>
            </div>
          </div>
        </div>

        {/* Five-step campaign workflow */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {steps.map((step, index) => (
            <article
              key={step.number}
              className={`relative rounded-2xl border p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
                index === 4
                  ? "border-emerald-300 bg-emerald-50/80 shadow-lg shadow-emerald-950/5 dark:border-emerald-500/30 dark:bg-emerald-500/10"
                  : "border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800/70"
              }`}
            >
              <div className="mb-6 flex items-center justify-between">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold ${
                    index === 4
                      ? "bg-emerald-500 text-white"
                      : "bg-blue-600 text-white"
                  }`}
                >
                  {index === 4 ? "✓" : step.number}
                </div>

                {index === 4 && (
                  <span className="text-2xl" aria-hidden="true">
                    🎉
                  </span>
                )}
              </div>

              <h3
                className={`mb-3 text-lg font-bold tracking-tight ${
                  index === 4
                    ? "text-emerald-800 dark:text-emerald-300"
                    : "text-gray-900 dark:text-white"
                }`}
              >
                {step.title}
              </h3>

              <p className="text-sm leading-7 text-gray-600 dark:text-gray-400">
                {step.description}
              </p>
            </article>
          ))}
        </div>

        <p className="mt-12 text-center text-sm font-medium text-gray-500 dark:text-gray-400">
          Less complexity. Less manual work. Smarter campaign creation.
        </p>
      </div>
    </section>
  );
}
