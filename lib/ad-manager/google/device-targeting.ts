export type GoogleAdsDeviceType = "MOBILE" | "DESKTOP" | "TABLET";

export interface DeviceCriterionOperation {
  create: {
    campaign: string;
    device: {
      type: GoogleAdsDeviceType;
    };
    bidModifier: number;
  };
}

export interface DeviceTargetingResult {
  valid: boolean;
  issues: string[];
  operations?: DeviceCriterionOperation[];
}

const CAMPAIGN_RESOURCE_PATTERN = /^customers\/\d+\/campaigns\/\d+$/;

const SUPPORTED_DEVICES: GoogleAdsDeviceType[] = [
  "MOBILE",
  "DESKTOP",
  "TABLET",
];

const DEVICE_ALIASES: Record<string, GoogleAdsDeviceType> = {
  mobile: "MOBILE",
  mobiles: "MOBILE",
  phone: "MOBILE",
  phones: "MOBILE",
  "mobile phone": "MOBILE",
  "mobile phones": "MOBILE",
  smartphone: "MOBILE",
  smartphones: "MOBILE",
  desktop: "DESKTOP",
  desktops: "DESKTOP",
  computer: "DESKTOP",
  computers: "DESKTOP",
  tablet: "TABLET",
  tablets: "TABLET",
};

export function buildDeviceTargetingOperations(input: {
  campaignResourceName: string;
  devices: string[];
}): DeviceTargetingResult {
  const issues: string[] = [];
  const campaignResourceName = input.campaignResourceName.trim();

  if (!CAMPAIGN_RESOURCE_PATTERN.test(campaignResourceName)) {
    issues.push("A valid Google Ads campaign resource name is required.");
  }

  if (!Array.isArray(input.devices)) {
    issues.push("Device targets must be an array.");
    return { valid: false, issues };
  }

  const requestedDevices = input.devices.map((device) =>
    typeof device === "string" ? device.trim().toLowerCase() : "",
  );

  const noPreferenceValues = new Set([
    "no device preference supplied; retain default eligible devices",
    "no device preference",
    "default eligible devices",
    "all devices",
    "all devices (mobile, desktop, tablet)",
  ]);

  if (requestedDevices.length === 0) {
    issues.push(
      "Select at least one device or explicitly choose no device preference.",
    );
    return { valid: false, issues };
  }

  const hasNoPreference = requestedDevices.some((device) =>
    noPreferenceValues.has(device),
  );

  if (hasNoPreference && requestedDevices.length === 1) {
    return {
      valid: issues.length === 0,
      issues,
      operations: [],
    };
  }

  if (hasNoPreference) {
    issues.push(
      "No device preference cannot be combined with specific device selections.",
    );
    return { valid: false, issues };
  }

  const selectedDevices = new Set<GoogleAdsDeviceType>();

  for (const device of input.devices) {
    if (typeof device !== "string" || !device.trim()) {
      issues.push("Device values must be non-empty strings.");
      continue;
    }

    const normalized = DEVICE_ALIASES[device.trim().toLowerCase()];

    if (!normalized) {
      issues.push(
        `Unsupported device value "${device}". Expected Mobile, Desktop, or Tablet.`,
      );
      continue;
    }

    if (selectedDevices.has(normalized)) {
      issues.push(`Duplicate device target "${device}".`);
      continue;
    }

    selectedDevices.add(normalized);
  }

  if (issues.length > 0) {
    return { valid: false, issues };
  }

  return {
    valid: true,
    issues: [],
    operations: SUPPORTED_DEVICES.filter(
      (device) => !selectedDevices.has(device),
    ).map((device) => ({
      create: {
        campaign: campaignResourceName,
        device: { type: device },
        bidModifier: 0,
      },
    })),
  };
}
