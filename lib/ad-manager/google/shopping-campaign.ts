export type ShoppingBiddingStrategy =
  | "MANUAL_CPC"
  | "MAXIMIZE_CLICKS";

export type EuPoliticalAdvertisingStatus =
  | "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING"
  | "CONTAINS_EU_POLITICAL_ADVERTISING";

export interface ShoppingCampaignInput {
  customerId: string;
  campaignName: string;
  campaignBudgetResourceName: string;
  merchantCenterId: string;
  campaignPriority: number;
  biddingStrategy: ShoppingBiddingStrategy;
  containsEuPoliticalAdvertising: EuPoliticalAdvertisingStatus;
  feedLabel?: string;
  startDateTime?: string;
  endDateTime?: string;
}

interface ShoppingCampaignCreate {
  name: string;
  status: "PAUSED";
  campaignBudget: string;
  advertisingChannelType: "SHOPPING";
  shoppingSetting: {
    merchantId: string;
    campaignPriority: number;
    feedLabel?: string;
  };
  containsEuPoliticalAdvertising: EuPoliticalAdvertisingStatus;
  manualCpc?: Record<string, never>;
  targetSpend?: Record<string, never>;
  startDateTime?: string;
  endDateTime?: string;
}

export interface ShoppingCampaignMutationOperation {
  create: ShoppingCampaignCreate;
}

function requireDigits(value: string, fieldName: string): void {
  if (!/^\d+$/.test(value)) {
    throw new Error(`${fieldName} must contain digits only.`);
  }
}

function validateDateTime(value: string, fieldName: string): void {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(value);

  if (!match) {
    throw new Error(
      `${fieldName} must use yyyy-MM-dd HH:mm:ss format.`,
    );
  }

  const [, yearText, monthText, dayText, hourText, minuteText, secondText] =
    match;

  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);

  const isLeapYear =
    year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);

  const daysInMonth = [
    31,
    isLeapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];

  if (
    year < 1000 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > (daysInMonth[month - 1] ?? 0) ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    throw new Error(`${fieldName} is not a valid date/time.`);
  }
}

export function buildShoppingCampaignOperation(
  input: ShoppingCampaignInput,
): ShoppingCampaignMutationOperation {
  const campaignName = input.campaignName.trim();

  if (!campaignName) {
    throw new Error("Campaign name is required.");
  }

  requireDigits(input.customerId, "Customer ID");
  requireDigits(input.merchantCenterId, "Merchant Center ID");

  const expectedBudgetPrefix =
    `customers/${input.customerId}/campaignBudgets/`;

  if (
    !input.campaignBudgetResourceName.startsWith(expectedBudgetPrefix) ||
    !/^\d+$/.test(
      input.campaignBudgetResourceName.slice(expectedBudgetPrefix.length),
    )
  ) {
    throw new Error(
      "Campaign budget resource must belong to the selected Google Ads customer.",
    );
  }

  if (
    !Number.isInteger(input.campaignPriority) ||
    input.campaignPriority < 0 ||
    input.campaignPriority > 2
  ) {
    throw new Error("Campaign priority must be an integer from 0 to 2.");
  }

  if (
    input.biddingStrategy !== "MANUAL_CPC" &&
    input.biddingStrategy !== "MAXIMIZE_CLICKS"
  ) {
    throw new Error("Unsupported Shopping bidding strategy.");
  }

  if (
    input.containsEuPoliticalAdvertising !==
      "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING" &&
    input.containsEuPoliticalAdvertising !==
      "CONTAINS_EU_POLITICAL_ADVERTISING"
  ) {
    throw new Error("EU political advertising declaration is required.");
  }

  if (input.feedLabel !== undefined) {
    if (
      input.feedLabel.length === 0 ||
      input.feedLabel.length > 20 ||
      !/^[A-Z0-9_-]+$/.test(input.feedLabel)
    ) {
      throw new Error(
        "Feed label must contain 1–20 uppercase letters, numbers, hyphens, or underscores.",
      );
    }
  }

  if (input.startDateTime !== undefined) {
    validateDateTime(input.startDateTime, "Start date/time");
  }

  if (input.endDateTime !== undefined) {
    validateDateTime(input.endDateTime, "End date/time");
  }

  if (
    input.startDateTime !== undefined &&
    input.endDateTime !== undefined &&
    new Date(input.endDateTime.replace(" ", "T") + "Z") <=
      new Date(input.startDateTime.replace(" ", "T") + "Z")
  ) {
    throw new Error("End date/time must be later than start date/time.");
  }

  const create: ShoppingCampaignCreate = {
    name: campaignName,
    status: "PAUSED",
    campaignBudget: input.campaignBudgetResourceName,
    advertisingChannelType: "SHOPPING",
    shoppingSetting: {
      merchantId: input.merchantCenterId,
      campaignPriority: input.campaignPriority,
      ...(input.feedLabel !== undefined
        ? { feedLabel: input.feedLabel }
        : {}),
    },
    containsEuPoliticalAdvertising:
      input.containsEuPoliticalAdvertising,
    ...(input.startDateTime !== undefined
      ? { startDateTime: input.startDateTime }
      : {}),
    ...(input.endDateTime !== undefined
      ? { endDateTime: input.endDateTime }
      : {}),
  };

  if (input.biddingStrategy === "MANUAL_CPC") {
    create.manualCpc = {};
  } else {
    create.targetSpend = {};
  }

  return { create };
}
