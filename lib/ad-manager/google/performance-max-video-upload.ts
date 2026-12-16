import { getGoogleAdsAccessToken } from "./client";

export interface GoogleAdsVideoUploadResult {
  resourceName: string;
}

function cleanCustomerId(customerId: string): string {
  return customerId.replace(/-/g, "").trim();
}

export async function uploadPerformanceMaxVideo(
  refreshToken: string,
  customerId: string,
  videoBytes: Buffer,
  videoTitle: string,
  loginCustomerId?: string | null,
): Promise<GoogleAdsVideoUploadResult> {
  const normalizedCustomerId = cleanCustomerId(customerId);

  if (!/^\d{10}$/.test(normalizedCustomerId)) {
    throw new Error("A valid Google Ads customer ID is required.");
  }

  if (!videoBytes.length) {
    throw new Error("The video file is empty.");
  }

  const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN?.trim();

  if (!developerToken) {
    throw new Error("GOOGLE_ADS_DEVELOPER_TOKEN is not configured.");
  }

  const configuredLoginCustomerId = loginCustomerId?.trim();

  const normalizedLoginCustomerId =
    configuredLoginCustomerId
      ? cleanCustomerId(configuredLoginCustomerId)
      : null;

  const accessToken = await getGoogleAdsAccessToken(refreshToken);

  const uploadEndpoint =
    `https://googleads.googleapis.com/resumable/upload/v25/customers/${normalizedCustomerId}/youTubeVideoUploads:create`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
    "developer-token": developerToken,
    "X-Goog-Upload-Protocol": "resumable",
    "X-Goog-Upload-Command": "start",
    "X-Goog-Upload-Header-Content-Length": String(videoBytes.length),
  };

  if (normalizedLoginCustomerId) {
    headers["login-customer-id"] = normalizedLoginCustomerId;
  }

  const safeTitle = videoTitle
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, 100);

  if (!safeTitle) {
    throw new Error("A valid video title is required.");
  }

  const startResponse = await fetch(uploadEndpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      customer_id: normalizedCustomerId,
      you_tube_video_upload: {
        video_title: safeTitle,
        video_privacy: "UNLISTED",
      },
    }),
  });

  if (!startResponse.ok) {
    const errorText = await startResponse.text();

    throw new Error(
      `Google video upload initialization failed (${startResponse.status}): ${errorText}`,
    );
  }

  const uploadUrl = startResponse.headers.get("x-goog-upload-url");

  if (!uploadUrl) {
    throw new Error(
      "Google did not return a resumable video upload URL.",
    );
  }

  const parsedUploadUrl = new URL(uploadUrl);

  if (
    parsedUploadUrl.protocol !== "https:" ||
    !(
      parsedUploadUrl.hostname === "googleapis.com" ||
      parsedUploadUrl.hostname.endsWith(".googleapis.com")
    )
  ) {
    throw new Error("Google returned an invalid video upload URL.");
  }

  const finalizeResponse = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/octet-stream",
      "developer-token": developerToken,
      ...(normalizedLoginCustomerId
        ? {
            "login-customer-id": normalizedLoginCustomerId,
          }
        : {}),
      "X-Goog-Upload-Command": "upload, finalize",
      "X-Goog-Upload-Offset": "0",
    },
    body: new Uint8Array(videoBytes),
  });

  if (!finalizeResponse.ok) {
    const errorText = await finalizeResponse.text();

    throw new Error(
      `Google video upload failed (${finalizeResponse.status}): ${errorText}`,
    );
  }

  const responseText = await finalizeResponse.text();

  console.log(
    "[PMax video upload] Finalize response:",
    responseText.slice(0, 3000),
  );

  let result: { resourceName?: string };

  try {
    result = JSON.parse(responseText);
  } catch {
    throw new Error(
      `Google video upload returned invalid JSON: ${responseText.slice(0, 1000)}`,
    );
  }

  if (
    typeof result.resourceName !== "string" ||
    !result.resourceName
  ) {
    throw new Error(
      `Google did not return a video upload resource name. Response: ${responseText.slice(0, 1000)}`,
    );
  }

  return {
    resourceName: result.resourceName,
  };
}