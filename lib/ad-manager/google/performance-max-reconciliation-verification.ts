
import { googleAdsRequest } from "./client";

export type PerformanceMaxReconciliationAssetField =
  | "businessName"
  | "headlines"
  | "longHeadlines"
  | "descriptions"
  | "landscapeImages"
  | "squareImages"
  | "portraitImages"
  | "logos";

export interface PerformanceMaxReconciliationAssetAssociation {
  field: PerformanceMaxReconciliationAssetField;
  resource_name: string;
}

export interface PerformanceMaxReconciliationVerificationInput {

  refreshToken: string;

  customerId: string;

  campaignName: string;

  campaignResourceName: string;

  assetGroupResourceName: string;

  budgetResourceName: string;

  expectedDailyBudget: number;

  assetUploadComplete: boolean;

  assetAssociations: PerformanceMaxReconciliationAssetAssociation[];

  youtubeVideoAssetResourceName?: string;

  youtubeVideoAssetResourceNames?: string[];

  sitelinkResourceNames: string[];

}

export interface PerformanceMaxReconciliationVerificationResult {
  valid: boolean;
  reason: string | null;
  campaignResourceName: string | null;
  assetGroupResourceName: string | null;
  budgetResourceName: string;
  verifiedCampaignAssociations: number;
  verifiedAssetGroupAssociations: number;
}

interface GoogleAdsSearchRow {
  campaign?: {
    resourceName?: string;
    name?: string;
    campaignBudget?: string;
    status?: string;
  };
  campaignBudget?: {
    resourceName?: string;
    status?: string;
    amountMicros?: string | number;
  };
  assetGroup?: {
    resourceName?: string;
    campaign?: string;
    status?: string;
  };
  campaignAsset?: {
    campaign?: string;
    asset?: string;
    fieldType?: string;
  };
  assetGroupAsset?: {
    assetGroup?: string;
    asset?: string;
    fieldType?: string;
  };
}

interface GoogleAdsSearchStreamBatch {
  results?: GoogleAdsSearchRow[];
}

type AssociationLocation = "campaign" | "asset_group";

interface ExpectedAssociation {
  location: AssociationLocation;
  assetResourceName: string;
  fieldType: string;
}

const FIELD_MAPPING: Record<
  PerformanceMaxReconciliationAssetField,
  {
    location: AssociationLocation;
    fieldType: string;
  }
> = {
  businessName: {
    location: "campaign",
    fieldType: "BUSINESS_NAME",
  },
  logos: {
    location: "campaign",
    fieldType: "LOGO",
  },
  headlines: {
    location: "asset_group",
    fieldType: "HEADLINE",
  },
  longHeadlines: {
    location: "asset_group",
    fieldType: "LONG_HEADLINE",
  },
  descriptions: {
    location: "asset_group",
    fieldType: "DESCRIPTION",
  },
  landscapeImages: {
    location: "asset_group",
    fieldType: "MARKETING_IMAGE",
  },
  squareImages: {
    location: "asset_group",
    fieldType: "SQUARE_MARKETING_IMAGE",
  },
  portraitImages: {
    location: "asset_group",
    fieldType: "PORTRAIT_MARKETING_IMAGE",
  },
};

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

function isValidResourceName(
  value: string,
  pattern: RegExp,
): boolean {
  return pattern.test(value);
}
function buildExpectedAssociations(
  customerId: string,
  associations: PerformanceMaxReconciliationAssetAssociation[],
  youtubeVideoAssetResourceName?: string,
  youtubeVideoAssetResourceNames?: string[],
): ExpectedAssociation[] | null {
  if (!Array.isArray(associations) || associations.length === 0) {
    return null;
  }

  const expected: ExpectedAssociation[] = [];
  const seen = new Set<string>();

  for (const association of associations) {
    if (
      !association ||
      typeof association.field !== "string" ||
      typeof association.resource_name !== "string"
    ) {
      return null;
    }

    const mapping = FIELD_MAPPING[association.field];

    if (!mapping) {
      return null;
    }

    const assetResourceName = association.resource_name.trim();

    if (
      !isValidResourceName(
        assetResourceName,
        new RegExp(`^customers/${customerId}/assets/\\d+$`),
      )
    ) {
      return null;
    }

    const key = [
      mapping.location,
      assetResourceName,
      mapping.fieldType,
    ].join("|");

    if (seen.has(key)) {
      return null;
    }

    seen.add(key);

    expected.push({
      location: mapping.location,
      assetResourceName,
      fieldType: mapping.fieldType,
    });
  }

  const combinedVideoAssetResourceNames = [
    ...(youtubeVideoAssetResourceName
      ? [youtubeVideoAssetResourceName]
      : []),
    ...(youtubeVideoAssetResourceNames ?? []),
  ];

  for (const resourceName of [
    ...new Set(combinedVideoAssetResourceNames),
  ]) {
    const videoAssetResourceName = resourceName.trim();

    if (
      !isValidResourceName(
        videoAssetResourceName,
        new RegExp(`^customers/${customerId}/assets/\\d+$`),
      )
    ) {
      return null;
    }

    const videoKey = [
      "asset_group",
      videoAssetResourceName,
      "YOUTUBE_VIDEO",
    ].join("|");

    if (seen.has(videoKey)) {
      return null;
    }

    seen.add(videoKey);

    expected.push({
      location: "asset_group",
      assetResourceName: videoAssetResourceName,
      fieldType: "YOUTUBE_VIDEO",
    });
  }

  return expected;
}

export async function verifyPerformanceMaxReconciliation(
  input: PerformanceMaxReconciliationVerificationInput,
  requestFn: typeof googleAdsRequest = googleAdsRequest,
): Promise<PerformanceMaxReconciliationVerificationResult> {
  const customerId = input.customerId.replace(/-/g, "").trim();
  const campaignName = input.campaignName.trim();
  const campaignResourceName = input.campaignResourceName.trim();
  const assetGroupResourceName = input.assetGroupResourceName.trim();
  const budgetResourceName = input.budgetResourceName.trim();

  const invalid = (
    reason: string,
    verifiedCampaignAssociations = 0,
    verifiedAssetGroupAssociations = 0,
  ): PerformanceMaxReconciliationVerificationResult => ({
    valid: false,
    reason,
    campaignResourceName: campaignResourceName || null,
    assetGroupResourceName: assetGroupResourceName || null,
    budgetResourceName,
    verifiedCampaignAssociations,
    verifiedAssetGroupAssociations,
  });

  // ---------------------------------------------------------
  // 1. Validate all recorded input before making API requests.
  // ---------------------------------------------------------

  if (!/^\d{10}$/.test(customerId)) {
    return invalid("A valid Google Ads customer ID is required.");
  }

  if (!campaignName) {
    return invalid("The original Performance Max campaign name is missing.");
  }

  if (
    !isValidResourceName(
      campaignResourceName,
      new RegExp(`^customers/${customerId}/campaigns/\\d+$`),
    )
  ) {
    return invalid(
      "The recorded Performance Max campaign resource is missing or invalid.",
    );
  }

  if (
    !isValidResourceName(
      assetGroupResourceName,
      new RegExp(`^customers/${customerId}/assetGroups/\\d+$`),
    )
  ) {
    return invalid(
      "The recorded Performance Max asset group resource is missing or invalid.",
    );
  }

  if (
    !isValidResourceName(
      budgetResourceName,
      new RegExp(`^customers/${customerId}/campaignBudgets/\\d+$`),
    )
  ) {
    return invalid(
      "The recorded campaign budget resource does not belong to this Google Ads customer.",
    );
  }

  if (
    !Number.isFinite(input.expectedDailyBudget) ||
    input.expectedDailyBudget < 100
  ) {
    return invalid("The expected daily budget is invalid.");
  }

  if (input.assetUploadComplete !== true) {
    return invalid(
      "Performance Max asset upload was not confirmed complete. Manual reconciliation is required.",
    );
  }

const expectedAssociations = buildExpectedAssociations(
  customerId,
  input.assetAssociations,
  input.youtubeVideoAssetResourceName,
  input.youtubeVideoAssetResourceNames,
);
if (!expectedAssociations) {
  return invalid(
    "The recorded Performance Max asset association mapping is missing, duplicated, or invalid.",
  );
}

const sitelinkResourceNames = input.sitelinkResourceNames;

if (
  !Array.isArray(sitelinkResourceNames) ||
  sitelinkResourceNames.length !== 6 ||
  new Set(sitelinkResourceNames).size !== 6 ||
  sitelinkResourceNames.some(
    (resourceName) =>
      typeof resourceName !== "string" ||
      !new RegExp(`^customers/${customerId}/assets/\\d+$`).test(
        resourceName.trim(),
      ),
  )
) {
  return invalid(
    "The recorded campaign sitelink mapping is missing, duplicated, or invalid.",
  );
}

  const expectedCampaignAssociations = expectedAssociations.filter(
    (association) => association.location === "campaign",
  );

  const expectedAssetGroupAssociations = expectedAssociations.filter(
    (association) => association.location === "asset_group",
  );

  if (
    expectedCampaignAssociations.length === 0 ||
    expectedAssetGroupAssociations.length === 0
  ) {
    return invalid(
      "The recorded Performance Max mapping does not contain both campaign-level and asset-group-level associations.",
    );
  }

  // ---------------------------------------------------------
  // 2. Verify the campaign and its budget.
  // ---------------------------------------------------------

  const campaignQuery = `
    SELECT
      campaign.resource_name,
      campaign.name,
      campaign.campaign_budget,
      campaign.status
    FROM campaign
    WHERE campaign.resource_name = '${campaignResourceName}'
    LIMIT 1
  `;

  let campaignRows: GoogleAdsSearchRow[];

  try {
    const response = await requestFn<GoogleAdsSearchStreamBatch[]>(
      input.refreshToken,
      customerId,
      "googleAds:searchStream",
      {
        method: "POST",
        body: JSON.stringify({ query: campaignQuery }),
      },
    );

    campaignRows = getRows(response);
  } catch {
    return invalid(
      "Google Ads campaign verification failed. Manual reconciliation is required.",
    );
  }

  if (campaignRows.length !== 1) {
    return invalid(
      "The recorded Performance Max campaign could not be verified uniquely.",
    );
  }

  const campaign = campaignRows[0].campaign;

  if (
    campaign?.resourceName !== campaignResourceName ||
    campaign.name !== campaignName ||
    campaign.campaignBudget !== budgetResourceName ||
    campaign.status !== "PAUSED"
  ) {
    return invalid(
      "The existing campaign name, resource, budget, or PAUSED status does not match the recorded operation.",
    );
  }

  // ---------------------------------------------------------
  // 3. Verify the actual campaign budget.
  // ---------------------------------------------------------

  const budgetQuery = `
    SELECT
      campaign_budget.resource_name,
      campaign_budget.status,
      campaign_budget.amount_micros
    FROM campaign_budget
    WHERE campaign_budget.resource_name = '${budgetResourceName}'
    LIMIT 1
  `;

  let budgetRows: GoogleAdsSearchRow[];

  try {
    const response = await requestFn<GoogleAdsSearchStreamBatch[]>(
      input.refreshToken,
      customerId,
      "googleAds:searchStream",
      {
        method: "POST",
        body: JSON.stringify({ query: budgetQuery }),
      },
    );

    budgetRows = getRows(response);
  } catch {
    return invalid(
      "Google Ads campaign budget verification failed. Manual reconciliation is required.",
    );
  }

  if (budgetRows.length !== 1) {
    return invalid("The recorded campaign budget could not be verified.");
  }

  const budget = budgetRows[0].campaignBudget;
  const expectedAmountMicros = Math.round(
    input.expectedDailyBudget * 1_000_000,
  );

  if (
    budget?.resourceName !== budgetResourceName ||
    budget.status !== "ENABLED" ||
    Number(budget.amountMicros) !== expectedAmountMicros
  ) {
    return invalid(
      "The existing campaign budget is disabled or does not match the expected daily budget.",
    );
  }

  // ---------------------------------------------------------
  // 4. Verify the asset group belongs to this campaign.
  // ---------------------------------------------------------

  const assetGroupQuery = `
    SELECT
      asset_group.resource_name,
      asset_group.campaign,
      asset_group.status
    FROM asset_group
    WHERE asset_group.resource_name = '${assetGroupResourceName}'
    LIMIT 1
  `;

  let assetGroupRows: GoogleAdsSearchRow[];

  try {
    const response = await requestFn<GoogleAdsSearchStreamBatch[]>(
      input.refreshToken,
      customerId,
      "googleAds:searchStream",
      {
        method: "POST",
        body: JSON.stringify({ query: assetGroupQuery }),
      },
    );

    assetGroupRows = getRows(response);
  } catch {
    return invalid(
      "Google Ads asset group verification failed. Manual reconciliation is required.",
    );
  }

  if (assetGroupRows.length !== 1) {
    return invalid(
      "The recorded Performance Max asset group could not be verified uniquely.",
    );
  }

  const assetGroup = assetGroupRows[0].assetGroup;

  if (
    assetGroup?.resourceName !== assetGroupResourceName ||
    assetGroup.campaign !== campaignResourceName ||
    assetGroup.status !== "PAUSED"
  ) {
    return invalid(
      "The recorded asset group does not belong to the verified campaign or is not PAUSED.",
    );
  }

  // ---------------------------------------------------------
  // 5. Verify campaign-level asset associations.
  // ---------------------------------------------------------

  const campaignAssetQuery = `
    SELECT
      campaign_asset.campaign,
      campaign_asset.asset,
      campaign_asset.field_type
    FROM campaign_asset
    WHERE campaign_asset.campaign = '${campaignResourceName}'
  `;

  let campaignAssetRows: GoogleAdsSearchRow[];

  try {
    const response = await requestFn<GoogleAdsSearchStreamBatch[]>(
      input.refreshToken,
      customerId,
      "googleAds:searchStream",
      {
        method: "POST",
        body: JSON.stringify({ query: campaignAssetQuery }),
      },
    );

    campaignAssetRows = getRows(response);
  } catch {
    return invalid(
      "Google Ads campaign-level asset association verification failed.",
    );
  }

  const actualCampaignAssociations = new Set<string>();

  for (const row of campaignAssetRows) {
    const association = row.campaignAsset;

    if (
      association?.campaign !== campaignResourceName ||
      typeof association.asset !== "string" ||
      typeof association.fieldType !== "string"
    ) {
      return invalid(
        "Google Ads returned an incomplete campaign-level asset association.",
      );
    }

    const key = [
      association.asset,
      association.fieldType,
    ].join("|");

    if (actualCampaignAssociations.has(key)) {
      return invalid(
        "Google Ads returned duplicate campaign-level asset associations.",
      );
    }

    actualCampaignAssociations.add(key);
  }

const expectedCampaignKeys = new Set([
  ...expectedCampaignAssociations.map((association) =>
    [
      association.assetResourceName,
      association.fieldType,
    ].join("|"),
  ),
  ...sitelinkResourceNames.map((resourceName) =>
    [
      resourceName.trim(),
      "SITELINK",
    ].join("|"),
  ),
]);

  if (
    actualCampaignAssociations.size !== expectedCampaignKeys.size ||
    [...actualCampaignAssociations].some(
      (key) => !expectedCampaignKeys.has(key),
    )
  ) {
    console.error("[PMax Reconciliation] Campaign asset association mismatch:", {
      campaignResourceName,
      actualCount: actualCampaignAssociations.size,
      expectedCount: expectedCampaignKeys.size,
      actualAssociations: [...actualCampaignAssociations],
      expectedAssociations: [...expectedCampaignKeys],
      missingAssociations: [...expectedCampaignKeys].filter(
        (key) => !actualCampaignAssociations.has(key),
      ),
      unexpectedAssociations: [...actualCampaignAssociations].filter(
        (key) => !expectedCampaignKeys.has(key),
      ),
    });

    return invalid(
      "The actual campaign-level asset associations do not exactly match the recorded asset mapping.",
    );
  }

  // ---------------------------------------------------------
  // 6. Verify asset-group-level asset associations.
  // ---------------------------------------------------------

  const assetGroupAssetQuery = `
    SELECT
      asset_group_asset.asset_group,
      asset_group_asset.asset,
      asset_group_asset.field_type
    FROM asset_group_asset
    WHERE asset_group_asset.asset_group = '${assetGroupResourceName}'
  `;

  let assetGroupAssetRows: GoogleAdsSearchRow[];

  try {
    const response = await requestFn<GoogleAdsSearchStreamBatch[]>(
      input.refreshToken,
      customerId,
      "googleAds:searchStream",
      {
        method: "POST",
        body: JSON.stringify({ query: assetGroupAssetQuery }),
      },
    );

    assetGroupAssetRows = getRows(response);
  } catch {
    return invalid(
      "Google Ads asset-group-level association verification failed.",
      actualCampaignAssociations.size,
    );
  }

  const actualAssetGroupAssociations = new Set<string>();

  for (const row of assetGroupAssetRows) {
    const association = row.assetGroupAsset;

    if (
      association?.assetGroup !== assetGroupResourceName ||
      typeof association.asset !== "string" ||
      typeof association.fieldType !== "string"
    ) {
      return invalid(
        "Google Ads returned an incomplete asset-group-level association.",
        actualCampaignAssociations.size,
      );
    }

    const key = [
      association.asset,
      association.fieldType,
    ].join("|");

    if (actualAssetGroupAssociations.has(key)) {
      return invalid(
        "Google Ads returned duplicate asset-group-level associations.",
        actualCampaignAssociations.size,
      );
    }

    actualAssetGroupAssociations.add(key);
  }

  const expectedAssetGroupKeys = new Set(
    expectedAssetGroupAssociations.map((association) =>
      [
        association.assetResourceName,
        association.fieldType,
      ].join("|"),
    ),
  );

  if (
    actualAssetGroupAssociations.size !== expectedAssetGroupKeys.size ||
    [...actualAssetGroupAssociations].some(
      (key) => !expectedAssetGroupKeys.has(key),
    )
  ) {
    const missingAssociations = [...expectedAssetGroupKeys].filter(
      (key) => !actualAssetGroupAssociations.has(key),
    );

    const unexpectedAssociations = [
      ...actualAssetGroupAssociations,
    ].filter((key) => !expectedAssetGroupKeys.has(key));

    console.error(
      "[PMax Reconciliation] Asset-group association mismatch:",
      {
        campaignResourceName,
        assetGroupResourceName,
        actualCount: actualAssetGroupAssociations.size,
        expectedCount: expectedAssetGroupKeys.size,
        actualAssociations: [...actualAssetGroupAssociations],
        expectedAssociations: [...expectedAssetGroupKeys],
        missingAssociations,
        unexpectedAssociations,
      },
    );

    return invalid(
      "The actual asset-group associations do not exactly match the recorded asset mapping.",
      actualCampaignAssociations.size,
      actualAssetGroupAssociations.size,
    );
  }

  // ---------------------------------------------------------
  // 7. All recorded resources and associations were verified.
  // ---------------------------------------------------------

  return {
    valid: true,
    reason: null,
    campaignResourceName,
    assetGroupResourceName,
    budgetResourceName,
    verifiedCampaignAssociations: actualCampaignAssociations.size,
    verifiedAssetGroupAssociations: actualAssetGroupAssociations.size,
  };
}
