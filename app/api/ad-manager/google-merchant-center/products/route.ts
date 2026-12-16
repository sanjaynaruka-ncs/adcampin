
import { NextRequest } from "next/server";

import {
  getOrCreateOrganization,
} from "../../../../../lib/ad-manager/organization";

import {
  listMerchantCenterAccounts,
} from "../../../../../lib/ad-manager/google/merchant-center-accounts";

import {
  listMerchantCenterProducts,
} from "../../../../../lib/ad-manager/google/merchant-center-products";

import {
  decryptMerchantCenterToken,
} from "../../../../../lib/ad-manager/google/merchant-center-token-crypto";

import {
  createMerchantCenterProductsHandler,
} from "../../../../../lib/ad-manager/google/merchant-center-products-handler";

import {
  getSupabaseServerClient,
} from "../../../../../lib/supabase-server";

import {
  supabaseAdmin,
} from "../../../../../lib/supabase-admin";

export async function GET(request: NextRequest) {
  let supabase:
    Awaited<ReturnType<typeof getSupabaseServerClient>>;

  const handler = createMerchantCenterProductsHandler({
    getAuthenticatedUser: async () => {
      supabase = await getSupabaseServerClient();

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      return {
        userId: user?.id ?? null,
        error,
      };
    },

    getOrganizationId: async (userId) => {
      const { organizationId } =
        await getOrCreateOrganization(supabase, userId);

      return organizationId;
    },

    getConnection: async (organizationId) => {
      const { data, error } = await supabaseAdmin
        .from("google_merchant_center_connections")
        .select("status, refresh_token_ciphertext")
        .eq("organization_id", organizationId)
        .maybeSingle();

      return {
        connection: data,
        error: error
          ? { message: error.message }
          : null,
      };
    },

    decryptToken: decryptMerchantCenterToken,

    listAccounts: listMerchantCenterAccounts,

    listProducts: listMerchantCenterProducts,
  });

  return handler(request);
}
