import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import {
  getGoogleAdsConnection,
  assertGoogleAdsAccessNotSuspended,
} from "../../../../../lib/ad-manager/google/google-ads-connection";
import { googleAdsRequest } from "../../../../../lib/ad-manager/google/client";
import {
  verifyConversionTracking,
  type ConversionTrackingObjective,
} from "../../../../../lib/ad-manager/google/conversion-tracking-verification";

type SupportedObjective = Exclude<
  ConversionTrackingObjective,
  "local"
>;

type ConversionProposal = {
  name: string;
  category: string;
  origin: string;
  type: string;
  purpose: string;
};

type ExistingConversionAction = {
  id?: string;
  resourceName?: string;
  name?: string;
  category?: string;
  origin?: string;
  type?: string;
  status?: string;
};

type ConversionActionSearchResponse = {
  results?: Array<{
    conversionAction?: ExistingConversionAction;
  }>;
};

type ConversionActionMutationResponse = {
  results?: Array<{
    resourceName?: string;
  }>;
};

const PROPOSALS: Record<SupportedObjective, ConversionProposal> = {
  sales: {
    name: "AdCampin - Website Purchase",
    category: "PURCHASE",
    origin: "WEBSITE",
    type: "WEBPAGE",
    purpose: "Measure completed purchases on your website.",
  },
  leads: {
    name: "AdCampin - Website Lead Form",
    category: "SUBMIT_LEAD_FORM",
    origin: "WEBSITE",
    type: "WEBPAGE",
    purpose: "Measure successful website lead-form submissions.",
  },
  traffic: {
    name: "AdCampin - Website Page View",
    category: "PAGE_VIEW",
    origin: "WEBSITE",
    type: "WEBPAGE",
    purpose: "Measure website page visits. This action is optional for Traffic campaigns.",
  },
};

function normalizeCustomerId(value: string): string {
  return value.replace(/-/g, "").trim();
}

function isSupportedObjective(
  value: unknown,
): value is SupportedObjective {
  return (
    value === "sales" ||
    value === "leads" ||
    value === "traffic"
  );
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
          userMessage: "Please sign in to create a conversion action.",
        },
        { status: 401 },
      );
    }

    // 2. Require explicit user confirmation.
    const body = await request.json();

    if (body?.confirmed !== true) {
      return NextResponse.json(
        {
          success: false,
          code: "EXPLICIT_CONFIRMATION_REQUIRED",
          userMessage:
            "You must explicitly approve conversion action creation.",
        },
        { status: 400 },
      );
    }

    const objective = String(body?.objective ?? "")
      .trim()
      .toLowerCase();

    if (!isSupportedObjective(objective)) {
      return NextResponse.json(
        {
          success: false,
          code: "CONVERSION_OBJECTIVE_UNSUPPORTED",
          userMessage:
            "Conversion action creation currently supports Sales, Leads and Traffic.",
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

    // 6. Resolve the conversion-owning customer server-side.
    const initialVerification = await verifyConversionTracking({
      refreshToken: connection.refreshToken,
      loginCustomerId: adAccount.login_customer_id ?? null,
      customerId: connectedCustomerId,
      objective,
    });

    const conversionCustomerId =
      initialVerification.conversionCustomerId;

    if (!conversionCustomerId) {
      return NextResponse.json(
        {
          success: false,
          code: "CONVERSION_CUSTOMER_MISSING",
          userMessage:
            "Google Ads did not return a valid conversion-owning customer. No action was created.",
          verification: {
            trackingStatus:
              initialVerification.conversionTrackingStatus,
            reason: initialVerification.reason,
          },
        },
        { status: 409 },
      );
    }

    const proposal = PROPOSALS[objective];

    // 7. Recheck the conversion-owning customer immediately before mutation.
    const existingResponse =
      await googleAdsRequest<ConversionActionSearchResponse>(
        connection.refreshToken,
        conversionCustomerId,
        "googleAds:search",
        {
          method: "POST",
          body: JSON.stringify({
            query: `
              SELECT
                conversion_action.id,
                conversion_action.resource_name,
                conversion_action.name,
                conversion_action.category,
                conversion_action.origin,
                conversion_action.type,
                conversion_action.status
              FROM conversion_action
              WHERE conversion_action.status != 'REMOVED'
              ORDER BY conversion_action.name
            `,
          }),
          loginCustomerId: adAccount.login_customer_id ?? null,
        },
      );

    const existingActions = (existingResponse?.results ?? [])
      .map((row) => row.conversionAction)
      .filter(
        (action): action is ExistingConversionAction =>
          Boolean(action),
      );

    const duplicate = existingActions.find(
      (action) =>
        action.category === proposal.category &&
        action.origin === proposal.origin &&
        action.type === proposal.type &&
        action.status !== "REMOVED",
    );

    if (duplicate) {
      return NextResponse.json(
        {
          success: false,
          code: "CONVERSION_ACTION_ALREADY_EXISTS",
          userMessage:
            "A matching conversion action already exists. No duplicate was created.",
          existingAction: {
            id: duplicate.id ?? null,
            resourceName: duplicate.resourceName ?? null,
            name: duplicate.name ?? null,
            category: duplicate.category ?? null,
            origin: duplicate.origin ?? null,
            type: duplicate.type ?? null,
            status: duplicate.status ?? null,
          },
        },
        { status: 409 },
      );
    }

    await assertGoogleAdsAccessNotSuspended(organizationId);

    // 8. Create the approved conversion action.
    // This action is deliberately secondary and is not enabled for bidding.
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
                create: {
                  name: proposal.name,
                  type: proposal.type,
                  category: proposal.category,
                  status: "ENABLED",
                  primaryForGoal: false,
                  countingType: "ONE_PER_CLICK",
                },
              },
            ],
            partialFailure: false,
            validateOnly: false,
          }),
          loginCustomerId: adAccount.login_customer_id ?? null,
        },
      );

    const resourceName =
      mutationResponse?.results?.[0]?.resourceName;

    if (
      typeof resourceName !== "string" ||
      !new RegExp(
        `^customers/${conversionCustomerId}/conversionActions/\\d+$`,
      ).test(resourceName)
    ) {
      console.error(
        "Google Ads conversion action mutation returned an unexpected resource:",
        mutationResponse,
      );

      return NextResponse.json(
        {
          success: false,
          code: "CONVERSION_ACTION_RESULT_UNVERIFIED",
          userMessage:
            "Google Ads returned an unexpected creation response. Check the Google Ads account before retrying to avoid creating a duplicate.",
          mutationResponse: mutationResponse ?? null,
        },
        { status: 502 },
      );
    }

    // 9. Read the account again after creation.
    const postCreationVerification =
      await verifyConversionTracking({
        refreshToken: connection.refreshToken,
        customerId: connectedCustomerId,
        objective,
        loginCustomerId: adAccount.login_customer_id ?? null,
      });

    const createdAction = postCreationVerification.actions.find(
      (action) => action.resourceName === resourceName,
    );

    return NextResponse.json({
      success: true,
      created: true,
      resourceName,
      conversionCustomerId,
      action: {
        name: proposal.name,
        category: proposal.category,
        origin: proposal.origin,
        type: proposal.type,
        status: "ENABLED",
        primaryForGoal: false,
        purpose: proposal.purpose,
      },
      verification: {
        actionFound: Boolean(createdAction),
        conversionConfigurationVerified:
          postCreationVerification.conversionConfigurationVerified,
        trackingStatus:
          postCreationVerification.conversionTrackingStatus,
        tagActivityObserved:
          postCreationVerification.tagActivityObserved,
        recordedConversionsObserved:
          postCreationVerification.recordedConversionsObserved,
        reason: postCreationVerification.reason,
      },
      nextStep:
        "Install the Google tag and configure the conversion event on your website. The conversion action's creation does not prove that website events are firing.",
      notice:
        "The conversion action was created only after explicit confirmation. It is secondary and is not enabled for normal bidding optimization.",
    });
  } catch (error) {
    console.error("Google Ads conversion action creation failed:", error);

    return NextResponse.json(
      {
        success: false,
        code: "CONVERSION_ACTION_CREATION_FAILED",
        userMessage:
          error instanceof Error
            ? error.message
            : "Unable to create the Google Ads conversion action.",
      },
      { status: 500 },
    );
  }
}