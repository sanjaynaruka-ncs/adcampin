
import { createHmac, timingSafeEqual } from "node:crypto";

export const AFFILIATE_REFERRAL_COOKIE = "ac_affiliate_referral";
export const AFFILIATE_REFERRAL_MAX_AGE = 30 * 24 * 60 * 60;

export type AffiliateReferralPayload = {
  affiliateId: string;
  clickId: string;
  clickedAt: number;
  expiresAt: number;
};

function getReferralSecret(): string {
  const secret = process.env.AFFILIATE_REFERRAL_SECRET;

  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error(
      "AFFILIATE_REFERRAL_SECRET must contain at least 32 bytes."
    );
  }

  return secret;
}

function sign(value: string): string {
  return createHmac("sha256", getReferralSecret())
    .update(value)
    .digest("base64url");
}

export function createAffiliateReferralToken(
  payload: AffiliateReferralPayload
): string {
  const encodedPayload = Buffer.from(
    JSON.stringify(payload),
    "utf8"
  ).toString("base64url");

  return `${encodedPayload}.${sign(encodedPayload)}`;
}

export function verifyAffiliateReferralToken(
  token: string
): AffiliateReferralPayload | null {
  try {
    const parts = token.split(".");

    if (parts.length !== 2) {
      return null;
    }

    const [encodedPayload, suppliedSignature] = parts;

    const expectedSignature = sign(encodedPayload);

    const suppliedBuffer = Buffer.from(suppliedSignature, "base64url");
    const expectedBuffer = Buffer.from(expectedSignature, "base64url");

    if (
      suppliedBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(suppliedBuffer, expectedBuffer)
    ) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as AffiliateReferralPayload;

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    const now = Date.now();

    if (
      !uuidPattern.test(payload.affiliateId) ||
      !uuidPattern.test(payload.clickId) ||
      !Number.isSafeInteger(payload.clickedAt) ||
      !Number.isSafeInteger(payload.expiresAt) ||
      payload.clickedAt > now + 60_000 ||
      payload.expiresAt <= now ||
      payload.expiresAt <= payload.clickedAt ||
      payload.expiresAt - payload.clickedAt >
        AFFILIATE_REFERRAL_MAX_AGE * 1000
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}
