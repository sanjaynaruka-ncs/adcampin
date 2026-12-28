
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import { googleAdsRequest } from "../../../../../lib/ad-manager/google/client";
import { getGoogleAdsConnection } from "../../../../../lib/ad-manager/google/google-ads-connection";
import { buildCampaignStatusOperation } from "../../../../../lib/ad-manager/google/campaign-status";
import { verifyGoogleAdsCampaignStatus } from "../../../../../lib/ad-manager/google/campaign-status-verification";
import { supabaseAdmin } from "../../../../../lib/supabase-admin";
import { assertGoogleAdsCampaignDataNotSuppressed } from "../../../../../lib/ad-manager/google/google-ads-connection";

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required." },
        { status: 401 },
      );
    }

    const body = await request.json();
    const campaignId =
      typeof body.campaignId === "string" ? body.campaignId : "";
    const status = body.status;

    if (!campaignId || !["ENABLED", "PAUSED"].includes(status)) {
      return NextResponse.json(
        { success: false, error: "Invalid campaign or status." },
        { status: 400 },
      );
    }

    const { organizationId } = await getOrCreateOrganization(
      supabase,
      user.id,
    );

    const { data: campaign, error: campaignError } = await supabase
      .from("ad_manager_campaigns")
      .select("id, ad_account_id, external_campaign_id, status, created_via")
      .eq("id", campaignId)
      .maybeSingle();

    if (campaignError) {
      throw new Error(campaignError.message);
    }

    if (!campaign) {
      return NextResponse.json(
        { success: false, error: "Campaign not found." },
        { status: 404 },
      );
    }

    const { data: account, error: accountError } = await supabase
      .from("ad_accounts")
      .select(
        "id, external_account_id, platform_connection_id, login_customer_id",
      )
      .eq("id", campaign.ad_account_id)
      .eq("organization_id", organizationId)
      .eq("platform", "google_ads")
      .eq("status", "active")
      .maybeSingle();

    if (accountError) {
      throw new Error(accountError.message);
    }

    if (!account || !account.platform_connection_id) {
      return NextResponse.json(
        {
          success: false,
          error: "No active Google Ads account is connected to this campaign.",
        },
        { status: 404 },
      );
    }

    let connection;

    try {
      connection = await getGoogleAdsConnection({
        organizationId,
        connectionId: account.platform_connection_id,
      });
    } catch (error) {
      console.error(
        "Google Ads campaign status credential lookup failed:",
        error,
      );

      return NextResponse.json(
        {
          success: false,
          error: "The Google Ads connection is missing its refresh token.",
        },
        { status: 400 },
      );
    }

    const customerId = account.external_account_id
      .replace(/-/g, "")
      .trim();

    const resourceName =
      `customers/${customerId}/campaigns/${campaign.external_campaign_id}`;

    const operation = buildCampaignStatusOperation(
      resourceName,
      status,
      customerId,
    );

    if (!operation.valid) {
      return NextResponse.json(
        { success: false, error: operation.error },
        { status: 400 },
      );
    }

    if (campaign.created_via === "google_ads") {
      await assertGoogleAdsCampaignDataNotSuppressed(organizationId);
    }

    await googleAdsRequest(
      connection.refreshToken,
      customerId,
      "googleAds:mutate",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mutateOperations: [
            {
              campaignOperation: operation.operation,
            },
          ],
        }),
        loginCustomerId: account.login_customer_id ?? null,
      },
    );

    const { data: updatedCampaign, error: updateError } =
      await supabaseAdmin
        .from("ad_manager_campaigns")
        .update({
          status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", campaign.id)
        .eq("ad_account_id", account.id)
        .select("id, status")
        .maybeSingle();

    if (updateError || !updatedCampaign) {
      console.error("Campaign status database update failed:", {
        updateError,
        campaignId: campaign.id,
        requestedStatus: status,
      });

    const verification = await verifyGoogleAdsCampaignStatus({
      refreshToken: connection.refreshToken,
      customerId,
      campaignId: campaign.external_campaign_id,
      loginCustomerId: account.login_customer_id ?? null,
    });

      if (!verification.valid || !verification.status) {
        console.error("Campaign status verification failed:", {
          campaignId: campaign.id,
          reason: verification.reason,
        });

        return NextResponse.json(
          {
            success: false,
            error:
              verification.reason ??
              "Google Ads status could not be verified. Manual reconciliation is required.",
          },
          { status: 500 },
        );
      }

      const { data: reconciledCampaign, error: reconciliationError } =
        await supabaseAdmin
          .from("ad_manager_campaigns")
          .update({
            status: verification.status,
            updated_at: new Date().toISOString(),
          })
          .eq("id", campaign.id)
          .eq("ad_account_id", account.id)
          .select("id, status")
          .maybeSingle();

      if (reconciliationError || !reconciledCampaign) {
        console.error("Campaign status reconciliation failed:", {
          reconciliationError,
          campaignId: campaign.id,
          verifiedGoogleAdsStatus: verification.status,
        });

        return NextResponse.json(
          {
            success: false,
            error:
              "Google Ads status was verified, but AdCampin could not reconcile the database record. Manual reconciliation is required.",
            google_ads_status: verification.status,
          },
          { status: 500 },
        );
      }

      if (verification.status !== status) {
        return NextResponse.json(
          {
            success: false,
            error:
              `Google Ads currently reports this campaign as ${verification.status}. ` +
              "AdCampin has reconciled its local record, but the requested status change is not yet confirmed.",
            status: verification.status,
            reconciled: true,
          },
          { status: 409 },
        );
      }

      return NextResponse.json({
        success: true,
        status: verification.status,
        reconciled: true,
      });
    }

    return NextResponse.json({ success: true, status });
  } catch (error) {
    console.error("Google Ads campaign status update failed:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to update the campaign status.",
      },
      { status: 500 },
    );
  }
}
