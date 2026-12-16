
import { redirect } from "next/navigation";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { getOrCreateOrganization } from "@/lib/ad-manager/organization";
import DashboardSidebar from "../components/DashboardSidebar";
import DashboardHeader from "../components/DashboardHeader";

function formatCurrency(value: number, currency: string) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPercent(value: number | null) {
  return value === null ? "—" : `${value.toFixed(2)}%`;
}

export default async function AnalyticsPage() {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { organizationId } = await getOrCreateOrganization(
    supabase,
    user.id,
  );

  const metadata = user.user_metadata as {
    full_name?: string;
    name?: string;
    credits?: number;
    credits_remaining?: number;
    plan?: string;
  } | null;

  const displayName =
    metadata?.full_name ||
    metadata?.name ||
    user.email?.split("@")[0] ||
    "there";

  const credits =
    typeof metadata?.credits_remaining === "number"
      ? metadata.credits_remaining
      : typeof metadata?.credits === "number"
        ? metadata.credits
        : null;

  const planLabel = String(metadata?.plan ?? "trial").toUpperCase();

  const { data: campaigns, error: campaignsError } = await supabase
    .from("ad_manager_campaigns")
    .select(`
      id,
      name,
      campaign_type,
      status,
      ad_accounts!inner(
        account_name,
        currency_code,
        organization_id
      )
    `)
    .eq("ad_accounts.organization_id", organizationId);

  if (campaignsError) {
    console.error("Analytics campaigns error:", campaignsError);
  }

  const campaignRows = campaigns ?? [];
  const campaignIds = campaignRows.map((campaign) => campaign.id);

  let metrics: {
    campaign_id: string;
    metric_date: string;
    impressions: number | null;
    clicks: number | null;
    conversions: number | null;
    spend: number | null;
    revenue: number | null;
    views: number | null;
  }[] = [];

  let metricsErrorMessage: string | null = null;

  if (campaignIds.length > 0) {
    const { data, error } = await supabase
      .from("campaign_metrics")
      .select(`
        campaign_id,
        metric_date,
        impressions,
        clicks,
        conversions,
        spend,
        revenue,
        views
      `)
      .in("campaign_id", campaignIds)
      .order("metric_date", { ascending: false });

    if (error) {
      console.error("Analytics metrics error:", error);
      metricsErrorMessage = "We couldn't load campaign metrics. Please try again later.";
    } else {
      metrics = (data ?? []) as typeof metrics;
    }
  }

  const totals = metrics.reduce(
    (result, row) => ({
      impressions: result.impressions + Number(row.impressions ?? 0),
      clicks: result.clicks + Number(row.clicks ?? 0),
      conversions: result.conversions + Number(row.conversions ?? 0),
      spend: result.spend + Number(row.spend ?? 0),
      revenue: result.revenue + Number(row.revenue ?? 0),
      views: result.views + Number(row.views ?? 0),
    }),
    {
      impressions: 0,
      clicks: 0,
      conversions: 0,
      spend: 0,
      revenue: 0,
      views: 0,
    },
  );

  const ctr =
    totals.impressions > 0
      ? (totals.clicks / totals.impressions) * 100
      : null;

  const conversionRate =
    totals.clicks > 0
      ? (totals.conversions / totals.clicks) * 100
      : null;

  const currency =
    campaignRows.length > 0
      ? (
          Array.isArray(campaignRows[0].ad_accounts)
            ? campaignRows[0].ad_accounts[0]?.currency_code
            : (
                campaignRows[0].ad_accounts as
                  | { currency_code?: string | null }
                  | null
                  | undefined
              )?.currency_code
        ) || "INR"
      : "INR";

  const campaignPerformance = campaignRows.map((campaign) => {
    const campaignMetrics = metrics.filter(
      (row) => row.campaign_id === campaign.id,
    );

    const spend = campaignMetrics.reduce(
      (sum, row) => sum + Number(row.spend ?? 0),
      0,
    );

    const clicks = campaignMetrics.reduce(
      (sum, row) => sum + Number(row.clicks ?? 0),
      0,
    );

    const impressions = campaignMetrics.reduce(
      (sum, row) => sum + Number(row.impressions ?? 0),
      0,
    );

    const conversions = campaignMetrics.reduce(
      (sum, row) => sum + Number(row.conversions ?? 0),
      0,
    );

    const account = Array.isArray(campaign.ad_accounts)
      ? campaign.ad_accounts[0]
      : campaign.ad_accounts;

    return {
      id: campaign.id,
      name: campaign.name,
      type: campaign.campaign_type,
      status: campaign.status,
      accountName: account?.account_name ?? "—",
      spend,
      clicks,
      impressions,
      conversions,
      ctr:
        impressions > 0 ? (clicks / impressions) * 100 : null,
      cpa: conversions > 0 ? spend / conversions : null,
    };
  });

  const cards = [
    {
      label: "Total impressions",
      value: formatNumber(totals.impressions),
      description: "Times your ads were shown",
    },
    {
      label: "Total clicks",
      value: formatNumber(totals.clicks),
      description: "Clicks recorded across campaigns",
    },
    {
      label: "Total conversions",
      value: formatNumber(totals.conversions),
      description: "Conversions reported by Google Ads",
    },
    {
      label: "Total ad spend",
      value: formatCurrency(totals.spend, currency),
      description: "Spend recorded across available metrics",
    },
    {
      label: "Click-through rate",
      value: formatPercent(ctr),
      description: "Clicks divided by impressions",
    },
    {
      label: "Conversion rate",
      value: formatPercent(conversionRate),
      description: "Conversions divided by clicks",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 transition-colors dark:bg-[#080b12] dark:text-white">
      <div className="flex min-h-screen">
        <DashboardSidebar
          displayName={displayName}
          email={user.email}
          role="Owner"
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <DashboardHeader
            displayName={displayName}
            credits={credits}
            planLabel={planLabel}
          />

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl space-y-6">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">
                  Analytics
                </h1>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Understand your advertising performance across campaigns.
                </p>
              </div>

              {metricsErrorMessage ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
                  {metricsErrorMessage}
                </div>
              ) : null}

              {campaignRows.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-white/10 dark:bg-white/[0.03]">
                  <h2 className="text-lg font-semibold">
                    No campaigns yet
                  </h2>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                    Create a campaign to see its performance metrics here.
                  </p>
                  <a
                    href="/dashboard/campaigns"
                    className="mt-5 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
                  >
                    View campaigns
                  </a>
                </div>
              ) : !metricsErrorMessage && metrics.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-white/10 dark:bg-white/[0.03]">
                  <h2 className="text-lg font-semibold">
                    No performance data yet
                  </h2>
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                    Metrics will appear here after campaign performance data
                    has been synced from Google Ads.
                  </p>
                </div>
              ) : (
                <>
                  <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {cards.map((card) => (
                      <div
                        key={card.label}
                        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.03]"
                      >
                        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                          {card.label}
                        </p>
                        <p className="mt-3 text-2xl font-bold tracking-tight">
                          {card.value}
                        </p>
                        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                          {card.description}
                        </p>
                      </div>
                    ))}
                  </section>

                  <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-white/[0.03]">
                    <div className="border-b border-slate-200 px-5 py-4 dark:border-white/10">
                      <h2 className="font-semibold">Campaign performance</h2>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Aggregated metrics from the available daily records.
                      </p>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="min-w-[900px] w-full text-left text-sm">
                        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-white/[0.03] dark:text-slate-400">
                          <tr>
                            <th className="px-5 py-3 font-medium">Campaign</th>
                            <th className="px-5 py-3 font-medium">Status</th>
                            <th className="px-5 py-3 text-right font-medium">Impressions</th>
                            <th className="px-5 py-3 text-right font-medium">Clicks</th>
                            <th className="px-5 py-3 text-right font-medium">CTR</th>
                            <th className="px-5 py-3 text-right font-medium">Conversions</th>
                            <th className="px-5 py-3 text-right font-medium">Spend</th>
                            <th className="px-5 py-3 text-right font-medium">Cost / conversion</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                          {campaignPerformance.map((campaign) => (
                            <tr key={campaign.id}>
                              <td className="px-5 py-4">
                                <p className="font-medium">{campaign.name}</p>
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                  {campaign.accountName} · {campaign.type ?? "Campaign"}
                                </p>
                              </td>
                              <td className="px-5 py-4">
                                <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-white/10 dark:text-slate-300">
                                  {campaign.status ?? "Unknown"}
                                </span>
                              </td>
                              <td className="px-5 py-4 text-right tabular-nums">
                                {formatNumber(campaign.impressions)}
                              </td>
                              <td className="px-5 py-4 text-right tabular-nums">
                                {formatNumber(campaign.clicks)}
                              </td>
                              <td className="px-5 py-4 text-right tabular-nums">
                                {formatPercent(campaign.ctr)}
                              </td>
                              <td className="px-5 py-4 text-right tabular-nums">
                                {formatNumber(campaign.conversions)}
                              </td>
                              <td className="px-5 py-4 text-right tabular-nums">
                                {formatCurrency(campaign.spend, currency)}
                              </td>
                              <td className="px-5 py-4 text-right tabular-nums">
                                {campaign.cpa === null
                                  ? "—"
                                  : formatCurrency(campaign.cpa, currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
