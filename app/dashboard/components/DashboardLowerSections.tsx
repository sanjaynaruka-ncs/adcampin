import Link from "next/link";

type DashboardLowerSectionsProps = {
  campaignCount: number;
};

function EmptyIcon({ type }: { type: "leads" | "campaigns" }) {
  return (
    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl text-blue-500 dark:bg-blue-500/10 dark:text-blue-400">
      {type === "leads" ? "♧" : "⚑"}
    </div>
  );
}

export default function DashboardLowerSections({
  campaignCount,
}: DashboardLowerSectionsProps) {
  return (
    <div className="mt-6 space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="min-h-[390px] rounded-[26px] border border-slate-200 bg-white p-7 shadow-sm dark:border-white/10 dark:bg-[#10151f]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                Lead activity
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Last 7 days
              </p>
            </div>

            <span className="rounded-full bg-blue-50 px-4 py-2 text-xs font-bold text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
              <span className="mr-2">●</span>
              0 total
            </span>
          </div>

          <div className="flex min-h-[275px] flex-col items-center justify-center text-center">
            <EmptyIcon type="leads" />

            <h3 className="mt-5 text-lg font-bold text-slate-700 dark:text-slate-200">
              No leads yet
            </h3>

            <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
              Launch a campaign to start collecting leads.
            </p>

            <Link
              href="/dashboard/create-campaign"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
            >
              <span>ϟ</span>
              Create campaign
            </Link>
          </div>
        </section>

        <section className="min-h-[390px] rounded-[26px] border border-slate-200 bg-white p-7 shadow-sm dark:border-white/10 dark:bg-[#10151f]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                Recent leads
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Newest first
              </p>
            </div>

            <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
              All leads →
            </span>
          </div>

          <div className="flex min-h-[275px] flex-col items-center justify-center text-center">
            <div className="text-5xl text-slate-200 dark:text-slate-700">
              ♧
            </div>

            <p className="mt-4 text-sm font-medium text-slate-500 dark:text-slate-400">
              Leads will appear here
            </p>
          </div>
        </section>
      </div>

      <section className="min-h-[380px] rounded-[26px] border border-slate-200 bg-white p-7 shadow-sm dark:border-white/10 dark:bg-[#10151f]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              Campaigns
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {campaignCount} active
            </p>
          </div>

          <Link
            href="/dashboard/campaigns"
            className="text-sm font-bold text-blue-600 transition hover:text-blue-700 dark:text-blue-400"
          >
            Manage →
          </Link>
        </div>

        {campaignCount === 0 ? (
          <div className="flex min-h-[275px] flex-col items-center justify-center text-center">
            <EmptyIcon type="campaigns" />

            <h3 className="mt-5 text-lg font-bold text-slate-700 dark:text-slate-200">
              No campaigns yet
            </h3>

            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Create your first AI-powered campaign in seconds.
            </p>

            <Link
              href="/dashboard/create-campaign"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
            >
              <span>ϟ</span>
              Create Campaign
            </Link>
          </div>
        ) : (
          <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10">
            <div className="grid grid-cols-[1fr_auto] gap-4 border-b border-slate-200 px-5 py-4 text-xs font-bold uppercase tracking-wide text-slate-400 dark:border-white/10 dark:text-slate-500">
              <span>Campaign</span>
              <span>Status</span>
            </div>

            <div className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Campaign details are available in Campaigns.
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
