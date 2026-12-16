
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import { getGoogleAdsConnection } from "../../../../../lib/ad-manager/google/google-ads-connection";
import { googleAdsRequest } from "../../../../../lib/ad-manager/google/client";
import {
  verifyConversionTracking,
  type ConversionTrackingObjective,
} from "../../../../../lib/ad-manager/google/conversion-tracking-verification";

function normalizeCustomerId(value: string) {
  return value.replace(/-/g, "").trim();
}

type ConversionAction = {
  id?: string;
  resourceName?: string;
  name?: string;
  category?: string;
  origin?: string;
  type?: string;
  status?: string;
  primaryForGoal?: boolean;
  includeInConversionsMetric?: boolean;
  tagSnippets?: unknown[];
};

export async function GET(request: Request) {
  try {
    const objective = String(
      new URL(request.url).searchParams.get("objective") ?? "",
    ).trim().toLowerCase();

    const supportedObjectives: ConversionTrackingObjective[] = [
      "sales",
      "leads",
      "traffic",
      "local",
    ];

    if (
      !supportedObjectives.includes(
        objective as ConversionTrackingObjective,
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "CONVERSION_TRACKING_OBJECTIVE_UNSUPPORTED",
          userMessage:
            "Conversion verification currently supports Sales, Leads, Traffic and Local objectives.",
        },
        { status: 422 },
      );
    }

    const supabase = await getSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          code: "AUTHENTICATION_REQUIRED",
          userMessage: "Please sign in to check conversion readiness.",
        },
        { status: 401 },
      );
    }

    const { organizationId } = await getOrCreateOrganization(
      supabase,
      user.id,
    );

    const { data: adAccount, error: adAccountError } = await supabase
      .from("ad_accounts")
      .select("id, external_account_id, platform_connection_id, account_name, login_customer_id")
      .eq("organization_id", organizationId)
      .eq("platform", "google_ads")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (adAccountError) {
      console.error("Conversion readiness account lookup failed:", adAccountError);
      return NextResponse.json(
        {
          success: false,
          code: "AD_ACCOUNT_LOOKUP_FAILED",
          userMessage: "We couldn't check your Google Ads account.",
        },
        { status: 502 },
      );
    }

    if (!adAccount) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_ACCOUNT_MISSING",
          userMessage: "Connect a Google Ads account to check conversion readiness.",
        },
        { status: 404 },
      );
    }

    if (!adAccount.platform_connection_id) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CONNECTION_MISSING",
          userMessage: "Your Google Ads account has no linked connection.",
        },
        { status: 400 },
      );
    }

    let connection;

    try {
      connection = await getGoogleAdsConnection({
        organizationId,
        connectionId: adAccount.platform_connection_id,
      });
    } catch (error) {
      const isMissingToken =
        error instanceof Error &&
        error.message === "No connected Google Ads refresh token was found.";

      if (isMissingToken) {
        return NextResponse.json(
          {
            success: false,
            code: "GOOGLE_ADS_REFRESH_TOKEN_MISSING",
            userMessage: "Reconnect Google Ads to check conversion readiness.",
          },
          { status: 400 },
        );
      }

      console.error(
        "Conversion readiness connection lookup failed:",
        error,
      );

      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CONNECTION_LOOKUP_FAILED",
          userMessage: "We couldn't verify your Google Ads connection.",
        },
        { status: 502 },
      );
    }

    const customerId = normalizeCustomerId(adAccount.external_account_id ?? "");

    if (!customerId) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CUSTOMER_ID_MISSING",
          userMessage: "The connected Google Ads account has no customer ID.",
        },
        { status: 400 },
      );
    }

    const query = `
      SELECT
        conversion_action.id,
        conversion_action.resource_name,
        conversion_action.name,
        conversion_action.category,
        conversion_action.origin,
        conversion_action.type,
        conversion_action.status,
        conversion_action.primary_for_goal,
        conversion_action.include_in_conversions_metric,
        conversion_action.tag_snippets
      FROM conversion_action
      WHERE conversion_action.status != 'REMOVED'
      ORDER BY conversion_action.name
    `;

    const response = await googleAdsRequest<{
      results?: Array<{ conversionAction?: ConversionAction }>;
    }>(
      connection.refreshToken,
      customerId,
      "googleAds:search",
      {
        method: "POST",
        body: JSON.stringify({ query }),
        loginCustomerId: adAccount.login_customer_id ?? null,
      },
    );

    const actions = (response?.results ?? [])
      .map((row) => row.conversionAction)
      .filter((action): action is ConversionAction => Boolean(action))
      .map((action) => ({
        id: action.id ?? null,
        resourceName: action.resourceName ?? null,
        name: action.name ?? "Unnamed conversion",
        category: action.category ?? "UNSPECIFIED",
        origin: action.origin ?? "UNSPECIFIED",
        type: action.type ?? "UNSPECIFIED",
        status: action.status ?? "UNKNOWN",
        primaryForGoal: action.primaryForGoal ?? false,
        includeInConversionsMetric:
          action.includeInConversionsMetric ?? false,
        hasTagSnippets:
          Array.isArray(action.tagSnippets) &&
          action.tagSnippets.length > 0,
      }));

    const verification = await verifyConversionTracking({
      refreshToken: connection.refreshToken,
      customerId,
      objective: objective as ConversionTrackingObjective,
      loginCustomerId: adAccount.login_customer_id ?? null,
    });

    const enabledActions = actions.filter(
      (action) => action.status === "ENABLED",
    );

    const purchaseActions = enabledActions.filter(
      (action) => action.category === "PURCHASE",
    );

    const leadActions = enabledActions.filter((action) =>
      ["SUBMIT_LEAD_FORM", "QUALIFIED_LEAD", "CONVERTED_LEAD", "CONTACT"]
        .includes(action.category),
    );

    const expectedConversionPairs: Record<
      ConversionTrackingObjective,
      Array<{ category: string; origin: string }>
    > = {
      sales: [
        { category: "PURCHASE", origin: "WEBSITE" },
      ],
      leads: [
        { category: "SUBMIT_LEAD_FORM", origin: "WEBSITE" },
        { category: "QUALIFIED_LEAD", origin: "WEBSITE" },
        { category: "CONVERTED_LEAD", origin: "WEBSITE" },
        { category: "CONTACT", origin: "WEBSITE" },
        { category: "IMPORTED_LEAD", origin: "WEBSITE" },
        { category: "PHONE_CALL_LEAD", origin: "WEBSITE" },
        { category: "REQUEST_QUOTE", origin: "WEBSITE" },
        { category: "BOOK_APPOINTMENT", origin: "WEBSITE" },
        { category: "SIGNUP", origin: "WEBSITE" },
      ],
      traffic: [
        { category: "PAGE_VIEW", origin: "WEBSITE" },
      ],
      local: [
        { category: "STORE_VISIT", origin: "STORE" },
      ],
    };

    const objectivePairs =
      expectedConversionPairs[objective as ConversionTrackingObjective];

    // Use the helper's results so goals and actions are inspected
    // against the same conversion-owning customer.
    const diagnostics = objectivePairs.map((pair) => {
      const matchingGoals = verification.customerGoals.filter(
        (goal) =>
          goal.category === pair.category &&
          goal.origin === pair.origin,
      );

      const matchingActions = verification.actions.filter(
        (action) =>
          action.category === pair.category &&
          action.origin === pair.origin,
      );

      const enabledActionsForPair = matchingActions.filter(
        (action) => action.status === "ENABLED",
      );

      const primaryActions = enabledActionsForPair.filter(
        (action) => action.primaryForGoal,
      );

      const includedPrimaryActions = primaryActions.filter(
        (action) => action.includeInConversionsMetric,
      );

      const goalFound = matchingGoals.length > 0;
      const customerBiddable = matchingGoals.some(
        (goal) => goal.customerBiddable,
      );

      let status:
        | "TRACKING_NOT_ENABLED"
        | "CONVERSION_CUSTOMER_MISSING"
        | "GOAL_MISSING"
        | "GOAL_NOT_BIDDABLE"
        | "ACTION_MISSING"
        | "ACTION_DISABLED"
        | "NOT_PRIMARY"
        | "NOT_INCLUDED_IN_CONVERSIONS"
        | "READY";

      if (!verification.trackingStatusEnabled) {
        status = "TRACKING_NOT_ENABLED";
      } else if (!verification.conversionCustomerId) {
        status = "CONVERSION_CUSTOMER_MISSING";
      } else if (!goalFound) {
        status = "GOAL_MISSING";
      } else if (!customerBiddable) {
        status = "GOAL_NOT_BIDDABLE";
      } else if (matchingActions.length === 0) {
        status = "ACTION_MISSING";
      } else if (enabledActionsForPair.length === 0) {
        status = "ACTION_DISABLED";
      } else if (primaryActions.length === 0) {
        status = "NOT_PRIMARY";
      } else if (includedPrimaryActions.length === 0) {
        status = "NOT_INCLUDED_IN_CONVERSIONS";
      } else {
        status = "READY";
      }

      return {
        category: pair.category,
        origin: pair.origin,
        status,
        goalFound,
        customerBiddable,
        matchingGoalCount: matchingGoals.length,
        matchingActionCount: matchingActions.length,
        actions: matchingActions,
      };
    });

    return NextResponse.json({
      success: true,
      account: {
        customerId,
        name: adAccount.account_name ?? null,
      },
      summary: {
        totalActions: actions.length,
        enabledActions: enabledActions.length,
        primaryEnabledActions: enabledActions.filter(
          (action) => action.primaryForGoal,
        ).length,
        enabledPurchaseActions: purchaseActions.length,
        enabledLeadActions: leadActions.length,
      },
        readiness: {
          sales: purchaseActions.some((action) => action.primaryForGoal),
          leads: leadActions.some((action) => action.primaryForGoal),
          objective,
          trackingVerified:
            verification.conversionConfigurationVerified,
        },
        verification: {
          valid: verification.valid,
          objective: verification.objective,
          conversionTrackingStatus:
            verification.conversionTrackingStatus,
          conversionCustomerId: verification.conversionCustomerId,
          conversionConfigurationVerified:
            verification.conversionConfigurationVerified,
          tagActivityObserved: verification.tagActivityObserved,
          recordedConversionsObserved:
            verification.recordedConversionsObserved,
          eligibleGoalPairs: verification.eligibleGoalPairs,
          eligibleActions: verification.eligibleActions,
          reason: verification.reason,
        },
        actions,
        diagnostics,
        notice:
          "Configuration verification checks eligible conversion goals and actions. Tag activity and recorded conversions are reported separately; configuration verification alone does not prove that website events are currently firing.",
    });
  } catch (error) {
    console.error(
      "Google Ads conversion readiness check failed:",
      error instanceof Error
        ? { name: error.name, message: error.message, stack: error.stack }
        : JSON.stringify(error),
    );

    return NextResponse.json(
      {
        success: false,
        code: "CONVERSION_READINESS_CHECK_FAILED",
        userMessage:
          "We couldn't check conversion readiness. Please try again or reconnect Google Ads.",
      },
      { status: 502 },
    );
  }
}
