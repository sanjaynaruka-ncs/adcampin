
import { getSupabaseServer } from "./supabase_server";

export const CREDIT_COST = {
  CAMPAIGN_ANALYSIS: 50,
  CAMPAIGN_CREATION: 100,
} as const;

export type CreditFeature = "campaign_plan" | "campaign_build";

export interface CreditReservation {
  success: boolean;
  reservationId?: string;
  remainingCredits?: number;
  error?: string;
}

function getCreditError(message: string): string {
  if (message.includes("Not enough AI credits")) {
    return "Not enough AI credits";
  }

  if (message.includes("active paid subscription")) {
    return "An active paid subscription is required";
  }

  if (message.includes("User profile not found")) {
    return "User profile not found";
  }

  return "Unable to process AI credits";
}

/**
 * Atomically reserves credits and enforces active paid subscription status.
 */
export async function reserveCredits(
  userId: string,
  feature: CreditFeature
): Promise<CreditReservation> {
  try {
    const supabase = getSupabaseServer();

    const { data, error } = await supabase.rpc("reserve_ai_credits", {
      p_user_id: userId,
      p_feature: feature,
    });

    if (error) {
      console.error("AI CREDIT RESERVATION FAILED:", error.message);

      return {
        success: false,
        error: getCreditError(error.message),
      };
    }

    const reservation = Array.isArray(data) ? data[0] : data;

    if (
      !reservation?.reservation_id ||
      typeof reservation.remaining_credits !== "number"
    ) {
      console.error("INVALID AI CREDIT RESERVATION RESPONSE:", data);

      return {
        success: false,
        error: "Unable to process AI credits",
      };
    }

    return {
      success: true,
      reservationId: reservation.reservation_id,
      remainingCredits: reservation.remaining_credits,
    };
  } catch (error) {
    console.error("AI CREDIT RESERVATION ERROR:", error);

    return {
      success: false,
      error: "Unable to process AI credits",
    };
  }
}

/**
 * Commits a reservation after successful AI generation.
 * A reservation can only be committed once.
 */
export async function commitCredits(
  reservationId: string,
  userId: string
): Promise<boolean> {
  try {
    const supabase = getSupabaseServer();

    const { data, error } = await supabase.rpc(
      "commit_ai_credit_reservation",
      {
        p_reservation_id: reservationId,
        p_user_id: userId,
      }
    );

    if (error) {
      console.error("AI CREDIT COMMIT FAILED:", error.message);
      return false;
    }

    return data === true;
  } catch (error) {
    console.error("AI CREDIT COMMIT ERROR:", error);
    return false;
  }
}

/**
 * Refunds a reservation after failed AI generation.
 * A reservation can only be refunded once.
 */
export async function refundCredits(
  reservationId: string,
  userId: string
): Promise<boolean> {
  try {
    const supabase = getSupabaseServer();

    const { data, error } = await supabase.rpc(
      "refund_ai_credit_reservation",
      {
        p_reservation_id: reservationId,
        p_user_id: userId,
      }
    );

    if (error) {
      console.error("AI CREDIT REFUND FAILED:", error.message);
      return false;
    }

    return data === true;
  } catch (error) {
    console.error("AI CREDIT REFUND ERROR:", error);
    return false;
  }
}
