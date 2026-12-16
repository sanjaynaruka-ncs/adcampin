
type MerchantCenterConnection = {
  status: string;
  refresh_token_ciphertext: string | null;
};

type MerchantCenterAccount = {
  accountId: string;
  accountName: string;
};

type HandlerDependencies = {
  getAuthenticatedUser: () => Promise<{
    userId: string | null;
    error?: unknown;
  }>;

  getOrganizationId: (userId: string) => Promise<string>;

  getConnection: (organizationId: string) => Promise<{
    connection: MerchantCenterConnection | null;
    error: { message: string } | null;
  }>;

  decryptToken: (encryptedToken: string) => string;

  listAccounts: (
    refreshToken: string
  ) => Promise<MerchantCenterAccount[]>;

  listProducts: (
    refreshToken: string,
    accountId: string
  ) => Promise<unknown[]>;
};

export function createMerchantCenterProductsHandler(
  dependencies: HandlerDependencies
) {
  return async (request: Request): Promise<Response> => {
    try {
      const {
        userId,
        error: authError,
      } = await dependencies.getAuthenticatedUser();

      if (authError || !userId) {
        return Response.json(
          { error: "Authentication required." },
          { status: 401 }
        );
      }

      const url = new URL(request.url);
      const accountId =
        url.searchParams.get("accountId")?.trim();

      if (!accountId || !/^\d+$/.test(accountId)) {
        return Response.json(
          {
            error:
              "A valid Merchant Center accountId is required.",
          },
          { status: 400 }
        );
      }

      const organizationId =
        await dependencies.getOrganizationId(userId);

      const {
        connection,
        error: connectionError,
      } = await dependencies.getConnection(organizationId);

      if (connectionError) {
        console.error(
          "Merchant Center connection lookup failed:",
          connectionError.message
        );

        return Response.json(
          {
            error:
              "Unable to load Merchant Center connection.",
          },
          { status: 500 }
        );
      }

      if (
        !connection ||
        connection.status !== "connected" ||
        !connection.refresh_token_ciphertext
      ) {
        return Response.json(
          {
            error: "Google Merchant Center is not connected.",
          },
          { status: 409 }
        );
      }

      const refreshToken = dependencies.decryptToken(
        connection.refresh_token_ciphertext
      );

      const accounts =
        await dependencies.listAccounts(refreshToken);

      const requestedAccount = accounts.find(
        (account) => account.accountId === accountId
      );

      if (!requestedAccount) {
        return Response.json(
          {
            error:
              "The requested Merchant Center account is not accessible through this connection.",
          },
          { status: 403 }
        );
      }

      const products = await dependencies.listProducts(
        refreshToken,
        requestedAccount.accountId
      );

      return Response.json({
        success: true,
        account: {
          accountId: requestedAccount.accountId,
          accountName: requestedAccount.accountName,
        },
        products,
        count: products.length,
      });
    } catch (error) {
      console.error(
        "Merchant Center product retrieval handler failed:",
        error instanceof Error
          ? {
              name: error.name,
              message: error.message,
            }
          : "Unknown error"
      );

      return Response.json(
        {
          error:
            "Unable to retrieve Merchant Center products.",
        },
        { status: 500 }
      );
    }
  };
}
