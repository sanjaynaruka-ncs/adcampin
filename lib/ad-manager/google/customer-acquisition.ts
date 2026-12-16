export const CUSTOMER_ACQUISITION_MODES = [
  "VALUE_BASED_BIDDING",
  "NEW_CUSTOMERS_ONLY",
  "OBSERVE_NEW_CUSTOMERS",
] as const;

export type CustomerAcquisitionMode =
  (typeof CUSTOMER_ACQUISITION_MODES)[number];

export interface CustomerAcquisitionValidation {
  valid: boolean;
  mode: CustomerAcquisitionMode | null;
  error?: string;
}

export function validateCustomerAcquisitionMode(
  enabled: unknown,
  mode: unknown,
): CustomerAcquisitionValidation {
  if (enabled !== true) {
    if (mode !== null && mode !== undefined && mode !== "") {
      return {
        valid: false,
        mode: null,
        error:
          "A customer acquisition mode cannot be supplied when customer acquisition is disabled.",
      };
    }

    return {
      valid: true,
      mode: null,
    };
  }

  if (
    typeof mode !== "string" ||
    !CUSTOMER_ACQUISITION_MODES.includes(
      mode as CustomerAcquisitionMode,
    )
  ) {
    return {
      valid: false,
      mode: null,
      error:
        "Select a valid customer acquisition mode before continuing.",
    };
  }

  return {
    valid: true,
    mode: mode as CustomerAcquisitionMode,
  };
}
