#!/usr/bin/env node

/**
 * Alvara MCP Server
 *
 * Lightweight MCP server that reads via the Alvara API and returns
 * unsigned transaction data for user-side signing. No DB, no custody.
 *
 * Transport: stdio (works with Claude Desktop, Cursor, etc.)
 *
 * Set ALVARA_API_URL to one of:
 *   https://web1-api.alvara.xyz   (Ethereum mainnet)
 *   https://base-api.alvara.xyz   (Base)
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { AlvaraApiClient } from "./api-client.js";
import { registerObservationTools } from "./tools/observation.js";
import { registerIntentTools } from "./tools/intent.js";
import { registerAdvisoryTools } from "./tools/advisory.js";
import { registerAuthTools } from "./tools/auth.js";
import { registerAbiTools } from "./tools/abi.js";
import { registerManagementTools } from "./tools/management.js";

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const ALVARA_API_URL = process.env.ALVARA_API_URL;
if (!ALVARA_API_URL) {
  console.error(
    "ALVARA_API_URL is required. Set it to one of:\n" +
    "  https://web1-api.alvara.xyz   (Ethereum mainnet)\n" +
    "  https://base-api.alvara.xyz   (Base)"
  );
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------

const api = new AlvaraApiClient(ALVARA_API_URL);

// If a JWT is provided at startup, use it for authenticated endpoints
if (process.env.ALVARA_JWT) {
  api.setJwt(process.env.ALVARA_JWT);
}

const server = new McpServer({
  name: "alvara",
  version: "0.1.0",
});

// Register all tool groups
registerAuthTools(server, api);
registerObservationTools(server, api);
registerIntentTools(server, api);
registerAdvisoryTools(server, api);
registerAbiTools(server);
registerManagementTools(server, api);

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Alvara MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
