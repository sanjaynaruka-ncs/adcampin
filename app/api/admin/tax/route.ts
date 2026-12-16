import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

type AdminTaxPaymentRow = Record<string, unknown> & {
  amount: number | string | null;
  country: string | null;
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

    const rows = (payments ?? []) as AdminTaxPaymentRow[];

    const totalCollected = rows.reduce(
      (sum: number, payment) =>
        sum + Number(payment.amount || 0),
      0,
    );

    const indiaPayments = rows.filter(
      (payment) =>
        String(payment.country || "India")
          .trim()
          .toLowerCase() === "india",
    );

    const internationalPayments = rows.filter(
      (payment) =>
        String(payment.country || "India")
          .trim()
          .toLowerCase() !== "india",
    );

    const domesticTotal = indiaPayments.reduce(
      (sum: number, payment) =>
        sum + Number(payment.amount || 0),
      0,
    );

    const internationalTotal =
      internationalPayments.reduce(
        (sum: number, payment) =>
          sum + Number(payment.amount || 0),
        0,
      );

    const estimatedGst = indiaPayments.reduce(
      (sum: number, payment) => {
        const amount = Number(payment.amount || 0);

        return sum + Math.round((amount * 18) / 118);
      },
      0,
    );

    const estimatedTaxableSales =
      domesticTotal - estimatedGst;

    return NextResponse.json({
      success: true,

      summary: {
        totalCollected,
        domesticTotal,
        internationalTotal,
        estimatedGst,
        estimatedTaxableSales,
        domesticPayments: indiaPayments.length,
        internationalPayments:
          internationalPayments.length,
      },

      payments: rows,
    });
  } catch (error: unknown) {
    console.error("Admin Tax Error:", error);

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