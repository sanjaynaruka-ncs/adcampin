import Razorpay from "razorpay";
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import {
  getPlanName,
  getPlanPrice,
  isCustomPlan,
  isOneTimePlan,
  type BillingCycle,
  type PlanKey,
} from "@/lib/pricing";


function normalizePlan(value: unknown): PlanKey | null {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();

  // Trial is no longer available for new purchases.
  if (
    normalized === "trial" ||
    normalized === "trial plan"
  ) {
    return null;
  }

  if (normalized === "starter") {
    return "starter";
  }

  if (normalized === "growth") {
    return "growth";
  }

  if (
    normalized === "pro" ||
    normalized === "professional"
  ) {
    return "pro";
  }

  if (
    normalized === "custom" ||
    normalized === "enterprise"
  ) {
    return "custom";
  }

  return null;
}

export async function POST(req: Request) {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user?.id || !user.email) {
      return NextResponse.json(
        { error: "Please login before creating a payment order." },
        { status: 401 },
      );
    }

    const body = await req.json();

    const email = user.email.trim();
    const user_id = user.id;
    const plan = normalizePlan(body.plan);

    if (!plan) {
      return NextResponse.json(
        {
          error: "Invalid AdCampin plan.",
        },
        { status: 400 },
      );
    }

    if (isCustomPlan(plan)) {
      return NextResponse.json(
        {
          error:
            "Custom plans do not use Razorpay checkout. Please contact Sales.",
        },
        { status: 400 },
      );
    }

    const requestedBilling = String(
      body.billing || "monthly",
    ).trim().toLowerCase();

    const billing: BillingCycle =
      isOneTimePlan(plan)
        ? "monthly"
        : requestedBilling === "yearly"
          ? "yearly"
          : "monthly";

    const baseAmount = getPlanPrice(plan, billing);

    if (
      baseAmount === null ||
      !Number.isFinite(baseAmount) ||
      baseAmount <= 0
    ) {
      return NextResponse.json(
        {
          error: "Unable to determine the plan price.",
        },
        { status: 400 },
      );
    }


    const country = String(body.country || "India").trim();
    const isIndia = country.toLowerCase() === "india";

    const businessName = String(body.business_name || "").trim();
    const gstin = String(body.gstin || "").trim().toUpperCase();

    // GSTIN's first two digits identify the customer's state.
    const placeOfSupplyStateCode = /^\d{2}/.test(gstin)
      ? gstin.slice(0, 2)
      : "";

    const sacCode = "997331";

    const gst = isIndia
      ? Math.round(baseAmount * 0.18)
      : 0;

    const totalAmount = baseAmount + gst;

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });

    const order = await razorpay.orders.create({
      amount: totalAmount * 100,
      currency: "INR",
      receipt: `adcampin_${Date.now()}`,
      notes: {
        email,
        user_id,
        plan,
        plan_name: getPlanName(plan),
        billing,
        country,
        business_name: businessName,
        gstin,
        sac_code: sacCode,
        place_of_supply_state_code: placeOfSupplyStateCode,
        base_amount: String(baseAmount),
        gst: String(gst),
        total_amount: String(totalAmount),
      },
    });


    return NextResponse.json({
      ...order,
      plan,
      plan_name: getPlanName(plan),
      billing,
      baseAmount,
      gst,
      totalAmount,
    });
  } catch (error: unknown) {
    console.error(
      "Razorpay Order Error:",
      error,
    );

    const errorMessage =
      error instanceof Error
        ? error.message
        : "Order creation failed";

    return NextResponse.json(
      {
        error: errorMessage,
      },
      { status: 500 },
    );
  }
}
