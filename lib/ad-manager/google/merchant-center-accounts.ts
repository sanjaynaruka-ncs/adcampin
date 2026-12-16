
import {
  getGoogleMerchantCenterOAuthClient,
} from "./merchant-center-oauth";

const MERCHANT_API_BASE =
  "https://merchantapi.googleapis.com/accounts/v1";

export type MerchantCenterAccount = {
  accountId: string;
  accountName: string;
  name: string;
  homePageUri?: string;
  testAccount: boolean;
};

type MerchantCenterAccountsResponse = {
  accounts?: Array<{
    accountId?: string;
    accountName?: string;
    name?: string;
    homePageUri?: string;
    testAccount?: boolean;
  }>;
  nextPageToken?: string;
};

type MerchantCenterOAuthClient = ReturnType<
  typeof getGoogleMerchantCenterOAuthClient
>;

type MerchantCenterAccountDiscoveryDependencies = {
  getOAuthClient?: () => MerchantCenterOAuthClient;
  fetchImpl?: typeof fetch;
};

export async function listMerchantCenterAccounts(
  refreshToken: string,
  dependencies: MerchantCenterAccountDiscoveryDependencies = {}
): Promise<MerchantCenterAccount[]> {
  if (!refreshToken) {
    throw new Error(
      "Merchant Center refresh token is missing."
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

  const accounts: MerchantCenterAccount[] = [];
  let pageToken: string | undefined;

  do {
    const url = new URL(
      `${MERCHANT_API_BASE}/accounts`
    );

    url.searchParams.set("pageSize", "250");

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
        "Merchant Center account discovery failed:",
        {
          status: response.status,
          statusText: response.statusText,
          response: errorBody.slice(0, 2000),
        }
      );

      throw new Error(
        `Merchant Center API returned HTTP ${response.status}.`
      );
    }

    const data =
      (await response.json()) as MerchantCenterAccountsResponse;

    for (const account of data.accounts ?? []) {
      if (
        !account.accountId ||
        !account.accountName ||
        !account.name
      ) {
        continue;
      }

      accounts.push({
        accountId: account.accountId,
        accountName: account.accountName,
        name: account.name,
        ...(account.homePageUri
          ? { homePageUri: account.homePageUri }
          : {}),
        testAccount: account.testAccount ?? false,
      });
    }

    pageToken = data.nextPageToken || undefined;
  } while (pageToken);

  return accounts;
}
