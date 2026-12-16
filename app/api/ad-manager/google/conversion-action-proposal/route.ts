import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import { getGoogleAdsConnection } from "../../../../../lib/ad-manager/google/google-ads-connection";
import { verifyConversionTracking, type ConversionTrackingObjective } from "../../../../../lib/ad-manager/google/conversion-tracking-verification";

const PROPOSALS: Record<
  Exclude<ConversionTrackingObjective, "local">,
  {
    name: string;
    category: string;
    origin: string;
    type: string;
    purpose: string;
    primaryForGoal: boolean;
  }
> = {
  sales: {
    name: "AdCampin - Website Purchase",
    category: "PURCHASE",
    origin: "WEBSITE",
    type: "WEBPAGE",
    purpose: "Measure completed purchases on your website.",
    primaryForGoal: false,
  },
  leads: {
    name: "AdCampin - Website Lead Form",
    category: "SUBMIT_LEAD_FORM",
    origin: "WEBSITE",
    type: "WEBPAGE",
    purpose: "Measure successful website lead-form submissions.",
    primaryForGoal: false,
  },
  traffic: {
    name: "AdCampin - Website Page View",
    category: "PAGE_VIEW",
    origin: "WEBSITE",
    type: "WEBPAGE",
    purpose: "Measure website page visits. This is optional and does not replace click-based traffic optimization.",
    primaryForGoal: false,
  },
};

function normalizeCustomerId(value: string) {
  return value.replace(/-/g, "").trim();
}

export async function GET(request: Request) {
  try {
    const objective = String(
      new URL(request.url).searchParams.get("objective") ?? "",
    ).trim().toLowerCase();

    if (!["sales", "leads", "traffic", "local"].includes(objective)) {
      return NextResponse.json(
        {
          success: false,
          code: "CONVERSION_OBJECTIVE_UNSUPPORTED",
          userMessage: "Choose Sales, Leads, Traffic or Local.",
        },
        { status: 422 },
      );
    }

    if (objective === "local") {
      return NextResponse.json({
        success: true,
        available: false,
        reason: "Local store-visit conversion actions cannot be created through this website conversion workflow.",
        proposal: null,
      });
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
          userMessage: "Please sign in to continue.",
        },
        { status: 401 },
      );
    }

    const { organizationId } = await getOrCreateOrganization(
      supabase,
      user.id,
    );

    const { data: adAccount, error: accountError } = await supabase
      .from("ad_accounts")
      .select("id, external_account_id, platform_connection_id, login_customer_id")
      .eq("organization_id", organizationId)
      .eq("platform", "google_ads")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (accountError) {
      throw new Error(accountError.message);
    }

    if (!adAccount?.platform_connection_id) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_ACCOUNT_MISSING",
          userMessage: "Connect an active Google Ads account first.",
        },
        { status: 404 },
      );
    }

    let connection;

    try {
      connection = await getGoogleAdsConnection({
        organizationId,
        connectionId: adAccount.platform_connection_id,
      });
    } catch (error) {
      console.error(
        "Conversion proposal credential lookup failed:",
        error,
      );

      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CONNECTION_MISSING",
          userMessage: "Reconnect your Google Ads account.",
        },
        { status: 400 },
      );
    }

    const customerId = normalizeCustomerId(
      adAccount.external_account_id ?? "",
    );

    if (!/^\d+$/.test(customerId)) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CUSTOMER_ID_INVALID",
          userMessage: "The connected Google Ads customer ID is invalid.",
        },
        { status: 400 },
      );
    }

    const verification = await verifyConversionTracking({
      refreshToken: connection.refreshToken,
      customerId,
      objective: objective as ConversionTrackingObjective,
      loginCustomerId: adAccount.login_customer_id ?? null,
    });

    const proposal =
      PROPOSALS[objective as Exclude<ConversionTrackingObjective, "local">];

    const matchingActions = verification.actions.filter(
      (action) =>
        action.category === proposal.category &&
        action.origin === proposal.origin,
    );

    if (matchingActions.length > 0) {
      return NextResponse.json({
        success: true,
        available: false,
        alreadyExists: true,
        conversionCustomerId: verification.conversionCustomerId,
        reason: "A conversion action with the proposed category and origin already exists. Review the existing action instead of creating a duplicate.",
        existingActions: matchingActions.map((action) => ({
          id: action.id,
          name: action.name,
          category: action.category,
          origin: action.origin,
          type: action.type,
          status: action.status,
          primaryForGoal: action.primaryForGoal,
        })),
        proposal: null,
      });
    }

    if (!verification.conversionCustomerId) {
      return NextResponse.json({
        success: true,
        available: false,
        alreadyExists: false,
        reason: "Google Ads did not return a valid conversion-owning customer. Recheck the account configuration before proceeding.",
        proposal: null,
      });
    }

    return NextResponse.json({
      success: true,
      available: true,
      alreadyExists: false,
      conversionCustomerId: verification.conversionCustomerId,
      trackingStatus: verification.conversionTrackingStatus,
      proposal: {
        ...proposal,
        customerId: verification.conversionCustomerId,
        requiresExplicitApproval: true,
        createsImmediately: false,
        note: "This is only a proposal. No Google Ads settings or conversion actions have been changed.",
      },
    });
  } catch (error) {
    console.error("Conversion action proposal failed:", error);

    return NextResponse.json(
      {
        success: false,
        code: "CONVERSION_ACTION_PROPOSAL_FAILED",
        userMessage:
          error instanceof Error
            ? error.message
            : "Unable to prepare a conversion action proposal.",
      },
      { status: 500 },
    );
  }
}