import { googleAdsRequest } from "./client";

interface MutateAssetsResponse {
  results?: Array<{
    resourceName?: string;
  }>;
}

export async function createPerformanceMaxYouTubeAsset(
  refreshToken: string,
  customerId: string,
  videoId: string,
  assetName: string,
  loginCustomerId?: string | null,
): Promise<string> {
  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    throw new Error("Invalid YouTube video ID.");
  }

  const response = await googleAdsRequest<MutateAssetsResponse>(
    refreshToken,
    customerId,
    "assets:mutate",
    {
      method: "POST",
      body: JSON.stringify({
        operations: [
          {
            create: {
              name: assetName,
              youtubeVideoAsset: {
                youtubeVideoId: videoId,
              },
            },
          },
        ],
      }),
      loginCustomerId,
    },
  );

  const resourceName = response.results?.[0]?.resourceName;

  if (!resourceName) {
    throw new Error(
      "Google Ads did not return the YouTube asset resource name.",
    );
  }

  return resourceName;
}