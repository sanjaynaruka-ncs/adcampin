
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type AffiliatePayoutResult = {
  result: string;
  payout_id: string | null;
  amount_paise: number | null;
  recovery_offset_paise: number | null;
};

function handleError(error: unknown) {
  console.error("Admin Affiliate Payout Error:", error);

  const message =
    error instanceof Error
      ? error.message
      : "Internal server error";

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
    { success: false, error: message },
    { status: 500 },
  );
}

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const [
      affiliatesResult,
      commissionsResult,
      payoutsResult,
      ledgerResult,
    ] = await Promise.all([
      supabase
        .from("affiliates")
        .select(
          "id, affiliate_code, status, display_name, email, country, applied_at, reviewed_at, created_at",
        )
        .order("created_at", { ascending: false }),

      supabase
        .from("affiliate_commissions")
        .select(
          "id, affiliate_id, referral_id, referred_user_id, razorpay_payment_id, plan, billing, base_amount_paise, commission_amount_paise, commission_rate_bps, currency, status, hold_until, created_at",
        )
        .order("created_at", { ascending: false }),

      supabase
        .from("affiliate_payouts")
        .select(
          "id, affiliate_id, amount_paise, ledger_currency, payout_currency, exchange_rate, payout_fee, payout_amount, status, payment_reference, notes, created_by, paid_at, created_at",
        )
        .order("created_at", { ascending: false }),

      supabase
        .from("affiliate_balance_ledger")
        .select(
          "id, affiliate_id, entry_type, amount_paise, reference_id, chargeback_event_id, payout_id, reason, created_at",
        )
        .order("created_at", { ascending: false }),
    ]);

    const errors = [
      affiliatesResult.error,
      commissionsResult.error,
      payoutsResult.error,
      ledgerResult.error,
    ].filter(Boolean);

    if (errors.length > 0) {
      throw errors[0];
    }

    return NextResponse.json({
      success: true,
      affiliates: affiliatesResult.data ?? [],
      commissions: commissionsResult.data ?? [],
      payouts: payoutsResult.data ?? [],
      balanceLedger: ledgerResult.data ?? [],
    });
  } catch (error: unknown) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { user, supabase } = await requireAdmin();

    const body = await request.json();

    const affiliateId = String(body.affiliateId || "").trim();
    const paymentReference = String(
      body.paymentReference || "",
    ).trim();

    const payoutCurrency = String(
      body.payoutCurrency || "INR",
    ).trim().toUpperCase();

    const exchangeRate = Number(body.exchangeRate ?? 1);
    const payoutFee = Number(body.payoutFee ?? 0);

    const notes =
      typeof body.notes === "string"
        ? body.notes.trim()
        : null;

    if (!UUID_REGEX.test(affiliateId)) {
      return NextResponse.json(
        { success: false, error: "Invalid affiliate ID" },
        { status: 400 },
      );
    }

    if (
      !paymentReference ||
      paymentReference.length > 255
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid payment reference" },
        { status: 400 },
      );
    }

    if (!/^[A-Z]{3}$/.test(payoutCurrency)) {
      return NextResponse.json(
        { success: false, error: "Invalid payout currency" },
        { status: 400 },
      );
    }

    if (
      !Number.isFinite(exchangeRate) ||
      exchangeRate <= 0 ||
      !Number.isFinite(payoutFee) ||
      payoutFee < 0
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid exchange rate or payout fee" },
        { status: 400 },
      );
    }

    if (notes && notes.length > 2000) {
      return NextResponse.json(
        { success: false, error: "Notes cannot exceed 2000 characters" },
        { status: 400 },
      );
    }

    const { data, error } = await supabase.rpc(
      "record_affiliate_payout",
      {
        p_affiliate_id: affiliateId,
        p_created_by: user.id,
        p_payment_reference: paymentReference,
        p_payout_currency: payoutCurrency,
        p_exchange_rate: exchangeRate,
        p_payout_fee: payoutFee,
        p_notes: notes,
      },
    );

    if (error) {
      throw error;
    }

    const payoutResult = (data as AffiliatePayoutResult[] | null)?.[0];

    if (!payoutResult) {
      throw new Error("Payout processor returned no result");
    }

    if (payoutResult.result === "affiliate_not_found") {
      return NextResponse.json(
        { success: false, error: "Affiliate not found" },
        { status: 404 },
      );
    }

    if (
      payoutResult.result === "below_minimum" ||
      payoutResult.result === "no_eligible_commissions"
    ) {
      return NextResponse.json(
        {
          success: false,
          result: payoutResult.result,
          amountPaise: payoutResult.amount_paise,
          recoveryOffsetPaise:
            payoutResult.recovery_offset_paise,
          error:
            payoutResult.result === "below_minimum"
              ? "Net payout is below the ₹1,000 minimum"
              : "No eligible commissions are available",
        },
        { status: 409 },
      );
    }

    const alreadyRecorded =
      payoutResult.result === "already_recorded";

    return NextResponse.json(
      {
        success: true,
        result: payoutResult.result,
        payoutId: payoutResult.payout_id,
        amountPaise: payoutResult.amount_paise,
        recoveryOffsetPaise:
          payoutResult.recovery_offset_paise,
      },
      { status: alreadyRecorded ? 200 : 201 },
    );
  } catch (error: unknown) {
    return handleError(error);
  }
}
