import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

type AdminPaymentRow = Record<string, unknown> & {
  amount: number | string | null;
  plan: string | null;
  created_at: string;
};

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const { data: payments, error } = await supabase
      .from("payments")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    const paymentRows = (payments ?? []) as AdminPaymentRow[];

    const totalRevenue = paymentRows.reduce(
      (sum: number, payment) =>
        sum + Number(payment.amount || 0),
      0,
    );

    const planRevenue = paymentRows.reduce(
      (acc: Record<string, number>, payment) => {
        const plan = String(payment.plan || "unknown").toLowerCase();

        acc[plan] =
          (acc[plan] || 0) + Number(payment.amount || 0);

        return acc;
      },
      {},
    );

    const monthlyRevenue = paymentRows
      .filter((payment) => {
        const date = new Date(payment.created_at);
        const now = new Date();

        return (
          date.getMonth() === now.getMonth() &&
          date.getFullYear() === now.getFullYear()
        );
      })
      .reduce(
        (sum: number, payment) =>
          sum + Number(payment.amount || 0),
        0,
      );

    return NextResponse.json({
      success: true,
      payments: paymentRows,
      summary: {
        totalPayments: paymentRows.length,
        totalRevenue,
        monthlyRevenue,
        planRevenue,
      },
    });
  } catch (error: unknown) {
    console.error("Admin Payments Error:", error);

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
      { error: message },
      { status: 500 },
    );
  }
}