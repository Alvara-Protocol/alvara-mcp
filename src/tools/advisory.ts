import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AlvaraApiClient } from "../api-client.js";
import { safeCall } from "./safe-call.js";

interface PolicyWarning {
  level: "info" | "warning" | "critical";
  rule: string;
  message: string;
}

export function registerAdvisoryTools(
  server: McpServer,
  api: AlvaraApiClient,
) {
  server.tool(
    "alvara_check_rebalance",
    `Advisory pre-flight checks before executing a rebalance. Returns warnings about:
- High concentration in a single token
- Large portfolio turnover
- High slippage tolerance
- Small basket TVL (gas may exceed benefit)
These are recommendations only. The agent decides whether to proceed.`,
    {
      basketId: z.string().describe("Basket ID"),
      targetWeights: z
        .record(z.string(), z.number())
        .describe("Map of token symbol → target weight in basis points"),
      slippageBps: z
        .number()
        .int()
        .optional()
        .describe("Max slippage in basis points (default: 50)"),
    },
    ({ basketId, targetWeights, slippageBps }) =>
      safeCall(async () => {
        const warnings: PolicyWarning[] = [];
        const slippage = slippageBps ?? 50;

        const basket = await api.getBasket(basketId);
        const tvlUsd = basket.tvl?.usd ?? 0;

        // -- Concentration check -----------------------------------------
        for (const [symbol, weight] of Object.entries(targetWeights)) {
          if (weight > 8000) {
            warnings.push({
              level: "critical",
              rule: "concentration",
              message: `${symbol} at ${weight / 100}%: near single-asset exposure`,
            });
          } else if (weight > 5000) {
            warnings.push({
              level: "warning",
              rule: "concentration",
              message: `${symbol} at ${weight / 100}% exceeds 50% concentration`,
            });
          }
        }

        // -- Weight sum check --------------------------------------------
        const totalWeight = Object.values(targetWeights).reduce(
          (a, b) => a + b,
          0,
        );
        if (totalWeight !== 10000) {
          warnings.push({
            level: "critical",
            rule: "weight_sum",
            message: `Weights sum to ${totalWeight}, must be 10000`,
          });
        }

        // -- Turnover check ----------------------------------------------
        const currentWeights = new Map<string, number>();
        if (basket.bts_tokens) {
          for (const t of basket.bts_tokens) {
            currentWeights.set(t.symbol, parseInt(t.weight, 10));
          }
        }

        let turnover = 0;
        const allSymbols = new Set([
          ...currentWeights.keys(),
          ...Object.keys(targetWeights),
        ]);
        for (const sym of allSymbols) {
          const current = currentWeights.get(sym) ?? 0;
          const target = targetWeights[sym] ?? 0;
          turnover += Math.abs(target - current);
        }
        const turnoverPct = turnover / 200;

        if (turnoverPct > 80) {
          warnings.push({
            level: "warning",
            rule: "turnover",
            message: `${turnoverPct.toFixed(0)}% portfolio turnover: high swap costs likely`,
          });
        }

        // -- Slippage check ----------------------------------------------
        if (slippage > 500) {
          warnings.push({
            level: "critical",
            rule: "slippage",
            message: `Slippage tolerance ${slippage} bps (${(slippage / 100).toFixed(1)}%): significant value loss risk`,
          });
        } else if (slippage > 200) {
          warnings.push({
            level: "warning",
            rule: "slippage",
            message: `Slippage tolerance ${slippage} bps (${(slippage / 100).toFixed(1)}%) is high`,
          });
        }

        // -- TVL check ---------------------------------------------------
        if (tvlUsd > 0 && tvlUsd < 500) {
          warnings.push({
            level: "info",
            rule: "low_tvl",
            message: `Basket TVL is $${tvlUsd.toFixed(2)}: gas costs may exceed rebalance benefit`,
          });
        }

        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              basketId,
              basketName: basket.name,
              tvlUsd,
              turnoverPct,
              slippageBps: slippage,
              warnings,
              pass: !warnings.some((w) => w.level === "critical"),
            }, null, 2),
          }],
        };
      }),
  );
}
