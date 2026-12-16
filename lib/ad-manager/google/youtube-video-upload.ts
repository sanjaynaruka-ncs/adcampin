import { getGoogleAdsAccessToken } from "./client";

const GOOGLE_ADS_API_VERSION = "v25";
const GOOGLE_ADS_UPLOAD_BASE =
  `https://googleads.googleapis.com/resumable/upload/${GOOGLE_ADS_API_VERSION}`;

export interface YouTubeVideoUploadInput {
  customerId: string;
  refreshToken: string;
  videoBytes: Buffer;
  videoTitle: string;

  videoDescription?: string;

  loginCustomerId?: string | null;
}

export interface YouTubeVideoUploadResult {
  resourceName: string;
  uploadUrl: string;
}

function normalizeCustomerId(customerId: string): string {
  return customerId.replace(/-/g, "").trim();
}

function validateInput(input: YouTubeVideoUploadInput): void {
  const customerId = normalizeCustomerId(input.customerId);

  if (!/^\d{10}$/.test(customerId)) {
    throw new Error("Invalid Google Ads customer ID.");
  }

  if (!input.videoBytes || input.videoBytes.length === 0) {
    throw new Error("Video data is empty.");
  }

  if (!input.videoTitle.trim()) {
    throw new Error("Video title is required.");
  }

  if (input.videoTitle.length > 100 || /[<>]/.test(input.videoTitle)) {
    throw new Error(
      "Video title must be 100 characters or fewer and cannot contain < or >.",
    );
  }

  if (
    input.videoDescription &&
    (input.videoDescription.length > 5000 ||
      /[<>]/.test(input.videoDescription))
  ) {
    throw new Error(
      "Video description must be 5000 characters or fewer and cannot contain < or >.",
    );
  }
}

function getGoogleAdsHeaders(
  accessToken: string,
  configuredLoginCustomerId?: string | null,
): Headers {
  const headers = new Headers();

  headers.set("Authorization", `Bearer ${accessToken}`);
  headers.set(
    "developer-token",
    process.env.GOOGLE_ADS_DEVELOPER_TOKEN ?? "",
  );
  headers.set("Content-Type", "application/json");

  const loginCustomerId = configuredLoginCustomerId?.trim();

  if (loginCustomerId) {
    headers.set(
      "login-customer-id",
      normalizeCustomerId(loginCustomerId),
    );
  }

  return headers;
}
async function readResponseBody(response: Response): Promise<string> {
  return response.text();
}

export async function uploadYouTubeVideoToGoogleAds(
  input: YouTubeVideoUploadInput,
): Promise<YouTubeVideoUploadResult> {
  validateInput(input);

  const customerId = normalizeCustomerId(input.customerId);
  const accessToken = await getGoogleAdsAccessToken(input.refreshToken);

  const startUrl =
    `${GOOGLE_ADS_UPLOAD_BASE}/customers/${customerId}` +
    "/youTubeVideoUploads:create";

  const startHeaders = getGoogleAdsHeaders(
    accessToken,
    input.loginCustomerId,
  );

  startHeaders.set("X-Goog-Upload-Protocol", "resumable");
  startHeaders.set("X-Goog-Upload-Command", "start");
  startHeaders.set(
    "X-Goog-Upload-Header-Content-Length",
    String(input.videoBytes.length),
  );

  const startResponse = await fetch(startUrl, {
    method: "POST",
    headers: startHeaders,
    body: JSON.stringify({
      customer_id: customerId,
      you_tube_video_upload: {
        video_title: input.videoTitle.trim(),
        video_description: input.videoDescription?.trim() ?? "",
        video_privacy: "UNLISTED",
      },
    }),
  });

  if (!startResponse.ok) {
    const errorBody = await readResponseBody(startResponse);

    throw new Error(
      `Google video upload session creation failed (${startResponse.status}): ${errorBody}`,
    );
  }

  const uploadUrl = startResponse.headers.get("x-goog-upload-url");

  if (!uploadUrl) {
    throw new Error(
      "Google did not return a resumable upload URL.",
    );
  }

  const uploadHeaders = new Headers();

  uploadHeaders.set("Authorization", `Bearer ${accessToken}`);
  uploadHeaders.set("Content-Type", "application/octet-stream");
  uploadHeaders.set("X-Goog-Upload-Command", "upload, finalize");
  uploadHeaders.set("X-Goog-Upload-Offset", "0");

  const videoBlob = new Blob([new Uint8Array(input.videoBytes)]);

  const uploadResponse = await fetch(uploadUrl, {
    method: "POST",
    headers: uploadHeaders,
    body: videoBlob,
  });

  const uploadBody = await readResponseBody(uploadResponse);

  if (!uploadResponse.ok) {
    throw new Error(
      `Google video binary upload failed (${uploadResponse.status}): ${uploadBody}`,
    );
  }

  let parsedResponse: Record<string, unknown>;

  try {
    parsedResponse = uploadBody
      ? (JSON.parse(uploadBody) as Record<string, unknown>)
      : {};
  } catch {
    throw new Error(
      "Google returned an invalid response after video upload.",
    );
  }

  const resourceName =
    parsedResponse.resourceName ??
    parsedResponse.resource_name;

  if (
    typeof resourceName !== "string" ||
    !resourceName.startsWith(
      `customers/${customerId}/youTubeVideoUploads/`,
    )
  ) {
    throw new Error(
      "Google video upload succeeded but returned an invalid resource name.",
    );
  }

  return {
    resourceName,
    uploadUrl,
  };
}
