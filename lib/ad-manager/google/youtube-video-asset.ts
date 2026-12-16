import { googleAdsRequest } from "./client";

interface MutateAssetResponse {
  results?: Array<{
    resourceName?: string;
  }>;
}

export interface CreateYouTubeVideoAssetInput {
  customerId: string;
  refreshToken: string;
  videoId: string;
  videoTitle: string;
}

export async function createYouTubeVideoAsset(
  input: CreateYouTubeVideoAssetInput,
): Promise<string> {
  const customerId = input.customerId.replace(/-/g, "").trim();
  const videoId = input.videoId.trim();
  const videoTitle = input.videoTitle.trim();

  if (!/^\d{10}$/.test(customerId)) {
    throw new Error("Invalid Google Ads customer ID.");
  }

  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    throw new Error("Invalid YouTube video ID.");
  }

  if (!videoTitle) {
    throw new Error("Video title is required.");
  }

  const response = await googleAdsRequest<MutateAssetResponse>(
    input.refreshToken,
    customerId,
    "assets:mutate",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        operations: [
          {
            create: {
              name: videoTitle,
              youtubeVideoAsset: {
                youtubeVideoId: videoId,
              },
            },
          },
        ],
      }),
    },
  );

  const assetResourceName = response.results?.[0]?.resourceName;

  if (
    typeof assetResourceName !== "string" ||
    !assetResourceName.startsWith(
      `customers/${customerId}/assets/`,
    )
  ) {
    throw new Error(
      "Google Ads did not return a valid video asset resource name.",
    );
  }

  return assetResourceName;
}