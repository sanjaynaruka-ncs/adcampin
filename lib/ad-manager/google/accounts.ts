import {
  googleAdsRequest,
  listAccessibleGoogleAdsCustomers as listCustomers,
} from "./client";

type CustomerResponse = {
  results?: Array<{
    customer?: {
      id?: string | number;
      manager?: boolean;
    };
  }>;
};

type CustomerClientResponse = {
  results?: Array<{
    customerClient?: {
      id?: string | number;
      level?: string | number;
    };
  }>;
};

export type AccessibleGoogleAdsAccount = {
  customer_id: string;
  resource_name: string;
  login_customer_id: string | null;
};

function normalizeCustomerId(value: string) {
  return value.replace(/-/g, "").trim();
}

function getBatches<T>(response: T | T[]): T[] {
  return Array.isArray(response) ? response : [response];
}

export async function listAccessibleGoogleAdsCustomers(
  refreshToken: string,
): Promise<AccessibleGoogleAdsAccount[]> {
const resourceNames = await listCustomers(refreshToken, null);

  const accounts = new Map<string, AccessibleGoogleAdsAccount>();

  for (const resourceName of resourceNames) {
    const customerId = normalizeCustomerId(
      resourceName.split("/").pop() ?? "",
    );

    if (!/^\d+$/.test(customerId)) {
      continue;
    }

    const customerQuery = `
      SELECT
        customer.id,
        customer.manager
      FROM customer
      LIMIT 1
    `;

    const customerResponse = await googleAdsRequest<
      CustomerResponse | CustomerResponse[]
    >(
      refreshToken,
      customerId,
      "googleAds:searchStream",
      {
        method: "POST",
        body: JSON.stringify({ query: customerQuery }),
        loginCustomerId: null,
      },
    );

    const customer = getBatches(customerResponse)
      .flatMap((batch) => batch.results ?? [])
      .find((result) => result.customer?.id);

    if (!customer) {
      continue;
    }

    accounts.set(customerId, {
      customer_id: customerId,
      resource_name: `customers/${customerId}`,
      login_customer_id: null,
    });

    if (customer.customer?.manager !== true) {
      continue;
    }

    const clientQuery = `
      SELECT
        customer_client.id,
        customer_client.level
      FROM customer_client
      WHERE customer_client.level = 1
    `;

    const clientResponse = await googleAdsRequest<
      CustomerClientResponse | CustomerClientResponse[]
    >(
      refreshToken,
      customerId,
      "googleAds:searchStream",
      {
        method: "POST",
        body: JSON.stringify({ query: clientQuery }),
        loginCustomerId: customerId,
      },
    );

    const clientIds = getBatches(clientResponse)
      .flatMap((batch) => batch.results ?? [])
      .map((result) => result.customerClient?.id)
      .filter(
        (id): id is string | number =>
          typeof id === "string" || typeof id === "number",
      )
      .map((id) => normalizeCustomerId(String(id)))
      .filter((id) => /^\d+$/.test(id));

    for (const clientId of clientIds) {
      if (accounts.has(clientId)) {
        continue;
      }

      accounts.set(clientId, {
        customer_id: clientId,
        resource_name: `customers/${clientId}`,
        login_customer_id: customerId,
      });
    }
  }

  return Array.from(accounts.values());
}