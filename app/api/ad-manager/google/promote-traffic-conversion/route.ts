import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import {
  getGoogleAdsConnection,
  assertGoogleAdsAccessNotSuspended,
} from "../../../../../lib/ad-manager/google/google-ads-connection";
import { googleAdsRequest } from "../../../../../lib/ad-manager/google/client";
import { verifyConversionTracking } from "../../../../../lib/ad-manager/google/conversion-tracking-verification";

type ConversionActionMutationResponse = {
  results?: Array<{
    resourceName?: string;
  }>;
};

function normalizeCustomerId(value: string): string {
  return value.replace(/-/g, "").trim();
}

export async function POST(request: Request) {
  try {
    // 1. Authenticate the user.
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          code: "AUTHENTICATION_REQUIRED",
          userMessage: "Please sign in to update conversion settings.",
        },
        { status: 401 },
      );
    }

    // 2. Require explicit approval.
    const body = await request.json();

    if (body?.confirmed !== true) {
      return NextResponse.json(
        {
          success: false,
          code: "EXPLICIT_CONFIRMATION_REQUIRED",
          userMessage:
            "You must explicitly approve making Website Page View a primary conversion action.",
        },
        { status: 400 },
      );
    }

    if (String(body?.objective ?? "").trim().toLowerCase() !== "traffic") {
      return NextResponse.json(
        {
          success: false,
          code: "CONVERSION_OBJECTIVE_UNSUPPORTED",
          userMessage:
            "This endpoint only supports the Traffic objective.",
        },
        { status: 422 },
      );
    }

    // 3. Resolve the user's organization.
    const { organizationId } = await getOrCreateOrganization(
      supabase,
      user.id,
    );

    // 4. Resolve the active Google Ads account.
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

    // 5. Resolve the connected Google Ads credentials securely.
    let connection;

    try {
      connection = await getGoogleAdsConnection({
        organizationId,
        connectionId: adAccount.platform_connection_id,
      });
    } catch {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CONNECTION_MISSING",
          userMessage: "Reconnect your Google Ads account.",
        },
        { status: 400 },
      );
    }

    const connectedCustomerId = normalizeCustomerId(
      adAccount.external_account_id ?? "",
    );

    if (!/^\d+$/.test(connectedCustomerId)) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CUSTOMER_ID_INVALID",
          userMessage: "The connected Google Ads customer ID is invalid.",
        },
        { status: 400 },
      );
    }

    // 6. Resolve the conversion-owning customer and recheck readiness.
    const initialVerification = await verifyConversionTracking({
      refreshToken: connection.refreshToken,
      customerId: connectedCustomerId,
      objective: "traffic",
      loginCustomerId: adAccount.login_customer_id ?? null,
    });

    const conversionCustomerId = initialVerification.conversionCustomerId;

    if (!conversionCustomerId) {
      return NextResponse.json(
        {
          success: false,
          code: "CONVERSION_CUSTOMER_MISSING",
          userMessage:
            "Google Ads did not return a valid conversion-owning customer. No settings were changed.",
        },
        { status: 409 },
      );
    }

    // 7. Confirm the matching customer goal exists and is biddable.
    const matchingGoal = initialVerification.customerGoals.some(
      (goal) =>
        goal.category === "PAGE_VIEW" &&
        goal.origin === "WEBSITE" &&
        goal.customerBiddable,
    );

    if (!matchingGoal) {
      return NextResponse.json(
        {
          success: false,
          code: "TRAFFIC_CUSTOMER_GOAL_NOT_ELIGIBLE",
          userMessage:
            "A biddable PAGE_VIEW / WEBSITE customer goal was not found. No settings were changed.",
        },
        { status: 409 },
      );
    }

    await assertGoogleAdsAccessNotSuspended(organizationId);

    // 8. Find the exact existing AdCampin Page View action.
    const matchingActions = initialVerification.actions.filter(
      (action) =>
        action.name === "AdCampin - Website Page View" &&
        action.category === "PAGE_VIEW" &&
        action.origin === "WEBSITE" &&
        action.type === "WEBPAGE" &&
        action.status === "ENABLED" &&
        typeof action.resourceName === "string" &&
        new RegExp(
          `^customers/${conversionCustomerId}/conversionActions/\\d+$`,
        ).test(action.resourceName),
    );

    if (matchingActions.length !== 1) {
      return NextResponse.json(
        {
          success: false,
          code: "TRAFFIC_CONVERSION_ACTION_NOT_UNIQUE",
          userMessage:
            "Exactly one enabled AdCampin Website Page View action was not found. No settings were changed.",
          matchingActionCount: matchingActions.length,
        },
        { status: 409 },
      );
    }

    const action = matchingActions[0];
    const resourceName = action.resourceName as string;

    // 9. Avoid an unnecessary mutation if the action is already primary.
    if (action.primaryForGoal) {
      return NextResponse.json({
        success: true,
        updated: false,
        alreadyConfigured: true,
        resourceName,
        action: {
          name: action.name,
          category: action.category,
          origin: action.origin,
          type: action.type,
          status: action.status,
          primaryForGoal: true,
          includeInConversionsMetric: action.includeInConversionsMetric,
        },
        notice:
          "The existing Website Page View action is already primary. Google Ads includes primary conversion actions in the Conversions metric.",
      });
    }

    // 10. Update only primaryForGoal. The legacy
    // includeInConversionsMetric field is read-only.
    const mutationResponse =
      await googleAdsRequest<ConversionActionMutationResponse>(
        connection.refreshToken,
        conversionCustomerId,
        "conversionActions:mutate",
        {
          method: "POST",
          body: JSON.stringify({
            operations: [
              {
                update: {
                  resourceName,
                  primaryForGoal: true,
                },
                updateMask: "primaryForGoal",
              },
            ],
            partialFailure: false,
            validateOnly: false,
          }),
          loginCustomerId: adAccount.login_customer_id ?? null,
        },
      );

    const updatedResourceName =
      mutationResponse?.results?.[0]?.resourceName;

    if (updatedResourceName !== resourceName) {
      console.error(
        "Google Ads conversion action update returned an unexpected resource:",
        mutationResponse,
      );

      return NextResponse.json(
        {
          success: false,
          code: "CONVERSION_ACTION_UPDATE_RESULT_UNVERIFIED",
          userMessage:
            "Google Ads returned an unexpected update response. Check the account before retrying.",
        },
        { status: 502 },
      );
    }

    // 11. Read the action again to verify the actual saved settings.
    const postUpdateVerification = await verifyConversionTracking({
      refreshToken: connection.refreshToken,
      customerId: connectedCustomerId,
      objective: "traffic",
      loginCustomerId: adAccount.login_customer_id ?? null,
    });

    const updatedAction = postUpdateVerification.actions.find(
      (item) => item.resourceName === resourceName,
    );

    const verified =
      updatedAction?.status === "ENABLED" &&
      updatedAction.primaryForGoal === true;

    if (!verified) {
      return NextResponse.json(
        {
          success: false,
          code: "CONVERSION_ACTION_UPDATE_NOT_VERIFIED",
          userMessage:
            "Google Ads accepted the update, but the saved conversion settings could not be verified. Check the account before retrying.",
          resourceName,
          action: updatedAction ?? null,
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      updated: true,
      resourceName,
      conversionCustomerId,
      action: {
        name: updatedAction.name,
        category: updatedAction.category,
        origin: updatedAction.origin,
        type: updatedAction.type,
        status: updatedAction.status,
        primaryForGoal: updatedAction.primaryForGoal,
        includeInConversionsMetric:
          updatedAction.includeInConversionsMetric,
      },
      verification: {
        conversionConfigurationVerified:
          postUpdateVerification.conversionConfigurationVerified,
        tagActivityObserved:
          postUpdateVerification.tagActivityObserved,
        recordedConversionsObserved:
          postUpdateVerification.recordedConversionsObserved,
        reason: postUpdateVerification.reason,
      },
      notice:
        "The existing Website Page View action was updated and read back successfully. This does not prove that your website tag is firing or that page-view events are being recorded.",
    });
  } catch (error) {
    console.error(
      "Google Ads traffic conversion action update failed:",
      error,
    );

    return NextResponse.json(
      {
        success: false,
        code: "TRAFFIC_CONVERSION_ACTION_UPDATE_FAILED",
        userMessage:
          error instanceof Error
            ? error.message
            : "Unable to update the Traffic conversion action.",
      },
      { status: 500 },
    );
  }
}