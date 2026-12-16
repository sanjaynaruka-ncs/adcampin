export type ShoppingProductEligibility =
  | "eligible"
  | "pending"
  | "disapproved"
  | "not_targeted"
  | "unknown";

export type MerchantCenterProductIssue = {
  code?: string;
  severity?: string;
  resolution?: string;
  attribute?: string;
  reportingContext?: string;
  description?: string;
  detail?: string;
  documentation?: string;
  applicableCountries?: string[];
};

type DestinationStatus = {
  reportingContext?: string;
  approvedCountries?: string[];
  pendingCountries?: string[];
  disapprovedCountries?: string[];
};

type ProductStatus = {
  destinationStatuses?: DestinationStatus[];
  itemLevelIssues?: MerchantCenterProductIssue[];
};

export type MerchantCenterEligibilityProduct = {
  name?: string;
  offerId?: string;
  productStatus?: ProductStatus;
};

export type MerchantCenterProductEligibilityResult = {
  productName: string | null;
  offerId: string | null;
  countryCode: string;
  eligibility: ShoppingProductEligibility;
  issues: MerchantCenterProductIssue[];
};

const SHOPPING_ADS_CONTEXT = "SHOPPING_ADS";

function normalizeCountryCode(countryCode: string): string {
  const normalized = countryCode.trim().toUpperCase();

  if (!/^[A-Z]{2}$/.test(normalized)) {
    throw new Error(
      "A valid two-letter country code is required."
    );
  }

  return normalized;
}

function getShoppingDestinationStatus(
  product: MerchantCenterEligibilityProduct
): DestinationStatus | undefined {
  return product.productStatus?.destinationStatuses?.find(
    (destination) =>
      destination.reportingContext === SHOPPING_ADS_CONTEXT
  );
}

function getEligibility(
  destination: DestinationStatus | undefined,
  countryCode: string
): ShoppingProductEligibility {
  if (!destination) {
    return "not_targeted";
  }

  if (
    destination.disapprovedCountries?.includes(countryCode)
  ) {
    return "disapproved";
  }

  if (
    destination.pendingCountries?.includes(countryCode)
  ) {
    return "pending";
  }

  if (
    destination.approvedCountries?.includes(countryCode)
  ) {
    return "eligible";
  }

  return "unknown";
}

function getRelevantIssues(
  product: MerchantCenterEligibilityProduct,
  countryCode: string
): MerchantCenterProductIssue[] {
  return (product.productStatus?.itemLevelIssues ?? []).filter(
    (issue) => {
      if (
        issue.reportingContext !== SHOPPING_ADS_CONTEXT
      ) {
        return false;
      }

      const applicableCountries = issue.applicableCountries;

      return (
        !applicableCountries ||
        applicableCountries.length === 0 ||
        applicableCountries.includes(countryCode)
      );
    }
  );
}

export function evaluateMerchantCenterProductEligibility(
  product: MerchantCenterEligibilityProduct,
  countryCode: string
): MerchantCenterProductEligibilityResult {
  const normalizedCountry =
    normalizeCountryCode(countryCode);

  const destination =
    getShoppingDestinationStatus(product);

  return {
    productName: product.name ?? null,
    offerId: product.offerId ?? null,
    countryCode: normalizedCountry,
    eligibility: getEligibility(
      destination,
      normalizedCountry
    ),
    issues: getRelevantIssues(
      product,
      normalizedCountry
    ),
  };
}