import Link from "next/link";
import Navbar from "../../components/navbar";
import { redirect } from "next/navigation";
import { getSupabaseServerClient } from "../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../lib/ad-manager/organization";

function formatCurrency(value: number | null, currency = "INR") {
  if (value === null || !Number.isFinite(value)) return "—";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatNumber(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";

  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPercent(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(2)}%`;
}

type CampaignMetric = {
  campaign_id: string;
  impressions: number | null;
  clicks: number | null;
  conversions: number | null;
  spend: number | null;
  revenue: number | null;
  views: number | null;
};

export default async function PerformancePage() {
  const supabase = await getSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { organizationId } = await getOrCreateOrganization(
    supabase,
    user.id,
  );

  const { data: campaigns, error: campaignsError } = await supabase
    .from("ad_manager_campaigns")
    .select(
      `
        id,
        name,
        campaign_type,
        status,
        ad_accounts!inner(
          account_name,
          currency_code,
          organization_id
        )
      `,
    )
    .eq("ad_accounts.organization_id", organizationId);

  if (campaignsError) {
    console.error("Performance campaigns error:", campaignsError);
  }

  const campaignRows = campaigns ?? [];
  const campaignIds = campaignRows.map((campaign) => campaign.id);

  let metrics: CampaignMetric[] = [];

  if (campaignIds.length > 0) {
    const { data, error } = await supabase
      .from("campaign_metrics")
      .select(
        `
          campaign_id,
          metric_date,
          impressions,
          clicks,
          conversions,
          spend,
          revenue,
          ctr,
          average_cpc,
          cost_per_conversion,
          conversion_rate,
          roas,
          views,
          view_rate,
          average_cpv,
          currency_code
        `,
      )
      .in("campaign_id", campaignIds)
      .order("metric_date", { ascending: false });

    if (error) {
      console.error("Performance metrics error:", error);
    } else {
      metrics = data ?? [];
    }
  }

  const totals = metrics.reduce(
    (acc, row) => {
      acc.impressions += Number(row.impressions ?? 0);
      acc.clicks += Number(row.clicks ?? 0);
      acc.conversions += Number(row.conversions ?? 0);
      acc.spend += Number(row.spend ?? 0);
      acc.revenue += Number(row.revenue ?? 0);
      acc.views += Number(row.views ?? 0);
      return acc;
    },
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

  const averageCpc =
    totals.clicks > 0
      ? totals.spend / totals.clicks
      : null;

  const costPerConversion =
    totals.conversions > 0
      ? totals.spend / totals.conversions
      : null;

  const roas =
    totals.spend > 0 && totals.revenue > 0
      ? totals.revenue / totals.spend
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
      (metric) => metric.campaign_id === campaign.id,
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

    const campaignCtr =
      impressions > 0
        ? (clicks / impressions) * 100
        : null;

    const campaignCpa =
      conversions > 0
        ? spend / conversions
        : null;

    const account = Array.isArray(campaign.ad_accounts)
      ? campaign.ad_accounts[0]
      : campaign.ad_accounts;

    return {
      ...campaign,
      accountName: account?.account_name || "Google Ads account",
      spend,
      clicks,
      impressions,
      conversions,
      ctr: campaignCtr,
      cpa: campaignCpa,
    };
  });

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-gray-950 text-white">
        <div className="max-w-7xl mx-auto px-6 py-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5 mb-10">
            <div>
              <Link
                href="/dashboard"
                className="text-sm text-gray-400 hover:text-white"
              >
                ← Dashboard
              </Link>

              <h1 className="text-3xl md:text-4xl font-bold mt-5">
                Performance
              </h1>

              <p className="text-gray-400 mt-3">
                Monitor campaign performance using synchronized Google Ads data.
              </p>
            </div>

            <Link
              href="/dashboard/campaigns"
              className="inline-flex items-center justify-center rounded-xl border border-gray-700 px-5 py-3 font-semibold hover:bg-white/5"
            >
              View Campaigns
            </Link>
          </div>

          {campaignsError ? (
            <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-6 text-red-300">
              Unable to load campaign performance right now.
            </div>
          ) : campaignRows.length === 0 ? (
            <div className="rounded-2xl border border-gray-800 bg-black/20 p-12 text-center">
              <h2 className="text-xl font-semibold">
                No campaigns available
              </h2>

              <p className="text-gray-400 mt-3">
                Connect and synchronize a Google Ads account to see performance.
              </p>

              <Link
                href="/dashboard/ad-accounts"
                className="inline-flex mt-7 rounded-xl bg-white text-black px-5 py-3 font-semibold"
              >
                Ad Accounts
              </Link>
            </div>
          ) : metrics.length === 0 ? (
            <div className="rounded-2xl border border-gray-800 bg-black/20 p-12 text-center">
              <h2 className="text-xl font-semibold">
                No performance data yet
              </h2>

              <p className="text-gray-400 mt-3 max-w-xl mx-auto">
                Your campaigns are connected, but no daily performance metrics
                have been synchronized yet.
              </p>

              <Link
                href="/dashboard/campaigns"
                className="inline-flex mt-7 rounded-xl border border-gray-700 px-5 py-3 font-semibold hover:bg-white/5"
              >
                View Campaigns
              </Link>
            </div>
          ) : (
            <>
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="rounded-2xl border border-gray-800 bg-black/20 p-6">
                  <p className="text-sm text-gray-500">Spend</p>
                  <p className="text-2xl font-bold mt-2">
                    {formatCurrency(totals.spend, currency)}
                  </p>
                </div>

                <div className="rounded-2xl border border-gray-800 bg-black/20 p-6">
                  <p className="text-sm text-gray-500">Impressions</p>
                  <p className="text-2xl font-bold mt-2">
                    {formatNumber(totals.impressions)}
                  </p>
                </div>

                <div className="rounded-2xl border border-gray-800 bg-black/20 p-6">
                  <p className="text-sm text-gray-500">Clicks</p>
                  <p className="text-2xl font-bold mt-2">
                    {formatNumber(totals.clicks)}
                  </p>
                </div>

                <div className="rounded-2xl border border-gray-800 bg-black/20 p-6">
                  <p className="text-sm text-gray-500">Conversions</p>
                  <p className="text-2xl font-bold mt-2">
                    {formatNumber(totals.conversions)}
                  </p>
                </div>
              </section>

              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-5">
                <div className="rounded-2xl border border-gray-800 bg-black/20 p-6">
                  <p className="text-sm text-gray-500">CTR</p>
                  <p className="text-2xl font-bold mt-2">
                    {formatPercent(ctr)}
                  </p>
                </div>

                <div className="rounded-2xl border border-gray-800 bg-black/20 p-6">
                  <p className="text-sm text-gray-500">Avg. CPC</p>
                  <p className="text-2xl font-bold mt-2">
                    {formatCurrency(averageCpc, currency)}
                  </p>
                </div>

                <div className="rounded-2xl border border-gray-800 bg-black/20 p-6">
                  <p className="text-sm text-gray-500">Cost / Conversion</p>
                  <p className="text-2xl font-bold mt-2">
                    {formatCurrency(costPerConversion, currency)}
                  </p>
                </div>

                <div className="rounded-2xl border border-gray-800 bg-black/20 p-6">
                  <p className="text-sm text-gray-500">ROAS</p>
                  <p className="text-2xl font-bold mt-2">
                    {roas !== null ? `${roas.toFixed(2)}x` : "—"}
                  </p>
                </div>
              </section>

              <section className="mt-10">
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <h2 className="text-xl font-semibold">
                      Campaign Performance
                    </h2>
                    <p className="text-sm text-gray-500 mt-1">
                      Aggregated from synchronized daily metrics.
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-gray-800 bg-black/20 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1000px]">
                      <thead className="border-b border-gray-800 bg-white/[0.02]">
                        <tr className="text-left text-xs uppercase tracking-wider text-gray-500">
                          <th className="px-6 py-4">Campaign</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4">Impressions</th>
                          <th className="px-6 py-4">Clicks</th>
                          <th className="px-6 py-4">CTR</th>
                          <th className="px-6 py-4">Spend</th>
                          <th className="px-6 py-4">Conversions</th>
                          <th className="px-6 py-4">CPA</th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-gray-800">
                        {campaignPerformance.map((campaign) => (
                          <tr
                            key={campaign.id}
                            className="hover:bg-white/[0.02]"
                          >
                            <td className="px-6 py-5">
                              <div className="font-medium">
                                {campaign.name || "Unnamed campaign"}
                              </div>
                              <div className="text-xs text-gray-600 mt-1">
                                {campaign.accountName}
                              </div>
                            </td>

                            <td className="px-6 py-5 text-gray-400">
                              {campaign.status || "UNKNOWN"}
                            </td>

                            <td className="px-6 py-5 text-gray-300">
                              {formatNumber(campaign.impressions)}
                            </td>

                            <td className="px-6 py-5 text-gray-300">
                              {formatNumber(campaign.clicks)}
                            </td>

                            <td className="px-6 py-5 text-gray-300">
                              {formatPercent(campaign.ctr)}
                            </td>

                            <td className="px-6 py-5 text-gray-300">
                              {formatCurrency(campaign.spend, currency)}
                            </td>

                            <td className="px-6 py-5 text-gray-300">
                              {formatNumber(campaign.conversions)}
                            </td>

                            <td className="px-6 py-5 text-gray-300">
                              {formatCurrency(campaign.cpa, currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      </main>
    </>
  );
}
