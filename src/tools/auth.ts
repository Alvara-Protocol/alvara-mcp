import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AlvaraApiClient } from "../api-client.js";
import { safeCall } from "./safe-call.js";

/**
 * EIP-712 typed data schema the Alvara backend expects for auth.
 * Must match alvara-frontend/src/hooks/useAuth.ts exactly — the backend
 * reconstructs the same struct to recover the signer. The domain is pinned
 * to chainId 1 (ETH mainnet) regardless of the network the protocol runs on.
 */
const AUTH_DOMAIN = {
  name: "Alvara Protocol",
  version: "1",
  chainId: 1,
} as const;

const AUTH_TYPES = {
  Authentication: [
    { name: "wallet", type: "address" },
    { name: "nonce", type: "string" },
  ],
} as const;

const AUTH_PRIMARY_TYPE = "Authentication" as const;

export function registerAuthTools(
  server: McpServer,
  api: AlvaraApiClient,
) {
  server.tool(
    "alvara_get_nonce",
    `Get a signing nonce and the EIP-712 typed data payload for wallet auth.
The returned payload (domain, types, primaryType, message) must be signed via
the wallet's eth_signTypedData_v4 — NOT personal_sign. The wallet must sign
on chainId 1 (ETH mainnet) even though the protocol runs on Base. Pass the
resulting signature to alvara_authenticate.
Nonce expires after 5 minutes.`,
    {
      walletAddress: z.string().describe("Ethereum wallet address (0x...)"),
    },
    ({ walletAddress }) =>
      safeCall(async () => {
        const data = await api.getNonce(walletAddress);
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              nonce: data.nonce,
              expiresAt: data.expiresAt,
              typedData: {
                domain: AUTH_DOMAIN,
                types: AUTH_TYPES,
                primaryType: AUTH_PRIMARY_TYPE,
                message: { wallet: walletAddress, nonce: data.nonce },
              },
              nextStep: "Sign the `typedData` payload with eth_signTypedData_v4 on chainId 1, then call alvara_authenticate with the resulting signature.",
            }, null, 2),
          }],
        };
      }),
  );

  server.tool(
    "alvara_authenticate",
    `Authenticate with an EIP-712 signature. After calling alvara_get_nonce and
signing the returned \`typedData\` payload with eth_signTypedData_v4 (on
chainId 1), pass the signature here to get a JWT.
The JWT is automatically stored and used for subsequent API calls (intent tools).
JWT expires after 2 hours.`,
    {
      walletAddress: z.string().describe("Ethereum wallet address (0x...)"),
      signature: z.string().describe("eth_signTypedData_v4 signature of the typedData payload returned by alvara_get_nonce"),
    },
    ({ walletAddress, signature }) =>
      safeCall(async () => {
        const tokens = await api.verify(walletAddress, signature);
        api.setJwt(tokens.token);
        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              authenticated: true,
              expiresIn: "2 hours",
              note: "JWT stored. Intent tools are now available.",
            }, null, 2),
          }],
        };
      }),
  );
}
