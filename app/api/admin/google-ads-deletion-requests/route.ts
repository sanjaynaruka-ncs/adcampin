
import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase-admin";

const ALLOWED_STATUSES = [
  "pending_verification",
  "verified",
  "processing",
  "rejected",
] as const;

type RequestStatus = (typeof ALLOWED_STATUSES)[number];

function getErrorResponse(error: unknown, fallback: string) {
  const message =
    error instanceof Error ? error.message : fallback;

  if (message === "Unauthorized") {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  if (
    message === "Forbidden" ||
    message === "IP address not allowed"
  ) {
    return NextResponse.json(
      { success: false, error: "Forbidden" },
      { status: 403 },
    );
  }

  return NextResponse.json(
    { success: false, error: fallback },
    { status: 500 },
  );
}

export async function GET(request: Request) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    let query = supabaseAdmin
      .from("google_ads_data_deletion_requests")
      .select(`
        id,
        request_reference,
        organization_id,
        requested_by,
        requester_email,
        requested_scope,
        status,
        request_notes,
        admin_notes,
        verified_by,
        verified_at,
        processed_by,
        processed_at,
        created_at,
        updated_at
      `)
      .order("created_at", { ascending: false });

    if (status) {
      if (!ALLOWED_STATUSES.includes(status as RequestStatus) &&
          status !== "completed") {
        return NextResponse.json(
          {
            success: false,
            error: "Invalid deletion request status filter.",
          },
          { status: 400 },
        );
      }

      query = query.eq("status", status);
    }

    const { data: requests, error } = await query;

    if (error) {
      throw error;
    }

    const requestIds = (requests ?? []).map((item) => item.id);

    const { data: events, error: eventsError } =
      requestIds.length > 0
        ? await supabaseAdmin
            .from("google_ads_data_deletion_request_events")
            .select(`
              id,
              request_id,
              event_type,
              from_status,
              to_status,
              actor_user_id,
              event_notes,
              created_at
            `)
            .in("request_id", requestIds)
            .order("created_at", { ascending: true })
        : { data: [], error: null };

    if (eventsError) {
      throw eventsError;
    }

    type DeletionRequestEvent = {
      id: string;
      request_id: string;
      event_type: string;
      from_status: string | null;
      to_status: string;
      actor_user_id: string | null;
      event_notes: string | null;
      created_at: string;
    };

    const eventRows = (events ?? []) as unknown as DeletionRequestEvent[];

    const eventsByRequest = new Map<string, DeletionRequestEvent[]>();

    for (const event of eventRows) {
      const existingEvents = eventsByRequest.get(event.request_id) ?? [];
      existingEvents.push(event);
      eventsByRequest.set(event.request_id, existingEvents);
    }

    return NextResponse.json(
      {
        success: true,
        requests: (requests ?? []).map((item) => ({
          ...item,
          events: eventsByRequest.get(item.id) ?? [],
        })),
      },
      {
        headers: {
          "Cache-Control": "no-store, private",
        },
      },
    );
  } catch (error: unknown) {
    console.error("[Google Ads Deletion Admin GET]", error);

    return getErrorResponse(
      error,
      "Unable to load Google Ads deletion requests.",
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const { user } = await requireAdmin();

    let body: {
      requestId?: unknown;
      status?: unknown;
      adminNotes?: unknown;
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

    const requestId = body.requestId;
    const nextStatus = body.status;

    if (
      typeof requestId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        requestId,
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "A valid deletion request ID is required.",
        },
        { status: 400 },
      );
    }

    if (
      typeof nextStatus !== "string" ||
      !ALLOWED_STATUSES.includes(nextStatus as RequestStatus) ||
      nextStatus === "pending_verification"
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid administrator status transition.",
        },
        { status: 400 },
      );
    }

    const adminNotes =
      typeof body.adminNotes === "string"
        ? body.adminNotes.trim()
        : "";

    if (adminNotes.length > 4000) {
      return NextResponse.json(
        {
          success: false,
          error: "Admin notes cannot exceed 4000 characters.",
        },
        { status: 400 },
      );
    }

    const { data: existing, error: lookupError } =
      await supabaseAdmin
        .from("google_ads_data_deletion_requests")
        .select("id, status")
        .eq("id", requestId)
        .maybeSingle();

    if (lookupError) {
      throw lookupError;
    }

    if (!existing) {
      return NextResponse.json(
        {
          success: false,
          error: "Deletion request not found.",
        },
        { status: 404 },
      );
    }

    const currentStatus = existing.status;

    const validTransition =
      (currentStatus === "pending_verification" &&
        (nextStatus === "verified" || nextStatus === "rejected")) ||
      (currentStatus === "verified" &&
        (nextStatus === "processing" || nextStatus === "rejected"));

    if (!validTransition) {
      return NextResponse.json(
        {
          success: false,
          error: `Cannot change deletion request from ${currentStatus} to ${nextStatus}.`,
        },
        { status: 409 },
      );
    }

    const now = new Date().toISOString();

const updateData: Record<string, string | null> = {
  status: nextStatus,
  admin_notes: adminNotes || null,
  last_action_by: user.id,
  updated_at: now,
};

    if (nextStatus === "verified") {
      updateData.verified_by = user.id;
      updateData.verified_at = now;
    }

    const { data: updated, error: updateError } =
      await supabaseAdmin
        .from("google_ads_data_deletion_requests")
        .update(updateData)
        .eq("id", requestId)
        .eq("status", currentStatus)
        .select(`
          id,
          request_reference,
          organization_id,
          requester_email,
          requested_scope,
          status,
          admin_notes,
          verified_by,
          verified_at,
          processed_by,
          processed_at,
          updated_at
        `)
        .maybeSingle();

    if (updateError) {
      throw updateError;
    }

    if (!updated) {
      return NextResponse.json(
        {
          success: false,
          error:
            "The request changed concurrently. Reload it and try again.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message:
          "Deletion request status updated. No customer data has been deleted.",
        request: updated,
      },
      {
        headers: {
          "Cache-Control": "no-store, private",
        },
      },
    );
  } catch (error: unknown) {
    console.error("[Google Ads Deletion Admin PATCH]", error);

    return getErrorResponse(
      error,
      "Unable to update Google Ads deletion request.",
    );
  }
}
