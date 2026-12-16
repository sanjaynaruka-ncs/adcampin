import { NextResponse } from "next/server";

import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import { googleAdsRequest } from "../../../../../lib/ad-manager/google/client";
import { getGoogleAdsConnection } from "../../../../../lib/ad-manager/google/google-ads-connection";

type SearchStreamBatch<T> = {
  results?: T[];
};

type CustomerRow = {
  customer?: {
    id?: string;
    descriptiveName?: string;
    currencyCode?: string;
    timeZone?: string;
    status?: string;
  };
  metrics?: {
    costMicros?: string;
  };
};

type BillingSetupRow = {
  billingSetup?: {
    resourceName?: string;
    id?: string;
    status?: string;
    paymentsAccount?: string;
    paymentsAccountInfo?: {
      paymentsAccountId?: string;
      paymentsAccountName?: string;
      paymentsProfileId?: string;
      paymentsProfileName?: string;
    };
    startDateTime?: string;
    endDateTime?: string;
    endTimeType?: string;
  };
};

type AccountBudgetRow = {
  accountBudget?: {
    resourceName?: string;
    id?: string;
    name?: string;
    status?: string;
    billingSetup?: string;
    approvedSpendingLimitMicros?: string;
    approvedSpendingLimitType?: string;
    adjustedSpendingLimitMicros?: string;
    adjustedSpendingLimitType?: string;
    approvedStartDateTime?: string;
    approvedEndDateTime?: string;
    approvedEndTimeType?: string;
  };
};

async function searchGoogleAds<T>(
  refreshToken: string,
  customerId: string,
  query: string,
  loginCustomerId?: string | null
): Promise<T[]> {
  const response = await googleAdsRequest<SearchStreamBatch<T>[]>(
    refreshToken,
    customerId,
    "googleAds:searchStream",
    {
      method: "POST",
      body: JSON.stringify({ query }),
      loginCustomerId,
    }
  );

  return response.flatMap((batch) => batch.results ?? []);
}

function normalizeCustomerId(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }

  return value.replace(/-/g, "").trim();
}

function toNumber(value: unknown): number {
  const number = Number(value ?? 0);

  return Number.isFinite(number) ? number : 0;
}

function microsToUnits(value: unknown): number {
  return toNumber(value) / 1_000_000;
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function firstDayOfCurrentMonthUtc(): string {
  const now = new Date();

  return `${now.getUTCFullYear()}-${String(
    now.getUTCMonth() + 1
  ).padStart(2, "0")}-01`;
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
          error: "Authentication required.",
        },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));

    const requestedCustomerId = normalizeCustomerId(
      body?.customer_id ?? body?.customerId
    );

    if (
      requestedCustomerId &&
      !/^\d{6,20}$/.test(requestedCustomerId)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid Google Ads customer ID.",
        },
        { status: 400 }
      );
    }

    const { organizationId } = await getOrCreateOrganization(
      supabase,
      user.id
    );

    let accountQuery = supabase
      .from("ad_accounts")
      .select(
        "id, external_account_id, platform_connection_id, login_customer_id"
      )
      .eq("organization_id", organizationId)
      .eq("platform", "google_ads")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1);

    if (requestedCustomerId) {
      accountQuery = accountQuery.eq(
        "external_account_id",
        requestedCustomerId
      );
    }

    const {
      data: account,
      error: accountError,
    } = await accountQuery.maybeSingle();

    if (accountError) {
      return NextResponse.json(
        {
          success: false,
          error: accountError.message,
        },
        { status: 500 }
      );
    }

    if (!account?.external_account_id) {
      return NextResponse.json(
        {
          success: false,
          error: requestedCustomerId
            ? "The selected Google Ads account is not connected to this organization."
            : "No active Google Ads account is connected.",
        },
        { status: 404 }
      );
    }

    const customerId = normalizeCustomerId(
      account.external_account_id
    );

    if (!account.platform_connection_id) {
      return NextResponse.json(
        {
          success: false,
          error: "The selected Google Ads account has no linked connection.",
        },
        { status: 404 }
      );
    }

    const connection = await getGoogleAdsConnection({
      organizationId,
      connectionId: account.platform_connection_id,
    });

    const refreshToken = connection.refreshToken;

    const customerRows = await searchGoogleAds<CustomerRow>(
      refreshToken,
      customerId,
      `
        SELECT
          customer.id,
          customer.descriptive_name,
          customer.currency_code,
          customer.time_zone,
          customer.status
        FROM customer
      `,
      account.login_customer_id ?? null
    );

    const customer = customerRows[0]?.customer;

    const currencyCode = customer?.currencyCode || "INR";
    const customerName =
      customer?.descriptiveName || `Google Ads ${customerId}`;

    const billingRows =
      await searchGoogleAds<BillingSetupRow>(
        refreshToken,
        customerId,
        `
          SELECT
            billing_setup.resource_name,
            billing_setup.id,
            billing_setup.status,
            billing_setup.payments_account,
            billing_setup.payments_account_info.payments_account_id,
            billing_setup.payments_account_info.payments_account_name,
            billing_setup.payments_account_info.payments_profile_id,
            billing_setup.payments_account_info.payments_profile_name,
            billing_setup.start_date_time,
            billing_setup.end_date_time,
            billing_setup.end_time_type
          FROM billing_setup
        `
      );

    const today = todayUtc();

    const billingSetup =
      billingRows
        .map((row) => row.billingSetup)
        .filter(Boolean)
        .filter(
          (setup) =>
            setup?.status === "APPROVED" ||
            setup?.status === "APPROVED_HELD"
        )
        .sort((a, b) =>
          String(b?.startDateTime ?? "").localeCompare(
            String(a?.startDateTime ?? "")
          )
        )[0] ?? null;

    const accountBudgetRows =
      await searchGoogleAds<AccountBudgetRow>(
        refreshToken,
        customerId,
        `
          SELECT
            account_budget.resource_name,
            account_budget.id,
            account_budget.name,
            account_budget.status,
            account_budget.billing_setup,
            account_budget.approved_spending_limit_micros,
            account_budget.approved_spending_limit_type,
            account_budget.adjusted_spending_limit_micros,
            account_budget.adjusted_spending_limit_type,
            account_budget.approved_start_date_time,
            account_budget.approved_end_date_time,
            account_budget.approved_end_time_type
          FROM account_budget
        `
      );

    const budgets = accountBudgetRows
      .map((row) => row.accountBudget)
      .filter(Boolean);

    const activeBudget =
      budgets.find((budget) => {
        if (budget?.status !== "APPROVED") {
          return false;
        }

        const start = budget.approvedStartDateTime?.slice(0, 10);
        const end = budget.approvedEndDateTime?.slice(0, 10);

        return (
          (!start || start <= today) &&
          (!end || end >= today)
        );
      }) ??
      budgets.find(
        (budget) => budget?.status === "APPROVED"
      ) ??
      null;

    const budgetStartDate =
      activeBudget?.approvedStartDateTime?.slice(0, 10);

    const budgetEndDate =
      activeBudget?.approvedEndDateTime?.slice(0, 10);

    const spendStartDate =
      budgetStartDate && budgetStartDate <= today
        ? budgetStartDate
        : firstDayOfCurrentMonthUtc();

    const spendEndDate =
      budgetEndDate && budgetEndDate < today
        ? budgetEndDate
        : today;

    const spendRows =
      await searchGoogleAds<CustomerRow>(
        refreshToken,
        customerId,
        `
          SELECT
            customer.id,
            metrics.cost_micros
          FROM customer
          WHERE segments.date BETWEEN '${spendStartDate}' AND '${spendEndDate}'
        `
      );

    const spendMicros = spendRows.reduce(
      (total, row) =>
        total + toNumber(row.metrics?.costMicros),
      0
    );

    const spend = microsToUnits(spendMicros);

    const approvedLimitMicros = toNumber(
      activeBudget?.approvedSpendingLimitMicros
    );

    const adjustedLimitMicros = toNumber(
      activeBudget?.adjustedSpendingLimitMicros
    );

    const isInfiniteBudget =
      activeBudget?.adjustedSpendingLimitType === "INFINITE" ||
      activeBudget?.approvedSpendingLimitType === "INFINITE";

    const effectiveLimit = isInfiniteBudget
      ? null
      : microsToUnits(
          adjustedLimitMicros > 0
            ? adjustedLimitMicros
            : approvedLimitMicros
        );

    const remainingBudget =
      effectiveLimit === null
        ? null
        : Math.max(effectiveLimit - spend, 0);

    let financialStatus:
      | "healthy"
      | "warning"
      | "critical"
      | "unlimited"
      | "unknown" = "unknown";

    if (effectiveLimit === null && activeBudget) {
      financialStatus = "unlimited";
    } else if (
      effectiveLimit !== null &&
      effectiveLimit > 0
    ) {
      const utilization =
        spend / effectiveLimit;

      if (utilization >= 0.9) {
        financialStatus = "critical";
      } else if (utilization >= 0.75) {
        financialStatus = "warning";
      } else {
        financialStatus = "healthy";
      }
    }

    return NextResponse.json({
      success: true,
      customer: {
        id: customerId,
        name: customerName,
        currency: currencyCode,
        time_zone: customer?.timeZone ?? null,
        status: customer?.status ?? null,
      },
      billing: {
        available: Boolean(billingSetup),
        status: billingSetup?.status ?? null,
        payments_account:
          billingSetup?.paymentsAccount ?? null,
        payments_account_id:
          billingSetup?.paymentsAccountInfo
            ?.paymentsAccountId ?? null,
        payments_account_name:
          billingSetup?.paymentsAccountInfo
            ?.paymentsAccountName ?? null,
        payments_profile_id:
          billingSetup?.paymentsAccountInfo
            ?.paymentsProfileId ?? null,
        payments_profile_name:
          billingSetup?.paymentsAccountInfo
            ?.paymentsProfileName ?? null,
        start_date_time:
          billingSetup?.startDateTime ?? null,
        end_date_time:
          billingSetup?.endDateTime ?? null,
        end_time_type:
          billingSetup?.endTimeType ?? null,
      },
      account_budget: {
        available: Boolean(activeBudget),
        status: activeBudget?.status ?? null,
        resource_name:
          activeBudget?.resourceName ?? null,
        name: activeBudget?.name ?? null,
        billing_setup:
          activeBudget?.billingSetup ?? null,
        approved_limit:
          isInfiniteBudget
            ? null
            : microsToUnits(approvedLimitMicros),
        adjusted_limit:
          isInfiniteBudget
            ? null
            : microsToUnits(
                adjustedLimitMicros
              ),
        spending_limit_type:
          isInfiniteBudget
            ? "INFINITE"
            : "FINITE",
        start_date_time:
          activeBudget?.approvedStartDateTime ?? null,
        end_date_time:
          activeBudget?.approvedEndDateTime ?? null,
        end_time_type:
          activeBudget?.approvedEndTimeType ?? null,
      },
      spend: {
        period_start: spendStartDate,
        period_end: spendEndDate,
        amount: spend,
        currency: currencyCode,
      },
      financial_health: {
        status: financialStatus,
        effective_limit: effectiveLimit,
        spent: spend,
        remaining_budget: remainingBudget,
        utilization_percent:
          effectiveLimit && effectiveLimit > 0
            ? Number(
                ((spend / effectiveLimit) * 100).toFixed(
                  2
                )
              )
            : null,
      },
      capability: {
        billing_api_supported: Boolean(billingSetup),
        account_budget_available: Boolean(
          activeBudget
        ),
        current_spend_available: true,
      },
      fetched_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error(
      "Google Ads financial health error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to retrieve Google Ads financial health.",
      },
      { status: 500 }
    );
  }
}
