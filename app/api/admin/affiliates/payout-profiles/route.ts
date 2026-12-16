import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { decryptPayoutDetails } from "@/lib/affiliate-payout-encryption";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type PayoutDetails = {
  accountHolderName?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  paypalEmail?: string;
};

function handleError(error: unknown) {
  console.error("Admin Affiliate Payout Profile Error:", error);

  return NextResponse.json(
    { success: false, error: "Unable to process payout profile request" },
    { status: 500 },
  );
}

export async function GET() {
  try {
    await requireAdmin();

    const { data: profiles, error: profilesError } = await supabaseAdmin
      .from("affiliate_payout_profiles")
      .select(
        "affiliate_id, payout_method, encrypted_details, masked_identifier, status, submitted_at, reviewed_at, reviewed_by, review_notes",
      )
      .order("submitted_at", { ascending: false });

    if (profilesError) throw profilesError;

    const affiliateIds = (profiles ?? []).map(
      (profile) => profile.affiliate_id,
    );

    if (affiliateIds.length === 0) {
      return NextResponse.json({ success: true, profiles: [] });
    }

    const { data: affiliates, error: affiliatesError } = await supabaseAdmin
      .from("affiliates")
      .select("id, display_name, email, country, status")
      .in("id", affiliateIds);

    if (affiliatesError) throw affiliatesError;

    const affiliateMap = new Map(
      (affiliates ?? []).map((affiliate) => [affiliate.id, affiliate]),
    );

    const result = (profiles ?? []).map((profile) => ({
      affiliateId: profile.affiliate_id,
      affiliate: affiliateMap.get(profile.affiliate_id) ?? null,
      payoutMethod: profile.payout_method,
      maskedIdentifier: profile.masked_identifier,
      status: profile.status,
      submittedAt: profile.submitted_at,
      reviewedAt: profile.reviewed_at,
      reviewNotes: profile.review_notes,
      details: decryptPayoutDetails<PayoutDetails>(
        profile.encrypted_details,
      ),
    }));

    return NextResponse.json({ success: true, profiles: result });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const { user } = await requireAdmin();
    const body = await request.json();

    const affiliateId = String(body.affiliateId || "").trim();
    const status = String(body.status || "").trim();
    const reviewNotes =
      typeof body.reviewNotes === "string"
        ? body.reviewNotes.trim()
        : "";

    if (!UUID_REGEX.test(affiliateId)) {
      return NextResponse.json(
        { success: false, error: "Invalid affiliate ID" },
        { status: 400 },
      );
    }

    if (status !== "verified" && status !== "rejected") {
      return NextResponse.json(
        { success: false, error: "Invalid payout profile status" },
        { status: 400 },
      );
    }

    if (reviewNotes.length > 1000) {
      return NextResponse.json(
        { success: false, error: "Review notes cannot exceed 1000 characters" },
        { status: 400 },
      );
    }

    const { data: existingProfile, error: profileError } =
      await supabaseAdmin
        .from("affiliate_payout_profiles")
        .select("affiliate_id, status")
        .eq("affiliate_id", affiliateId)
        .maybeSingle();

    if (profileError) throw profileError;

    if (!existingProfile) {
      return NextResponse.json(
        { success: false, error: "Payout profile not found" },
        { status: 404 },
      );
    }

    if (existingProfile.status !== "pending") {
      return NextResponse.json(
        {
          success: false,
          error: "Only pending payout profiles can be reviewed",
        },
        { status: 409 },
      );
    }

    const { error: updateError } = await supabaseAdmin
      .from("affiliate_payout_profiles")
      .update({
        status,
        reviewed_at: new Date().toISOString(),
        reviewed_by: user.id,
        review_notes: reviewNotes || null,
        updated_at: new Date().toISOString(),
      })
      .eq("affiliate_id", affiliateId)
      .eq("status", "pending");

    if (updateError) throw updateError;

    return NextResponse.json({
      success: true,
      message:
        status === "verified"
          ? "Payout profile verified successfully"
          : "Payout profile rejected",
      status,
    });
  } catch (error) {
    return handleError(error);
  }
}