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
      reason: "Verified Google Ads customer ID does not match the selected account.",
    };
  }

  return {
    verified: true,
    customerId: normalizedVerifiedId,
    isTestAccount: verifiedAccount.testAccount,
    reason: "Google Ads customer identity successfully verified.",
  };
}
