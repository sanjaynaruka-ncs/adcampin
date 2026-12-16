
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../lib/supabase-admin";
import { getSupabaseServerClient } from "../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../lib/ad-manager/organization";

function validStoreUrl(value: string, platform: string): boolean {
  try {
    const url = new URL(value);

    if (url.protocol !== "https:") return false;

    const hostname = url.hostname.toLowerCase();

    return platform === "android"
      ? hostname === "play.google.com"
      : platform === "ios"
        ? hostname === "apps.apple.com"
        : false;
  } catch {
    return false;
  }
}

async function getContext() {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      error: NextResponse.json(
        { success: false, error: "Authentication required." },
        { status: 401 },
      ),
    };
  }

  const { organizationId } = await getOrCreateOrganization(
    supabase,
    user.id,
  );

  const { data: account, error: accountError } = await supabase
    .from("ad_accounts")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("platform", "google_ads")
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (accountError) {
    console.error("App draft account lookup failed:", accountError);

    return {
      error: NextResponse.json(
        { success: false, error: "Could not verify the Google Ads account." },
        { status: 500 },
      ),
    };
  }

  if (!account) {
    return {
      error: NextResponse.json(
        { success: false, error: "No active Google Ads account is connected." },
        { status: 404 },
      ),
    };
  }

  return {
    user,
    organizationId,
    accountId: account.id,
  };
}

export async function GET(request: Request) {
  try {
    const context = await getContext();
    if ("error" in context) return context.error;

    const { user, organizationId, accountId } = context;
    const id = new URL(request.url).searchParams.get("id");

    let query = supabaseAdmin
      .from("app_promotion_drafts")
      .select(
        "id, campaign_name, app_platform, app_store_url, daily_budget, duration_days, status, created_at, updated_at",
      )
      .eq("organization_id", organizationId)
      .eq("user_id", user.id)
      .eq("ad_account_id", accountId)
      .eq("status", "draft")
      .order("updated_at", { ascending: false });

    if (id) query = query.eq("id", id);

    const { data, error } = await query;

    if (error) {
      console.error("App draft lookup failed:", error);

      return NextResponse.json(
        { success: false, error: "Could not load saved drafts. Please retry." },
        { status: 500 },
      );
    }

    if (id && (!data || data.length === 0)) {
      return NextResponse.json(
        { success: false, error: "This saved draft was not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      drafts: data ?? [],
      ...(id ? { draft: data?.[0] ?? null } : {}),
    });
  } catch (error) {
    console.error("App draft GET failed:", error);

    return NextResponse.json(
      { success: false, error: "Unable to load drafts." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const context = await getContext();
    if ("error" in context) return context.error;

    const { user, organizationId, accountId } = context;
    const body = await request.json();

    const id =
      typeof body.id === "string" ? body.id.trim() : "";

    const campaignName =
      typeof body.campaign_name === "string"
        ? body.campaign_name.trim()
        : "";

    const appPlatform = body.app_platform;
    const appStoreUrl =
      typeof body.app_store_url === "string"
        ? body.app_store_url.trim()
        : "";

    const dailyBudget = Number(body.daily_budget);
    const durationDays = Number(body.duration_days);

    if (
      campaignName.length < 1 ||
      campaignName.length > 120 ||
      !["android", "ios"].includes(appPlatform) ||
      !validStoreUrl(appStoreUrl, appPlatform) ||
      !Number.isFinite(dailyBudget) ||
      dailyBudget < 100 ||
      !Number.isInteger(durationDays) ||
      durationDays < 1 ||
      durationDays > 365
    ) {
      return NextResponse.json(
        { success: false, error: "Please check the campaign name, store URL, budget, and duration." },
        { status: 400 },
      );
    }

    const values = {
      campaign_name: campaignName,
      app_platform: appPlatform,
      app_store_url: appStoreUrl,
      daily_budget: dailyBudget,
      duration_days: durationDays,
      updated_at: new Date().toISOString(),
    };

    if (id) {
      const { data, error } = await supabaseAdmin
        .from("app_promotion_drafts")
        .update(values)
        .eq("id", id)
        .eq("organization_id", organizationId)
        .eq("user_id", user.id)
        .eq("ad_account_id", accountId)
        .eq("status", "draft")
        .select(
          "id, campaign_name, app_platform, app_store_url, daily_budget, duration_days, status, created_at, updated_at",
        )
        .maybeSingle();

      if (error) {
        console.error("App draft update failed:", error);

        return NextResponse.json(
          { success: false, error: "Could not save changes to the draft." },
          { status: 500 },
        );
      }

      if (!data) {
        return NextResponse.json(
          { success: false, error: "Draft not found or no longer editable." },
          { status: 404 },
        );
      }

      return NextResponse.json({ success: true, draft: data });
    }

    const { data, error } = await supabaseAdmin
      .from("app_promotion_drafts")
      .insert({
        ...values,
        organization_id: organizationId,
        user_id: user.id,
        ad_account_id: accountId,
      })
      .select(
        "id, campaign_name, app_platform, app_store_url, daily_budget, duration_days, status, created_at, updated_at",
      )
      .single();

    if (error) {
      console.error("App draft creation failed:", error);

      return NextResponse.json(
        { success: false, error: "Could not save the campaign draft." },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true, draft: data }, { status: 201 });
  } catch (error) {
    console.error("App draft POST failed:", error);

    return NextResponse.json(
      { success: false, error: "Unable to save the draft." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const context = await getContext();
    if ("error" in context) return context.error;

    const { user, organizationId, accountId } = context;
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id.trim() : "";

    if (!id) {
      return NextResponse.json(
        { success: false, error: "A draft ID is required." },
        { status: 400 },
      );
    }

    const { data, error } = await supabaseAdmin
      .from("app_promotion_drafts")
      .update({
        status: "archived",
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("organization_id", organizationId)
      .eq("user_id", user.id)
      .eq("ad_account_id", accountId)
      .eq("status", "draft")
      .select("id, status")
      .maybeSingle();

    if (error) {
      console.error("App draft archive failed:", error);

      return NextResponse.json(
        { success: false, error: "Could not archive this draft." },
        { status: 500 },
      );
    }

    if (!data) {
      return NextResponse.json(
        { success: false, error: "Draft not found or already archived." },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, draft: data });
  } catch (error) {
    console.error("App draft PATCH failed:", error);

    return NextResponse.json(
      { success: false, error: "Unable to archive the draft." },
      { status: 500 },
    );
  }
}
