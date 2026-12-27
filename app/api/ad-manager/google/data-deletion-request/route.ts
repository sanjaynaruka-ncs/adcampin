
import { NextResponse } from "next/server";

import { getSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const ALLOWED_SCOPES = [
  "connection_data",
  "campaign_data",
  "all_google_ads_data",
] as const;

type DeletionScope = (typeof ALLOWED_SCOPES)[number];

export async function POST(request: Request) {
  try {
    // Authenticate the customer.
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user || !user.email) {
      return NextResponse.json(
        {
          success: false,
          error: "Authentication required.",
        },
        { status: 401 },
      );
    }

// Resolve an existing organization membership.
// Never create an organization as a side effect of a deletion request.
const { data: membership, error: membershipError } = await supabase
  .from("organization_members")
  .select("organization_id, role")
  .eq("user_id", user.id)
  .order("created_at", { ascending: true })
  .limit(1)
  .maybeSingle();

if (membershipError) {
  console.error(
    "[Google Ads Data Deletion Request] Membership lookup failed:",
    membershipError.message,
  );

  return NextResponse.json(
    {
      success: false,
      error: "Unable to verify organization membership.",
    },
    { status: 500 },
  );
}

if (!membership?.organization_id) {
  return NextResponse.json(
    {
      success: false,
      error:
        "No existing organization membership was found. Please contact support to verify your organization before requesting data deletion.",
    },
    { status: 403 },
  );
}

const organizationId = membership.organization_id;
const role = membership.role;

if (role !== "owner" && role !== "admin") {
  return NextResponse.json(
    {
      success: false,
      error:
        "Only organization owners and admins can request Google Ads data deletion.",
    },
    { status: 403 },
  );
}

// Confirm that the organization has an existing owner membership.
const { data: ownerMembership, error: ownerError } = await supabase
  .from("organization_members")
  .select("id")
  .eq("organization_id", organizationId)
  .eq("role", "owner")
  .limit(1)
  .maybeSingle();

if (ownerError) {
  console.error(
    "[Google Ads Data Deletion Request] Owner verification failed:",
    ownerError.message,
  );

  return NextResponse.json(
    {
      success: false,
      error: "Unable to verify organization ownership.",
    },
    { status: 500 },
  );
}

if (!ownerMembership) {
  return NextResponse.json(
    {
      success: false,
      error:
        "This organization has no established owner. Please contact support before requesting data deletion.",
    },
    { status: 403 },
  );
}

    if (role !== "owner" && role !== "admin") {
      return NextResponse.json(
        {
          success: false,
          error:
            "Only organization owners and admins can request Google Ads data deletion.",
        },
        { status: 403 },
      );
    }

    // Validate the submitted request.
    let body: {
      requestedScope?: unknown;
      requestNotes?: unknown;
    };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid request body.",
        },
        { status: 400 },
      );
    }

    const requestedScope = body.requestedScope;

    if (
      typeof requestedScope !== "string" ||
      !ALLOWED_SCOPES.includes(requestedScope as DeletionScope)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid Google Ads deletion request scope.",
        },
        { status: 400 },
      );
    }

    const requestNotes =
      typeof body.requestNotes === "string"
        ? body.requestNotes.trim()
        : "";

    if (requestNotes.length > 2000) {
      return NextResponse.json(
        {
          success: false,
          error: "Request notes cannot exceed 2000 characters.",
        },
        { status: 400 },
      );
    }

    // Register the request. This endpoint never deletes customer data.
    const { data: deletionRequest, error: insertError } =
      await supabaseAdmin
        .from("google_ads_data_deletion_requests")
        .insert({
          organization_id: organizationId,
          requested_by: user.id,
          requester_email: user.email.trim().toLowerCase(),
          requested_scope: requestedScope,
          status: "pending_verification",
          request_notes: requestNotes || null,
        })
        .select("id, requested_scope, status, created_at")
        .single();

    if (insertError || !deletionRequest) {
      console.error(
        "[Google Ads Data Deletion Request] Insert failed:",
        insertError?.message,
      );

      return NextResponse.json(
        {
          success: false,
          error: "Unable to register your deletion request.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message:
          "Your Google Ads data deletion request has been submitted for verification. No data has been deleted.",
        request: deletionRequest,
      },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store, private",
        },
      },
    );
  } catch (error: unknown) {
    console.error("[Google Ads Data Deletion Request]", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to submit the deletion request.",
      },
      { status: 500 },
    );
  }
}
