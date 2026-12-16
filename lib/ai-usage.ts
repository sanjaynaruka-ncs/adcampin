
import { supabaseAdmin } from "@/lib/supabase-admin";

type AIUsageInput = {
  userId?: string | null;
  feature: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens?: number;
  cacheWriteTokens?: number;
  creditsUsed?: number;
  status?: "success" | "failed" | "cancelled";
  errorMessage?: string | null;
  metadata?: Record<string, unknown>;
};

type ModelPricing = {
  input: number;
  output: number;
  cachedInput: number;
};

// Standard API prices per 1 million tokens (USD).
// Update this registry when the deployed model changes.
const MODEL_PRICING: Record<string, ModelPricing> = {
  "gpt-6-luna": {
    input: 0.10,
    output: 0.50,
    cachedInput: 0.01,
  },
};

function calculateAICost(
  model: string,
  inputTokens: number,
  outputTokens: number,
  cachedInputTokens: number,
  cacheWriteTokens: number,
): number | null {
  const pricing = MODEL_PRICING[model];

  if (!pricing) return null;

  // Cache-write pricing depends on retention duration.
  // Do not guess when cache-write tokens are present.
  if (cacheWriteTokens > 0) return null;

  // GPT-6 Luna has different pricing for long-context requests.
  // Do not apply Standard short-context pricing to them.
  if (inputTokens > 272_000) return null;

  if (
    cachedInputTokens < 0 ||
    cachedInputTokens > inputTokens
  ) {
    return null;
  }

  const regularInputTokens =
    inputTokens - cachedInputTokens;

  return (
    (regularInputTokens / 1_000_000) * pricing.input +
    (cachedInputTokens / 1_000_000) * pricing.cachedInput +
    (outputTokens / 1_000_000) * pricing.output
  );
}

export async function logAIUsage(input: AIUsageInput) {
  try {
    const cachedInputTokens = input.cachedInputTokens ?? 0;
    const cacheWriteTokens = input.cacheWriteTokens ?? 0;

    const totalTokens =
      input.inputTokens + input.outputTokens;

    const estimatedCostUsd = calculateAICost(
      input.model,
      input.inputTokens,
      input.outputTokens,
      cachedInputTokens,
      cacheWriteTokens,
    );

    const pricingStatus =
      estimatedCostUsd === null ? "unpriced" : "priced";

    const metadata = {
      ...(input.metadata ?? {}),
      cost_pricing_status: pricingStatus,
      usage_available: true,
      cached_input_tokens: cachedInputTokens,
      cache_write_tokens: cacheWriteTokens,
    };

    const { error } = await supabaseAdmin
      .from("ai_usage_logs")
      .insert({
        user_id: input.userId || null,
        feature: input.feature,
        provider: "openai",
        model: input.model,
        request_count: 1,
        input_tokens: input.inputTokens,
        output_tokens: input.outputTokens,
        total_tokens: totalTokens,
        estimated_cost_usd: estimatedCostUsd ?? 0,
        credits_used: input.creditsUsed ?? 0,
        status: input.status ?? "success",
        error_message: input.errorMessage ?? null,
        metadata,
      });

    if (error) {
      console.error("AI USAGE LOGGING FAILED:", error.message);
      return false;
    }

    return true;
  } catch (error) {
    console.error("AI USAGE LOGGING FAILED:", error);
    return false;
  }
}
