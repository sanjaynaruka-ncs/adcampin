import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type DbNumeric = number | string | null;

type AffiliateLedgerEntry = {
  entry_type: string;
  amount_paise: DbNumeric;
  reference_id: string | null;
  reason: string | null;
  created_at: string;
};

type AffiliateReferralRow = {
  id: string;
  referred_user_id: string;
  referred_at: string;
  first_payment_at: string | null;
  commission_eligible_until: string | null;
};

type AffiliateCommissionRow = {
  id: string;
  referral_id: string;
  referred_user_id: string;
  razorpay_payment_id: string;
  plan: string;
  billing: string;
  base_amount_paise: DbNumeric;
  commission_rate_bps: DbNumeric;
  commission_amount_paise: DbNumeric;
  currency: string;
  status: string;
  hold_until: string;
  created_at: string;
};

type AffiliatePayoutRow = {
  id: string;
  amount_paise: DbNumeric;
  ledger_currency: string;
  payout_currency: string;
  exchange_rate: DbNumeric;
  payout_fee: DbNumeric;
  payout_amount: DbNumeric;
  status: string;
  payment_reference: string | null;
  notes: string | null;
  paid_at: string | null;
  created_at: string;
};

type AffiliatePayoutItemRow = {
  commission_id: string;
  payout_id: string;
  amount_paise: DbNumeric;
};

type AffiliateProfileRow = {
  id: string;
  plan: string | null;
  plan_expires_at: string | null;
};

type AffiliateAdjustmentRow = {
  commission_id: string;
  amount_paise: DbNumeric;
  adjustment_type: string;
};

function calculateRecoveryBalance(entries: AffiliateLedgerEntry[]) {
  return entries.reduce((balance, entry) => {
    const amount = Number(entry.amount_paise || 0);

    if (
      entry.entry_type === "chargeback_recovery" ||
      entry.entry_type === "manual_debit"
    ) {
      return balance + amount;
    }

    if (
      entry.entry_type === "payout_offset" ||
      entry.entry_type === "manual_credit"
    ) {
      return balance - amount;
    }

    return balance;
  }, 0);
}

function handleError(error: unknown) {
  console.error("Admin Affiliate Performance Error:", error);

  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
        ? error.message
        : "Internal server error";

  if (message === "Unauthorized") {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  if (message === "Forbidden" || message === "IP address not allowed") {
    return NextResponse.json(
      { success: false, error: "Forbidden" },
      { status: 403 },
    );
  }

  return NextResponse.json(
    { success: false, error: message },
    { status: 500 },
  );
}

export async function GET(request: Request) {
  try {
    const { supabase } = await requireAdmin();

    const affiliateId = new URL(request.url).searchParams
      .get("affiliateId")
      ?.trim();

    if (!affiliateId || !UUID_REGEX.test(affiliateId)) {
      return NextResponse.json(
        { success: false, error: "Invalid affiliate ID" },
        { status: 400 },
      );
    }

    const { data: affiliate, error: affiliateError } = await supabase
      .from("affiliates")
      .select(
        "id, affiliate_code, status, display_name, email, country",
      )
      .eq("id", affiliateId)
      .maybeSingle();

    if (affiliateError) throw affiliateError;

    if (!affiliate) {
      return NextResponse.json(
        { success: false, error: "Affiliate not found" },
        { status: 404 },
      );
    }

    const [
      clicksCountResult,
      recentClicksResult,
      referralsResult,
      commissionsResult,
      payoutsResult,
      payoutItemsResult,
      ledgerResult,
    ] = await Promise.all([
      supabase
        .from("affiliate_clicks")
        .select("id", { count: "exact", head: true })
        .eq("affiliate_id", affiliateId),

      supabase
        .from("affiliate_clicks")
        .select("id, clicked_at, landing_path")
        .eq("affiliate_id", affiliateId)
        .order("clicked_at", { ascending: false })
        .limit(25),

      supabase
        .from("affiliate_referrals")
        .select(
          "id, referred_user_id, referred_at, first_payment_at, commission_eligible_until",
        )
        .eq("affiliate_id", affiliateId)
        .order("referred_at", { ascending: false }),

      supabase
        .from("affiliate_commissions")
        .select(
          "id, referral_id, referred_user_id, razorpay_payment_id, plan, billing, base_amount_paise, commission_rate_bps, commission_amount_paise, currency, status, hold_until, created_at",
        )
        .eq("affiliate_id", affiliateId)
        .order("created_at", { ascending: false }),

      supabase
        .from("affiliate_payouts")
        .select(
          "id, amount_paise, ledger_currency, payout_currency, exchange_rate, payout_fee, payout_amount, status, payment_reference, notes, paid_at, created_at",
        )
        .eq("affiliate_id", affiliateId)
        .order("created_at", { ascending: false }),

      supabase
        .from("affiliate_payout_items")
        .select("commission_id, payout_id, amount_paise")
        .eq("affiliate_id", affiliateId),

      supabase
        .from("affiliate_balance_ledger")
        .select(
          "entry_type, amount_paise, reference_id, reason, created_at",
        )
        .eq("affiliate_id", affiliateId)
        .order("created_at", { ascending: false }),
    ]);

    const queryErrors = [
      clicksCountResult.error,
      recentClicksResult.error,
      referralsResult.error,
      commissionsResult.error,
      payoutsResult.error,
      payoutItemsResult.error,
      ledgerResult.error,
    ].filter(Boolean);

    if (queryErrors.length > 0) throw queryErrors[0];

    const referrals: AffiliateReferralRow[] = referralsResult.data ?? [];
    const commissions: AffiliateCommissionRow[] = commissionsResult.data ?? [];
    const payouts: AffiliatePayoutRow[] = payoutsResult.data ?? [];
    const payoutItems: AffiliatePayoutItemRow[] = payoutItemsResult.data ?? [];
    const ledger: AffiliateLedgerEntry[] = ledgerResult.data ?? [];

    const referredUserIds = [
      ...new Set(
        referrals.map((referral) => referral.referred_user_id),
      ),
    ];

    let profiles: AffiliateProfileRow[] = [];

    if (referredUserIds.length > 0) {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, plan, plan_expires_at")
        .in("id", referredUserIds);

      if (error) throw error;

      profiles = data ?? [];
    }

    const profileMap = new Map(
      profiles.map((profile) => [profile.id, profile]),
    );

    const commissionIds = commissions.map(
      (commission) => commission.id,
    );

    let adjustments: AffiliateAdjustmentRow[] = [];

    if (commissionIds.length > 0) {
      const { data, error } = await supabase
        .from("affiliate_commission_adjustments")
        .select("commission_id, amount_paise, adjustment_type")
        .in("commission_id", commissionIds);

      if (error) throw error;

      adjustments = data ?? [];
    }

    const adjustmentTotals = adjustments.reduce(
      (acc: Record<string, number>, adjustment: AffiliateAdjustmentRow) => {
        acc[adjustment.commission_id] =
          (acc[adjustment.commission_id] || 0) +
          Number(adjustment.amount_paise || 0);

        return acc;
      },
      {},
    );

    const paidPayoutIds = new Set(
      payouts
        .filter((payout) => payout.status === "paid")
        .map((payout) => payout.id),
    );

    const paidPayoutItems = payoutItems.filter(
      (item) => paidPayoutIds.has(item.payout_id),
    );

    const paidCommissionIds = new Set(
      paidPayoutItems.map((item) => item.commission_id),
    );

    const paidCommissionTotal = paidPayoutItems.reduce(
      (sum: number, item: AffiliatePayoutItemRow) =>
        sum + Number(item.amount_paise || 0),
      0,
    );

    const now = Date.now();

    let totalCommissionPaise = 0;
    let totalReversedPaise = 0;
    let onHoldPaise = 0;
    let availablePaise = 0;
    let paidCommissionPaise = 0;

    const commissionDetails = commissions.map((commission) => {
      const originalAmount = Number(
        commission.commission_amount_paise || 0,
      );

      const reversedAmount =
        adjustmentTotals[commission.id] || 0;

      const remainingAmount = Math.max(
        originalAmount - reversedAmount,
        0,
      );

      const isPaid = paidCommissionIds.has(commission.id);
      const isAssignedToPayout = payoutItems.some(
        (item) => item.commission_id === commission.id,
      );

      totalCommissionPaise += originalAmount;
      totalReversedPaise += reversedAmount;

      if (isPaid) {
        paidCommissionPaise += remainingAmount;
      } else if (!isAssignedToPayout && remainingAmount > 0) {
        if (new Date(commission.hold_until).getTime() <= now) {
          availablePaise += remainingAmount;
        } else {
          onHoldPaise += remainingAmount;
        }
      }

      return {
        ...commission,
        originalAmountPaise: originalAmount,
        reversedAmountPaise: reversedAmount,
        remainingAmountPaise: remainingAmount,
        paid: isPaid,
        assignedToPayout: isAssignedToPayout,
      };
    });

    const referralDetails = referrals.map((referral) => {
      const profile =
        profileMap.get(referral.referred_user_id) || null;

      const referralCommissions = commissionDetails.filter(
        (commission) =>
          commission.referral_id === referral.id,
      );

      return {
        id: referral.id,
        userId: referral.referred_user_id,
        referredAt: referral.referred_at,
        firstPaymentAt: referral.first_payment_at,
        commissionEligibleUntil:
          referral.commission_eligible_until,
        hasPaid: referral.first_payment_at !== null,
        currentPlan: profile?.plan || "Unknown",
        planExpiresAt: profile?.plan_expires_at || null,
        commissions: referralCommissions,
      };
    });

    const recoveryBalance = Math.max(
      calculateRecoveryBalance(ledger),
      0,
    );

    const netEligiblePaise = Math.max(
      availablePaise - recoveryBalance,
      0,
    );

    const paidPayouts = payouts.filter(
      (payout) => payout.status === "paid",
    );

    const totalPayoutPaise = paidPayouts.reduce(
      (sum: number, payout: AffiliatePayoutRow) =>
        sum + Number(payout.amount_paise || 0),
      0,
    );

    return NextResponse.json({
      success: true,
      affiliate,

      summary: {
        totalClicks: clicksCountResult.count || 0,
        totalReferrals: referrals.length,
        payingReferrals: referrals.filter(
          (referral) => referral.first_payment_at !== null,
        ).length,

        totalCommissionPaise,
        totalReversedPaise,
        onHoldPaise,
        availablePaise,
        paidCommissionPaise,
        paidCommissionItemsPaise: paidCommissionTotal,
        outstandingRecoveryPaise: recoveryBalance,
        netEligiblePaise,
        payoutMinimumPaise: 100000,
        totalPayoutPaise,
      },

      recentClicks: recentClicksResult.data ?? [],
      referrals: referralDetails,
      commissions: commissionDetails,
      payouts,
      balanceLedger: ledger,
    });
  } catch (error: unknown) {
    return handleError(error);
  }
}