
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

type AdminPaymentRow = {
  id: string;
  invoice_number?: string | null;
  user_email?: string | null;
  plan?: string | null;
  billing?: string | null;
  amount?: number | string | null;
  razorpay_payment_id?: string | null;
  razorpay_order_id?: string | null;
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

    const invoices = paymentRows.map((payment) => ({
      id: payment.id,
      invoice_number: payment.invoice_number ?? null,
      user_email: payment.user_email ?? null,
      plan: payment.plan ?? null,
      billing: payment.billing ?? null,
      amount: Number(payment.amount || 0),
      razorpay_payment_id:
        payment.razorpay_payment_id ?? null,
      razorpay_order_id:
        payment.razorpay_order_id ?? null,
      created_at: payment.created_at,
    }));

    return NextResponse.json({
      success: true,
      invoices,
      total: invoices.length,
    });
  } catch (error: unknown) {
    console.error("Admin Invoices Error:", error);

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
