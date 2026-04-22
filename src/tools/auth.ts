import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AlvaraApiClient } from "../api-client.js";
import { safeCall } from "./safe-call.js";

export function registerAuthTools(
  server: McpServer,
  api: AlvaraApiClient,
) {
  server.tool(
    "alvara_get_nonce",
    `Get a signing nonce for wallet authentication. The user must sign this nonce
with their wallet, then pass the signature to alvara_authenticate.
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
              nextStep: "Sign this nonce with the wallet, then call alvara_authenticate with the signature.",
            }, null, 2),
          }],
        };
      }),
  );

  server.tool(
    "alvara_authenticate",
    `Authenticate with a wallet signature. After calling alvara_get_nonce and
signing the nonce, pass the signature here to get a JWT.
The JWT is automatically stored and used for subsequent API calls (intent tools).
JWT expires after 2 hours.`,
    {
      walletAddress: z.string().describe("Ethereum wallet address (0x...)"),
      signature: z.string().describe("EIP-712 signature of the nonce"),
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
