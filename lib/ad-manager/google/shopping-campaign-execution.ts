
import { googleAdsRequest } from "./client";

import {
  buildShoppingCampaignOperation,
  type ShoppingCampaignInput,
} from "./shopping-campaign";

import {
  assertShoppingOperationCanStart,
  completeShoppingOperation,
  persistShoppingStage,
  ShoppingPersistenceError,
  type ShoppingCampaignPersistenceStore,
  type ShoppingOperationIdentity,
} from "./shopping-campaign-persistence";

type MutationResponse = {
  results?: Array<{
    resourceName?: string;
  }>;
};

type ShoppingMutation = (
  refreshToken: string,
  customerId: string,
  path: string,
  options: RequestInit,
) => Promise<MutationResponse>;

export interface ShoppingCampaignExecutionInput
  extends ShoppingCampaignInput {
  adGroupName: string;
  /** Required for MANUAL_CPC. Amount in micros. */
  cpcBidMicros?: number;
}

export interface ShoppingCampaignResources {
  campaignResourceName: string;
  adGroupResourceName: string;
  adGroupAdResourceName: string;
  listingGroupResourceName: string;
}

export type ShoppingExecutionStage =
  | "campaign"
  | "ad_group"
  | "product_ad"
  | "listing_group";

export interface ShoppingExecutionPersistence {
  store: ShoppingCampaignPersistenceStore;
  operation: ShoppingOperationIdentity;
  status: unknown;
  metadata: unknown;
}

export class ShoppingCampaignExecutionError extends Error {
  readonly stage: ShoppingExecutionStage;
  readonly resources: Partial<ShoppingCampaignResources>;
  readonly reconciliationError?: string;

  constructor(
    stage: ShoppingExecutionStage,
    message: string,
    resources: Partial<ShoppingCampaignResources>,
    reconciliationError?: string,
  ) {
    super(message);
    this.name = "ShoppingCampaignExecutionError";
    this.stage = stage;
    this.resources = { ...resources };
    this.reconciliationError = reconciliationError;
  }
}

function requireResourceName(
  response: MutationResponse,
  stage: ShoppingExecutionStage,
): string {
  const resourceName = response.results?.[0]?.resourceName;

  if (!resourceName) {
    throw new Error(
      `Google Ads did not return a resource name for ${stage}.`,
    );
  }

  return resourceName;
}

function mutationOptions(operation: unknown): RequestInit {
  return {
    method: "POST",
    body: JSON.stringify({
      operations: [{ create: operation }],
    }),
  };
}

const PREVIOUS_STAGE: Record<
  ShoppingExecutionStage,
  ShoppingExecutionStage | null
> = {
  campaign: null,
  ad_group: "campaign",
  product_ad: "ad_group",
  listing_group: "product_ad",
};

export async function executeShoppingCampaign(
  refreshToken: string,
  input: ShoppingCampaignExecutionInput,
  dependencies: {
    mutate?: ShoppingMutation;
    persistence: ShoppingExecutionPersistence;
    deferCompletion?: boolean;
  },
): Promise<ShoppingCampaignResources> {
  if (!refreshToken?.trim()) {
    throw new Error("Google Ads refresh token is required.");
  }

  if (!input.adGroupName.trim()) {
    throw new Error("Shopping ad group name is required.");
  }

  if (
    input.biddingStrategy === "MANUAL_CPC" &&
    (!Number.isSafeInteger(input.cpcBidMicros) ||
      (input.cpcBidMicros ?? 0) <= 0)
  ) {
    throw new Error(
      "A positive CPC bid in micros is required for Manual CPC Shopping campaigns.",
    );
  }

  if (!dependencies.persistence) {
    throw new Error(
      "Shopping operation persistence is required before execution.",
    );
  }

  const { store, operation, status, metadata } =
    dependencies.persistence;

  assertShoppingOperationCanStart(status, metadata);

  const mutate: ShoppingMutation =
    dependencies.mutate ??
    (async (token, customerId, path, options) =>
      googleAdsRequest<MutationResponse>(
        token,
        customerId,
        path,
        options,
      ));

  const resources: Partial<ShoppingCampaignResources> = {};

  const executeStage = async (
    stage: ShoppingExecutionStage,
    path: string,
    operationPayload: unknown,
    resourceKey: keyof ShoppingCampaignResources,
  ): Promise<void> => {
    let resourceName: string;

    try {
      const response = await mutate(
        refreshToken,
        input.customerId,
        path,
        mutationOptions(operationPayload),
      );

      resourceName = requireResourceName(response, stage);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unknown Google Ads error.";

      let reconciliationError: string | undefined;

      try {
        await store.markNeedsReconciliation({
          ...operation,
          errorMessage:
            `Shopping ${stage} mutation failed or returned an ambiguous result: ${message}`,
          failedStage: stage,
          expectedPreviousStage: PREVIOUS_STAGE[stage],
          knownResources: resources,
        });
      } catch (reconciliationFailure) {
        reconciliationError =
          reconciliationFailure instanceof Error
            ? reconciliationFailure.message
            : "Unknown reconciliation update error.";
      }

      throw new ShoppingCampaignExecutionError(
        stage,
        message,
        resources,
        reconciliationError,
      );
    }

    resources[resourceKey] = resourceName;

    await persistShoppingStage(
      store,
      operation,
      stage,
      resourceName,
      resources,
    );
  };

  const campaignOperation = buildShoppingCampaignOperation(input);

  await executeStage(
    "campaign",
    "campaigns:mutate",
    campaignOperation.create,
    "campaignResourceName",
  );

  const adGroupOperation = {
    name: input.adGroupName.trim(),
    campaign: resources.campaignResourceName,
    status: "PAUSED",
    type: "SHOPPING_PRODUCT_ADS",
    ...(input.biddingStrategy === "MANUAL_CPC"
      ? { cpcBidMicros: String(input.cpcBidMicros) }
      : {}),
  };

  await executeStage(
    "ad_group",
    "adGroups:mutate",
    adGroupOperation,
    "adGroupResourceName",
  );

  const productAdOperation = {
    adGroup: resources.adGroupResourceName,
    status: "PAUSED",
    ad: {
      shoppingProductAd: {},
    },
  };

  await executeStage(
    "product_ad",
    "adGroupAds:mutate",
    productAdOperation,
    "adGroupAdResourceName",
  );

  const listingGroupOperation = {
    adGroup: resources.adGroupResourceName,
    status: "ENABLED",
    listingGroup: {
      type: "UNIT",
    },
    ...(input.biddingStrategy === "MANUAL_CPC"
      ? { cpcBidMicros: String(input.cpcBidMicros) }
      : {}),
  };

  await executeStage(
    "listing_group",
    "adGroupCriteria:mutate",
    listingGroupOperation,
    "listingGroupResourceName",
  );

  if (!dependencies.deferCompletion) {
    try {
      await completeShoppingOperation(
        store,
        operation,
        resources,
      );
    } catch (error) {
      if (error instanceof ShoppingPersistenceError) {
        throw error;
      }

      throw error;
    }
  }

  return resources as ShoppingCampaignResources;
}
