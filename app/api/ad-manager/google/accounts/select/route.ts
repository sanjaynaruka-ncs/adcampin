
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "../../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../../lib/ad-manager/organization";
import { getGoogleAdsConnection } from "../../../../../../lib/ad-manager/google/google-ads-connection";
import { supabaseAdmin } from "../../../../../../lib/supabase-admin";
import { listAccessibleGoogleAdsCustomers } from "../../../../../../lib/ad-manager/google/accounts";

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const customerIds = Array.isArray(body?.customer_ids)
      ? body.customer_ids
      : [];

    const normalizedCustomerIds: string[] = Array.from(
      new Set<string>(
        customerIds
          .map((id: unknown) =>
            typeof id === "string" ? id.replace(/-/g, "").trim() : ""
          )
          .filter((id: string) => id.length > 0)
      )
    );

    if (normalizedCustomerIds.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "At least one Google Ads account is required.",
        },
        { status: 400 }
      );
    }

    const { organizationId, role } = await getOrCreateOrganization(
      supabase,
      user.id
    );

    if (role !== "owner" && role !== "admin") {
      return NextResponse.json(
        {
          success: false,
          error: "Only organization owners and admins can select Google Ads accounts.",
        },
        { status: 403 }
      );
    }

    let connection;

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

    const discoveredAccounts = await listAccessibleGoogleAdsCustomers(
      connection.refreshToken
    );

    const verifiedAccounts = new Map(
      discoveredAccounts.map((account) => [
        account.customer_id,
        account,
      ])
    );

    const invalidCustomerIds = normalizedCustomerIds.filter(
      (customerId) => !verifiedAccounts.has(customerId)
    );

    if (invalidCustomerIds.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "One or more selected Google Ads accounts could not be verified. Reload your accounts and try again.",
          invalid_customer_ids: invalidCustomerIds,
        },
        { status: 400 }
      );
    }

    const rows = normalizedCustomerIds.map((customerId) => {
      const account = verifiedAccounts.get(customerId)!;

      return {
        organization_id: organizationId,
        platform_connection_id: connection.id,
        platform: "google_ads",
        external_account_id: customerId,
        login_customer_id: account.login_customer_id,
        status: "active",
      };
    });

    const { data: existingAccounts, error: existingAccountsError } =
      await supabaseAdmin
        .from("ad_accounts")
        .select("id, organization_id, external_account_id")
        .eq("platform", "google_ads")
        .in("external_account_id", normalizedCustomerIds);

    if (existingAccountsError) {
      console.error(
        "[Google Ads] Failed to check account ownership:",
        existingAccountsError.message
      );

      return NextResponse.json(
        {
          success: false,
          error: "Failed to verify ownership of the selected Google Ads accounts.",
        },
        { status: 500 }
      );
    }

    const accountsOwnedByAnotherOrganization =
      (existingAccounts ?? []).filter(
        (account) => account.organization_id !== organizationId
      );

    if (accountsOwnedByAnotherOrganization.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "One or more selected Google Ads accounts are already connected to another AdCampin organization.",
          conflicting_customer_ids:
            accountsOwnedByAnotherOrganization.map(
              (account) => account.external_account_id
            ),
        },
        { status: 409 }
      );
    }

    const existingAccountsByCustomerId = new Map(
      (existingAccounts ?? []).map((account) => [
        account.external_account_id,
        account,
      ])
    );

    const existingRows = rows.filter((row) =>
      existingAccountsByCustomerId.has(row.external_account_id)
    );

    const newRows = rows.filter(
      (row) => !existingAccountsByCustomerId.has(row.external_account_id)
    );

    for (const row of existingRows) {
      const existingAccount = existingAccountsByCustomerId.get(
        row.external_account_id
      );

      if (!existingAccount) {
        continue;
      }

      const { error: updateError } = await supabaseAdmin
        .from("ad_accounts")
        .update({
          platform_connection_id: row.platform_connection_id,
          login_customer_id: row.login_customer_id,
          status: row.status,
        })
        .eq("id", existingAccount.id)
        .eq("organization_id", organizationId)
        .eq("platform", "google_ads");

      if (updateError) {
        console.error(
          "[Google Ads] Failed to update account:",
          updateError.message
        );

        return NextResponse.json(
          {
            success: false,
            error: "Failed to update an existing Google Ads account.",
          },
          { status: 500 }
        );
      }
    }

    if (newRows.length > 0) {
      const { error: insertError } = await supabaseAdmin
        .from("ad_accounts")
        .insert(newRows);

      if (insertError) {
        if (insertError.code === "23505") {
          return NextResponse.json(
            {
              success: false,
              error:
                "One or more Google Ads accounts were connected to another AdCampin organization while you were saving. Reload your accounts and try again.",
            },
            { status: 409 }
          );
        }

        console.error(
          "[Google Ads] Failed to insert accounts:",
          insertError.message
        );

        return NextResponse.json(
          {
            success: false,
            error: "Failed to save new Google Ads accounts.",
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      accounts_saved: normalizedCustomerIds.length,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to save Google Ads accounts.",
      },
      { status: 500 }
    );
  }
}
