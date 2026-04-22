import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AlvaraApiClient } from "../api-client.js";
import { safeCall } from "./safe-call.js";

export function registerObservationTools(
  server: McpServer,
  api: AlvaraApiClient,
) {
  server.tool(
    "alvara_list_baskets",
    "Discover baskets on the Alvara platform. Returns paginated list with TVL, price, 24h change, and constituent tokens.",
    {
      query: z.string().optional().describe("Search by name or symbol"),
      page: z.number().int().positive().optional().describe("Page number"),
      limit: z.number().int().positive().max(50).optional().describe("Results per page (max 50)"),
      sortBy: z.enum(["tvl", "price", "24hourVolume", "24hourPriceChange", "7DaysPriceChange", "createdAt"]).optional().describe("Field to sort by"),
      sortOrder: z.enum(["asc", "desc"]).optional(),
    },
    (params) =>
      safeCall(async () => ({
        content: [{ type: "text" as const, text: JSON.stringify(await api.listBaskets(params), null, 2) }],
      })),
  );

  server.tool(
    "alvara_get_basket",
    "Get full details for a specific basket: constituents, weights, TVL, price, performance, manager, and state.",
    {
      id: z.string().describe("Basket ID (MongoDB ObjectId)"),
    },
    ({ id }) =>
      safeCall(async () => {
        const [basket, breakdown] = await Promise.all([
          api.getBasket(id),
          api.getBreakdown(id),
        ]);
        return {
          content: [{ type: "text" as const, text: JSON.stringify({ ...basket, ...breakdown }, null, 2) }],
        };
      }),
  );

  server.tool(
    "alvara_get_nav",
    "Get current NAV and TVL for a basket, or total platform TVL if no basket specified.",
    {
      basketId: z.string().optional().describe("Basket ID (omit for platform total)"),
    },
    ({ basketId }) =>
      safeCall(async () => ({
        content: [{ type: "text" as const, text: JSON.stringify(await api.getTvlPrice(basketId), null, 2) }],
      })),
  );

  server.tool(
    "alvara_get_activity",
    "Get transaction history for a basket: deposits, redemptions, rebalances, fee claims.",
    {
      id: z.string().describe("Basket ID"),
      page: z.number().int().positive().optional(),
      limit: z.number().int().positive().max(50).optional(),
    },
    (params) =>
      safeCall(async () => ({
        content: [{ type: "text" as const, text: JSON.stringify(await api.getActivity(params), null, 2) }],
      })),
  );

  server.tool(
    "alvara_get_tokens",
    "List all ERC-20 tokens available for basket creation and rebalancing, with current prices and liquidity. Requires authentication.",
    {},
    () =>
      safeCall(async () => ({
        content: [{ type: "text" as const, text: JSON.stringify(await api.getTokenList(), null, 2) }],
      })),
  );

  server.tool(
    "alvara_get_trending",
    "Get trending baskets by volume and performance. Requires authentication.",
    {
      page: z.number().int().positive().optional(),
      limit: z.number().int().positive().max(20).optional(),
    },
    (params) =>
      safeCall(async () => ({
        content: [{ type: "text" as const, text: JSON.stringify(await api.getTrending(params), null, 2) }],
      })),
  );

  server.tool(
    "alvara_get_manager",
    "Get fund manager profile and their baskets. Requires authentication.",
    {
      address: z.string().describe("Manager wallet address"),
    },
    ({ address }) =>
      safeCall(async () => ({
        content: [{ type: "text" as const, text: JSON.stringify(await api.getManager(address), null, 2) }],
      })),
  );

  server.tool(
    "alvara_get_ohlcv",
    "Get OHLCV candlestick price data for a basket. Useful for trend analysis and charting.",
    {
      id: z.string().describe("Basket ID"),
      interval: z.enum(["1h", "4h", "1d", "1w"]).describe("Candle interval"),
      from: z.number().int().optional().describe("Start time (unix seconds)"),
      to: z.number().int().optional().describe("End time (unix seconds)"),
      limit: z.number().int().min(1).max(1500).optional().describe("Max candles (default 300, max 1500)"),
    },
    (params) =>
      safeCall(async () => ({
        content: [{ type: "text" as const, text: JSON.stringify(await api.getOhlcv(params), null, 2) }],
      })),
  );

  server.tool(
    "alvara_get_portfolio",
    "Get a user's basket positions: open, closed, created, or contributed. Requires authentication.",
    {
      address: z.string().describe("User wallet address"),
      type: z.enum(["open", "closed", "created", "contributed"]).describe("Position type"),
      page: z.number().int().positive().optional(),
      limit: z.number().int().positive().max(50).optional(),
    },
    (params) =>
      safeCall(async () => ({
        content: [{ type: "text" as const, text: JSON.stringify(await api.getPortfolio(params), null, 2) }],
      })),
  );

  server.tool(
    "alvara_get_fees",
    "Get platform fee configuration: on-ramp, off-ramp percentages and fee collector address.",
    {},
    () =>
      safeCall(async () => ({
        content: [{ type: "text" as const, text: JSON.stringify(await api.getFeeConfig(), null, 2) }],
      })),
  );
}
