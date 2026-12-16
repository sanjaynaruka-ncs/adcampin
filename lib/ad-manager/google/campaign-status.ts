
export type CampaignStatus = "PAUSED" | "ENABLED";

export type CampaignStatusResult =
  | {
      valid: true;
      resourceName: string;
      status: CampaignStatus;
      operation: {
        update: {
          resourceName: string;
          status: CampaignStatus;
        };
        updateMask: "status";
      };
    }
  | {
      valid: false;
      error: string;
    };

export function buildCampaignStatusOperation(
  resourceName: unknown,
  status: CampaignStatus,
  customerId: string,
): CampaignStatusResult {
  const normalizedCustomerId = customerId.replace(/-/g, "").trim();

  if (!/^\d+$/.test(normalizedCustomerId)) {
    return {
      valid: false,
      error: "Invalid Google Ads customer ID.",
    };
  }

  if (typeof resourceName !== "string") {
    return {
      valid: false,
      error: "Invalid Google Ads campaign resource name.",
    };
  }

  const expectedPrefix = `customers/${normalizedCustomerId}/campaigns/`;

  if (
    !resourceName.startsWith(expectedPrefix) ||
    !/^\d+$/.test(resourceName.slice(expectedPrefix.length))
  ) {
    return {
      valid: false,
      error:
        "Campaign resource name does not match the expected customer.",
    };
  }

  if (status !== "PAUSED" && status !== "ENABLED") {
    return {
      valid: false,
      error: "Unsupported campaign status.",
    };
  }

  return {
    valid: true,
    resourceName,
    status,
    operation: {
      update: {
        resourceName,
        status,
      },
      updateMask: "status",
    },
  };
}
