
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

export async function POST(req: Request) {
  try {
    const { supabase } = await requireAdmin();

    const body = await req.json();

    const serviceName = String(
      body.service_name || "",
    ).trim();

    const amount = Number(body.amount);

    if (!serviceName) {
      return NextResponse.json(
        { error: "Service name is required." },
        { status: 400 },
      );
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "Valid expense amount is required." },
        { status: 400 },
      );
    }

    const { data: expense, error } = await supabase
      .from("admin_service_expenses")
      .insert({
        service_name: serviceName,

        category: String(
          body.category || "other",
        ).trim(),

        description: body.description
          ? String(body.description).trim()
          : null,

        billing_cycle: body.billing_cycle
          ? String(body.billing_cycle).trim()
          : "monthly",

        amount,

        currency: String(
          body.currency || "INR",
        ).trim(),

        next_due_date: body.next_due_date || null,

        payment_status: body.payment_status
          ? String(body.payment_status).trim()
          : "upcoming",

        auto_renew:
          typeof body.auto_renew === "boolean"
            ? body.auto_renew
            : true,

        usage_limit:
          body.usage_limit !== undefined &&
          body.usage_limit !== null
            ? Number(body.usage_limit)
            : null,

        usage_unit: body.usage_unit
          ? String(body.usage_unit).trim()
          : null,

        current_usage:
          body.current_usage !== undefined &&
          body.current_usage !== null
            ? Number(body.current_usage)
            : null,

        alert_threshold:
          body.alert_threshold !== undefined &&
          body.alert_threshold !== null
            ? Number(body.alert_threshold)
            : null,

        provider_url: body.provider_url
          ? String(body.provider_url).trim()
          : null,

        notes: body.notes
          ? String(body.notes).trim()
          : null,

        active:
          typeof body.active === "boolean"
            ? body.active
            : true,
      })
      .select("*")
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      expense,
    });
  } catch (error: unknown) {
    console.error(
      "Admin Expense Create Error:",
      error,
    );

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

export async function DELETE(req: Request) {
  try {
    const { supabase } = await requireAdmin();

    const body = await req.json();

    const id = String(body.id || "").trim();

    if (!id) {
      return NextResponse.json(
        { error: "Expense ID is required." },
        { status: 400 },
      );
    }

    const { error } = await supabase
      .from("admin_service_expenses")
      .delete()
      .eq("id", id);

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
    });
  } catch (error: unknown) {
    console.error(
      "Admin Expense Delete Error:",
      error,
    );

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
