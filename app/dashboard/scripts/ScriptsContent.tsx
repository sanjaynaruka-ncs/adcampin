"use client";

import { useMemo, useState } from "react";

type Platform = "Google";
type ScriptType = "Educational" | "Demo";

type Script = {
  id: number;
  platform: Platform;
  type: ScriptType;
  duration: string;
  title: string;
  scenes: number;
  description: string;
  script: string[];
};

const scripts: Script[] = [
  {
    id: 1,
    platform: "Google",
    type: "Educational",
    duration: "30s",
    title: "How Google Ads Work",
    scenes: 4,
    description:
      'Every time someone searches on Google — "jewellery shop near me", "best interior designer", "AC repair" — there is an invisible auction happening in milliseconds.',
    script: [
      "Scene 1 — Hook: Every Google search can trigger an advertising auction in milliseconds.",
      "Scene 2 — Explain: Google evaluates advertisers, relevance, bids and expected performance.",
      "Scene 3 — Example: A local customer searches for a service and sees relevant businesses.",
      "Scene 4 — CTA: Show how AdCampin handles the campaign work automatically.",
    ],
  },
  {
    id: 2,
    platform: "Google",
    type: "Educational",
    duration: "90s",
    title: "How Google Ads Work",
    scenes: 8,
    description:
      'When someone types "best AC repair near me" into Google, something happens in the next few hundred milliseconds that will decide whether your business shows up or your competitor does.',
    script: [
      "Scene 1 — Search: Introduce the customer's search.",
      "Scene 2 — Auction: Explain that Google runs an auction for eligible advertisers.",
      "Scene 3 — Relevance: Explain keyword and landing-page relevance.",
      "Scene 4 — Bid: Explain the role of bidding.",
      "Scene 5 — Quality: Explain expected performance and ad quality.",
      "Scene 6 — Position: Explain why the highest bid does not automatically win.",
      "Scene 7 — Business impact: Connect the auction to leads and sales.",
      "Scene 8 — CTA: Invite the viewer to let AdCampin manage the campaign.",
    ],
  },
  {
    id: 3,
    platform: "Google",
    type: "Demo",
    duration: "20s",
    title: "What AdCampin Does — Google",
    scenes: 3,
    description:
      "Keyword research. RSA headlines. Bid strategy. Negative keywords. Landing page audit. Budget forecast. That is a full day of work — before you have even spent ₹1.",
    script: [
      "Scene 1 — Show campaign setup and keyword research.",
      "Scene 2 — Show AI-generated ads, bidding strategy and landing-page checks.",
      "Scene 3 — Show budget forecast and AdCampin campaign management.",
    ],
  },
  {
    id: 6,
    platform: "Google",
    type: "Demo",
    duration: "30s",
    title: "Google Campaign Setup",
    scenes: 4,
    description:
      "From campaign objective to targeting, budget and bidding — see how an advertising campaign comes together.",
    script: [
      "Scene 1 — Select the business goal.",
      "Scene 2 — Define audience and geographic targeting.",
      "Scene 3 — Set budget and bidding strategy.",
      "Scene 4 — Review and launch the campaign.",
    ],
  },
  {
    id: 8,
    platform: "Google",
    type: "Educational",
    duration: "45s",
    title: "What Makes a Good Ad",
    scenes: 5,
    description:
      "A strong ad connects the customer's search intent with a clear message, useful offer and relevant landing page.",
    script: [
      "Scene 1 — Start with the customer's intent.",
      "Scene 2 — Write a clear headline.",
      "Scene 3 — Match the offer to the search.",
      "Scene 4 — Connect the ad to the landing page.",
      "Scene 5 — Measure results and improve.",
    ],
  },
];

export default function ScriptsContent() {
  const [platform, setPlatform] = useState<"All" | Platform>("All");
  const [type, setType] = useState<"All Types" | ScriptType>("All Types");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const filteredScripts = useMemo(() => {
    return scripts.filter((script) => {
      const matchesPlatform =
        platform === "All" || script.platform === platform;

      const matchesType =
        type === "All Types" || script.type === type;

      return matchesPlatform && matchesType;
    });
  }, [platform, type]);

  return (
    <div className="mx-auto max-w-[1000px]">
      <section className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            Video Scripts
          </h1>

          <p className="mt-1 max-w-2xl text-base text-slate-500 dark:text-slate-400">
            Ready-to-record scripts for Google — educational and product demo.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
          <span className="text-blue-600">▷</span>
          {scripts.length} scripts
        </div>
      </section>

      <section className="mb-5 flex flex-wrap gap-2">
        <div className="flex rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200 dark:bg-[#0d1119] dark:ring-white/10">
          {(["All", "Google"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setPlatform(item)}
              className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                platform === item
                  ? "bg-slate-950 text-white dark:bg-white dark:text-slate-950"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="flex rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200 dark:bg-[#0d1119] dark:ring-white/10">
          {(["All Types", "Educational", "Demo"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setType(item)}
              className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                type === item
                  ? "bg-slate-950 text-white dark:bg-white dark:text-slate-950"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              {item === "Educational"
                ? "📚 Educational"
                : item === "Demo"
                  ? "🚀 Demo"
                  : item}
            </button>
          ))}
        </div>
      </section>

      <section className="mb-6 rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-white/10 dark:bg-[#0d1119]">
        <p className="text-sm leading-6 text-slate-500 dark:text-slate-400">
          <span className="mr-2 font-black text-blue-600">✦</span>
          All scripts share the same CTA:{" "}
          <strong className="text-slate-800 dark:text-slate-200">
            &quot;Get your next ad started with AdCampin — free scripts, faster
            creation, no agency or freelancer needed.&quot;
          </strong>{" "}
          Educational videos build trust. Demo videos drive signups.
        </p>
      </section>

      <section className="space-y-4">
        {filteredScripts.map((script) => {
          const expanded = expandedId === script.id;

          return (
            <article
              key={script.id}
              className="overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-sm transition dark:border-white/10 dark:bg-[#0d1119]"
            >
              <div className="p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-black text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
                        Google Ads
                      </span>

                      <span className="rounded-full bg-violet-50 px-3 py-1 text-[11px] font-black text-violet-600 dark:bg-violet-500/10 dark:text-violet-400">
                        {script.type === "Educational"
                          ? "📚 Educational"
                          : "🚀 Product Demo"}
                      </span>

                      <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-500 dark:bg-white/5 dark:text-slate-400">
                        {script.duration}
                      </span>
                    </div>

                    <h2 className="mt-3 text-lg font-black text-slate-950 dark:text-white">
                      {script.title}
                    </h2>

                    <p className="mt-1 text-xs font-semibold text-slate-400">
                      {script.scenes} scenes
                    </p>

                    <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">
                      {script.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-label={
                      expanded ? "Collapse script" : "Expand script"
                    }
                    onClick={() =>
                      setExpandedId(expanded ? null : script.id)
                    }
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-lg text-blue-600 transition hover:bg-blue-100 dark:bg-blue-500/10 dark:text-blue-400 dark:hover:bg-blue-500/20"
                  >
                    {expanded ? "⌃" : "⌄"}
                  </button>
                </div>
              </div>

              {expanded && (
                <div className="border-t border-slate-200 bg-slate-50 px-5 py-5 dark:border-white/10 dark:bg-white/[0.02] sm:px-6">
                  <div className="space-y-3">
                    {script.script.map((scene) => (
                      <div
                        key={scene}
                        className="rounded-xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                      >
                        {scene}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </section>

      {filteredScripts.length === 0 && (
        <div className="rounded-[22px] border border-dashed border-slate-200 bg-white py-16 text-center dark:border-white/10 dark:bg-[#0d1119]">
          <p className="font-bold text-slate-500 dark:text-slate-400">
            No scripts match the selected filters.
          </p>
        </div>
      )}
    </div>
  );
}