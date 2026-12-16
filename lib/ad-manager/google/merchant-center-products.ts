
import {
  getGoogleMerchantCenterOAuthClient,
} from "./merchant-center-oauth";

const MERCHANT_PRODUCTS_API_BASE =
  "https://merchantapi.googleapis.com/products/v1";

export type MerchantCenterProduct = {
  name: string;
  offerId?: string;
  contentLanguage?: string;
  feedLabel?: string;
  productAttributes?: Record<string, unknown>;
  productStatus?: Record<string, unknown>;
  [key: string]: unknown;
};

type MerchantCenterProductsResponse = {
  products?: MerchantCenterProduct[];
  nextPageToken?: string;
};

type MerchantCenterOAuthClient = ReturnType<
  typeof getGoogleMerchantCenterOAuthClient
>;

type MerchantCenterProductDependencies = {
  getOAuthClient?: () => MerchantCenterOAuthClient;
  fetchImpl?: typeof fetch;
};

export async function listMerchantCenterProducts(
  refreshToken: string,
  accountId: string,
  dependencies: MerchantCenterProductDependencies = {}
): Promise<MerchantCenterProduct[]> {
  if (!refreshToken) {
    throw new Error(
      "Merchant Center refresh token is missing."
    );
  }

  if (!/^\d+$/.test(accountId)) {
    throw new Error(
      "Invalid Merchant Center account ID."
    );
  }

  const getOAuthClient =
    dependencies.getOAuthClient ??
    getGoogleMerchantCenterOAuthClient;

  const fetchImpl = dependencies.fetchImpl ?? fetch;

  const oauthClient = getOAuthClient();

  oauthClient.setCredentials({
    refresh_token: refreshToken,
  });

  const { token: accessToken } =
    await oauthClient.getAccessToken();

  if (!accessToken) {
    throw new Error(
      "Unable to obtain a Merchant Center access token."
    );
  }

  const products: MerchantCenterProduct[] = [];
  let pageToken: string | undefined;

  do {
    const url = new URL(
      `${MERCHANT_PRODUCTS_API_BASE}/accounts/${accountId}/products`
    );

    url.searchParams.set("pageSize", "1000");

    if (pageToken) {
      url.searchParams.set("pageToken", pageToken);
    }

    const response = await fetchImpl(url.toString(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      const errorBody = await response.text();

      console.error(
        "Merchant Center product retrieval failed:",
        {
          accountId,
          status: response.status,
          statusText: response.statusText,
          response: errorBody.slice(0, 2000),
        }
      );

      throw new Error(
        `Merchant Center Products API returned HTTP ${response.status}.`
      );
    }

    const data =
      (await response.json()) as MerchantCenterProductsResponse;

    for (const product of data.products ?? []) {
      if (!product.name) {
        continue;
      }

      products.push(product);
    }

    pageToken = data.nextPageToken || undefined;
  } while (pageToken);

  return products;
}
