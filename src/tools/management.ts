import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AlvaraApiClient } from "../api-client.js";
import { safeCall } from "./safe-call.js";

export function registerManagementTools(
  server: McpServer,
  api: AlvaraApiClient,
) {
  server.tool(
    "alvara_update_whitelist",
    `Update a basket's whitelist. Manager-only; requires authentication.
Off-chain config change (no on-chain tx). Pass whitelistEnabled to toggle
gating, and/or whitelistedWallets to replace the allowed wallet list.
Passing whitelistedWallets replaces the full list — include every wallet
that should remain allowed.`,
    {
      basketId: z.string().describe("Basket ID (MongoDB ObjectId)"),
      whitelistEnabled: z
        .preprocess(
          (v) => (typeof v === "string" ? v === "true" : v),
          z.boolean(),
        )
        .optional()
        .describe("Toggle whitelist gating on/off"),
      whitelistedWallets: z
        .array(z.string().regex(/^0x[a-fA-F0-9]{40}$/, "Must be a valid Ethereum address"))
        .optional()
        .describe("Full replacement list of allowed wallet addresses"),
    },
    (params) =>
      safeCall(async () => {
        if (
          params.whitelistEnabled === undefined &&
          params.whitelistedWallets === undefined
        ) {
          return {
            content: [{
              type: "text" as const,
              text: "Error: provide at least one of whitelistEnabled or whitelistedWallets",
            }],
            isError: true,
          };
        }

        const payload: { whitelistEnabled?: boolean; whitelistedWallets?: string[] } = {};
        if (params.whitelistEnabled !== undefined) payload.whitelistEnabled = params.whitelistEnabled;
        if (params.whitelistedWallets !== undefined) payload.whitelistedWallets = params.whitelistedWallets;

        const data = await api.updateWhitelist(params.basketId, payload);
        return {
          content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
        };
      }),
  );
}
