import Navbar from "../components/navbar";

export const metadata = {
  title: "How It Works | AdCampin — AI Ad Manager",
  description:
    "Learn how AdCampin analyzes advertising campaigns, generates AI-powered recommendations, executes supported actions, and verifies campaign results.",
};

export default function HowItWorksPage() {
  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-white text-gray-900 transition-colors dark:bg-[#0b0f19] dark:text-white">

        {/* ================================================================ */}
        {/* HERO                                                             */}
        {/* ================================================================ */}

        <section className="border-b border-gray-200 bg-gray-50 py-24 dark:border-gray-800 dark:bg-[#0f172a]">
          <div className="mx-auto max-w-5xl px-6 text-center">
            <h1 className="mb-6 text-4xl font-bold tracking-tight sm:text-5xl">
              How AdCampin Works
            </h1>

            <p className="mx-auto max-w-3xl text-lg leading-8 text-gray-600 dark:text-gray-300">
              AdCampin connects your advertising data with AI to help you
              understand campaign performance, identify optimization
              opportunities, take controlled actions, and verify the results.
            </p>
          </div>
        </section>


      {/* ================================================================ */}
      {/* CORE WORKFLOW                                                    */}
      {/* ================================================================ */}

      <section className="relative overflow-hidden py-24">
        <div className="pointer-events-none absolute left-1/2 top-48 hidden h-[calc(100%-20rem)] w-px -translate-x-1/2 bg-gradient-to-b from-blue-500/0 via-blue-500/50 to-violet-500/0 md:block" />

        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-20 text-center">
            <span className="mb-4 inline-flex rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400">
              THE AD CAMPIN WORKFLOW
            </span>

            <h2 className="mb-4 text-3xl font-bold tracking-tight sm:text-4xl">
              From Campaign Data to Better Decisions
            </h2>

            <p className="mx-auto max-w-2xl leading-7 text-gray-600 dark:text-gray-400">
              From connecting your accounts to verifying campaign actions,
              every step follows a controlled, transparent workflow.
            </p>
          </div>

          <div className="space-y-16 md:space-y-24">
            {/* STEP 1 */}
            <div className="relative grid items-center gap-8 md:grid-cols-2 md:gap-16">
              <div className="relative z-10 order-2 md:order-1">
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xl shadow-blue-950/5 transition duration-300 hover:-translate-y-1 hover:shadow-2xl dark:border-gray-800 dark:bg-[#111827] sm:p-8">
                  <div className="mb-6 flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                        <rect x="3" y="4" width="18" height="16" rx="3" />
                        <path d="M3 9h18M8 14h3M8 17h7" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">Step 01</p>
                      <h3 className="text-lg font-bold">Connect Your Ad Accounts</h3>
                    </div>
                  </div>

                  <p className="leading-7 text-gray-600 dark:text-gray-400">
                    Connect supported advertising platforms and bring your
                    campaign and performance data into AdCampin.
                  </p>

                  <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/70">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500">Account connections</p>
                    <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-sm font-bold text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">A</div>
                        <div>
                          <p className="text-sm font-semibold">Advertising account</p>
                          <p className="text-xs text-gray-500">Supported platform</p>
                        </div>
                      </div>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">Connect</span>
                    </div>
                    <div className="mt-3 flex items-center gap-2 text-xs text-gray-500">
                      <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
                      Bring campaign data into one workspace
                    </div>
                  </div>
                </div>
              </div>

              <div className="relative order-1 flex items-center justify-center md:order-2">
                <div className="absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-full border-4 border-white bg-blue-600 text-sm font-bold text-white shadow-lg shadow-blue-600/25 dark:border-[#0b0f19] md:left-0 md:top-1/2 md:-translate-x-[calc(50%+2rem)] md:-translate-y-1/2">
                  01
                </div>
                <div className="w-full max-w-sm rounded-3xl border border-blue-500/20 bg-gradient-to-br from-blue-500/10 via-indigo-500/5 to-transparent p-8 md:p-10">
                  <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl border border-blue-500/20 bg-white shadow-xl shadow-blue-500/10 dark:bg-gray-900">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-12 w-12 text-blue-600 dark:text-blue-400">
                      <rect x="3" y="4" width="18" height="16" rx="3" />
                      <path d="M8 9h8M8 13h5M8 17h8" />
                      <path d="m16 13 2 2 3-4" />
                    </svg>
                  </div>
                  <p className="mt-5 text-center text-sm font-semibold">One workspace for campaign data</p>
                  <p className="mt-2 text-center text-sm leading-6 text-gray-500">Start with your supported advertising accounts.</p>
                </div>
              </div>
            </div>

            {/* STEP 2 */}
            <div className="relative grid items-center gap-8 md:grid-cols-2 md:gap-16">
              <div className="relative order-2 md:order-2">
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xl shadow-blue-950/5 transition duration-300 hover:-translate-y-1 hover:shadow-2xl dark:border-gray-800 dark:bg-[#111827] sm:p-8">
                  <div className="mb-6 flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                        <path d="M4 19V5M4 19h17" />
                        <path d="m7 15 4-4 3 2 6-7" />
                        <circle cx="20" cy="6" r="1" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-violet-600 dark:text-violet-400">Step 02</p>
                      <h3 className="text-lg font-bold">AI Analyzes Performance</h3>
                    </div>
                  </div>

                  <p className="leading-7 text-gray-600 dark:text-gray-400">
                    AdCampin analyzes campaign performance and identifies
                    important opportunities for optimization.
                  </p>

                  <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/70">
                    <div className="mb-4 flex items-center justify-between">
                      <p className="text-sm font-semibold">Performance overview</p>
                      <span className="text-xs text-gray-500">Illustration</span>
                    </div>
                    <div className="space-y-4">
                      {[
                        { label: "Impressions", width: "w-[86%]" },
                        { label: "Clicks", width: "w-[62%]" },
                        { label: "Conversions", width: "w-[44%]" },
                      ].map((metric) => (
                        <div key={metric.label}>
                          <div className="mb-1.5 flex justify-between text-xs text-gray-500">
                            <span>{metric.label}</span>
                            <span>Campaign metric</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                            <div className={`h-full ${metric.width} rounded-full bg-gradient-to-r from-blue-500 to-violet-500`} />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-5 flex items-center gap-2 rounded-lg bg-violet-500/10 p-3 text-xs text-violet-700 dark:text-violet-300">
                      <span className="h-2 w-2 rounded-full bg-violet-500 animate-pulse" />
                      Reviewing campaign performance signals
                    </div>
                  </div>
                </div>
              </div>

              <div className="relative order-1 flex items-center justify-center md:order-1">
                <div className="absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-full border-4 border-white bg-violet-600 text-sm font-bold text-white shadow-lg shadow-violet-600/25 dark:border-[#0b0f19] md:left-auto md:right-0 md:top-1/2 md:translate-x-[calc(50%+2rem)] md:-translate-y-1/2">
                  02
                </div>
                <div className="w-full max-w-sm rounded-3xl border border-violet-500/20 bg-gradient-to-br from-violet-500/10 via-fuchsia-500/5 to-transparent p-8 md:p-10">
                  <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl border border-violet-500/20 bg-white shadow-xl shadow-violet-500/10 dark:bg-gray-900">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-12 w-12 text-violet-600 dark:text-violet-400">
                      <path d="M4 19V5M4 19h17" />
                      <path d="m7 15 4-4 3 2 6-7" />
                      <path d="m16 6 4 0 0 4" />
                    </svg>
                  </div>
                  <p className="mt-5 text-center text-sm font-semibold">Turn campaign data into insights</p>
                  <p className="mt-2 text-center text-sm leading-6 text-gray-500">Identify patterns and potential opportunities.</p>
                </div>
              </div>
            </div>

            {/* STEP 3 */}
            <div className="relative grid items-center gap-8 md:grid-cols-2 md:gap-16">
              <div className="relative z-10 order-2 md:order-1">
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xl shadow-blue-950/5 transition duration-300 hover:-translate-y-1 hover:shadow-2xl dark:border-gray-800 dark:bg-[#111827] sm:p-8">
                  <div className="mb-6 flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                        <path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" />
                        <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-fuchsia-600 dark:text-fuchsia-400">Step 03</p>
                      <h3 className="text-lg font-bold">Receive AI Recommendations</h3>
                    </div>
                  </div>

                  <p className="leading-7 text-gray-600 dark:text-gray-400">
                    The AI converts campaign analysis into actionable
                    recommendations that can be reviewed before execution.
                  </p>

                  <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/70">
                    <div className="flex gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1" />
                          <circle cx="12" cy="12" r="4" />
                        </svg>
                      </div>
                      <div>
                        <p className="text-sm font-semibold">AI recommendation</p>
                        <p className="mt-1 text-xs leading-5 text-gray-500">A potential campaign improvement is ready for review.</p>
                      </div>
                    </div>
                    <div className="mt-4 rounded-lg border border-fuchsia-500/20 bg-fuchsia-500/5 p-3">
                      <p className="text-xs font-semibold text-fuchsia-700 dark:text-fuchsia-300">Suggested next step</p>
                      <p className="mt-1 text-xs leading-5 text-gray-600 dark:text-gray-400">Review the recommendation, its context, and the proposed action before proceeding.</p>
                    </div>
                    <div className="mt-3 flex items-center gap-2 text-xs text-gray-500">
                      <span className="h-2 w-2 rounded-full bg-fuchsia-500" />
                      Review before execution
                    </div>
                  </div>
                </div>
              </div>

              <div className="relative order-1 flex items-center justify-center md:order-2">
                <div className="absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-full border-4 border-white bg-fuchsia-600 text-sm font-bold text-white shadow-lg shadow-fuchsia-600/25 dark:border-[#0b0f19] md:left-0 md:top-1/2 md:-translate-x-[calc(50%+2rem)] md:-translate-y-1/2">
                  03
                </div>
                <div className="w-full max-w-sm rounded-3xl border border-fuchsia-500/20 bg-gradient-to-br from-fuchsia-500/10 via-pink-500/5 to-transparent p-8 md:p-10">
                  <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl border border-fuchsia-500/20 bg-white shadow-xl shadow-fuchsia-500/10 dark:bg-gray-900">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-12 w-12 text-fuchsia-600 dark:text-fuchsia-400">
                      <path d="m12 3 2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3Z" />
                    </svg>
                  </div>
                  <p className="mt-5 text-center text-sm font-semibold">Actionable recommendations</p>
                  <p className="mt-2 text-center text-sm leading-6 text-gray-500">Understand the proposed action before approval.</p>
                </div>
              </div>
            </div>

            {/* STEP 4 */}
            <div className="relative grid items-center gap-8 md:grid-cols-2 md:gap-16">
              <div className="relative order-2 md:order-2">
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xl shadow-blue-950/5 transition duration-300 hover:-translate-y-1 hover:shadow-2xl dark:border-gray-800 dark:bg-[#111827] sm:p-8">
                  <div className="mb-6 flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                        <path d="m5 12 4 4L19 6" />
                        <rect x="3" y="3" width="18" height="18" rx="4" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Step 04</p>
                      <h3 className="text-lg font-bold">Approve &amp; Act</h3>
                    </div>
                  </div>

                  <p className="leading-7 text-gray-600 dark:text-gray-400">
                    Supported campaign actions can be executed through
                    controlled workflows after the required approval.
                  </p>

                  <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/70">
                    <p className="mb-3 text-sm font-semibold">Approval workflow</p>
                    <div className="rounded-lg border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
                            <circle cx="12" cy="12" r="9" />
                            <path d="M12 7v5l3 2" />
                          </svg>
                        </span>
                        <span className="text-sm font-medium">Recommendation awaiting review</span>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-2">
                        <div className="rounded-lg bg-emerald-600 px-3 py-2 text-center text-xs font-semibold text-white">Approve</div>
                        <div className="rounded-lg border border-gray-200 px-3 py-2 text-center text-xs font-semibold text-gray-600 dark:border-gray-600 dark:text-gray-300">Review first</div>
                      </div>
                    </div>
                    <p className="mt-3 text-xs leading-5 text-gray-500">Illustrative interface — actual actions depend on supported workflows and permissions.</p>
                  </div>
                </div>
              </div>

              <div className="relative order-1 flex items-center justify-center md:order-1">
                <div className="absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-full border-4 border-white bg-emerald-600 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 dark:border-[#0b0f19] md:left-auto md:right-0 md:top-1/2 md:translate-x-[calc(50%+2rem)] md:-translate-y-1/2">
                  04
                </div>
                <div className="w-full max-w-sm rounded-3xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent p-8 md:p-10">
                  <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl border border-emerald-500/20 bg-white shadow-xl shadow-emerald-500/10 dark:bg-gray-900">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-12 w-12 text-emerald-600 dark:text-emerald-400">
                      <path d="m5 12 4 4L19 6" />
                      <circle cx="12" cy="12" r="10" />
                    </svg>
                  </div>
                  <p className="mt-5 text-center text-sm font-semibold">Human-controlled execution</p>
                  <p className="mt-2 text-center text-sm leading-6 text-gray-500">Keep required approval in the workflow.</p>
                </div>
              </div>
            </div>

            {/* STEP 5 */}
            <div className="relative grid items-center gap-8 md:grid-cols-2 md:gap-16">
              <div className="relative z-10 order-2 md:order-1">
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xl shadow-blue-950/5 transition duration-300 hover:-translate-y-1 hover:shadow-2xl dark:border-gray-800 dark:bg-[#111827] sm:p-8">
                  <div className="mb-6 flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                        <circle cx="12" cy="12" r="9" />
                        <path d="m8 12 2.5 2.5L16 9" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">Step 05</p>
                      <h3 className="text-lg font-bold">Verify the Results</h3>
                    </div>
                  </div>

                  <p className="leading-7 text-gray-600 dark:text-gray-400">
                    AdCampin verifies supported actions and checks the
                    resulting campaign state after execution.
                  </p>

                  <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/70">
                    <p className="mb-3 text-sm font-semibold">Post-action verification</p>
                    <div className="space-y-3">
                      {["Action status checked", "Campaign state reviewed", "Verification result recorded"].map((item) => (
                        <div key={item} className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                              <path d="m5 12 4 4L19 6" />
                            </svg>
                          </span>
                          <span className="text-xs font-medium">{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="relative order-1 flex items-center justify-center md:order-2">
                <div className="absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-full border-4 border-white bg-cyan-600 text-sm font-bold text-white shadow-lg shadow-cyan-600/25 dark:border-[#0b0f19] md:left-0 md:top-1/2 md:-translate-x-[calc(50%+2rem)] md:-translate-y-1/2">
                  05
                </div>
                <div className="w-full max-w-sm rounded-3xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 via-sky-500/5 to-transparent p-8 md:p-10">
                  <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl border border-cyan-500/20 bg-white shadow-xl shadow-cyan-500/10 dark:bg-gray-900">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-12 w-12 text-cyan-600 dark:text-cyan-400">
                      <circle cx="12" cy="12" r="9" />
                      <path d="m8 12 2.5 2.5L16 9" />
                    </svg>
                  </div>
                  <p className="mt-5 text-center text-sm font-semibold">Verify before moving forward</p>
                  <p className="mt-2 text-center text-sm leading-6 text-gray-500">Check the resulting campaign state.</p>
                </div>
              </div>
            </div>

            {/* STEP 6 */}
            <div className="relative grid items-center gap-8 md:grid-cols-2 md:gap-16">
              <div className="relative order-2 md:order-2">
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xl shadow-blue-950/5 transition duration-300 hover:-translate-y-1 hover:shadow-2xl dark:border-gray-800 dark:bg-[#111827] sm:p-8">
                  <div className="mb-6 flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                        <path d="M7 3h10l4 4v14H7z" />
                        <path d="M17 3v5h4M10 13h7M10 17h7" />
                        <path d="M3 7v14h14" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">Step 06</p>
                      <h3 className="text-lg font-bold">Maintain an Audit Trail</h3>
                    </div>
                  </div>

                  <p className="leading-7 text-gray-600 dark:text-gray-400">
                    Campaign activity, recommendations, actions, and
                    verification results can be maintained as an auditable
                    history.
                  </p>

                  <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/70">
                    <p className="mb-3 text-sm font-semibold">Activity history</p>
                    <div className="space-y-3">
                      {[
                        { time: "01", label: "Recommendation created", color: "bg-blue-500" },
                        { time: "02", label: "Approval workflow reviewed", color: "bg-violet-500" },
                        { time: "03", label: "Action verification checked", color: "bg-emerald-500" },
                      ].map((entry) => (
                        <div key={entry.time} className="flex items-start gap-3">
                          <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${entry.color}`} />
                          <div className="flex-1 border-b border-gray-200 pb-3 dark:border-gray-700">
                            <p className="text-xs font-medium">{entry.label}</p>
                            <p className="mt-1 text-xs text-gray-500">Workflow event · {entry.time}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-gray-500">Illustrative audit history</p>
                  </div>
                </div>
              </div>

              <div className="relative order-1 flex items-center justify-center md:order-1">
                <div className="absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-full border-4 border-white bg-amber-600 text-sm font-bold text-white shadow-lg shadow-amber-600/25 dark:border-[#0b0f19] md:left-auto md:right-0 md:top-1/2 md:translate-x-[calc(50%+2rem)] md:-translate-y-1/2">
                  06
                </div>
                <div className="w-full max-w-sm rounded-3xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-transparent p-8 md:p-10">
                  <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl border border-amber-500/20 bg-white shadow-xl shadow-amber-500/10 dark:bg-gray-900">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-12 w-12 text-amber-600 dark:text-amber-400">
                      <path d="M7 3h10l4 4v14H7z" />
                      <path d="M17 3v5h4M10 13h7M10 17h7" />
                    </svg>
                  </div>
                  <p className="mt-5 text-center text-sm font-semibold">A transparent activity history</p>
                  <p className="mt-2 text-center text-sm leading-6 text-gray-500">Keep a record of workflow events and results.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>



      {/* ================================================================ */}
      {/* AI MANAGER LOOP                                                   */}
      {/* ================================================================ */}

      <section className="relative overflow-hidden border-y border-gray-200 bg-gray-50 py-24 dark:border-gray-800 dark:bg-[#0f172a]">
        <div className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-blue-500/5 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-10 h-64 w-64 rounded-full bg-violet-500/5 blur-3xl" />

        <div className="relative mx-auto max-w-6xl px-6">
          <div className="mb-14 text-center">
            <span className="mb-4 inline-flex rounded-full border border-violet-500/20 bg-violet-500/10 px-4 py-1.5 text-sm font-semibold text-violet-600 dark:text-violet-400">
              CONTINUOUS INTELLIGENCE
            </span>

            <h2 className="mb-5 text-3xl font-bold tracking-tight sm:text-4xl">
              The AdCampin AI Management Loop
            </h2>

            <p className="mx-auto max-w-2xl leading-7 text-gray-600 dark:text-gray-400">
              Campaign management is a continuous process. AdCampin is
              designed to move from understanding performance to decisions,
              controlled actions, verification, and recorded outcomes.
            </p>
          </div>

          <div className="mx-auto max-w-5xl rounded-3xl border border-gray-200 bg-white/80 p-5 shadow-xl shadow-gray-950/5 dark:border-gray-800 dark:bg-[#111827]/80 sm:p-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  number: "01",
                  title: "Understand",
                  description: "Review campaign data and performance signals.",
                  color: "blue",
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                      <circle cx="10.5" cy="10.5" r="6.5" />
                      <path d="m16 16 4 4M8 10h5M10.5 7.5v5" />
                    </svg>
                  ),
                },
                {
                  number: "02",
                  title: "Decide",
                  description: "Identify opportunities and propose next steps.",
                  color: "violet",
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                      <path d="M12 3 4 7v5c0 5 3.5 7.5 8 9 4.5-1.5 8-4 8-9V7l-8-4Z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                  ),
                },
                {
                  number: "03",
                  title: "Use Tools",
                  description: "Use supported tools within defined workflows.",
                  color: "fuchsia",
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                      <path d="M14.5 6.5a4 4 0 0 0-5-5L7 4l3 3-3 3-3-3-2.5 2.5a4 4 0 0 0 5 5L17 23l5-5-7.5-7.5Z" />
                    </svg>
                  ),
                },
                {
                  number: "04",
                  title: "Take Action",
                  description: "Execute supported actions through controlled processes.",
                  color: "emerald",
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                      <path d="m5 12 4 4L19 6" />
                      <circle cx="12" cy="12" r="10" />
                    </svg>
                  ),
                },
                {
                  number: "05",
                  title: "Verify",
                  description: "Check the resulting campaign state.",
                  color: "cyan",
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                      <path d="M3 12a9 9 0 1 0 3-6.7" />
                      <path d="M3 4v5h5M8 12l3 3 5-6" />
                    </svg>
                  ),
                },
                {
                  number: "06",
                  title: "Log",
                  description: "Record workflow activity and outcomes.",
                  color: "amber",
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                      <path d="M6 3h9l4 4v14H6z" />
                      <path d="M15 3v5h4M9 13h7M9 17h7" />
                    </svg>
                  ),
                },
                {
                  number: "07",
                  title: "Escalate",
                  description: "Surface cases that need further review.",
                  color: "rose",
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                      <path d="M12 19V5M6 11l6-6 6 6" />
                      <path d="M4 21h16" />
                    </svg>
                  ),
                },
              ].map((step) => {
                const colors: Record<string, string> = {
                  blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
                  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20",
                  fuchsia: "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400 border-fuchsia-500/20",
                  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
                  cyan: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20",
                  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
                  rose: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
                };

                return (
                  <div
                    key={step.number}
                    className="group relative rounded-2xl border border-gray-200 bg-white p-5 transition duration-300 hover:-translate-y-1 hover:border-blue-500/30 hover:shadow-lg hover:shadow-blue-950/5 dark:border-gray-700 dark:bg-gray-900/70 motion-reduce:transform-none motion-reduce:transition-none"
                  >
                    <div className="mb-5 flex items-center justify-between">
                      <div className={`flex h-12 w-12 items-center justify-center rounded-xl border ${colors[step.color]} transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none`}>
                        {step.icon}
                      </div>
                      <span className="text-xs font-bold tracking-widest text-gray-400">
                        {step.number}
                      </span>
                    </div>

                    <h3 className="mb-2 font-semibold">{step.title}</h3>
                    <p className="text-sm leading-6 text-gray-600 dark:text-gray-400">
                      {step.description}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex flex-col items-center justify-center gap-3 rounded-2xl border border-blue-500/15 bg-gradient-to-r from-blue-500/5 via-violet-500/5 to-fuchsia-500/5 px-5 py-5 text-center sm:flex-row sm:gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                  <path d="M20 7v5h-5M4 17v-5h5" />
                  <path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" />
                </svg>
              </div>
              <div>
                <p className="font-semibold">A continuous management cycle</p>
                <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                  Insights inform decisions. Actions are checked, outcomes are
                  recorded, and cases can be escalated when needed.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>



      {/* ================================================================ */}
      {/* CONTROLLED ACTIONS                                                */}
      {/* ================================================================ */}

      <section className="relative overflow-hidden py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-14 text-center">
            <span className="mb-4 inline-flex rounded-full border border-emerald-500/20 bg-emerald-500/10 px-4 py-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              BUILT AROUND CONTROL
            </span>

            <h2 className="mb-5 text-3xl font-bold tracking-tight sm:text-4xl">
              AI Recommendations. Controlled Actions.
            </h2>

            <p className="mx-auto max-w-2xl leading-7 text-gray-600 dark:text-gray-400">
              AdCampin separates analysis and recommendations from campaign
              execution so actions can be reviewed, controlled, and verified.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {/* RECOMMENDATION */}
            <div className="group rounded-2xl border border-gray-200 bg-white p-6 shadow-lg shadow-gray-950/[0.03] transition duration-300 hover:-translate-y-1 hover:border-blue-500/30 hover:shadow-xl dark:border-gray-800 dark:bg-[#111827] sm:p-7">
              <div className="mb-6 flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-blue-500/20 bg-blue-500/10 text-blue-600 transition-transform duration-300 group-hover:scale-105 dark:text-blue-400">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                    <path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" />
                    <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" />
                  </svg>
                </div>
                <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  STEP 01
                </span>
              </div>

              <h3 className="mb-3 text-xl font-bold">Recommendation</h3>

              <p className="mb-6 text-sm leading-6 text-gray-600 dark:text-gray-400">
                AI identifies a potential opportunity and explains the
                recommended campaign action for review.
              </p>

              <div className="rounded-xl border border-blue-500/15 bg-blue-500/[0.04] p-4 dark:bg-blue-500/[0.06]">
                <div className="mb-3 flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
                      <path d="M4 19V5M4 19h17" />
                      <path d="m7 15 4-4 3 2 6-7" />
                    </svg>
                  </span>
                  <span className="text-sm font-semibold">Opportunity identified</span>
                </div>
                <div className="h-2 rounded-full bg-gray-200 dark:bg-gray-700">
                  <div className="h-2 w-3/4 rounded-full bg-blue-500" />
                </div>
                <p className="mt-3 text-xs leading-5 text-gray-500">
                  Review the insight and its supporting context.
                </p>
              </div>
            </div>

            {/* APPROVAL */}
            <div className="group rounded-2xl border border-gray-200 bg-white p-6 shadow-lg shadow-gray-950/[0.03] transition duration-300 hover:-translate-y-1 hover:border-violet-500/30 hover:shadow-xl dark:border-gray-800 dark:bg-[#111827] sm:p-7">
              <div className="mb-6 flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-violet-500/20 bg-violet-500/10 text-violet-600 transition-transform duration-300 group-hover:scale-105 dark:text-violet-400">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                    <path d="M12 3 4 7v5c0 5 3.5 7.5 8 9 4.5-1.5 8-4 8-9V7l-8-4Z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                </div>
                <span className="rounded-full bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-600 dark:text-violet-400">
                  STEP 02
                </span>
              </div>

              <h3 className="mb-3 text-xl font-bold">Approval</h3>

              <p className="mb-6 text-sm leading-6 text-gray-600 dark:text-gray-400">
                Supported actions can pass through an approval workflow
                before execution, according to the configured process.
              </p>

              <div className="rounded-xl border border-violet-500/15 bg-violet-500/[0.04] p-4 dark:bg-violet-500/[0.06]">
                <div className="mb-3 flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 7v5l3 2" />
                    </svg>
                  </span>
                  <span className="text-sm font-semibold">Review before action</span>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-900">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                    Awaiting review
                  </span>
                </div>
                <p className="mt-3 text-xs leading-5 text-gray-500">
                  Illustrative status; this panel does not execute an action.
                </p>
              </div>
            </div>

            {/* VERIFICATION */}
            <div className="group rounded-2xl border border-gray-200 bg-white p-6 shadow-lg shadow-gray-950/[0.03] transition duration-300 hover:-translate-y-1 hover:border-emerald-500/30 hover:shadow-xl dark:border-gray-800 dark:bg-[#111827] sm:p-7">
              <div className="mb-6 flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 transition-transform duration-300 group-hover:scale-105 dark:text-emerald-400">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
                    <circle cx="12" cy="12" r="9" />
                    <path d="m8 12 2.5 2.5L16 9" />
                  </svg>
                </div>
                <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  STEP 03
                </span>
              </div>

              <h3 className="mb-3 text-xl font-bold">Verification</h3>

              <p className="mb-6 text-sm leading-6 text-gray-600 dark:text-gray-400">
                After a supported action, verify the resulting campaign state
                and record the outcome as part of the activity history.
              </p>

              <div className="rounded-xl border border-emerald-500/15 bg-emerald-500/[0.04] p-4 dark:bg-emerald-500/[0.06]">
                <div className="mb-3 flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
                      <path d="m5 12 4 4L19 6" />
                    </svg>
                  </span>
                  <span className="text-sm font-semibold">Result check</span>
                </div>
                <div className="space-y-2">
                  {["Action status", "Resulting campaign state", "Activity record"].map((item) => (
                    <div key={item} className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3 w-3">
                          <path d="m5 12 4 4L19 6" />
                        </svg>
                      </span>
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-gray-50 px-6 py-5 text-center dark:border-gray-800 dark:bg-[#111827] sm:flex-row sm:text-left">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                <path d="M12 3v18M3 12h18" />
              </svg>
            </div>
            <div>
              <p className="font-semibold">Designed for transparency and control</p>
              <p className="mt-1 text-sm leading-6 text-gray-600 dark:text-gray-400">
                Recommendations, approval workflows, and verification help
                keep campaign management reviewable and accountable.
              </p>
            </div>
          </div>
        </div>
      </section>


        {/* ================================================================ */}
        {/* CTA                                                               */}
        {/* ================================================================ */}

        <section className="relative isolate overflow-hidden border-t border-gray-200 py-24 dark:border-gray-800 sm:py-28">
          {/* Background effects */}
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-blue-50 via-white to-violet-50 dark:from-[#0f172a] dark:via-[#0b0f19] dark:to-[#15112b]" />

          <div className="pointer-events-none absolute -left-24 top-0 -z-10 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl" />
          <div className="pointer-events-none absolute -right-24 bottom-0 -z-10 h-72 w-72 rounded-full bg-violet-500/10 blur-3xl" />

          <div className="mx-auto max-w-6xl px-6">
            <div className="relative overflow-hidden rounded-3xl border border-blue-500/15 bg-white/70 px-6 py-12 shadow-2xl shadow-blue-950/5 backdrop-blur-sm dark:border-white/10 dark:bg-white/[0.03] sm:px-12 sm:py-16 lg:px-16">
              {/* Decorative grid */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.04] dark:opacity-[0.07]"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
                  backgroundSize: "32px 32px",
                }}
              />

              <div className="relative mx-auto max-w-3xl text-center">
                <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-2 text-sm font-semibold text-blue-700 dark:text-blue-300">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-500 opacity-50" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-500" />
                  </span>
                  YOUR NEXT CAMPAIGN STARTS HERE
                </span>

                <h2 className="mb-6 text-3xl font-extrabold tracking-tight text-gray-950 dark:text-white sm:text-4xl lg:text-5xl lg:leading-tight">
                  Ready to Manage Your Campaigns{" "}
                  <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 bg-clip-text text-transparent dark:from-blue-400 dark:via-indigo-400 dark:to-violet-400">
                    With AI?
                  </span>
                </h2>

                <p className="mx-auto mb-9 max-w-2xl text-base leading-8 text-gray-600 dark:text-gray-400 sm:text-lg">
                  Bring campaign insights, AI-powered recommendations, and
                  controlled workflows together in one place. Take the next
                  step toward more informed advertising decisions.
                </p>

                {/* Feature strip */}
                <div className="mb-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm text-gray-600 dark:text-gray-300">
                  {[
                    "Campaign insights",
                    "Controlled actions",
                    "Result verification",
                  ].map((feature) => (
                    <span key={feature} className="inline-flex items-center gap-2">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      >
                        <path d="m5 12 4 4L19 6" />
                      </svg>
                      {feature}
                    </span>
                  ))}
                </div>

                {/* CTA buttons */}
                <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
                  <a
                    href="/signup"
                    className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-8 py-4 font-semibold text-white shadow-lg shadow-blue-600/25 transition duration-300 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-xl hover:shadow-blue-600/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0b0f19] sm:w-auto"
                  >
                    Get Started
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1"
                      aria-hidden="true"
                    >
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </a>

                  <a
                    href="/pricing"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white/80 px-8 py-4 font-semibold text-gray-900 transition duration-300 hover:-translate-y-0.5 hover:border-blue-500/40 hover:bg-white dark:border-gray-700 dark:bg-gray-900/70 dark:text-white dark:hover:border-blue-400/40 dark:hover:bg-gray-800 sm:w-auto"
                  >
                    View Pricing
                  </a>
                </div>

                <p className="mt-6 text-xs leading-5 text-gray-500 dark:text-gray-500">
                  Explore AdCampin and see how its workflow fits your campaign
                  management needs.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
