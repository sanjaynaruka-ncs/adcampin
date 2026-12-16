"use client";

const kpis = [
  {
    title: "Total leads",
    value: "0",
    subtitle: "0.0% converted",
    icon: "♙",
  },
  {
    title: "Hot leads",
    value: "0",
    subtitle: "Score ≥75",
    icon: "♨",
  },
  {
    title: "Total spend",
    value: "₹0",
    subtitle: "Avg CPL ₹0",
    icon: "▣",
  },
  {
    title: "Avg CTR",
    value: "0.00%",
    subtitle: "0 clicks",
    icon: "✣",
  },
];

export default function ReportsContent() {
  return (
    <div className="mx-auto max-w-[1500px]">
      <section className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            Reports
          </h1>

          <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
            Performance across all campaigns
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 transition hover:border-slate-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
          >
            ⇩ CSV
          </button>

          <button
            type="button"
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700"
          >
            ▣ PDF
          </button>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.title}
            className="rounded-[22px] border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119]"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-xl text-white">
              {kpi.icon}
            </div>

            <p className="mt-5 text-3xl font-black text-slate-950 dark:text-white">
              {kpi.value}
            </p>

            <p className="mt-1 text-sm font-bold text-slate-700 dark:text-slate-200">
              {kpi.title}
            </p>

            <p className="mt-1 text-xs text-slate-400">{kpi.subtitle}</p>
          </div>
        ))}
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.8fr_1fr]">
        <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
          <h2 className="font-black text-slate-950 dark:text-white">
            Leads — last 14 days
          </h2>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            0 total leads
          </p>

          <div className="flex min-h-[210px] items-center justify-center">
            <div className="text-center">
              <div className="text-4xl text-slate-200 dark:text-slate-700">
                ▥
              </div>

              <p className="mt-3 text-sm font-medium text-slate-400">
                No lead activity yet
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
          <h2 className="font-black text-slate-950 dark:text-white">
            Lead temperature
          </h2>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Quality distribution
          </p>

          <div className="flex min-h-[210px] items-center justify-center">
            <div className="text-center">
              <div className="text-4xl text-slate-200 dark:text-slate-700">
                ♙
              </div>

              <p className="mt-3 text-sm font-medium text-slate-400">
                No lead data yet
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
        <h2 className="font-black text-slate-950 dark:text-white">
          Campaign performance
        </h2>

        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Leads generated per campaign
        </p>

        <div className="flex min-h-[210px] items-center justify-center">
          <div className="text-center">
            <div className="text-4xl text-slate-200 dark:text-slate-700">
              ▥
            </div>

            <p className="mt-3 text-sm font-medium text-slate-400">
              No campaign performance data yet
            </p>
          </div>
        </div>
      </section>

      <section className="mt-6 overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
        <div className="border-b border-slate-200 px-6 py-5 dark:border-white/10">
          <h2 className="font-black text-slate-950 dark:text-white">
            All campaigns
          </h2>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[1050px]">
            <div className="grid grid-cols-[1.5fr_100px_120px_110px_90px_80px_80px_100px_90px] gap-4 border-b border-slate-100 px-6 py-4 text-xs font-black text-slate-400 dark:border-white/5">
              <span>Campaign</span>
              <span>Status</span>
              <span>Platforms</span>
              <span>Impressions</span>
              <span>Clicks</span>
              <span>CTR</span>
              <span>Leads</span>
              <span>Spend</span>
              <span>CPL</span>
            </div>

            <div className="flex min-h-[120px] items-center justify-center text-sm text-slate-400">
              No campaigns yet
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}