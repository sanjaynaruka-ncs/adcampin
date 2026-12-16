
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

const VALID_STATUSES = ["approved", "rejected", "suspended"] as const;

type AffiliateStatus = (typeof VALID_STATUSES)[number];

type AffiliateRow = {
  id: string;
  status: string;
  [key: string]: unknown;
};

type AffiliateReferralRow = {
  affiliate_id: string;
};

type AffiliateWithReferralCount = AffiliateRow & {
  referral_count: number;
};

function getErrorMessage(error: unknown, fallback = "Unauthorized") {
  return error instanceof Error ? error.message : fallback;
}

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const { data: affiliates, error } = await supabase
      .from("affiliates")
      .select("*")
      .order("applied_at", { ascending: false });

    if (error) {
      throw error;
    }

    const affiliateRows = (affiliates ?? []) as AffiliateRow[];

    const affiliateIds = affiliateRows.map(
      (affiliate) => affiliate.id,
    );

    let referralCounts: Record<string, number> = {};

    if (affiliateIds.length > 0) {
      const { data: referrals, error: referralsError } =
        await supabase
          .from("affiliate_referrals")
          .select("affiliate_id")
          .in("affiliate_id", affiliateIds);

      if (referralsError) {
        throw referralsError;
      }

      const referralRows = (referrals ?? []) as AffiliateReferralRow[];

      referralCounts = referralRows.reduce(
        (acc: Record<string, number>, referral) => {
          acc[referral.affiliate_id] =
            (acc[referral.affiliate_id] || 0) + 1;
          return acc;
        },
        {},
      );
    }

    const result: AffiliateWithReferralCount[] = affiliateRows.map(
      (affiliate) => ({
        ...affiliate,
        referral_count: referralCounts[affiliate.id] || 0,
      }),
    );

    return NextResponse.json({
      success: true,
      affiliates: result,
      summary: {
        total: result.length,
        pending: result.filter(
          (item) => item.status === "pending",
        ).length,
        approved: result.filter(
          (item) => item.status === "approved",
        ).length,
        rejected: result.filter(
          (item) => item.status === "rejected",
        ).length,
        suspended: result.filter(
          (item) => item.status === "suspended",
        ).length,
      },
    });
  } catch (error: unknown) {
    console.error("Admin Affiliates GET Error:", error);

    const message = getErrorMessage(error);

    if (message === "Unauthorized") {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (
      message === "Forbidden" ||
      message === "IP address not allowed"
    ) {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 },
      );
    }

    return NextResponse.json(
      { error: message },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const { user, supabase } = await requireAdmin();

    const body = await request.json();

    const affiliateId = String(body.affiliateId || "").trim();
    const status = String(body.status || "").trim() as AffiliateStatus;

    const rejectionReason =
      typeof body.rejectionReason === "string"
        ? body.rejectionReason.trim()
        : "";

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        affiliateId,
      )
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid affiliate ID" },
        { status: 400 },
      );
    }

    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { success: false, error: "Invalid affiliate status" },
        { status: 400 },
      );
    }

    if (status === "rejected" && !rejectionReason) {
      return NextResponse.json(
        {
          success: false,
          error: "A rejection reason is required",
        },
        { status: 400 },
      );
    }

    if (rejectionReason.length > 1000) {
      return NextResponse.json(
        { success: false, error: "Rejection reason is too long" },
        { status: 400 },
      );
    }

    const { data: updatedAffiliate, error: updateError } = await supabase.rpc(
      "admin_update_affiliate_status",
      {
        p_affiliate_id: affiliateId,
        p_status: status,
        p_actor_user_id: user.id,
        p_rejection_reason: status === "rejected" ? rejectionReason : null,
      },
    );

    if (updateError) {
      const errorMessage = updateError.message || "";

      if (errorMessage.includes("affiliate_not_found")) {
        return NextResponse.json(
          { success: false, error: "Affiliate not found" },
          { status: 404 },
        );
      }

      if (
        errorMessage.includes("invalid_affiliate_status_transition")
      ) {
        return NextResponse.json(
          {
            success: false,
            error: "Affiliate status cannot be changed in this way",
          },
          { status: 409 },
        );
      }

      if (errorMessage.includes("rejection_reason_required")) {
        return NextResponse.json(
          {
            success: false,
            error: "A rejection reason is required",
          },
          { status: 400 },
        );
      }

      if (errorMessage.includes("rejection_reason_too_long")) {
        return NextResponse.json(
          {
            success: false,
            error: "Rejection reason is too long",
          },
          { status: 400 },
        );
      }

      if (errorMessage.includes("invalid_affiliate_status")) {
        return NextResponse.json(
          {
            success: false,
            error: "Invalid affiliate status",
          },
          { status: 400 },
        );
      }

      throw updateError;
    }

    if (!updatedAffiliate) {
      throw new Error("Affiliate status update returned no result");
    }

    return NextResponse.json({
      success: true,
      message: `Affiliate ${status} successfully`,
      affiliate: updatedAffiliate,
    });
  } catch (error: unknown) {
    console.error("Admin Affiliates PATCH Error:", error);

    const message = getErrorMessage(error);

    if (message === "Unauthorized") {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (
      message === "Forbidden" ||
      message === "IP address not allowed"
    ) {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 },
      );
    }

    return NextResponse.json(
      { error: message },
      { status: 500 },
    );
  }
}
