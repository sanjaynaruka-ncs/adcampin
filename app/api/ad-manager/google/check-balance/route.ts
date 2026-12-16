
import { NextResponse } from "next/server";

import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import { googleAdsRequest } from "../../../../../lib/ad-manager/google/client";
import { verifyGoogleAdsAccount } from "../../../../../lib/ad-manager/google/account-verification";
import { getGoogleAdsConnection } from "../../../../../lib/ad-manager/google/google-ads-connection";

function normalizeCustomerId(value: string) {
  return value.replace(/-/g, "").trim();
}

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          code: "AUTHENTICATION_REQUIRED",
          userMessage: "Authentication required.",
        },
        { status: 401 },
      );
    }

    const body = await request.json();

    const plan = body?.plan;

    const campaignDurationDays = Number(
      body?.campaignDurationDays,
    );

    if (!plan || typeof plan !== "object") {
      return NextResponse.json(
        {
          success: false,
          code: "CAMPAIGN_PLAN_MISSING",
          userMessage: "Campaign plan is missing.",
        },
        { status: 400 },
      );
    }

    const noEndDate = body?.noEndDate === true;

    if (
      !Number.isFinite(campaignDurationDays) ||
      (noEndDate
        ? campaignDurationDays !== 0
        : campaignDurationDays < 30)
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_CAMPAIGN_DURATION",
          userMessage: noEndDate
            ? "Invalid open-ended campaign duration."
            : "Campaign duration must be at least 30 days.",
        },
        { status: 400 },
      );
    }

    const dailyBudget = Number(plan.daily_budget);

    if (!Number.isFinite(dailyBudget) || dailyBudget < 100) {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_DAILY_BUDGET",
          userMessage:
            "Campaign daily budget must be at least ₹100.",
        },
        { status: 400 },
      );
    }

    const required = dailyBudget;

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
        .order("created_at", {
          ascending: false,
        })
        .limit(1)
        .maybeSingle();

    if (adAccountError) {
      return NextResponse.json(
        {
          success: false,
          code: "AD_ACCOUNT_LOOKUP_FAILED",
          userMessage:
            "We couldn't verify your Google Ads account.",
        },
        { status: 502 },
      );
    }

    if (!adAccount) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_ACCOUNT_MISSING",
          userMessage:
            "No active Google Ads account is connected.",
        },
        { status: 404 },
      );
    }

    if (!adAccount.platform_connection_id) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CONNECTION_MISSING",
          userMessage:
            "The Google Ads account is missing its connection.",
        },
        { status: 400 },
      );
    }

    const connection = await getGoogleAdsConnection({
      organizationId,
      connectionId: adAccount.platform_connection_id,
    });

    const balanceBypassEmails = (
      process.env.GOOGLE_ADS_BALANCE_BYPASS_EMAILS ?? ""
    )
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);

    const connectedGoogleEmail =
      connection.oauth_email?.trim().toLowerCase() ?? "";

    if (
      connectedGoogleEmail &&
      balanceBypassEmails.includes(connectedGoogleEmail)
    ) {
      return NextResponse.json({
        success: true,
        balanceKnown: false,
        balanceCheckSkipped: true,
        allowlisted: true,
        required,
        currency: adAccount.currency_code ?? "INR",
      });
    }

    const customerId = normalizeCustomerId(
      adAccount.external_account_id,
    );

    if (!customerId) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CUSTOMER_ID_MISSING",
          userMessage: "The Google Ads customer ID is invalid.",
        },
        { status: 400 },
      );
    }

    const verifiedAccount = await verifyGoogleAdsAccount(
      connection.refreshToken,
      customerId,
      adAccount.login_customer_id ?? null,
    );

    if (verifiedAccount.testAccount) {
      return NextResponse.json({
        success: true,
        balanceKnown: false,
        testAccount: true,
        balanceCheckSkipped: true,
        required,
        currency: adAccount.currency_code ?? "INR",
      });
    }

    const query = `
      SELECT
        account_budget.status,
        account_budget.approved_spending_limit_micros,
        account_budget.adjusted_spending_limit_micros,
        account_budget.amount_served_micros
      FROM account_budget
      WHERE account_budget.status = 'APPROVED'
    `;

    const response =
      await googleAdsRequest<{
        results?: Array<{
          accountBudget?: {
            adjustedSpendingLimitMicros?: string | number;
            approvedSpendingLimitMicros?: string | number;
            amountServedMicros?: string | number;
            adjusted_spending_limit_micros?: string | number;
            approved_spending_limit_micros?: string | number;
            amount_served_micros?: string | number;
          };
          account_budget?: {
            adjustedSpendingLimitMicros?: string | number;
            approvedSpendingLimitMicros?: string | number;
            amountServedMicros?: string | number;
            adjusted_spending_limit_micros?: string | number;
            approved_spending_limit_micros?: string | number;
            amount_served_micros?: string | number;
          };
        }>;
      }>(
        connection.refreshToken,
        customerId,
        "googleAds:search",
        {
          method: "POST",
          body: JSON.stringify({
            query,
          }),
          loginCustomerId: adAccount.login_customer_id ?? null,
        },
      );

    const rows = Array.isArray(response?.results)
      ? response.results
      : [];

    if (rows.length === 0) {
      return NextResponse.json({
        success: true,
        balanceKnown: false,
        required,
        currency: adAccount.currency_code ?? "INR",
      });
    }

    const accountBudget =
      rows[0]?.accountBudget ??
      rows[0]?.account_budget ??
      null;

    if (!accountBudget) {
      return NextResponse.json({
        success: true,
        balanceKnown: false,
        required,
        currency: adAccount.currency_code ?? "INR",
      });
    }

    const limitMicros = Number(
      accountBudget.adjustedSpendingLimitMicros ??
        accountBudget.adjusted_spending_limit_micros ??
        accountBudget.approvedSpendingLimitMicros ??
        accountBudget.approved_spending_limit_micros ??
        NaN,
    );

    const servedMicros = Number(
      accountBudget.amountServedMicros ??
        accountBudget.amount_served_micros ??
        0,
    );

    if (
      !Number.isFinite(limitMicros) ||
      !Number.isFinite(servedMicros)
    ) {
      return NextResponse.json({
        success: true,
        balanceKnown: false,
        required,
        currency: adAccount.currency_code ?? "INR",
      });
    }

    const available =
      Math.round(
        ((limitMicros - servedMicros) / 1_000_000) * 100,
      ) / 100;

    if (available < required) {
      return NextResponse.json(
        {
          success: false,
          code: "INSUFFICIENT_FUNDS",
          userMessage:
            "Insufficient Google Ads account balance to run this campaign. Please add funds and try again.",
          available,
          required,
          currency: adAccount.currency_code ?? "INR",
        },
        { status: 402 },
      );
    }

    return NextResponse.json({
      success: true,
      balanceKnown: true,
      available,
      required,
      currency: adAccount.currency_code ?? "INR",
    });
  } catch (error) {
    console.error(
      "Google Ads balance check failed:",
      error,
    );

    return NextResponse.json(
      {
        success: false,
        code: "BALANCE_CHECK_FAILED",
        userMessage:
          "We couldn't verify your Google Ads balance. Please try again.",
      },
      { status: 502 },
    );
  }
}
