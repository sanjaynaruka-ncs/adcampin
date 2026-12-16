import { googleAdsRequest } from "./client";

export interface VerifiedGoogleAdsAccount {
  customerId: string;
  testAccount: boolean;
}

export interface AccountVerificationResult {
  verified: boolean;
  customerId: string | null;
  isTestAccount: boolean | null;
  reason: string;
}

interface CustomerVerificationResponse {
  results?: Array<{
    customer?: {
      id?: string;
      testAccount?: boolean;
    };
  }>;
}

export function normalizeGoogleAdsCustomerId(
  customerId: string | undefined | null,
): string {
  return (customerId ?? "").replace(/-/g, "").trim();
}

export function validateGoogleAdsAccountIdentity(
  selectedCustomerId: string | undefined | null,
  verifiedAccount: VerifiedGoogleAdsAccount | null,
): AccountVerificationResult {
  const normalizedSelectedId =
    normalizeGoogleAdsCustomerId(selectedCustomerId);

  if (!normalizedSelectedId || !/^\d+$/.test(normalizedSelectedId)) {
    return {
      verified: false,
      customerId: null,
      isTestAccount: null,
      reason: "Selected Google Ads customer ID is missing or invalid.",
    };
  }

  if (!verifiedAccount) {
    return {
      verified: false,
      customerId: normalizedSelectedId,
      isTestAccount: null,
      reason: "Google Ads account verification data is missing.",
    };
  }

  const normalizedVerifiedId =
    normalizeGoogleAdsCustomerId(verifiedAccount.customerId);

  if (!normalizedVerifiedId || !/^\d+$/.test(normalizedVerifiedId)) {
    return {
      verified: false,
      customerId: normalizedVerifiedId || null,
      isTestAccount: null,
      reason: "Google Ads returned an invalid verified customer ID.",
    };
  }

  if (normalizedVerifiedId !== normalizedSelectedId) {
    return {
      verified: false,
      customerId: normalizedVerifiedId,
      isTestAccount: verifiedAccount.testAccount,
      reason:
        "Verified Google Ads customer ID does not match the selected account.",
    };
  }

  return {
    verified: true,
    customerId: normalizedVerifiedId,
    isTestAccount: verifiedAccount.testAccount,
    reason: "Google Ads customer identity successfully verified.",
  };
}

export async function verifyGoogleAdsAccount(
  refreshToken: string,
  selectedCustomerId: string,
  loginCustomerId?: string | null,
): Promise<VerifiedGoogleAdsAccount> {
  const customerId = normalizeGoogleAdsCustomerId(selectedCustomerId);

  if (!refreshToken?.trim()) {
    throw new Error("Google Ads refresh token is missing.");
  }

  if (!/^\d+$/.test(customerId)) {
    throw new Error("Google Ads customer ID is invalid.");
  }

  const query = `
    SELECT
      customer.id,
      customer.test_account
    FROM customer
    LIMIT 1
  `;

  const response = await googleAdsRequest<
    CustomerVerificationResponse | CustomerVerificationResponse[]
  >(refreshToken, customerId, "googleAds:searchStream", {
    method: "POST",
    body: JSON.stringify({ query }),
    loginCustomerId,
  });

  const batches = Array.isArray(response) ? response : [response];

  const customer = batches
    .flatMap((batch) => batch.results ?? [])
    .find((result) => result.customer?.id)?.customer;

  if (!customer?.id) {
    throw new Error("Google Ads account verification failed.");
  }

  const verifiedCustomerId = normalizeGoogleAdsCustomerId(customer.id);

  if (verifiedCustomerId !== customerId) {
    throw new Error("Google Ads customer ID mismatch.");
  }

  if (typeof customer.testAccount !== "boolean") {
    throw new Error("Google Ads test account status could not be verified.");
  }

  return {
    customerId: verifiedCustomerId,
    testAccount: customer.testAccount,
  };
}