
import { NextResponse } from "next/server";

import { getSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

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
  referred_at: string;
  first_payment_at: string | null;
  commission_eligible_until: string | null;
};

type AffiliateCommissionRow = {
  id: string;
  referral_id: string;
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
  paid_at: string | null;
  created_at: string;
};

type AffiliatePayoutItemRow = {
  commission_id: string;
  payout_id: string;
  amount_paise: DbNumeric;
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

export async function GET() {
  try {
    const authClient = await getSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    const { data: affiliate, error: affiliateError } =
      await supabaseAdmin
        .from("affiliates")
        .select(
          "id, affiliate_code, status, display_name, email, country, applied_at, reviewed_at, rejection_reason",
        )
        .eq("user_id", user.id)
        .maybeSingle();

    if (affiliateError) {
      throw affiliateError;
    }

    if (!affiliate) {
      return NextResponse.json({
        success: true,
        hasApplied: false,
        affiliate: null,
        summary: null,
      });
    }

    if (affiliate.status !== "approved") {
      return NextResponse.json({
        success: true,
        hasApplied: true,
        affiliate,
        summary: null,
        message:
          affiliate.status === "pending"
            ? "Your affiliate application is awaiting review."
            : affiliate.status === "rejected"
              ? "Your affiliate application was not approved."
              : "Your affiliate account is not currently active.",
      });
    }

    const affiliateId = affiliate.id;

const [
  referralsResult,
  commissionsResult,
  payoutsResult,
  payoutItemsResult,
  ledgerResult,
] = await Promise.all([
      supabaseAdmin
        .from("affiliate_referrals")
        .select(
          "id, referred_at, first_payment_at, commission_eligible_until",
        )
        .eq("affiliate_id", affiliateId)
        .order("referred_at", { ascending: false }),

      supabaseAdmin
        .from("affiliate_commissions")
        .select(
          "id, referral_id, plan, billing, base_amount_paise, commission_rate_bps, commission_amount_paise, currency, status, hold_until, created_at",
        )
        .eq("affiliate_id", affiliateId)
        .order("created_at", { ascending: false }),

      supabaseAdmin
        .from("affiliate_payouts")
        .select(
          "id, amount_paise, ledger_currency, payout_currency, exchange_rate, payout_fee, payout_amount, status, payment_reference, paid_at, created_at",
        )
        .eq("affiliate_id", affiliateId)
        .order("created_at", { ascending: false }),

      supabaseAdmin
        .from("affiliate_payout_items")
        .select("commission_id, payout_id, amount_paise")
        .eq("affiliate_id", affiliateId),

      supabaseAdmin
        .from("affiliate_balance_ledger")
        .select("entry_type, amount_paise, reference_id, reason, created_at")
        .eq("affiliate_id", affiliateId)
        .order("created_at", { ascending: false }),
    ]);

    const initialErrors = [
      referralsResult.error,
      commissionsResult.error,
      payoutsResult.error,
      payoutItemsResult.error,
      ledgerResult.error,
    ].filter(Boolean);

    if (initialErrors.length > 0) {
      throw initialErrors[0];
    }

    const commissions: AffiliateCommissionRow[] =
      commissionsResult.data ?? [];
        const commissionIds = commissions.map(
          (commission) => commission.id,
        );

    let adjustments: AffiliateAdjustmentRow[] = [];

    if (commissionIds.length > 0) {
      const { data, error } = await supabaseAdmin
        .from("affiliate_commission_adjustments")
        .select("commission_id, amount_paise, adjustment_type")
        .in("commission_id", commissionIds);

      if (error) {
        throw error;
      }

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

    const payouts: AffiliatePayoutRow[] = payoutsResult.data ?? [];
    const payoutItems: AffiliatePayoutItemRow[] =
      payoutItemsResult.data ?? [];

    const paidPayoutIds = new Set(
      payouts
        .filter((payout) => payout.status === "paid")
        .map((payout) => payout.id),
    );

    const paidCommissionItems = payoutItems.filter(
      (item) => paidPayoutIds.has(item.payout_id),
    );

    const paidCommissionIds = new Set(
      paidCommissionItems.map((item) => item.commission_id),
    );

    const paidCommissionTotal = paidCommissionItems.reduce(
    (sum: number, item: AffiliatePayoutItemRow) =>
      sum + Number(item.amount_paise || 0),
      0,
    );

    const now = Date.now();

    let onHoldTotal = 0;
    let availableTotal = 0;
    let reversedTotal = 0;

    const commissionDetails = commissions.map(
      (commission) => {
        const originalAmount = Number(
          commission.commission_amount_paise || 0,
        );

        const reversedAmount =
          adjustmentTotals[commission.id] || 0;

        const remainingAmount = Math.max(
          originalAmount - reversedAmount,
          0,
        );

        reversedTotal += reversedAmount;

        if (
          !paidCommissionIds.has(commission.id) &&
          remainingAmount > 0
        ) {
          if (
            new Date(commission.hold_until).getTime() <= now
          ) {
            availableTotal += remainingAmount;
          } else {
            onHoldTotal += remainingAmount;
          }
        }

        return {
          id: commission.id,
          referralId: commission.referral_id,
          plan: commission.plan,
          billing: commission.billing,
          baseAmountPaise: commission.base_amount_paise,
          commissionRateBps: commission.commission_rate_bps,
          originalAmountPaise: originalAmount,
          reversedAmountPaise: reversedAmount,
          remainingAmountPaise: remainingAmount,
          currency: commission.currency,
          status: commission.status,
          holdUntil: commission.hold_until,
          createdAt: commission.created_at,
          paid: paidCommissionIds.has(commission.id),
        };
      },
    );

    const recoveryBalance = Math.max(
      calculateRecoveryBalance(ledgerResult.data ?? []),
      0,
    );

const referrals: AffiliateReferralRow[] = referralsResult.data ?? [];

    const payingReferrals = referrals.filter(
      (referral) => referral.first_payment_at !== null,
    ).length;

    const paidPayouts = payouts.filter(
      (payout) => payout.status === "paid",
    );

    const totalPaidPayouts = paidPayouts.reduce(
      (sum: number, payout: AffiliatePayoutRow) =>
        sum + Number(payout.amount_paise || 0),
      0,
    );

    return NextResponse.json({
      success: true,
      hasApplied: true,
      affiliate,
      referralLink: `https://www.adcampin.com/?ref=${affiliate.affiliate_code}`,

      summary: {
        totalReferrals: referrals.length,
        payingReferrals,
        totalCommissionsPaise:
          commissions.reduce(
            (sum: number, commission: AffiliateCommissionRow) =>
              sum + Number(commission.commission_amount_paise || 0),
            0,
          ),
        totalReversedPaise: reversedTotal,
        paidCommissionsPaise: paidCommissionTotal,
        onHoldCommissionsPaise: onHoldTotal,
        availableCommissionsPaise: availableTotal,
        outstandingRecoveryPaise: recoveryBalance,
        totalPayoutsPaise: totalPaidPayouts,
        payoutMinimumPaise: 100000,
      },

      referrals: referrals.map((referral) => ({
        id: referral.id,
        referredAt: referral.referred_at,
        firstPaymentAt: referral.first_payment_at,
        commissionEligibleUntil:
          referral.commission_eligible_until,
        hasPaid: referral.first_payment_at !== null,
      })),

      commissions: commissionDetails,

      payouts: payouts.map((payout) => ({
        id: payout.id,
        amountPaise: payout.amount_paise,
        ledgerCurrency: payout.ledger_currency,
        payoutCurrency: payout.payout_currency,
        exchangeRate: payout.exchange_rate,
        payoutFee: payout.payout_fee,
        payoutAmount: payout.payout_amount,
        status: payout.status,
        paymentReference: payout.payment_reference,
        paidAt: payout.paid_at,
        createdAt: payout.created_at,
      })),

      balanceLedger: ledgerResult.data ?? [],
    });
} catch (error: unknown) {
  console.error("Affiliate Dashboard Error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to load affiliate dashboard",
      },
      { status: 500 },
    );
  }
}
