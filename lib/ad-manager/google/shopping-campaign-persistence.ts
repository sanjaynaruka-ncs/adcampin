import type {
  ShoppingCampaignResources,
  ShoppingExecutionStage,
} from "./shopping-campaign-execution";

export interface ShoppingOperationIdentity {
  operationId: string;
  idempotencyKey: string;
}

export interface ShoppingCheckpointInput
  extends ShoppingOperationIdentity {
  expectedPreviousStage: ShoppingExecutionStage | null;
  stage: ShoppingExecutionStage;
  resourceName: string;
}

export interface ShoppingCompletionInput
  extends ShoppingOperationIdentity {
  expectedPreviousStage: "listing_group";
  resources: ShoppingCampaignResources;
}

export interface ShoppingReconciliationInput
  extends ShoppingOperationIdentity {
  errorMessage: string;
  failedStage?: ShoppingExecutionStage;
  expectedPreviousStage: ShoppingExecutionStage | null;
  knownResources: Partial<ShoppingCampaignResources>;
}

export interface ShoppingCampaignPersistenceStore {
  saveCheckpoint(input: ShoppingCheckpointInput): Promise<void>;
  markCompleted(input: ShoppingCompletionInput): Promise<void>;
  markNeedsReconciliation(
    input: ShoppingReconciliationInput,
  ): Promise<void>;
}

const STAGE_ORDER: ShoppingExecutionStage[] = [
  "campaign",
  "ad_group",
  "product_ad",
  "listing_group",
];

const RESOURCE_BY_STAGE: Record<
  ShoppingExecutionStage,
  keyof ShoppingCampaignResources
> = {
  campaign: "campaignResourceName",
  ad_group: "adGroupResourceName",
  product_ad: "adGroupAdResourceName",
  listing_group: "listingGroupResourceName",
};

export class ShoppingPersistenceError extends Error {
  readonly stage?: ShoppingExecutionStage;
  readonly knownResources: Partial<ShoppingCampaignResources>;
  readonly reconciliationError?: string;

  constructor(
    message: string,
    knownResources: Partial<ShoppingCampaignResources>,
    stage?: ShoppingExecutionStage,
    reconciliationError?: string,
  ) {
    super(message);
    this.name = "ShoppingPersistenceError";
    this.stage = stage;
    this.knownResources = { ...knownResources };
    this.reconciliationError = reconciliationError;
  }
}

/**
 * Only a new pending operation with no Shopping checkpoint may execute.
 * Any existing Shopping metadata means execution has already started.
 */
export function assertShoppingOperationCanStart(
  status: unknown,
  metadata: unknown,
): void {
  if (status !== "pending" && status !== "budget_created") {
    throw new Error(
      "Shopping operation cannot execute: existing operation must be reconciled.",
    );
  }

  if (
    metadata === null ||
    typeof metadata !== "object" ||
    Array.isArray(metadata)
  ) {
    throw new Error("Shopping operation metadata is invalid.");
  }

  if ("shopping" in metadata) {
    throw new Error(
      "Shopping operation cannot be replayed: a checkpoint already exists.",
    );
  }
}

function previousStageFor(
  stage: ShoppingExecutionStage,
): ShoppingExecutionStage | null {
  const index = STAGE_ORDER.indexOf(stage);
  return index > 0 ? STAGE_ORDER[index - 1] : null;
}

/**
 * Persists one successful Google Ads mutation before the next stage runs.
 * The store must enforce expectedPreviousStage as a conditional update.
 */
export async function persistShoppingStage(
  store: ShoppingCampaignPersistenceStore,
  operation: ShoppingOperationIdentity,
  stage: ShoppingExecutionStage,
  resourceName: string,
  knownResources: Partial<ShoppingCampaignResources>,
): Promise<void> {
  if (!resourceName.trim()) {
    throw new Error("Shopping resource name cannot be empty.");
  }

  const resourceKey = RESOURCE_BY_STAGE[stage];
  const resources = {
    ...knownResources,
    [resourceKey]: resourceName,
  };

  try {
    await store.saveCheckpoint({
      ...operation,
      expectedPreviousStage: previousStageFor(stage),
      stage,
      resourceName,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown checkpoint error.";

    let reconciliationError: string | undefined;

    try {
      await store.markNeedsReconciliation({
        ...operation,
        errorMessage: `Shopping ${stage} resource was created but its checkpoint could not be saved: ${message}`,
        failedStage: stage,
        expectedPreviousStage: previousStageFor(stage),
        knownResources: resources,
      });
    } catch (reconciliationFailure) {
      reconciliationError =
        reconciliationFailure instanceof Error
          ? reconciliationFailure.message
          : "Unknown reconciliation update error.";
    }

    throw new ShoppingPersistenceError(
      `Shopping ${stage} checkpoint failed. Further mutations are blocked.`,
      resources,
      stage,
      reconciliationError,
    );
  }
}

/**
 * Completes the operation only after all four resource names are available
 * and the listing-group checkpoint has been saved.
 */
export async function completeShoppingOperation(
  store: ShoppingCampaignPersistenceStore,
  operation: ShoppingOperationIdentity,
  resources: Partial<ShoppingCampaignResources>,
): Promise<void> {
  const requiredKeys: Array<keyof ShoppingCampaignResources> = [
    "campaignResourceName",
    "adGroupResourceName",
    "adGroupAdResourceName",
    "listingGroupResourceName",
  ];

  for (const key of requiredKeys) {
    if (
      typeof resources[key] !== "string" ||
      !resources[key]?.trim()
    ) {
      throw new Error(
        `Cannot complete Shopping operation: ${key} is missing.`,
      );
    }
  }

  const completeResources = resources as ShoppingCampaignResources;

  try {
    await store.markCompleted({
      ...operation,
      expectedPreviousStage: "listing_group",
      resources: completeResources,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown completion error.";

    let reconciliationError: string | undefined;

    try {
      await store.markNeedsReconciliation({
        ...operation,
        errorMessage: `All Shopping resources were created but completion could not be saved: ${message}`,
        failedStage: "listing_group",
        expectedPreviousStage: "listing_group",
        knownResources: completeResources,
      });
    } catch (reconciliationFailure) {
      reconciliationError =
        reconciliationFailure instanceof Error
          ? reconciliationFailure.message
          : "Unknown reconciliation update error.";
    }

    throw new ShoppingPersistenceError(
      "Shopping resources exist but operation completion was not persisted.",
      completeResources,
      "listing_group",
      reconciliationError,
    );
  }
}
