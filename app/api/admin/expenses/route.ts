
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

type AdminExpenseRow = {
  amount?: unknown;
  service_name?: unknown;
  [key: string]: unknown;
};

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const { data: expenses, error } = await supabase
      .from("admin_service_expenses")
      .select("*")
      .order("next_due_date", { ascending: true });

    if (error) {
      throw error;
    }

    const rows = (expenses ?? []) as AdminExpenseRow[];

    const totalExpenses = rows.reduce(
      (sum: number, expense) =>
        sum + Number(expense.amount || 0),
      0,
    );

    const serviceExpenses = rows.reduce(
      (acc: Record<string, number>, expense) => {
        const service = String(
          expense.service_name || "Other",
        );

        acc[service] =
          (acc[service] || 0) +
          Number(expense.amount || 0);

        return acc;
      },
      {},
    );

    return NextResponse.json({
      success: true,
      expenses: expenses ?? [],
      summary: {
        totalExpenses,
        totalRecords: rows.length,
        serviceExpenses,
      },
    });
  } catch (error: unknown) {
    console.error("Admin Expenses Error:", error);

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
