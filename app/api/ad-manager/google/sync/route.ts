
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import { getGoogleAdsConnection } from "../../../../../lib/ad-manager/google/google-ads-connection";
import { supabaseAdmin } from "../../../../../lib/supabase-admin";
import { googleAdsRequest } from "../../../../../lib/ad-manager/google/client";

type GoogleAdsCampaignRow = {
  campaign?: {
    resourceName?: string;
    id?: string;
    name?: string;
    status?: string;
    advertisingChannelType?: string;
    campaignBudget?: string;
    startDate?: string;
    endDate?: string;
  };
  campaignBudget?: {
    resourceName?: string;
    amountMicros?: string;
  };
};

type GoogleAdsSearchResponse = {
  results?: GoogleAdsCampaignRow[];
  fieldMask?: string;
  summaryRow?: GoogleAdsCampaignRow;
};

type GoogleAdsCustomerRow = {
  customer?: {
    resourceName?: string;
    id?: string;
    descriptiveName?: string;
    currencyCode?: string;
    timeZone?: string;
  };
};

type GoogleAdsCustomerResponse = Array<{
  results?: GoogleAdsCustomerRow[];
}>;

function cleanCustomerId(value: string) {
  return value.replace(/-/g, "").trim();
}

function getCampaignMetricsDateRange() {
  const endDate = new Date();
  endDate.setUTCDate(endDate.getUTCDate() - 1);

  const startDate = new Date(endDate);
  startDate.setUTCDate(1);
  startDate.setUTCMonth(startDate.getUTCMonth() - 6);

  const lastDayOfMonth = new Date(
    Date.UTC(
      startDate.getUTCFullYear(),
      startDate.getUTCMonth() + 1,
      0
    )
  ).getUTCDate();

  startDate.setUTCDate(
    Math.min(endDate.getUTCDate(), lastDayOfMonth)
  );

  const formatDate = (date: Date) => date.toISOString().slice(0, 10);

  return {
    startDate: formatDate(startDate),
    endDate: formatDate(endDate),
  };
}

function microsToCurrency(value?: string) {
  if (!value) {
    return null;
  }

  const micros = Number(value);

  if (!Number.isFinite(micros)) {
    return null;
  }

  return micros / 1_000_000;
}
async function assertGoogleAdsSyncMayPersist(
  organizationId: string,
  connectionId: string
) {
  const { data: connection, error: connectionError } = await supabaseAdmin
    .from("platform_connections")
    .select("id")
    .eq("id", connectionId)
    .eq("organization_id", organizationId)
    .eq("platform", "google_ads")
    .eq("status", "connected")
    .maybeSingle();

  if (connectionError || !connection) {
    throw new Error(
      "Google Ads synchronization stopped because the connection is no longer active."
    );
  }

  const { data: deletionRequest, error: deletionRequestError } =
    await supabaseAdmin
      .from("google_ads_data_deletion_requests")
      .select("id")
      .eq("organization_id", organizationId)
      .in("status", ["verified", "processing"])
      .limit(1)
      .maybeSingle();

  if (deletionRequestError) {
    throw new Error(
      "Google Ads synchronization stopped because deletion-request status could not be verified."
    );
  }

  if (deletionRequest) {
    throw new Error(
      "Google Ads synchronization stopped because a data deletion request is being processed."
    );
  }
}

async function fetchCustomerDetails(
  refreshToken: string,
  customerId: string,
  loginCustomerId?: string | null
) {
  const query = `
    SELECT
      customer.id,
      customer.descriptive_name,
      customer.currency_code,
      customer.time_zone
    FROM customer
    LIMIT 1
  `;

  const response = await googleAdsRequest<GoogleAdsCustomerResponse>(
    refreshToken,
    customerId,
    "googleAds:searchStream",
    {
      method: "POST",
      body: JSON.stringify({
        query,
      }),
      loginCustomerId,
    }
  );

  return response.flatMap((item) => item.results ?? [])[0]?.customer ?? null;
}

async function fetchCampaigns(
  refreshToken: string,
  customerId: string,
  loginCustomerId?: string | null
) {
  const query = `
    SELECT
      campaign.id,
      campaign.name,
      campaign.status,
      campaign.advertising_channel_type,
      campaign.campaign_budget,
      campaign_budget.amount_micros
    FROM campaign
    ORDER BY campaign.id
  `;

  const response = await googleAdsRequest<GoogleAdsSearchResponse[]>(
    refreshToken,
    customerId,
    "googleAds:searchStream",
    {
      method: "POST",
      body: JSON.stringify({
        query,
      }),
      loginCustomerId,
    }
  );

  if (!Array.isArray(response)) {
    throw new Error(
      "Google Ads returned an incomplete campaign list. Existing campaign records were left unchanged."
    );
  }

  return response.flatMap((item) => item.results ?? []);
}

type GoogleAdsMetricRow = {
  campaign?: {
    id?: string;
  };
  segments?: {
    date?: string;
  };
  metrics?: {
    impressions?: string;
    clicks?: string;
    conversions?: number | string;
    costMicros?: string;
    conversionsValue?: number | string;
    ctr?: number | string;
    averageCpc?: string;
    costPerConversion?: string;
    conversionsFromInteractionsRate?: number | string;
  };
};

type GoogleAdsMetricsResponse = Array<{
  results?: GoogleAdsMetricRow[];
}>;

async function fetchCampaignMetrics(
  refreshToken: string,
  customerId: string,
  loginCustomerId?: string | null
) {
  const { startDate, endDate } = getCampaignMetricsDateRange();

  const query = `
    SELECT
      campaign.id,
      segments.date,
      metrics.impressions,
      metrics.clicks,
      metrics.conversions,
      metrics.cost_micros,
      metrics.conversions_value,
      metrics.ctr,
      metrics.average_cpc,
      metrics.cost_per_conversion,
      metrics.conversions_from_interactions_rate
    FROM campaign
    WHERE segments.date BETWEEN '${startDate}' AND '${endDate}'
    ORDER BY segments.date DESC, campaign.id
  `;

  const response = await googleAdsRequest<GoogleAdsMetricsResponse>(
    refreshToken,
    customerId,
    "googleAds:searchStream",
    {
      method: "POST",
      body: JSON.stringify({ query }),
      loginCustomerId,
    }
  );

  return Array.isArray(response)
    ? response.flatMap((item) => item.results ?? [])
    : [];
}

export async function POST() {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "Authentication required.",
        },
        { status: 401 }
      );
    }

    const { organizationId } = await getOrCreateOrganization(
      supabase,
      user.id
    );

    let connection: Awaited<
      ReturnType<typeof getGoogleAdsConnection>
    >;

    try {
      connection = await getGoogleAdsConnection({
        organizationId,
      });
    } catch (error) {
      const connectionMissing =
        error instanceof Error &&
        error.message.includes("No connected Google Ads refresh token");

      return NextResponse.json(
        {
          success: false,
          error: connectionMissing
            ? "No connected Google Ads connection found."
            : "Failed to retrieve the Google Ads connection.",
        },
        { status: connectionMissing ? 404 : 500 }
      );
    }

    const { data: adAccounts, error: accountsError } = await supabase
      .from("ad_accounts")
      .select(
        "id, external_account_id, account_name, currency_code, timezone, login_customer_id"
      )
      .eq("organization_id", organizationId)
      .eq("platform", "google_ads")
      .eq("platform_connection_id", connection.id)
      .eq("status", "active");

    if (accountsError) {
      return NextResponse.json(
        {
          success: false,
          error: accountsError.message,
        },
        { status: 500 }
      );
    }

    if (!adAccounts || adAccounts.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "No active Google Ads accounts are selected for synchronization.",
        },
        { status: 404 }
      );
    }

    let accountsSynced = 0;
    let campaignsSynced = 0;
    let campaignsMarkedRemoved = 0;
    let suppressedAccounts = 0;
    const errors: string[] = [];

    for (const account of adAccounts) {
      const customerId = cleanCustomerId(account.external_account_id);

      try {
        console.log("[Google Ads Sync] Fetching customer details:", customerId);

        const customer = await fetchCustomerDetails(
          connection.refreshToken,
          customerId,
          account.login_customer_id ?? null
        );

        const {
          data: campaignSuppression,
          error: suppressionError,
        } = await supabaseAdmin
          .from("google_ads_campaign_data_suppressions")
          .select("organization_id")
          .eq("organization_id", organizationId)
          .maybeSingle();

        if (suppressionError) {
          throw new Error(
            `Campaign suppression check failed: ${suppressionError.message}`
          );
        }

        if (campaignSuppression) {
          await assertGoogleAdsSyncMayPersist(
            organizationId,
            connection.id
          );

          const { error: accountUpdateError } = await supabaseAdmin
            .from("ad_accounts")
            .update({
              ...(customer
                ? {
                    account_name:
                      customer.descriptiveName ?? account.account_name ?? null,
                    currency_code:
                      customer.currencyCode ?? account.currency_code ?? null,
                    timezone:
                      customer.timeZone ?? account.timezone ?? null,
                  }
                : {}),
              last_synced_at: new Date().toISOString(),
            })
            .eq("id", account.id)
            .eq("organization_id", organizationId);

          if (accountUpdateError) {
            throw new Error(
              `Suppressed account metadata update failed: ${accountUpdateError.message}`
            );
          }
          accountsSynced += 1;
          suppressedAccounts += 1;
          continue;
        }

        console.log("[Google Ads Sync] Fetching campaigns:", customerId);

        const campaigns = await fetchCampaigns(
          connection.refreshToken,
          customerId,
          account.login_customer_id ?? null
        );

        if (customer) {
          await assertGoogleAdsSyncMayPersist(
            organizationId,
            connection.id
          );

          await supabaseAdmin
            .from("ad_accounts")
            .update({
              account_name:
                customer.descriptiveName ?? account.account_name ?? null,
              currency_code:
                customer.currencyCode ?? account.currency_code ?? null,
              timezone:
                customer.timeZone ?? account.timezone ?? null,
              last_synced_at: new Date().toISOString(),
            })
            .eq("id", account.id)
            .eq("organization_id", organizationId);
        } else {
          await supabaseAdmin
            .from("ad_accounts")
            .update({
              last_synced_at: new Date().toISOString(),
            })
            .eq("id", account.id)
            .eq("organization_id", organizationId);
        }

        const campaignIds = new Map<string, string>();

        for (const row of campaigns) {
          const campaign = row.campaign;

          if (!campaign?.id) {
            continue;
          }

          const campaignBudget = row.campaignBudget;

          const {
            data: existingCampaign,
            error: existingCampaignError,
          } = await supabaseAdmin
            .from("ad_manager_campaigns")
            .select("created_via, raw_data")
            .eq("ad_account_id", account.id)
            .eq("external_campaign_id", campaign.id)
            .maybeSingle();

          if (existingCampaignError) {
            throw new Error(
              `Campaign ${campaign.id}: ${existingCampaignError.message}`
            );
          }

            await assertGoogleAdsSyncMayPersist(
            organizationId,
            connection.id
          );

          const isAdCampinCampaign =
            existingCampaign?.created_via === "adcampin" ||
            (existingCampaign?.raw_data as { source?: string } | null)
              ?.source === "adcampin_create_campaign";

          const {
            data: savedCampaign,
            error: campaignError,
          } = await supabaseAdmin
            .from("ad_manager_campaigns")
            .upsert(
              {
                ad_account_id: account.id,
                external_campaign_id: campaign.id,
                created_via: isAdCampinCampaign
                  ? "adcampin"
                  : "google_ads",
                name: campaign.name ?? null,
                campaign_type:
                  campaign.advertisingChannelType ?? null,
                status: campaign.status ?? null,
                objective: null,
                bidding_strategy: null,
                daily_budget: microsToCurrency(
                  campaignBudget?.amountMicros
                ),
                start_date: campaign.startDate ?? null,
                end_date:
                  campaign.endDate && campaign.endDate !== "2037-12-30"
                    ? campaign.endDate
                    : null,
                raw_data: isAdCampinCampaign
                  ? {
                      ...((existingCampaign?.raw_data as Record<
                        string,
                        unknown
                      > | null) ?? {}),
                      google_ads_sync: row,
                    }
                  : row,
                last_synced_at: new Date().toISOString(),
              },
              {
                onConflict: "ad_account_id,external_campaign_id",
              }
            )
            .select("id")
            .single();

          if (campaignError) {
            throw new Error(
              `Campaign ${campaign.id}: ${campaignError.message}`
            );
          }

          if (!savedCampaign?.id) {
            throw new Error(
              `Campaign ${campaign.id}: Database did not return its internal ID.`
            );
          }

          campaignIds.set(campaign.id, savedCampaign.id);
          campaignsSynced += 1;
        }

        // Reconcile only after the complete campaign list has been saved.
        const {
          data: existingCampaigns,
          error: existingCampaignsError,
        } = await supabaseAdmin
          .from("ad_manager_campaigns")
          .select("id, external_campaign_id")
          .eq("ad_account_id", account.id)
          .not("external_campaign_id", "is", null);

        if (existingCampaignsError) {
          throw new Error(
            `Campaign reconciliation lookup failed: ${existingCampaignsError.message}`
          );
        }

        for (const existing of existingCampaigns ?? []) {
          const externalId = String(existing.external_campaign_id ?? "");

          if (!externalId || campaignIds.has(externalId)) {
            continue;
          }

            await assertGoogleAdsSyncMayPersist(
            organizationId,
            connection.id
          );

          const { error: removalError } = await supabaseAdmin
            .from("ad_manager_campaigns")
            .update({
              status: "REMOVED",
              last_synced_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq("id", existing.id)
            .eq("ad_account_id", account.id);

          if (removalError) {
            throw new Error(
              `Campaign ${externalId} reconciliation failed: ${removalError.message}`
            );
          }

          campaignsMarkedRemoved += 1;
        }

        console.log("[Google Ads Sync] Fetching campaign metrics:", customerId);

        const metricRows = await fetchCampaignMetrics(
          connection.refreshToken,
          customerId,
          account.login_customer_id ?? null
        );

        const metricsToUpsert = metricRows.flatMap((row) => {
          const externalCampaignId = row.campaign?.id;
          const metricDate = row.segments?.date;
          const metrics = row.metrics;

          if (
            !externalCampaignId ||
            !metricDate ||
            !metrics ||
            !campaignIds.has(externalCampaignId)
          ) {
            return [];
          }

          const impressions = Number(metrics.impressions ?? 0);
          const clicks = Number(metrics.clicks ?? 0);
          const conversions = Number(metrics.conversions ?? 0);
          const spend = microsToCurrency(metrics.costMicros) ?? 0;
          const revenue =
            metrics.conversionsValue == null
              ? null
              : Number(metrics.conversionsValue);

          return [
            {
              campaign_id: campaignIds.get(externalCampaignId)!,
              metric_date: metricDate,
              impressions,
              clicks,
              conversions,
              spend,
              revenue,
              ctr:
                metrics.ctr == null ? null : Number(metrics.ctr),
              average_cpc: microsToCurrency(metrics.averageCpc),
              cost_per_conversion: microsToCurrency(
                metrics.costPerConversion
              ),
              conversion_rate:
                metrics.conversionsFromInteractionsRate == null
                  ? null
                  : Number(metrics.conversionsFromInteractionsRate),
              roas:
                revenue != null && spend > 0
                  ? revenue / spend
                  : null,
              currency_code:
                customer?.currencyCode ?? account.currency_code ?? null,
              raw_data: row,
            },
          ];
        });

        if (metricsToUpsert.length > 0) {
          await assertGoogleAdsSyncMayPersist(
            organizationId,
            connection.id
          );

          const { error: metricsError } = await supabaseAdmin
            .from("campaign_metrics")
            .upsert(metricsToUpsert, {
              onConflict: "campaign_id,metric_date",
            });

          if (metricsError) {
            throw new Error(
              `Daily metrics sync failed: ${metricsError.message}`
            );
          }
        }

        accountsSynced += 1;
      } catch (error) {
        errors.push(
          `${customerId}: ${
            error instanceof Error
              ? error.message
              : "Unknown synchronization error."
          }`
        );
      }
    }

    const { error: connectionUpdateError } = await supabaseAdmin
      .from("platform_connections")
      .update({
        last_sync_at: new Date().toISOString(),
        last_error: errors.length > 0 ? errors.join(" | ") : null,
      })
      .eq("id", connection.id)
      .eq("organization_id", organizationId)
      .eq("platform", "google_ads");

    if (connectionUpdateError) {
      console.error(
        "[Google Ads Sync] Failed to update connection status:",
        connectionUpdateError.message
      );
    }

    return NextResponse.json({
      success: errors.length === 0,
      accounts_synced: accountsSynced,
      campaigns_synced: campaignsSynced,
      campaigns_marked_removed: campaignsMarkedRemoved,
      campaign_data_suppressed: suppressedAccounts > 0,
      suppressed_accounts: suppressedAccounts,
      errors,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Google Ads synchronization failed.",
      },
      { status: 500 }
    );
  }
}
