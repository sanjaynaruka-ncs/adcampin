
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

async function handleExpiryCheck(req: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const authorization = req.headers.get("authorization");

    if (!cronSecret || authorization !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    const now = new Date().toISOString();

    const { data: expiredUsers, error } = await supabaseAdmin
      .from("profiles")
      .update({
        subscription_status: "expired",
        ai_credits: 0,
        next_credit_at: null,
      })
      .eq("subscription_status", "active")
      .in("plan", ["starter", "growth", "pro", "trial"])
      .not("plan_expires_at", "is", null)
      .lt("plan_expires_at", now)
      .select("id");

    if (error) {
      console.error("Subscription expiry update failed:", error);

      return NextResponse.json(
        { success: false, message: "Expiry update failed" },
        { status: 500 },
      );
    }

    const expiredCount = expiredUsers?.length || 0;

    console.log(`Expired subscriptions processed: ${expiredCount}`);

    return NextResponse.json({
      success: true,
      expired_count: expiredCount,
    });
  } catch (error) {
    console.error("Expiry check error:", error);

    return NextResponse.json(
      { success: false, message: "Expiry check failed" },
      { status: 500 },
    );
  }
}

export async function GET(req: Request) {
  return handleExpiryCheck(req);
}

export async function POST(req: Request) {
  return handleExpiryCheck(req);
}
