
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase-admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const { user } = await requireAdmin();

    let body: {
      requestId?: unknown;
      previewId?: unknown;
    };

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
      !UUID_PATTERN.test(body.requestId) ||
      typeof body.previewId !== "string" ||
      !UUID_PATTERN.test(body.previewId)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Valid deletion request and preview IDs are required.",
        },
        { status: 400 },
      );
    }

    const { data, error } = await supabaseAdmin.rpc(
      "confirm_google_ads_data_deletion_request",
      {
        p_request_id: body.requestId,
        p_preview_id: body.previewId,
        p_actor: user.id,
      },
    );

    if (error) {
      console.error(
        "[Google Ads deletion confirmation RPC]",
        error,
      );

      return NextResponse.json(
        {
          success: false,
          error: "Deletion confirmation failed. No completion was recorded.",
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
