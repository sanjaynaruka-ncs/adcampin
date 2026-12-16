
import type {
  ShoppingCampaignPersistenceStore,
  ShoppingCheckpointInput,
  ShoppingCompletionInput,
  ShoppingReconciliationInput,
  ShoppingOperationIdentity,
} from "./shopping-campaign-persistence";

import type {
  ShoppingCampaignResources,
  ShoppingExecutionStage,
} from "./shopping-campaign-execution";

type OperationMetadata = Record<string, unknown>;

const RESOURCE_BY_STAGE: Record<
  ShoppingExecutionStage,
  keyof ShoppingCampaignResources
> = {
  campaign: "campaignResourceName",
  ad_group: "adGroupResourceName",
  product_ad: "adGroupAdResourceName",
  listing_group: "listingGroupResourceName",
};

type UpdateOperation = (
  identity: ShoppingOperationIdentity,
  expectedPreviousStage: ShoppingExecutionStage | null,
  payload: Record<string, unknown>,
) => Promise<void>;

async function updateShoppingOperation(
  identity: ShoppingOperationIdentity,
  expectedPreviousStage: ShoppingExecutionStage | null,
  payload: Record<string, unknown>,
): Promise<void> {
  const { supabaseAdmin } = await import("@/lib/supabase-admin");

  let query = supabaseAdmin
    .from("google_ads_campaign_operations")
    .update(payload)
    .eq("id", identity.operationId)
    .eq("idempotency_key", identity.idempotencyKey)
    .in("status", ["pending", "budget_created"]);

  if (expectedPreviousStage === null) {
    query = query.filter(
      "metadata->shopping->>stage",
      "is",
      "null",
    );
  } else {
    query = query.eq(
      "metadata->shopping->>stage",
      expectedPreviousStage,
    );
  }

  const { data, error } = await query
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(
      `Shopping operation database update failed: ${error.message}`,
    );
  }

  if (!data?.id) {
    throw new Error(
      "Shopping operation checkpoint conflict: operation status or previous stage changed.",
    );
  }
}

function createMetadata(
  baseMetadata: OperationMetadata,
  shoppingMetadata: Record<string, unknown>,
): OperationMetadata {
  return {
    ...baseMetadata,
    shopping: shoppingMetadata,
  };
}

/**
 * Creates a persistence store for one Shopping operation.
 * Pass the original operation metadata so unrelated campaign fields survive.
 */
export function createShoppingCampaignSupabaseStore(
  baseMetadata: OperationMetadata,
  updateOperation: UpdateOperation = updateShoppingOperation,
): ShoppingCampaignPersistenceStore {
  let shoppingMetadata: Record<string, unknown> = {};

  return {
    async saveCheckpoint(input: ShoppingCheckpointInput) {
      const resourceKey = RESOURCE_BY_STAGE[input.stage];

      const nextShoppingMetadata = {
        ...shoppingMetadata,
        stage: input.stage,
        [resourceKey]: input.resourceName,
      };

      await updateOperation(
        {
          operationId: input.operationId,
          idempotencyKey: input.idempotencyKey,
        },
        input.expectedPreviousStage,
        {
          metadata: createMetadata(
            baseMetadata,
            nextShoppingMetadata,
          ),
          updated_at: new Date().toISOString(),
        },
      );

      shoppingMetadata = nextShoppingMetadata;
    },

    async markCompleted(input: ShoppingCompletionInput) {
      const nextShoppingMetadata = {
        ...shoppingMetadata,
        stage: "completed",
        ...input.resources,
      };

      await updateOperation(
        {
          operationId: input.operationId,
          idempotencyKey: input.idempotencyKey,
        },
        input.expectedPreviousStage,
        {
          status: "completed",
          reconciliation_required: false,
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          error_message: null,
          metadata: createMetadata(
            baseMetadata,
            nextShoppingMetadata,
          ),
        },
      );

      shoppingMetadata = nextShoppingMetadata;
    },

    async markNeedsReconciliation(
      input: ShoppingReconciliationInput,
    ) {
      const nextShoppingMetadata = {
        ...shoppingMetadata,
        ...input.knownResources,
        reconciliation_required: true,
        failed_stage: input.failedStage ?? null,
      };

      await updateOperation(
        {
          operationId: input.operationId,
          idempotencyKey: input.idempotencyKey,
        },
        input.expectedPreviousStage,
        {
          status: "needs_reconciliation",
          reconciliation_required: true,
          error_message: input.errorMessage,
          updated_at: new Date().toISOString(),
          metadata: createMetadata(
            baseMetadata,
            nextShoppingMetadata,
          ),
        },
      );

      shoppingMetadata = nextShoppingMetadata;
    },
  };
}
