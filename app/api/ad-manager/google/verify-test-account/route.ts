
import { NextResponse } from "next/server";

import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import { googleAdsRequest } from "../../../../../lib/ad-manager/google/client";
import { getGoogleAdsConnection } from "../../../../../lib/ad-manager/google/google-ads-connection";

type CustomerVerificationResponse = {
  results?: Array<{
    customer?: {
      id?: string;
      descriptiveName?: string;
      testAccount?: boolean;
      currencyCode?: string;
      timeZone?: string;
    };
  }>;
};

function normalizeCustomerId(value: string) {
  return value.replace(/-/g, "").trim();
}

export async function GET(request: Request) {
  const requestedCustomerId = new URL(request.url).searchParams.get("customer_id");

  if (!requestedCustomerId || !normalizeCustomerId(requestedCustomerId)) {
    return NextResponse.json(
      {
        success: false,
        error: "A valid customer_id query parameter is required.",
      },
      { status: 400 },
    );
  }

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

    const { organizationId } = await getOrCreateOrganization(
      supabase,
      user.id,
    );

    const { data: adAccount, error: adAccountError } =
      await supabase
        .from("ad_accounts")
        .select(
          "id, external_account_id, platform_connection_id, account_name, currency_code, timezone, login_customer_id",
        )
        .eq("organization_id", organizationId)
        .eq("platform", "google_ads")
        .eq("status", "active")
        .eq("external_account_id", normalizeCustomerId(requestedCustomerId))
        .limit(1)
        .maybeSingle();

    if (adAccountError) {
      return NextResponse.json(
        { success: false, error: adAccountError.message },
        { status: 500 },
      );
    }

    if (!adAccount) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_ACCOUNT_NOT_FOUND",
          error: "No active Google Ads account is selected.",
        },
        { status: 404 },
      );
    }

    if (!adAccount.platform_connection_id) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CONNECTION_MISSING",
          error: "The selected Google Ads account has no linked connection.",
        },
        { status: 400 },
      );
    }

    const connection = await getGoogleAdsConnection({
      organizationId,
      connectionId: adAccount.platform_connection_id,
    });

    const customerId = normalizeCustomerId(
      adAccount.external_account_id,
    );

    if (!customerId) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CUSTOMER_ID_MISSING",
          error: "The selected Google Ads customer ID is invalid.",
        },
        { status: 400 },
      );
    }

    const query = `
      SELECT
        customer.id,
        customer.descriptive_name,
        customer.test_account,
        customer.currency_code,
        customer.time_zone
      FROM customer
      LIMIT 1
    `;

    const response =
      await googleAdsRequest<
        CustomerVerificationResponse | CustomerVerificationResponse[]
      >(
        connection.refreshToken,
        customerId,
        "googleAds:searchStream",
        {
          method: "POST",
          body: JSON.stringify({ query }),
          loginCustomerId: adAccount.login_customer_id ?? null,
        },
      );

    const batches = Array.isArray(response) ? response : [response];

    const customer = batches
      .flatMap((batch) => batch.results ?? [])
      .find((result) => result.customer?.id)?.customer;

    if (!customer || !customer.id) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CUSTOMER_VERIFICATION_FAILED",
          error: "Google Ads did not return customer verification details.",
        },
        { status: 502 },
      );
    }

    const verifiedCustomerId = normalizeCustomerId(customer.id);

    if (verifiedCustomerId !== customerId) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CUSTOMER_ID_MISMATCH",
          error: "Google Ads returned a different customer ID.",
        },
        { status: 409 },
      );
    }

    const isTestAccount = customer.testAccount === true;

    return NextResponse.json({
      success: true,
      verified: true,
      customer: {
        customerId: verifiedCustomerId,
        accountName: customer.descriptiveName ?? adAccount.account_name ?? null,
        testAccount: isTestAccount,
        currencyCode: customer.currencyCode ?? adAccount.currency_code ?? null,
        timeZone: customer.timeZone ?? adAccount.timezone ?? null,
      },
      safeForTestCampaign: isTestAccount,
      message: isTestAccount
        ? "Google Ads confirmed this is a test account."
        : "Google Ads confirmed this is not a test account. Campaign testing is blocked.",
    });
  } catch (error) {
    console.error("[Google Ads Test Account Verification] Failed.", {
      errorType: error instanceof Error ? error.name : "UnknownError",
    });

    return NextResponse.json(
      {
        success: false,
        code: "GOOGLE_ADS_VERIFICATION_ERROR",
        error: "Google Ads account verification failed. Please try again.",
      },
      { status: 500 },
    );
  }
}
