/**
 * AdCampin Google Ads Capability Registry
 *
 * Central source of truth for campaign-type support.
 * This initial registry describes the current audited execution state.
 * Do not mark a capability as supported until its complete workflow
 * has been implemented and verified with tests.
 */

export type CapabilityStatus =
  | "complete"
  | "partial"
  | "missing"
  | "integration_dependent";

export type GoogleAdsCampaignType =
  | "SEARCH"
  | "DISPLAY"
  | "PERFORMANCE_MAX"
  | "DEMAND_GEN"
  | "SHOPPING"
  | "APP"
  | "VIDEO";

export interface CampaignCapability {
  type: GoogleAdsCampaignType;
  label: string;
  status: CapabilityStatus;
  apiChannelType: string | null;
  creationImplemented: boolean;
  prerequisites: readonly string[];
  limitations: readonly string[];
}

export const GOOGLE_ADS_CAPABILITIES: Record<
  GoogleAdsCampaignType,
  CampaignCapability
> = {
  SEARCH: {
    type: "SEARCH",
    label: "Search",
    status: "partial",
    apiChannelType: "SEARCH",
    creationImplemented: true,
    prerequisites: [
      "A connected and eligible Google Ads account",
      "An approved campaign plan",
      "A valid daily budget",
      "A supported bidding strategy",
    ],
    limitations: [
      "Complete ad group, keyword, ad, asset, and targeting execution has not been verified.",
      "Performance metric ingestion has not been verified.",
    ],
  },

  DISPLAY: {
    type: "DISPLAY",
    label: "Display",
    status: "partial",
    apiChannelType: "DISPLAY",
    creationImplemented: true,
    prerequisites: [
      "A connected and eligible Google Ads account",
      "An approved campaign plan",
      "A valid daily budget",
      "Required creative assets for the intended workflow",
    ],
    limitations: [
      "Display campaign creation is implemented but has not yet been verified through a complete live Google Ads execution.",
    ],
  },

PERFORMANCE_MAX: {
  type: "PERFORMANCE_MAX",
  label: "Performance Max",
  status: "partial",
  apiChannelType: "PERFORMANCE_MAX",
  creationImplemented: true,
  prerequisites: [
    "A connected and eligible Google Ads account",
    "An approved campaign plan",
      "A valid daily budget",
      "Required asset groups and creative assets",
      "Appropriate conversion setup for the intended bidding strategy",
    ],
    limitations: [
      "Complete asset group, asset, and related resource execution has not been verified.",
    ],
  },


  DEMAND_GEN: {
    type: "DEMAND_GEN",
    label: "Demand Gen",
    status: "partial",
    apiChannelType: "DEMAND_GEN",
    creationImplemented: true,
    prerequisites: [
      "A connected and eligible Google Ads account",
      "An approved campaign plan",
      "A valid daily budget",
      "Assets and targeting required by the selected format",
      "Prerequisites required by the selected bidding strategy",
    ],
    limitations: [
      "Initial execution is restricted to the verified MAXIMIZE_CLICKS bidding strategy.",
      "Live Google Ads account execution has not yet been verified end-to-end.",
    ],
  },


  SHOPPING: {
    type: "SHOPPING",
    label: "Shopping",
    status: "integration_dependent",
    apiChannelType: "SHOPPING",
    creationImplemented: false,
    prerequisites: [
      "A connected and eligible Google Ads account",
      "An eligible Merchant Center account and product data",
      "Required account linking and campaign configuration",
    ],
    limitations: [
      "AdCampin Shopping campaign execution has not been established by the inspected code.",
      "Merchant Center integration and account prerequisites require verification.",
    ],
  },

  APP: {
    type: "APP",
    label: "App",
    status: "partial",
    apiChannelType: "MULTI_CHANNEL",
    creationImplemented: true,
    prerequisites: [
      "A connected and eligible Google Ads account",
      "A supported app and platform",
      "Required app assets and measurement configuration",
    ],
    limitations: [
      "App campaign creation and read-only reconciliation recovery are implemented.",
      "End-to-end execution against a live Google Ads account has not yet been verified.",
    ],
  },

  VIDEO: {
    type: "VIDEO",
    label: "Video",
    status: "missing",
    apiChannelType: null,
    creationImplemented: false,
    prerequisites: [
      "A connected and eligible Google Ads account",
      "The prerequisites and assets required by the selected video campaign subtype",
    ],
    limitations: [
      "The inspected execution route explicitly rejects the Video Views workflow.",
      "Other video campaign subtype support has not been established.",
    ],
  },
};

export function getCampaignCapability(
  type: GoogleAdsCampaignType,
): CampaignCapability {
  return GOOGLE_ADS_CAPABILITIES[type];
}

export function isCampaignCreationImplemented(
  type: GoogleAdsCampaignType,
): boolean {
  return GOOGLE_ADS_CAPABILITIES[type].creationImplemented;
}
