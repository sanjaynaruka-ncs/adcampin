
import { validateAppInstallAssets } from "./app-install-assets";
import { googleAdsRequest } from "./client";

export interface AppCampaignReconciliationIdentity {
  platform: "android" | "ios";
  app_store: "GOOGLE_APP_STORE" | "APPLE_APP_STORE";
  app_id: string;
  normalized_url: string;
}

export interface AppCampaignReconciliationAssets {
  headlines: string[];
  descriptions: string[];
}

export interface AppCampaignReconciliationVerificationInput {
  refreshToken: string;
  customerId: string;
  campaignName: string;
  campaignResourceName: string;
  budgetResourceName: string;
  adGroupResourceName: string;
  adResourceName: string;
  expectedDailyBudget: number;
  appStoreIdentity: AppCampaignReconciliationIdentity;
  appAdAssets: AppCampaignReconciliationAssets;
}

export interface AppCampaignReconciliationVerificationResult {
  valid: boolean;
  reason: string | null;
  campaignResourceName: string | null;
  budgetResourceName: string | null;
  adGroupResourceName: string | null;
  adResourceName: string | null;
  verifiedHeadlineCount: number;
  verifiedDescriptionCount: number;
}

interface GoogleAdsTextAsset {
  text?: string;
}

interface GoogleAdsSearchRow {
  campaign?: {
    resourceName?: string;
    name?: string;
    campaignBudget?: string;
    status?: string;
    advertisingChannelType?: string;
    advertisingChannelSubType?: string;
    appCampaignSetting?: {
      appId?: string;
      appStore?: string;
      biddingStrategyGoalType?: string;
    };
  };

  campaignBudget?: {
    resourceName?: string;
    status?: string;
    amountMicros?: string | number;
    explicitlyShared?: boolean;
  };

  adGroup?: {
    resourceName?: string;
    campaign?: string;
    name?: string;
    status?: string;
  };

  adGroupAd?: {
    resourceName?: string;
    adGroup?: string;
    ad?: {
      name?: string;
      type?: string;
      appAd?: {
        headlines?: GoogleAdsTextAsset[];
        descriptions?: GoogleAdsTextAsset[];
      };
    };
  };
}

interface GoogleAdsSearchStreamBatch {
  results?: GoogleAdsSearchRow[];
}

function getRows(
  response: GoogleAdsSearchStreamBatch[],
): GoogleAdsSearchRow[] {
  if (!Array.isArray(response)) {
    throw new Error("Google Ads returned an invalid search response.");
  }

  return response.flatMap((batch) => {
    if (
      !batch ||
      (batch.results !== undefined && !Array.isArray(batch.results))
    ) {
      throw new Error("Google Ads returned an invalid search batch.");
    }

    return batch.results ?? [];
  });
}

function normalizeCustomerId(customerId: string): string {
  return customerId.replace(/-/g, "").trim();
}

function isValidResourceName(
  value: string,
  pattern: RegExp,
): boolean {
  return pattern.test(value);
}

function escapeGaqlString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function validateAppIdentity(
  identity: AppCampaignReconciliationIdentity,
): string | null {
  if (
    !identity ||
    typeof identity !== "object" ||
    typeof identity.app_id !== "string" ||
    typeof identity.normalized_url !== "string"
  ) {
    return "Saved App Store identity is missing or invalid.";
  }

  let parsedUrl: URL;

  try {
    parsedUrl = new URL(identity.normalized_url);
  } catch {
    return "Saved App Store URL is invalid.";
  }

  if (parsedUrl.protocol !== "https:") {
    return "Saved App Store URL must use HTTPS.";
  }

  if (
    identity.platform === "android" &&
    identity.app_store === "GOOGLE_APP_STORE"
  ) {
    if (
      !/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(
        identity.app_id,
      )
    ) {
      return "Saved Google Play package name is invalid.";
    }

    if (
      parsedUrl.hostname !== "play.google.com" ||
      parsedUrl.pathname !== "/store/apps/details" ||
      parsedUrl.searchParams.get("id") !== identity.app_id
    ) {
      return "Saved Google Play URL does not match the package name.";
    }

    return null;
  }

  if (
    identity.platform === "ios" &&
    identity.app_store === "APPLE_APP_STORE"
  ) {
    if (!/^\d+$/.test(identity.app_id)) {
      return "Saved Apple App Store ID is invalid.";
    }

    if (
      parsedUrl.hostname !== "apps.apple.com" ||
      !new RegExp(`/id${identity.app_id}(?:$|/)`).test(
        parsedUrl.pathname,
      )
    ) {
      return "Saved Apple App Store URL does not match the App Store ID.";
    }

    return null;
  }

  return "Saved platform and App Store combination is invalid.";
}

function normalizeTextList(
  assets: GoogleAdsTextAsset[] | undefined,
): string[] | null {
  if (!Array.isArray(assets)) {
    return null;
  }

  const normalized: string[] = [];

  for (const asset of assets) {
    if (
      !asset ||
      typeof asset.text !== "string" ||
      !asset.text.trim()
    ) {
      return null;
    }

    normalized.push(asset.text.trim());
  }

  return normalized;
}

function sameTextSet(
  expected: string[],
  actual: string[],
): boolean {
  if (expected.length !== actual.length) {
    return false;
  }

  const normalize = (value: string) =>
    value.trim().toLocaleLowerCase();

  const expectedSet = expected.map(normalize).sort();
  const actualSet = actual.map(normalize).sort();

  return expectedSet.every(
    (value, index) => value === actualSet[index],
  );
}

function failure(
  reason: string,
): AppCampaignReconciliationVerificationResult {
  return {
    valid: false,
    reason,
    campaignResourceName: null,
    budgetResourceName: null,
    adGroupResourceName: null,
    adResourceName: null,
    verifiedHeadlineCount: 0,
    verifiedDescriptionCount: 0,
  };
}

export async function verifyAppCampaignReconciliation(
  input: AppCampaignReconciliationVerificationInput,
  requestFn: typeof googleAdsRequest = googleAdsRequest,
): Promise<AppCampaignReconciliationVerificationResult> {
  try {
    if (
      !input ||
      typeof input !== "object" ||
      !input.refreshToken?.trim()
    ) {
      return failure("Google Ads credentials are missing.");
    }

    const customerId = normalizeCustomerId(input.customerId);

    if (!/^\d{10}$/.test(customerId)) {
      return failure("Google Ads customer ID is invalid.");
    }

    if (
      typeof input.campaignName !== "string" ||
      !input.campaignName.trim()
    ) {
      return failure("Saved campaign name is missing.");
    }

    if (
      !Number.isFinite(input.expectedDailyBudget) ||
      input.expectedDailyBudget <= 0
    ) {
      return failure("Expected daily budget is invalid.");
    }

    const expectedBudgetMicros = Math.round(
      input.expectedDailyBudget * 1_000_000,
    );

    if (
      !Number.isSafeInteger(expectedBudgetMicros) ||
      expectedBudgetMicros <= 0
    ) {
      return failure("Expected daily budget micros are invalid.");
    }

    let campaignResourceName =
      input.campaignResourceName?.trim() ?? "";

    let budgetResourceName =
      input.budgetResourceName?.trim() ?? "";

    let adGroupResourceName =
      input.adGroupResourceName?.trim() ?? "";

    let adResourceName =
      input.adResourceName?.trim() ?? "";

    const campaignResourcePattern = new RegExp(
      `^customers/${customerId}/campaigns/\\d+$`,
    );

    const budgetResourcePattern = new RegExp(
      `^customers/${customerId}/campaignBudgets/\\d+$`,
    );

    const adGroupResourcePattern = new RegExp(
      `^customers/${customerId}/adGroups/\\d+$`,
    );

    const adResourcePattern = new RegExp(
      `^customers/${customerId}/adGroupAds/\\d+~\\d+$`,
    );

    if (
      (campaignResourceName &&
        !isValidResourceName(
          campaignResourceName,
          campaignResourcePattern,
        )) ||
      (budgetResourceName &&
        !isValidResourceName(
          budgetResourceName,
          budgetResourcePattern,
        )) ||
      (adGroupResourceName &&
        !isValidResourceName(
          adGroupResourceName,
          adGroupResourcePattern,
        )) ||
      (adResourceName &&
        !isValidResourceName(
          adResourceName,
          adResourcePattern,
        ))
    ) {
      return failure(
        "A saved Google Ads resource name is invalid or belongs to another customer.",
      );
    }

    if (adGroupResourceName && adResourceName) {
      const adGroupId = adGroupResourceName.split("/").pop();
      const adResourceId = adResourceName.split("/").pop();

      if (
        !adGroupId ||
        !adResourceId?.startsWith(`${adGroupId}~`)
      ) {
        return failure(
          "The saved App ad resource does not belong to the saved ad group.",
        );
      }
    }

    if (adGroupResourceName && adResourceName) {
      const adGroupId = adGroupResourceName.split("/").pop();
      const adResourceId = adResourceName.split("/").pop();

      if (
        !adGroupId ||
        !adResourceId?.startsWith(`${adGroupId}~`)
      ) {
        return failure(
          "The saved App ad resource does not belong to the saved ad group.",
        );
      }
    }

    const identityError = validateAppIdentity(
      input.appStoreIdentity,
    );

    if (identityError) {
      return failure(identityError);
    }

    const assetValidation = validateAppInstallAssets(
      input.appAdAssets,
    );

    if (!assetValidation.valid) {
      return failure(
        "Saved App ad assets are invalid: " +
          assetValidation.issues
            .map((issue) => issue.message)
            .join(" "),
      );
    }

    const expectedHeadlines =
      input.appAdAssets.headlines.map((text) => text.trim());

    const expectedDescriptions =
      input.appAdAssets.descriptions.map((text) => text.trim());

    const identity = input.appStoreIdentity;

    // 1. Verify or safely discover the exact campaign and App configuration.
    const campaignWhere = campaignResourceName
      ? `campaign.resource_name = '${campaignResourceName}'`
      : `campaign.name = '${escapeGaqlString(input.campaignName.trim())}'`;

    const campaignResponse =
      await requestFn<GoogleAdsSearchStreamBatch[]>(
        input.refreshToken,
        customerId,
        "googleAds:searchStream",
        {
          method: "POST",
          body: JSON.stringify({
            query: `
              SELECT
                campaign.resource_name,
                campaign.name,
                campaign.campaign_budget,
                campaign.status,
                campaign.advertising_channel_type,
                campaign.advertising_channel_sub_type,
                campaign.app_campaign_setting.app_id,
                campaign.app_campaign_setting.app_store,
                campaign.app_campaign_setting.bidding_strategy_goal_type
              FROM campaign
              WHERE ${campaignWhere}
              LIMIT 2
            `,
          }),
        },
      );

    const campaignRows = getRows(campaignResponse);

    if (campaignRows.length !== 1) {
      return failure(
        campaignRows.length === 0
          ? "The expected App campaign was not found in the Google Ads account."
          : "More than one campaign matches the saved campaign identity. Automatic reconciliation is blocked.",
      );
    }

    const campaign = campaignRows[0].campaign;

    const discoveredCampaignResourceName =
      campaign?.resourceName ?? "";

    const discoveredBudgetResourceName =
      campaign?.campaignBudget ?? "";

    if (
      !campaign ||
      !discoveredCampaignResourceName ||
      !isValidResourceName(
        discoveredCampaignResourceName,
        campaignResourcePattern,
      ) ||
      (campaignResourceName &&
        discoveredCampaignResourceName !== campaignResourceName) ||
      !discoveredBudgetResourceName ||
      !isValidResourceName(
        discoveredBudgetResourceName,
        budgetResourcePattern,
      ) ||
      (budgetResourceName &&
        discoveredBudgetResourceName !== budgetResourceName) ||
      campaign.name !== input.campaignName ||
      campaign.status !== "PAUSED" ||
      campaign.advertisingChannelType !== "MULTI_CHANNEL" ||
      campaign.advertisingChannelSubType !== "APP_CAMPAIGN" ||
      campaign.appCampaignSetting?.appId !== identity.app_id ||
      campaign.appCampaignSetting?.appStore !== identity.app_store ||
      campaign.appCampaignSetting?.biddingStrategyGoalType !==
        "OPTIMIZE_INSTALLS_WITHOUT_TARGET_INSTALL_COST"
    ) {
      return failure(
        "The live campaign does not match the saved App campaign configuration, resource ownership, or paused status.",
      );
    }

    campaignResourceName = discoveredCampaignResourceName;
    budgetResourceName = discoveredBudgetResourceName;

    // 2. Verify the dedicated campaign budget.
    const budgetResponse =
      await requestFn<GoogleAdsSearchStreamBatch[]>(
        input.refreshToken,
        customerId,
        "googleAds:searchStream",
        {
          method: "POST",
          body: JSON.stringify({
            query: `
              SELECT
                campaign_budget.resource_name,
                campaign_budget.status,
                campaign_budget.amount_micros,
                campaign_budget.explicitly_shared
              FROM campaign_budget
              WHERE campaign_budget.resource_name = '${budgetResourceName}'
              LIMIT 1
            `,
          }),
        },
      );

    const budgetRows = getRows(budgetResponse);

    if (budgetRows.length !== 1) {
      return failure(
        "The exact App campaign budget could not be uniquely verified.",
      );
    }

    const budget = budgetRows[0].campaignBudget;

    if (
      budget?.resourceName !== budgetResourceName ||
      !isValidResourceName(
        budget.resourceName,
        budgetResourcePattern,
      ) ||
      budget.status !== "ENABLED" ||
      Number(budget.amountMicros) !== expectedBudgetMicros ||
      budget.explicitlyShared !== false
    ) {
      return failure(
        "The live campaign budget does not match the saved dedicated budget configuration.",
      );
    }

    // 3. Verify or safely discover the exact paused App ad group.
    const expectedAdGroupName = `${input.campaignName.trim()} App Ad Group`;

    const adGroupWhere = adGroupResourceName
      ? `ad_group.resource_name = '${adGroupResourceName}'`
      : [
          `ad_group.campaign = '${campaignResourceName}'`,
          `ad_group.name = '${escapeGaqlString(expectedAdGroupName)}'`,
        ].join(" AND ");

    const adGroupResponse =
      await requestFn<GoogleAdsSearchStreamBatch[]>(
        input.refreshToken,
        customerId,
        "googleAds:searchStream",
        {
          method: "POST",
          body: JSON.stringify({
            query: `
              SELECT
                ad_group.resource_name,
                ad_group.campaign,
                ad_group.name,
                ad_group.status
              FROM ad_group
              WHERE ${adGroupWhere}
              LIMIT 2
            `,
          }),
        },
      );

    const adGroupRows = getRows(adGroupResponse);

    if (adGroupRows.length !== 1) {
      return failure(
        adGroupRows.length === 0
          ? "The expected App ad group was not found in the verified campaign."
          : "More than one App ad group matches the expected campaign and name. Automatic reconciliation is blocked.",
      );
    }

    const adGroup = adGroupRows[0].adGroup;
    const discoveredAdGroupResourceName =
      adGroup?.resourceName ?? "";

if (
  !adGroup ||
  !discoveredAdGroupResourceName ||
  !isValidResourceName(
    discoveredAdGroupResourceName,
    adGroupResourcePattern,
  ) ||
  (adGroupResourceName &&
    adGroup.resourceName !== adGroupResourceName) ||
  adGroup.campaign !== campaignResourceName ||
  adGroup.name !== expectedAdGroupName ||
  adGroup.status !== "PAUSED"
) {
  return failure(
    "The live App ad group does not belong to the verified campaign or is not paused.",
  );
}

    adGroupResourceName = discoveredAdGroupResourceName;

    // 4. Verify or safely discover the exact App ad and its text assets.
    const expectedAdName = `${input.campaignName.trim()} App Install Ad`;

    const adWhere = adResourceName
      ? `ad_group_ad.resource_name = '${adResourceName}'`
      : [
          `ad_group_ad.ad_group = '${adGroupResourceName}'`,
          `ad_group_ad.ad.name = '${escapeGaqlString(expectedAdName)}'`,
        ].join(" AND ");

    const adResponse =
      await requestFn<GoogleAdsSearchStreamBatch[]>(
        input.refreshToken,
        customerId,
        "googleAds:searchStream",
        {
          method: "POST",
          body: JSON.stringify({
            query: `
              SELECT
                ad_group_ad.resource_name,
                ad_group_ad.ad_group,
                ad_group_ad.ad.name,
                ad_group_ad.ad.type,
                ad_group_ad.ad.app_ad.headlines,
                ad_group_ad.ad.app_ad.descriptions
              FROM ad_group_ad
              WHERE ${adWhere}
              LIMIT 2
            `,
          }),
        },
      );

    const adRows = getRows(adResponse);

    if (adRows.length !== 1) {
      return failure(
        adRows.length === 0
          ? "The expected App Install ad was not found in the verified ad group."
          : "More than one App Install ad matches the expected ad group and name. Automatic reconciliation is blocked.",
      );
    }

    const adGroupAd = adRows[0].adGroupAd;
    const discoveredAdResourceName =
      adGroupAd?.resourceName ?? "";

if (
  !adGroupAd ||
  !discoveredAdResourceName ||
  !isValidResourceName(
    discoveredAdResourceName,
    adResourcePattern,
  ) ||
  (adResourceName &&
    adGroupAd.resourceName !== adResourceName) ||
  adGroupAd.adGroup !== adGroupResourceName ||
  !adGroupAd.ad ||
  adGroupAd.ad.name !== expectedAdName ||
  adGroupAd.ad.type !== "APP_AD"
) {
  return failure(
    "The live ad does not match the saved App ad resource or ad group.",
  );
}

    const discoveredAdGroupId =
      adGroupResourceName.split("/").pop();
    const discoveredAdId =
      discoveredAdResourceName.split("/").pop();

    if (
      !discoveredAdGroupId ||
      !discoveredAdId?.startsWith(`${discoveredAdGroupId}~`)
    ) {
      return failure(
        "The discovered App ad resource does not belong to the verified ad group.",
      );
    }

    adResourceName = discoveredAdResourceName;

    const actualHeadlines = normalizeTextList(
      adGroupAd.ad.appAd?.headlines,
    );

    const actualDescriptions = normalizeTextList(
      adGroupAd.ad.appAd?.descriptions,
    );

    if (
      !actualHeadlines ||
      !actualDescriptions ||
      !sameTextSet(expectedHeadlines, actualHeadlines) ||
      !sameTextSet(expectedDescriptions, actualDescriptions)
    ) {
      return failure(
        "The live App ad headlines or descriptions do not exactly match the saved assets.",
      );
    }

    return {
      valid: true,
      reason: null,
      campaignResourceName,
      budgetResourceName,
      adGroupResourceName,
      adResourceName,
      verifiedHeadlineCount: actualHeadlines.length,
      verifiedDescriptionCount: actualDescriptions.length,
    };
  } catch (error) {
    return failure(
      error instanceof Error
        ? `Read-only App campaign verification failed: ${error.message}`
        : "Read-only App campaign verification failed.",
    );
  }
}
