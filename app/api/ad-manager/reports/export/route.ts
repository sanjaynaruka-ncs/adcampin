import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { getOrCreateOrganization } from "@/lib/ad-manager/organization";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 1000;

type Account = {
  id: string;
  external_account_id: string | null;
  account_name: string | null;
  currency_code: string | null;
  platform: string;
};

type Campaign = {
  id: string;
  ad_account_id: string;
  external_campaign_id: string;
  name: string | null;
  campaign_type: string | null;
  status: string | null;
  objective: string | null;
  bidding_strategy: string | null;
  daily_budget: number | string | null;
  start_date: string | null;
  end_date: string | null;
};

type CampaignMetric = {
  campaign_id: string;
  metric_date: string;
  impressions: number | string;
  clicks: number | string;
  conversions: number | string;
  spend: number | string;
  revenue: number | string | null;
  ctr: number | string | null;
  average_cpc: number | string | null;
  cost_per_conversion: number | string | null;
  conversion_rate: number | string | null;
  roas: number | string | null;
  views: number | string;
  view_rate: number | string | null;
  average_cpv: number | string | null;
  currency_code: string | null;
};

type CsvValue = string | number | null | undefined;

function csvCell(value: CsvValue): string {
  let text = value == null ? "" : String(value);

  // Prevent spreadsheet formula execution from exported text.
  if (typeof value === "string" && /^[\s]*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(rows: CsvValue[][]): string {
  return rows
    .map((row) => row.map((value) => csvCell(value)).join(","))
    .join("\r\n");
}

export async function GET() {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const { organizationId } = await getOrCreateOrganization(
      supabase,
      user.id
    );

    // Fetch only accounts belonging to the authenticated organization.
    const accounts: Account[] = [];

    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await supabase
        .from("ad_accounts")
        .select(
          "id, external_account_id, account_name, currency_code, platform"
        )
        .eq("organization_id", organizationId)
        .range(from, from + PAGE_SIZE - 1);

      if (error) {
        throw error;
      }

      const page = (data ?? []) as Account[];
      accounts.push(...page);

      if (page.length < PAGE_SIZE) {
        break;
      }
    }

    const accountIds = accounts.map((account) => account.id);

    const accountById = new Map<string, Account>(
      accounts.map((account) => [account.id, account])
    );

    // Fetch campaigns belonging to those organization-owned accounts.
    const campaigns: Campaign[] = [];

    for (let from = 0; accountIds.length > 0; from += PAGE_SIZE) {
      const { data, error } = await supabase
        .from("ad_manager_campaigns")
        .select(
          "id, ad_account_id, external_campaign_id, name, campaign_type, status, objective, bidding_strategy, daily_budget, start_date, end_date"
        )
        .in("ad_account_id", accountIds)
        .order("created_at", { ascending: true })
        .range(from, from + PAGE_SIZE - 1);

      if (error) {
        throw error;
      }

      const page = (data ?? []) as Campaign[];
      campaigns.push(...page);

      if (page.length < PAGE_SIZE) {
        break;
      }
    }

    const campaignIds = campaigns.map((campaign) => campaign.id);

    // Fetch daily metrics only for the campaigns just retrieved.
    const metrics: CampaignMetric[] = [];

    for (let from = 0; campaignIds.length > 0; from += PAGE_SIZE) {
      const { data, error } = await supabase
        .from("campaign_metrics")
        .select(
          "campaign_id, metric_date, impressions, clicks, conversions, spend, revenue, ctr, average_cpc, cost_per_conversion, conversion_rate, roas, views, view_rate, average_cpv, currency_code"
        )
        .in("campaign_id", campaignIds)
        .order("metric_date", { ascending: true })
        .range(from, from + PAGE_SIZE - 1);

      if (error) {
        throw error;
      }

      const page = (data ?? []) as CampaignMetric[];
      metrics.push(...page);

      if (page.length < PAGE_SIZE) {
        break;
      }
    }

    const metricsByCampaign = new Map<string, CampaignMetric[]>();

    for (const metric of metrics) {
      const existing = metricsByCampaign.get(metric.campaign_id) ?? [];
      existing.push(metric);
      metricsByCampaign.set(metric.campaign_id, existing);
    }

    const rows: CsvValue[][] = [
      [
        "Account Name",
        "Google Ads Customer ID",
        "Platform",
        "Campaign Name",
        "Campaign ID",
        "Campaign Type",
        "Campaign Status",
        "Objective",
        "Bidding Strategy",
        "Daily Budget",
        "Campaign Start Date",
        "Campaign End Date",
        "Metric Date",
        "Impressions",
        "Clicks",
        "CTR",
        "Conversions",
        "Conversion Rate",
        "Spend",
        "Currency",
        "Revenue",
        "Average CPC",
        "Cost Per Conversion",
        "ROAS",
        "Views",
        "View Rate",
        "Average CPV",
      ],
    ];

    for (const campaign of campaigns) {
      const account = accountById.get(campaign.ad_account_id);
      const campaignMetrics = metricsByCampaign.get(campaign.id) ?? [];

      const base: CsvValue[] = [
        account?.account_name,
        account?.external_account_id,
        account?.platform,
        campaign.name,
        campaign.external_campaign_id,
        campaign.campaign_type,
        campaign.status,
        campaign.objective,
        campaign.bidding_strategy,
        campaign.daily_budget,
        campaign.start_date,
        campaign.end_date,
      ];

      if (campaignMetrics.length === 0) {
        rows.push([
          ...base,
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          account?.currency_code,
          "",
          "",
          "",
          "",
          "",
          "",
          "",
        ]);

        continue;
      }

      for (const metric of campaignMetrics) {
        rows.push([
          ...base,
          metric.metric_date,
          metric.impressions,
          metric.clicks,
          metric.ctr,
          metric.conversions,
          metric.conversion_rate,
          metric.spend,
          metric.currency_code ?? account?.currency_code,
          metric.revenue,
          metric.average_cpc,
          metric.cost_per_conversion,
          metric.roas,
          metric.views,
          metric.view_rate,
          metric.average_cpv,
        ]);
      }
    }

    const csv = "\uFEFF" + toCsv(rows);
    const date = new Date().toISOString().slice(0, 10);

    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="adcampin-campaign-report-${date}.csv"`,
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("Campaign report export error:", error);

    return NextResponse.json(
      { error: "Unable to export campaign report." },
      { status: 500 }
    );
  }
}