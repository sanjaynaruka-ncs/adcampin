import { googleAdsRequest } from "./client";

export type PerformanceMaxVideoState =
  | "PENDING"
  | "UPLOADED"
  | "PROCESSED"
  | "FAILED"
  | "REJECTED"
  | "UNAVAILABLE"
  | "UNKNOWN";

export interface PerformanceMaxVideoStatus {
  resourceName: string;
  state: PerformanceMaxVideoState;
  videoId: string | null;
}

interface GoogleAdsSearchResponse {
  results?: Array<{
    youTubeVideoUpload?: {
      resourceName?: string;
      state?: string;
      videoId?: string;
    };
  }>;
}

export async function getPerformanceMaxVideoStatus(
  refreshToken: string,
  customerId: string,
  resourceName: string,
): Promise<PerformanceMaxVideoStatus> {
  const cleanCustomerId = customerId.replace(/-/g, "").trim();

  if (!/^\d{10}$/.test(cleanCustomerId)) {
    throw new Error("Invalid Google Ads customer ID.");
  }

  if (
    !/^customers\/\d+\/youTubeVideoUploads\/\d+$/.test(
      resourceName,
    )
  ) {
    throw new Error("Invalid YouTube video upload resource name.");
  }

  const query = `
    SELECT
      you_tube_video_upload.resource_name,
      you_tube_video_upload.state,
      you_tube_video_upload.video_id
    FROM you_tube_video_upload
    WHERE you_tube_video_upload.resource_name = '${resourceName}'
  `.trim();

  const response = await googleAdsRequest<GoogleAdsSearchResponse>(
    refreshToken,
    cleanCustomerId,
    "googleAds:search",
    {
      method: "POST",
      body: JSON.stringify({ query }),
    },
  );

  const upload = response.results?.[0]?.youTubeVideoUpload;

  if (!upload) {
    throw new Error("Google video upload record was not found.");
  }

  const validStates: PerformanceMaxVideoState[] = [
    "PENDING",
    "UPLOADED",
    "PROCESSED",
    "FAILED",
    "REJECTED",
    "UNAVAILABLE",
  ];

  const state = validStates.includes(
    upload.state as PerformanceMaxVideoState,
  )
    ? (upload.state as PerformanceMaxVideoState)
    : "UNKNOWN";

  return {
    resourceName: upload.resourceName ?? resourceName,
    state,
    videoId: upload.videoId ?? null,
  };
}