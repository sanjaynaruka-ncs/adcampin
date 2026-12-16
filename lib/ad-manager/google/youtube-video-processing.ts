import { googleAdsRequest } from "./client";

export interface YouTubeVideoProcessingStatus {
  resourceName: string;
  videoId: string | null;
  state: string;
}

interface GoogleAdsSearchResponse {
  results?: Array<{
    youTubeVideoUpload?: {
      resourceName?: string;
      videoId?: string;
      state?: string;
    };
  }>;
}

export async function getYouTubeVideoProcessingStatus(
  refreshToken: string,
  customerId: string,
  uploadResourceName: string,
): Promise<YouTubeVideoProcessingStatus | null> {
  const cleanCustomerId = customerId.replace(/-/g, "").trim();

  if (!/^\d{10}$/.test(cleanCustomerId)) {
    throw new Error("Invalid Google Ads customer ID.");
  }

  const expectedResourcePrefix =
    `customers/${cleanCustomerId}/youTubeVideoUploads/`;

  if (
    !uploadResourceName.startsWith(expectedResourcePrefix) ||
    !/^\d+$/.test(
      uploadResourceName.slice(expectedResourcePrefix.length),
    )
  ) {
    throw new Error("Invalid YouTube video upload resource name.");
  }

  const query = `
    SELECT
      you_tube_video_upload.resource_name,
      you_tube_video_upload.video_id,
      you_tube_video_upload.state
    FROM you_tube_video_upload
    WHERE you_tube_video_upload.resource_name = '${uploadResourceName}'
  `;

  const response = await googleAdsRequest<GoogleAdsSearchResponse>(
    refreshToken,
    cleanCustomerId,
    "googleAds:search",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query }),
    },
  );

  const upload = response.results?.[0]?.youTubeVideoUpload;

  if (!upload?.resourceName || !upload.state) {
    return null;
  }

  return {
    resourceName: upload.resourceName,
    videoId: upload.videoId || null,
    state: upload.state,
  };
}