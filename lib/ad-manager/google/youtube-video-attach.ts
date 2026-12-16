import { googleAdsRequest } from "./client";

interface MutateAssetGroupAssetResponse {
  results?: Array<{
    resourceName?: string;
  }>;
}

export interface AttachYouTubeVideoToAssetGroupInput {
  customerId: string;
  refreshToken: string;
  assetGroupResourceName: string;
  assetResourceName: string;
}

export async function attachYouTubeVideoToAssetGroup(
  input: AttachYouTubeVideoToAssetGroupInput,
): Promise<string> {
  const customerId = input.customerId.replace(/-/g, "").trim();

  if (!/^\d{10}$/.test(customerId)) {
    throw new Error("Invalid Google Ads customer ID.");
  }

  const expectedCustomerPrefix = `customers/${customerId}/`;

  const assetGroupResourceName =
    input.assetGroupResourceName.trim();

  const assetResourceName = input.assetResourceName.trim();

  if (
    !assetGroupResourceName.startsWith(
      `${expectedCustomerPrefix}assetGroups/`,
    ) ||
    !/^\d+$/.test(
      assetGroupResourceName.slice(
        `${expectedCustomerPrefix}assetGroups/`.length,
      ),
    )
  ) {
    throw new Error("Invalid Asset Group resource name.");
  }

  if (
    !assetResourceName.startsWith(
      `${expectedCustomerPrefix}assets/`,
    ) ||
    !/^\d+$/.test(
      assetResourceName.slice(
        `${expectedCustomerPrefix}assets/`.length,
      ),
    )
  ) {
    throw new Error("Invalid Google Ads asset resource name.");
  }

  const response =
    await googleAdsRequest<MutateAssetGroupAssetResponse>(
      input.refreshToken,
      customerId,
      "assetGroupAssets:mutate",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          operations: [
            {
              create: {
                assetGroup: assetGroupResourceName,
                asset: assetResourceName,
                fieldType: "YOUTUBE_VIDEO",
              },
            },
          ],
        }),
      },
    );

  const resourceName = response.results?.[0]?.resourceName;

  if (
    typeof resourceName !== "string" ||
    !resourceName.startsWith(
      `${expectedCustomerPrefix}assetGroupAssets/`,
    )
  ) {
    throw new Error(
      "Google Ads did not return a valid video Asset Group attachment.",
    );
  }

  return resourceName;
}