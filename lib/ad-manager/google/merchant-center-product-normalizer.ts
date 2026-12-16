import {
  evaluateMerchantCenterProductEligibility,
  type MerchantCenterEligibilityProduct,
  type MerchantCenterProductEligibilityResult,
} from "./merchant-center-product-eligibility";

type MerchantPrice = {
  amountMicros?: string | number;
  currencyCode?: string;
};

type MerchantProductAttributes = {
  title?: string;
  description?: string;
  brand?: string;
  gtins?: string[];
  link?: string;
  imageLink?: string;
  availability?: string;
  condition?: string;
  googleProductCategory?: string;
  productTypes?: string[];
  price?: MerchantPrice;
};

export type MerchantCenterCatalogProduct = {
  name: string;
  offerId?: string;
  contentLanguage?: string;
  feedLabel?: string;
  productAttributes?: MerchantProductAttributes;
  productStatus?: Record<string, unknown>;
  [key: string]: unknown;
};

export type NormalizedMerchantCenterProduct = {
  productId: string;
  resourceName: string;
  offerId: string | null;
  title: string | null;
  description: string | null;
  brand: string | null;
  gtins: string[];
  productUrl: string | null;
  imageUrl: string | null;
  availability: string | null;
  condition: string | null;
  googleProductCategory: string | null;
  productTypes: string[];
  price: {
    amountMicros: string | null;
    amount: string | null;
    currencyCode: string | null;
  };
  contentLanguage: string | null;
  feedLabel: string | null;
  eligibility: MerchantCenterProductEligibilityResult;
  source: MerchantCenterCatalogProduct;
};

function getString(
  value: unknown
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();

  return normalized.length > 0 ? normalized : null;
}

function getStringArray(
  value: unknown
): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(
    (item): item is string =>
      typeof item === "string" &&
      item.trim().length > 0
  ).map((item) => item.trim());
}

function normalizeAmountMicros(
  value: unknown
): string | null {
  if (
    typeof value !== "string" &&
    typeof value !== "number"
  ) {
    return null;
  }

  const rawValue = String(value).trim();

  if (!/^-?\d+$/.test(rawValue)) {
    return null;
  }

  const negative = rawValue.startsWith("-");
  const digits = negative
    ? rawValue.slice(1)
    : rawValue;

  const padded = digits.padStart(7, "0");

  const whole = padded.slice(0, -6);
  const fraction = padded
    .slice(-6)
    .replace(/0+$/, "");

  const amount = fraction
    ? `${whole}.${fraction}`
    : whole;

  return negative && amount !== "0"
    ? `-${amount}`
    : amount;
}

function getProductId(resourceName: string): string {
  const segments = resourceName.split("/");
  return segments[segments.length - 1] ?? resourceName;
}

export function normalizeMerchantCenterProduct(
  product: MerchantCenterCatalogProduct,
  countryCode: string
): NormalizedMerchantCenterProduct {
  const resourceName = product.name;

  if (!resourceName || !resourceName.trim()) {
    throw new Error(
      "Merchant Center product resource name is required."
    );
  }

  const attributes = product.productAttributes ?? {};
  const price = attributes.price ?? {};

  const amountMicros =
    normalizeAmountMicros(price.amountMicros);

  const eligibility =
    evaluateMerchantCenterProductEligibility(
      product as unknown as MerchantCenterEligibilityProduct,
      countryCode
    );

  return {
    productId: getProductId(resourceName),
    resourceName,
    offerId: getString(product.offerId),
    title: getString(attributes.title),
    description: getString(attributes.description),
    brand: getString(attributes.brand),
    gtins: getStringArray(attributes.gtins),
    productUrl: getString(attributes.link),
    imageUrl: getString(attributes.imageLink),
    availability: getString(attributes.availability),
    condition: getString(attributes.condition),
    googleProductCategory: getString(
      attributes.googleProductCategory
    ),
    productTypes: getStringArray(
      attributes.productTypes
    ),
    price: {
      amountMicros:
        price.amountMicros === undefined
          ? null
          : String(price.amountMicros),
      amount: amountMicros,
      currencyCode: getString(price.currencyCode),
    },
    contentLanguage: getString(product.contentLanguage),
    feedLabel: getString(product.feedLabel),
    eligibility,
    source: product,
  };
}

export function normalizeMerchantCenterProducts(
  products: MerchantCenterCatalogProduct[],
  countryCode: string
): NormalizedMerchantCenterProduct[] {
  return products.map((product) =>
    normalizeMerchantCenterProduct(product, countryCode)
  );
}