
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase-admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  let actorId: string | null = null;
  let requestId: string | null = null;

  try {
    const { user } = await requireAdmin();
    actorId = user.id;

    let body: { requestId?: unknown };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid request body." },
        { status: 400 },
      );
    }

    if (
      typeof body.requestId !== "string" ||
      !UUID_PATTERN.test(body.requestId)
    ) {
      return NextResponse.json(
        { success: false, error: "A valid deletion request ID is required." },
        { status: 400 },
      );
    }

    requestId = body.requestId;

    const { data: existing, error: lookupError } = await supabaseAdmin
      .from("google_ads_data_deletion_requests")
      .select("id, status")
      .eq("id", requestId)
      .maybeSingle();

    if (lookupError) throw lookupError;

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Deletion request not found." },
        { status: 404 },
      );
    }

    if (existing.status !== "processing") {
      return NextResponse.json(
        {
          success: false,
          error: "Only verified requests in processing status can be processed.",
        },
        { status: 409 },
      );
    }

    const { data, error } = await supabaseAdmin.rpc(
      "process_google_ads_data_deletion_request",
      {
        p_request_id: requestId,
        p_actor: actorId,
      },
    );

    if (error) {
      console.error("[Google Ads deletion processor RPC]", error);

      const { error: auditError } = await supabaseAdmin
        .from("google_ads_data_deletion_request_events")
        .insert({
          request_id: requestId,
          event_type: "processing_failed",
          from_status: "processing",
          to_status: "processing",
          actor_user_id: actorId,
          event_notes: "Processing failed. See server logs.",
        });

      if (auditError) {
        console.error("[Google Ads deletion failure audit]", auditError);
      }

      return NextResponse.json(
        {
          success: false,
          error: "Deletion processing failed. No completion was recorded.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { success: true, result: data },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error: unknown) {
    console.error("[Google Ads deletion process POST]", error);

    const message = error instanceof Error ? error.message : "";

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
      { success: false, error: "Unable to process deletion request." },
      { status: 500 },
    );
  }
}
