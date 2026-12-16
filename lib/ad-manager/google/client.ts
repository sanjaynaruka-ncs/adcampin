import { google } from "googleapis";
import { evaluateExecutionSafety } from "../environment/execution-safety";
import { readEnvironmentConfiguration } from "../environment/config";

const GOOGLE_ADS_API_VERSION = "v25";
const GOOGLE_ADS_API_BASE_URL =
  "https://googleads.googleapis.com/" + GOOGLE_ADS_API_VERSION;

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`${name} is not configured.`);
  }

  return value;
}

function normalizeCustomerId(customerId: string): string {
  return customerId.replace(/-/g, "").trim();
}

/**
 * Obtains a Google Ads OAuth access token using the stored refresh token.
 */
export async function getGoogleAdsAccessToken(
  refreshToken: string,
): Promise<string> {
  if (!refreshToken?.trim()) {
    throw new Error("Google refresh token is missing.");
  }

  const client = new google.auth.OAuth2(
    getRequiredEnv("GOOGLE_ADS_CLIENT_ID"),
    getRequiredEnv("GOOGLE_ADS_CLIENT_SECRET"),
  );

  client.setCredentials({
    refresh_token: refreshToken,
  });

  const { token } = await client.getAccessToken();

  if (!token) {
    throw new Error("Failed to obtain Google Ads access token.");
  }

  return token;
}

/**
 * Structured Google Ads error information preserved for API routes.
 */
type GoogleAdsErrorItem = {
  errorCode?: Record<string, unknown> | null;
  message?: string | null;
  trigger?: unknown;
  location?: unknown;
  details?: unknown;
  campaignBudgetErrorDetails?: unknown;
  budgetPerDayMinimumErrorDetails?: unknown;
  budget_per_day_minimum_error_details?: unknown;
};

type GoogleAdsErrorDetail = {
  errors?: GoogleAdsErrorItem[];
  details?: unknown;
  budgetPerDayMinimumErrorDetails?: unknown;
  budget_per_day_minimum_error_details?: unknown;
  requestId?: string;
};

type GoogleAdsRequestError = Error & {
  googleAdsErrors?: Array<{
    errorCode?: Record<string, unknown> | null;
    message?: string | null;
    trigger?: unknown;
    location?: unknown;
    details?: unknown;
  }>;
  requestId?: string | null;
  status?: number;
};

function extractGoogleAdsErrors(
  details: GoogleAdsErrorDetail[],
): NonNullable<GoogleAdsRequestError["googleAdsErrors"]> {
  return details.flatMap((detail) =>
    Array.isArray(detail.errors)
      ? detail.errors.map((item) => ({
          errorCode: item.errorCode ?? null,
          message: item.message ?? null,
          trigger: item.trigger ?? null,
          location: item.location ?? null,
          details:
            item.details ??
            item.campaignBudgetErrorDetails ??
            detail.details ??
            detail.budgetPerDayMinimumErrorDetails ??
            detail.budget_per_day_minimum_error_details ??
            null,
        }))
      : [],
  );
}

type GoogleAdsRequestOptions = RequestInit & {
  loginCustomerId?: string | null;
};

export function buildGoogleAdsHeaders(
  accessToken: string,
  initialHeaders?: HeadersInit,
  explicitLoginCustomerId?: string | null,
): Headers {
  const headers = new Headers(initialHeaders);

  headers.set("Authorization", `Bearer ${accessToken}`);
  headers.set("Content-Type", "application/json");
  headers.set(
    "developer-token",
    getRequiredEnv("GOOGLE_ADS_DEVELOPER_TOKEN"),
  );

  const loginCustomerId = explicitLoginCustomerId?.trim() || null;
  if (process.env.NODE_ENV === "development") {
    console.info("[Google Ads Manager Header Diagnostic]", {
      configured: Boolean(loginCustomerId),
      loginCustomerId: loginCustomerId
        ? normalizeCustomerId(loginCustomerId)
        : null,
      source: loginCustomerId ? "account" : "none",
    });
  }

  if (loginCustomerId) {
    headers.set(
      "login-customer-id",
      normalizeCustomerId(loginCustomerId),
    );
  } else {
    headers.delete("login-customer-id");
  }

  return headers;
}


export async function googleAdsRequest<T>(
  refreshToken: string,
  customerId: string,
  path: string,
  options: GoogleAdsRequestOptions = {},
): Promise<T> {
  const { loginCustomerId, ...requestOptions } = options;
  const cleanCustomerId = normalizeCustomerId(customerId);

  if (!cleanCustomerId) {
    throw new Error("Google Ads customer ID is missing.");
  }

  // Accept paths with or without leading slashes.
  const cleanPath = path.trim().replace(/^\/+/, "");

  if (!cleanPath) {
    throw new Error("Google Ads API request path is missing.");
  }

  // Safety guard: protect Google Ads mutation endpoints only.
  // Read-only requests, including POST googleAds:searchStream, bypass this guard.
  if (cleanPath.endsWith(":mutate")) {
    const configuration = readEnvironmentConfiguration(process.env);

    if (!configuration.environment) {
      throw new Error(
        "Google Ads mutation blocked: execution environment is missing or invalid.",
      );
    }

    let verifiedAccount;
    try {
      const { verifyGoogleAdsAccount } = await import("./account-verification");
      verifiedAccount = await verifyGoogleAdsAccount(
        refreshToken,
        cleanCustomerId,
        loginCustomerId,
      );
    } catch (verificationError) {
      const reason =
        verificationError instanceof Error
          ? verificationError.message
          : "Account verification failed.";

      throw new Error(
        `Google Ads mutation blocked: account verification failed. ${reason}`,
      );
    }

    const safety = evaluateExecutionSafety({
      environmentVariables: process.env,
      selectedCustomerId: cleanCustomerId,
      verifiedAccount,
    });

    if (!safety.allowed) {
      throw new Error(`Google Ads mutation blocked: ${safety.reason}`);
    }
  }

  const accessToken = await getGoogleAdsAccessToken(refreshToken);
  const headers = buildGoogleAdsHeaders(
    accessToken,
    requestOptions.headers,
    loginCustomerId,
  );

  // Construct a plain REST URL without Markdown formatting.
  const url =
    `${GOOGLE_ADS_API_BASE_URL}/customers/${cleanCustomerId}/${cleanPath}`;

  const response = await fetch(url, {
    ...requestOptions,
    headers,
  });

  const body = await response.text();

  let data: unknown;

  try {
    data = body ? JSON.parse(body) : null;
  } catch {
    data = body;
  }

  if (!response.ok) {
    const errorData =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof data.error === "object" &&
      data.error !== null
        ? (data.error as Record<string, unknown>)
        : null;

    const details: GoogleAdsErrorDetail[] = Array.isArray(
      errorData?.details,
    )
      ? (errorData.details as GoogleAdsErrorDetail[])
      : [];

    console.error("[AD CAMPIN DEBUG] RAW GOOGLE ADS ERROR", {
      status: response.status,
      errorData,
      details,
    });

    const googleAdsErrors = extractGoogleAdsErrors(details);

    console.error(
      "[AD CAMPIN DEBUG] EXTRACTED GOOGLE ADS ERRORS",
      {
        googleAdsErrors,
      },
    );

    const requestId =
      details.find(
        (detail) => typeof detail.requestId === "string",
      )?.requestId ??
      (typeof errorData?.requestId === "string"
        ? errorData.requestId
        : null) ??
      response.headers.get("request-id") ??
      null;

    const message =
      typeof errorData?.message === "string"
        ? errorData.message
        : `Google Ads API request failed with HTTP ${response.status}.`;

    const apiError = new Error(
      [
        message,
        `HTTP ${response.status}`,
        googleAdsErrors.length
          ? `Google Ads errors: ${JSON.stringify(googleAdsErrors)}`
          : `Raw Google Ads response: ${JSON.stringify(data)}`,
        requestId ? `Request ID: ${requestId}` : null,
      ]
        .filter(Boolean)
        .join(" | "),
    ) as GoogleAdsRequestError;

    // Preserve diagnostics for existing campaign-creation API routes.
    apiError.googleAdsErrors = googleAdsErrors;
    apiError.requestId = requestId;
    apiError.status = response.status;

    throw apiError;
  }

  return data as T;
}

export async function listAccessibleGoogleAdsCustomers(
  refreshToken: string,
  loginCustomerId?: string | null,
): Promise<string[]> {
  const accessToken = await getGoogleAdsAccessToken(refreshToken);

  const headers = buildGoogleAdsHeaders(
    accessToken,
    undefined,
    loginCustomerId,
  );

  // Account discovery endpoint: no customer ID belongs in this URL.
  const url =
    `${GOOGLE_ADS_API_BASE_URL}/customers:listAccessibleCustomers`;

  const response = await fetch(url, {
    method: "GET",
    headers,
  });

  const body = await response.text();

  let data: {
    resourceNames?: string[];
    error?: {
      message?: string;
    };
  };

  try {
    data = body ? JSON.parse(body) : {};
  } catch {
    throw new Error(
      `Google Ads returned an invalid response with HTTP ${response.status}.`,
    );
  }

  if (!response.ok) {
    throw new Error(
      data.error?.message ??
        `Google Ads account discovery failed with HTTP ${response.status}.`,
    );
  }

  return data.resourceNames ?? [];
}

export async function googleAdsServiceRequest<T>(
  refreshToken: string,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const cleanPath = path.trim().replace(/^\/+/, "");

  if (!cleanPath || cleanPath.includes("..")) {
    throw new Error("Google Ads service request path is invalid.");
  }

  const accessToken = await getGoogleAdsAccessToken(refreshToken);
  const headers = buildGoogleAdsHeaders(accessToken, options.headers);
  const url = `${GOOGLE_ADS_API_BASE_URL}/${cleanPath}`;

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const body = await response.text();

  let data: unknown;

  try {
    data = body ? JSON.parse(body) : null;
  } catch {
    throw new Error(
      `Google Ads returned an invalid response with HTTP ${response.status}.`,
    );
  }

  if (!response.ok) {
    const errorData =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof data.error === "object" &&
      data.error !== null
        ? (data.error as Record<string, unknown>)
        : null;

    throw new Error(
      typeof errorData?.message === "string"
        ? `Google Ads service request failed: ${errorData.message} (HTTP ${response.status}).`
        : `Google Ads service request failed with HTTP ${response.status}.`,
    );
  }

  return data as T;
}
