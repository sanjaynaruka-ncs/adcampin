import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

type ProfileRow = {
  plan: string | null;
};

type PaymentRow = {
  amount: number | string | null;
};

type ExpenseRow = {
  amount: number | string | null;
};

type AiUsageRow = {
  metadata: Record<string, unknown> | null;
  estimated_cost_usd: number | string | null;
  request_count: number | string | null;
};

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const [
      usersResult,
      paymentsResult,
      profilesResult,
      expensesResult,
      aiUsageResult,
      alertsResult,
    ] = await Promise.all([
      supabase.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      }),

      supabase
        .from("payments")
        .select(
          "id, user_email, plan, billing, amount, razorpay_payment_id, razorpay_order_id, created_at",
        )
        .order("created_at", { ascending: false }),

      supabase
        .from("profiles")
        .select(
          "id, plan, ai_credits, plan_expires_at, created_at",
        ),

      supabase
        .from("admin_service_expenses")
        .select("*")
        .order("next_due_date", { ascending: false }),

      supabase
        .from("ai_usage_logs")
        .select("*")
        .order("created_at", { ascending: false }),

      supabase
        .from("admin_alerts")
        .select("*")
        .neq("status", "resolved")
        .order("created_at", { ascending: false }),
    ]);

    if (usersResult.error) {
      throw usersResult.error;
    }

    if (paymentsResult.error) {
      throw paymentsResult.error;
    }

    if (profilesResult.error) {
      throw profilesResult.error;
    }

    if (expensesResult.error) {
      throw expensesResult.error;
    }

    if (aiUsageResult.error) {
      throw aiUsageResult.error;
    }

    if (alertsResult.error) {
      throw alertsResult.error;
    }

    const users = usersResult.data?.users ?? [];
    const payments = (paymentsResult.data ?? []) as PaymentRow[];
    const profiles = (profilesResult.data ?? []) as ProfileRow[];
    const expenses = (expensesResult.data ?? []) as ExpenseRow[];
    const aiUsage = (aiUsageResult.data ?? []) as AiUsageRow[];
    const alerts = alertsResult.data ?? [];

    const totalUsers = users.length;

    const planCounts = profiles.reduce(
      (acc: Record<string, number>, profile) => {
        const plan = String(profile.plan || "free").toLowerCase();

        acc[plan] = (acc[plan] || 0) + 1;

        return acc;
      },
      {},
    );

    const totalRevenue = payments.reduce(
      (sum: number, payment) =>
        sum + Number(payment.amount || 0),
      0,
    );

    const totalExpenses = expenses.reduce(
      (sum: number, expense) =>
        sum + Number(expense.amount || 0),
      0,
    );

    const pricedAiUsage = aiUsage.filter(
      (usage) =>
        usage.metadata?.cost_pricing_status === "priced",
    );

    const unpricedAiUsage = aiUsage.filter(
      (usage) =>
        usage.metadata?.cost_pricing_status !== "priced",
    );

    const pricedAiCost = pricedAiUsage.reduce(
      (sum: number, usage) =>
        sum + Number(usage.estimated_cost_usd || 0),
      0,
    );

    const unpricedAiRequests = unpricedAiUsage.reduce(
      (sum: number, usage) =>
        sum + Number(usage.request_count || 0),
      0,
    );

    const totalAiCost =
      unpricedAiRequests === 0 ? pricedAiCost : null;

    const successfulPayments = payments.length;

    return NextResponse.json({
      success: true,

      overview: {
        totalUsers,
        totalRevenue,
        totalExpenses,
        netRevenue: totalRevenue - totalExpenses,
        totalAiCost,
        unpricedAiRequests,
        successfulPayments,

        plans: {
          free: planCounts.free || 0,
          trial: planCounts.trial || 0,
          growth: planCounts.growth || 0,
          pro: planCounts.pro || 0,
          custom: planCounts.custom || 0,
        },

        unresolvedAlerts: alerts.length,
      },

      users,
      profiles,
      payments,
      expenses,
      aiUsage,
      alerts,
    });
  } catch (error: unknown) {
    console.error("Admin Overview Error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "Unauthorized";

    if (message === "Unauthorized") {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (message === "Forbidden") {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 },
      );
    }

    return NextResponse.json(
      {
        error: message,
      },
      {
        status: 500,
      },
    );
  }
}