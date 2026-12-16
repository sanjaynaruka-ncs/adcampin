import Link from "next/link";
import Script from "next/script";
import Navbar from "../components/navbar";

const capabilities = [
  {
    number: "01",
    title: "Campaign strategy",
    description:
      "Turn your business goals into a structured advertising plan, with a clearer direction for your next campaign.",
    icon: "◎",
    color: "from-blue-500/20 to-cyan-500/5",
  },
  {
    number: "02",
    title: "Audience & targeting",
    description:
      "Build a more thoughtful approach to audience selection, messaging, and campaign structure.",
    icon: "⌘",
    color: "from-violet-500/20 to-fuchsia-500/5",
  },
  {
    number: "03",
    title: "Ad copy & creatives",
    description:
      "Develop advertising messages and creative concepts that communicate your offer with greater clarity.",
    icon: "✳",
    color: "from-fuchsia-500/20 to-pink-500/5",
  },
  {
    number: "04",
    title: "Video & image creation",
    description:
      "Explore AI-assisted visual content for advertising, helping you develop creative assets for different formats.",
    icon: "▧",
    color: "from-cyan-500/20 to-blue-500/5",
  },
];

const workflow = [
  {
    step: "01",
    title: "Understand the business",
    description:
      "Start with your business, website, offer, and marketing objective.",
  },
  {
    step: "02",
    title: "Build the campaign plan",
    description:
      "Organize the strategy, audience direction, messaging, and creative requirements.",
  },
  {
    step: "03",
    title: "Create the advertising",
    description:
      "Develop campaign content and explore creative formats suited to your goal.",
  },
  {
    step: "04",
    title: "Move toward execution",
    description:
      "Use the campaign plan and available tools to take the next step in your advertising workflow.",
  },
];

function SectionLabel({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/[0.07] px-3.5 py-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-600 dark:text-blue-400">
      <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
      {children}
    </div>
  );
}

export default function AboutPage() {
  return (
    <>
      <Script
        id="organization-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            name: "AdCampin",
            url: "https://adcampin.com",
            logo: "https://adcampin.com/logo-v2.webp",
            description:
              "AdCampin is an AI-powered platform that helps businesses plan advertising campaigns and develop ad copy, targeting strategies, and creative concepts.",
            sameAs: [],
          }),
        }}
      />

      <Navbar />

      <main className="overflow-hidden bg-white text-slate-950 transition-colors duration-300 dark:bg-[#05070b] dark:text-white">
        {/* ================================================================
            HERO
        ================================================================= */}

        <section className="relative isolate">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
          >
            <div className="absolute -top-40 left-1/2 h-[540px] w-[850px] -translate-x-1/2 rounded-full bg-blue-500/[0.09] blur-[120px] dark:bg-blue-600/[0.14]" />
            <div className="absolute right-[-180px] top-52 h-80 w-80 rounded-full bg-violet-500/[0.08] blur-[100px] dark:bg-violet-500/[0.10]" />
            <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(100,116,139,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(100,116,139,0.06)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)] dark:bg-[linear-gradient(to_right,rgba(148,163,184,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.045)_1px,transparent_1px)]" />
          </div>

          <div className="mx-auto grid max-w-7xl items-center gap-14 px-6 pb-20 pt-20 sm:px-10 sm:pb-28 sm:pt-28 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:px-12 lg:pb-32 lg:pt-32">
            <div className="max-w-2xl">
              <SectionLabel>About AdCampin</SectionLabel>

              <h1 className="text-4xl font-black leading-[1.08] tracking-[-0.045em] sm:text-5xl lg:text-7xl">
                Better advertising starts with a{" "}
                <span className="bg-gradient-to-r from-blue-600 via-blue-500 to-violet-500 bg-clip-text text-transparent">
                  smarter system.
                </span>
              </h1>

              <p className="mt-7 max-w-xl text-base leading-8 text-slate-600 dark:text-slate-300 sm:text-lg">
                Advertising involves more than writing an ad. It takes
                strategy, audience understanding, compelling creative, and
                a clear plan. AdCampin brings these essential parts of
                advertising into one AI-assisted workflow.
              </p>

              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-xl hover:shadow-blue-600/25"
                >
                  Explore AdCampin
                  <span aria-hidden="true">↗</span>
                </Link>

                <Link
                  href="/how-it-works"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white/70 px-6 py-3 text-sm font-bold text-slate-800 transition hover:border-blue-500/40 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:hover:bg-white/[0.08]"
                >
                  See how it works
                  <span aria-hidden="true">→</span>
                </Link>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-slate-200 pt-6 text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
                <span className="flex items-center gap-2">
                  <span className="text-blue-600 dark:text-blue-400">✦</span>
                  AI-assisted workflows
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-blue-600 dark:text-blue-400">✦</span>
                  Campaign-focused tools
                </span>
              </div>
            </div>

            {/* Product-inspired workflow illustration */}
            <div className="relative mx-auto w-full max-w-xl">
              <div className="absolute -inset-5 rounded-[36px] bg-gradient-to-br from-blue-500/15 via-violet-500/10 to-cyan-500/15 blur-2xl" />

              <div className="relative overflow-hidden rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-2xl shadow-slate-900/[0.07] backdrop-blur-xl dark:border-white/10 dark:bg-[#0b101a]/95 dark:shadow-black/30 sm:p-7">
                <div className="flex items-center justify-between border-b border-slate-200 pb-5 dark:border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-xl font-black text-white">
                      A
                    </div>
                    <div>
                      <p className="text-sm font-bold">Campaign workspace</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        From idea to advertising plan
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    AI assisted
                  </span>
                </div>

                <div className="py-6">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Your campaign workflow
                    </p>
                    <span className="text-xs text-slate-400">01 — 04</span>
                  </div>

                  <div className="space-y-3">
                    {[
                      {
                        n: "01",
                        icon: "◎",
                        title: "Strategy & objectives",
                        subtitle: "Define the goal",
                        color:
                          "border-blue-500/20 bg-blue-500/[0.07] text-blue-600 dark:text-blue-400",
                      },
                      {
                        n: "02",
                        icon: "⌘",
                        title: "Audience & targeting",
                        subtitle: "Shape the approach",
                        color:
                          "border-violet-500/20 bg-violet-500/[0.07] text-violet-600 dark:text-violet-400",
                      },
                      {
                        n: "03",
                        icon: "✳",
                        title: "Ad copy & creatives",
                        subtitle: "Build your message",
                        color:
                          "border-fuchsia-500/20 bg-fuchsia-500/[0.07] text-fuchsia-600 dark:text-fuchsia-400",
                      },
                      {
                        n: "04",
                        icon: "↗",
                        title: "Campaign execution",
                        subtitle: "Prepare the next step",
                        color:
                          "border-cyan-500/20 bg-cyan-500/[0.07] text-cyan-600 dark:text-cyan-400",
                      },
                    ].map((item) => (
                      <div
                        key={item.n}
                        className={`group flex items-center gap-4 rounded-2xl border p-4 transition duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-blue-500/[0.05] ${item.color}`}
                      >
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-xl shadow-sm dark:bg-white/[0.06]">
                          {item.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-slate-900 dark:text-white">
                            {item.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {item.subtitle}
                          </p>
                        </div>
                        <span className="text-xs font-bold opacity-60">
                          {item.n}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/[0.035]">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white">
                      ✦
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-bold">
                        One connected workflow
                      </p>
                      <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                        Strategy, messaging, and creative development in a
                        more organized process.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

            <div className="relative z-10 mx-auto mt-4 w-full max-w-xl rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xl dark:border-white/10 dark:bg-[#111827]">
              <p className="text-xs font-bold">Built around your goals</p>
              <p className="mt-1 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                Your business. Your campaign.
              </p>
            </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            THE PROBLEM
        ================================================================= */}

        <section className="border-y border-slate-200 bg-slate-50 py-20 dark:border-white/[0.07] dark:bg-[#080b11] sm:py-24">
          <div className="mx-auto max-w-7xl px-6 sm:px-10 lg:px-12">
            <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
              <div>
                <SectionLabel>The challenge</SectionLabel>

                <h2 className="max-w-lg text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                  Advertising shouldn&apos;t feel like ten different jobs.
                </h2>
              </div>

              <div>
                <p className="text-base leading-8 text-slate-600 dark:text-slate-300 sm:text-lg">
                  Planning an effective campaign often means moving between
                  research, strategy, targeting, copywriting, creative
                  production, and reporting. Each task takes time, and
                  keeping everything aligned can be difficult.
                </p>

                <p className="mt-5 text-base leading-8 text-slate-600 dark:text-slate-300">
                  AdCampin is designed to make that process more organized.
                  By bringing advertising-focused tools together, the
                  platform helps businesses approach campaign planning and
                  creative development with greater clarity.
                </p>

                <div className="mt-8 grid gap-3 sm:grid-cols-2">
                  {[
                    "Too many disconnected tasks",
                    "Unclear campaign direction",
                    "Time-consuming creative work",
                    "Difficulty organizing ideas",
                  ].map((item) => (
                    <div
                      key={item}
                      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-white/[0.08] dark:bg-white/[0.025]"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-sm text-blue-600 dark:text-blue-400">
                        →
                      </span>
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        {item}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            PLATFORM CAPABILITIES
        ================================================================= */}

        <section className="py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-6 sm:px-10 lg:px-12">
            <div className="mx-auto mb-14 max-w-3xl text-center">
              <SectionLabel>What we bring together</SectionLabel>

              <h2 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                The building blocks of{" "}
                <span className="bg-gradient-to-r from-blue-600 to-violet-500 bg-clip-text text-transparent">
                  better campaigns.
                </span>
              </h2>

              <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-slate-600 dark:text-slate-300">
                A campaign is more than a single creative or a clever
                headline. AdCampin brings together key advertising
                activities to help you move from planning to production.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {capabilities.map((item) => (
                <article
                  key={item.number}
                  className="group relative overflow-hidden rounded-[24px] border border-slate-200 bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-blue-500/30 hover:shadow-xl hover:shadow-blue-500/[0.06] dark:border-white/[0.09] dark:bg-[#0a0e15] dark:hover:border-blue-500/30 sm:p-7"
                >
                  <div
                    aria-hidden="true"
                    className={`absolute -right-12 -top-12 h-36 w-36 rounded-full bg-gradient-to-br ${item.color} opacity-80 blur-2xl transition duration-300 group-hover:scale-125`}
                  />

                  <div className="relative">
                    <div className="flex items-center justify-between">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-2xl dark:border-white/10 dark:bg-white/[0.04]">
                        {item.icon}
                      </span>
                      <span className="text-xs font-bold tracking-widest text-slate-400">
                        {item.number}
                      </span>
                    </div>

                    <h3 className="mt-8 text-lg font-bold tracking-tight">
                      {item.title}
                    </h3>

                    <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
                      {item.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================
            WORKFLOW
        ================================================================= */}

        <section className="relative border-y border-slate-200 bg-slate-50 py-20 dark:border-white/[0.07] dark:bg-[#080b11] sm:py-28">
          <div className="mx-auto max-w-7xl px-6 sm:px-10 lg:px-12">
            <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
              <div className="lg:sticky lg:top-28 lg:self-start">
                <SectionLabel>How we think</SectionLabel>

                <h2 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                  From marketing goal to campaign plan.
                </h2>

                <p className="mt-6 max-w-lg text-base leading-8 text-slate-600 dark:text-slate-300">
                  The best starting point is a clear understanding of what
                  your business wants to achieve. From there, each part of
                  the advertising process has a purpose.
                </p>

                <Link
                  href="/how-it-works"
                  className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-blue-600 transition hover:gap-3 dark:text-blue-400"
                >
                  Explore how AdCampin works
                  <span aria-hidden="true">→</span>
                </Link>
              </div>

              <div className="relative">
                <div
                  aria-hidden="true"
                  className="absolute bottom-10 left-[23px] top-10 w-px bg-gradient-to-b from-blue-500 via-violet-500 to-cyan-500 opacity-40"
                />

                <div className="space-y-5">
                  {workflow.map((item) => (
                    <article
                      key={item.step}
                      className="relative flex gap-5 rounded-[24px] border border-slate-200 bg-white p-5 transition duration-300 hover:border-blue-500/30 hover:shadow-lg hover:shadow-blue-500/[0.04] dark:border-white/[0.08] dark:bg-[#0b1018] sm:gap-6 sm:p-7"
                    >
                      <div className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-blue-500/20 bg-blue-500/10 text-sm font-black text-blue-600 dark:text-blue-400">
                        {item.step}
                      </div>

                      <div className="pt-1">
                        <h3 className="text-lg font-bold tracking-tight">
                          {item.title}
                        </h3>
                        <p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-400">
                          {item.description}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            PHILOSOPHY
        ================================================================= */}

        <section className="py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-6 sm:px-10 lg:px-12">
            <div className="relative isolate overflow-hidden rounded-[32px] border border-slate-200 bg-white p-7 dark:border-white/10 dark:bg-[#0a0e16] sm:p-12 lg:p-16">
              <div
                aria-hidden="true"
                className="absolute -right-20 -top-28 -z-10 h-96 w-96 rounded-full bg-blue-500/10 blur-[100px] dark:bg-blue-500/[0.14]"
              />

              <div
                aria-hidden="true"
                className="absolute -bottom-32 left-1/3 -z-10 h-80 w-80 rounded-full bg-violet-500/[0.08] blur-[100px]"
              />

              <div className="grid items-center gap-10 lg:grid-cols-[1fr_0.65fr] lg:gap-16">
                <div>
                  <SectionLabel>Our philosophy</SectionLabel>

                  <h2 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                    AI should make marketing clearer, not more complicated.
                  </h2>

                  <p className="mt-6 max-w-2xl text-base leading-8 text-slate-600 dark:text-slate-300">
                    Technology is most useful when it helps people make
                    sense of complexity. We believe advertising tools
                    should help businesses organize their thinking,
                    develop better-informed campaign ideas, and spend
                    less time navigating disconnected tasks.
                  </p>

                  <p className="mt-4 max-w-2xl text-base leading-8 text-slate-600 dark:text-slate-300">
                    AdCampin is being built around that principle: make
                    advertising workflows easier to approach while
                    keeping business objectives at the center.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  {[
                    {
                      symbol: "◎",
                      title: "Clarity",
                      description: "A clearer campaign direction",
                    },
                    {
                      symbol: "✳",
                      title: "Creativity",
                      description: "More ways to explore ideas",
                    },
                    {
                      symbol: "⌘",
                      title: "Structure",
                      description: "A more organized workflow",
                    },
                    {
                      symbol: "↗",
                      title: "Progress",
                      description: "A practical next step",
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/[0.08] dark:bg-white/[0.025] sm:p-5"
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-xl text-blue-600 dark:text-blue-400">
                        {item.symbol}
                      </span>
                      <h3 className="mt-5 text-sm font-bold">{item.title}</h3>
                      <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                        {item.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            FINAL CTA
        ================================================================= */}

        <section className="px-6 pb-20 sm:px-10 sm:pb-28 lg:px-12">
          <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[32px] bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-700 px-7 py-14 text-center shadow-2xl shadow-blue-600/15 sm:px-12 sm:py-20">
            <div
              aria-hidden="true"
              className="absolute -left-20 -top-32 h-72 w-72 rounded-full border border-white/10"
            />
            <div
              aria-hidden="true"
              className="absolute -right-10 -bottom-44 h-96 w-96 rounded-full border border-white/10"
            />

            <div className="relative mx-auto max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.15em] text-white">
                <span>✦</span>
                Your next campaign
              </span>

              <h2 className="mt-6 text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
                Turn your next marketing idea into a campaign plan.
              </h2>

              <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-blue-100">
                Explore the AdCampin workspace and discover a more
                organized way to approach advertising strategy and creative
                development.
              </p>

              <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-blue-700 transition hover:-translate-y-0.5 hover:bg-blue-50"
                >
                  Get started
                  <span aria-hidden="true">↗</span>
                </Link>

                <Link
                  href="/how-it-works"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/[0.08] px-6 py-3 text-sm font-bold text-white transition hover:bg-white/[0.15]"
                >
                  How it works
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
