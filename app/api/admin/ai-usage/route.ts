import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

type DbNumeric = number | string | null;

type AiUsageRow = {
  id: string;
  created_at: string;
  model: string | null;
  feature: string | null;
  metadata: unknown;
  request_count: DbNumeric;
  input_tokens: DbNumeric;
  output_tokens: DbNumeric;
  total_tokens: DbNumeric;
  credits_used: DbNumeric;
  estimated_cost_usd: DbNumeric;
};

type UsageBreakdown = {
  requests: number;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  credits_used: number;
  estimated_cost_usd: number | null;
  unpriced_requests: number;
};

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const usageRows: AiUsageRow[] = [];
    const pageSize = 1000;
    let from = 0;

    while (true) {
      const { data: page, error } = await supabase
        .from("ai_usage_logs")
        .select("*")
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, from + pageSize - 1);

      if (error) {
        throw error;
      }

      const batch = page ?? [];
      usageRows.push(...batch);

      if (batch.length < pageSize) {
        break;
      }

      from += pageSize;
    }

    // Preserve newest-first order for the Admin UI.
    const rows = usageRows.reverse();

    const isPriced = (item: AiUsageRow) => {
      if (
        !item.metadata ||
        typeof item.metadata !== "object" ||
        Array.isArray(item.metadata)
      ) {
        return false;
      }

      return (
        "cost_pricing_status" in item.metadata &&
        item.metadata.cost_pricing_status === "priced"
      );
    };

    const totalRequests = rows.reduce(
      (sum: number, item: AiUsageRow) =>
        sum + Number(item.request_count || 0),
      0,
    );

    const totalInputTokens = rows.reduce(
      (sum: number, item: AiUsageRow) =>
        sum + Number(item.input_tokens || 0),
      0,
    );

    const totalOutputTokens = rows.reduce(
      (sum: number, item: AiUsageRow) =>
        sum + Number(item.output_tokens || 0),
      0,
    );

    const totalCredits = rows.reduce(
      (sum: number, item: AiUsageRow) =>
        sum + Number(item.credits_used || 0),
      0,
    );

    const pricedRows = rows.filter(isPriced);
    const unpricedRows = rows.filter(
      (item: AiUsageRow) => !isPriced(item),
    );

    const pricedRequests = pricedRows.reduce(
      (sum: number, item: AiUsageRow) =>
        sum + Number(item.request_count || 0),
      0,
    );

    const unpricedRequests = unpricedRows.reduce(
      (sum: number, item: AiUsageRow) =>
        sum + Number(item.request_count || 0),
      0,
    );

    const pricedCostUsd = pricedRows.reduce(
      (sum: number, item: AiUsageRow) =>
        sum + Number(item.estimated_cost_usd || 0),
      0,
    );

    // Only show a complete total when every request is priced.
    const totalCostUsd =
      unpricedRequests === 0 ? pricedCostUsd : null;

      const buildBreakdown = (key: "model" | "feature") => {
        const result = rows.reduce<Record<string, UsageBreakdown>>(
          (acc, item) => {
            const name = String(
              item[key] || (key === "model" ? "unknown" : "other"),
            );

            if (!acc[name]) {
              acc[name] = {
                requests: 0,
                input_tokens: 0,
                output_tokens: 0,
                total_tokens: 0,
                credits_used: 0,
                estimated_cost_usd: 0,
                unpriced_requests: 0,
              };
            }

            const group = acc[name];
            const requests = Number(item.request_count || 0);

            group.requests += requests;
            group.input_tokens += Number(item.input_tokens || 0);
            group.output_tokens += Number(item.output_tokens || 0);
            group.total_tokens += Number(item.total_tokens || 0);
            group.credits_used += Number(item.credits_used || 0);

            if (isPriced(item)) {
              group.estimated_cost_usd =
                (group.estimated_cost_usd ?? 0) +
                Number(item.estimated_cost_usd || 0);
            } else {
              group.unpriced_requests += requests;
            }

            return acc;
          },
          {},
        );

        for (const group of Object.values(result)) {
          if (group.unpriced_requests > 0) {
            group.estimated_cost_usd = null;
          }
        }

        return result;
      };

    const modelUsage = buildBreakdown("model");
    const featureUsage = buildBreakdown("feature");

    return NextResponse.json({
      success: true,
      usage: rows,
      summary: {
        totalRequests,
        totalInputTokens,
        totalOutputTokens,
        totalTokens: totalInputTokens + totalOutputTokens,
        totalCredits,
        totalCostUsd,
        pricedCostUsd,
        pricedRequests,
        unpricedRequests,
        costStatus:
          unpricedRequests === 0 ? "complete" : "incomplete",
        modelUsage,
        featureUsage,
      },
    });
} catch (error: unknown) {
  console.error("Admin AI Usage Error:", error);

  const message =
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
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
