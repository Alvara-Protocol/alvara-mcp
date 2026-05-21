import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AlvaraApiClient } from "../api-client.js";
import { safeCall } from "./safe-call.js";


function slippageCountError(
  slippages: number[],
  expected: number,
  context: string,
): { content: { type: "text"; text: string }[]; isError: true } | null {
  if (expected === 0) {
    return {
      content: [{
        type: "text" as const,
        text: `Error: basket has no ${context} to size slippages against`,
      }],
      isError: true,
    };
  }
  if (slippages.length !== expected) {
    return {
      content: [{
        type: "text" as const,
        text: `Error: slippages must have one entry per ${context} (${expected} in basket, got ${slippages.length})`,
      }],
      isError: true,
    };
  }
  return null;
}

export function registerIntentTools(
  server: McpServer,
  api: AlvaraApiClient,
) {
  // -----------------------------------------------------------------------
  // Phase 1: Liquidate current tokens → WETH
  // -----------------------------------------------------------------------
  server.tool(
    "alvara_rebalance_liquidate",
    `Phase 1 of a rebalance: liquidates the basket's current tokens into WETH.
Call this first, then call alvara_rebalance_acquire with the target allocation.
Returns swap data and a server signature. The basket owner must submit the tx on-chain.
tokenAddresses and tokenWeights describe the TARGET allocation — the same values
you will pass to alvara_rebalance_acquire in phase 2.`,
    {
      basketId: z.string().describe("Basket ID (MongoDB ObjectId)"),
      tokenAddresses: z
        .array(z.string().regex(/^0x[a-fA-F0-9]{40}$/, "Must be a valid Ethereum address"))
        .describe("Target token contract addresses (the new allocation)"),
      tokenWeights: z
        .array(z.number().int().min(0).max(10000))
        .describe("Target weights in basis points (must sum to 10000)"),
      slippages: z
        .array(z.number().int().min(0).max(10000))
        .describe("Max slippage per current constituent in basis points"),
      useSwapData: z
        .boolean()
        .optional()
        .describe("Use 1inch swap routing (default: false)"),
    },
    (params) =>
      safeCall(async () => {
        const weightSum = params.tokenWeights.reduce((a, b) => a + b, 0);
        if (weightSum !== 10000) {
          return {
            content: [{ type: "text" as const, text: `Error: tokenWeights must sum to 10000 (got ${weightSum})` }],
            isError: true,
          };
        }
        if (params.tokenAddresses.length !== params.tokenWeights.length) {
          return {
            content: [{ type: "text" as const, text: `Error: tokenAddresses and tokenWeights must have the same length` }],
            isError: true,
          };
        }

        const basketForLiquidate = await api.getBasket(params.basketId);
        const liquidateSlippageErr = slippageCountError(
          params.slippages,
          basketForLiquidate.bts_tokens?.length ?? 0,
          "current constituent",
        );
        if (liquidateSlippageErr) return liquidateSlippageErr;

        const data = await api.rebalanceBasket({
          basketId: params.basketId,
          tokenAddresses: params.tokenAddresses,
          tokenWeights: params.tokenWeights,
          slippages: params.slippages,
          isWethToToken: false,
          useSwapData: params.useSwapData ?? false,
          isEmergency: 2,
          mode: 1,
        });

        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              phase: 1,
              swapType: data.swapType,
              tokenAddresses: data.tokenAddresses,
              tokenWeights: data.tokenWeights,
              mode: data.mode,
              swapData: data.swapData,
              signature: data.signature,
              deadline: data.deadline,
              deadlineFormatted: data.deadlineFormatted,
              ...(data.wethReceived && { wethReceived: data.wethReceived }),
              ...(data.amountIn && { amountIn: data.amountIn }),
            }, null, 2),
          }],
        };
      }),
  );

  // -----------------------------------------------------------------------
  // Phase 2: Acquire target tokens from WETH
  // -----------------------------------------------------------------------
  server.tool(
    "alvara_rebalance_acquire",
    `Phase 2 of a rebalance: swaps WETH into the target token allocation.
Must be called after alvara_rebalance_liquidate has been submitted on-chain.
Returns swap data and a server signature. The basket owner must submit the tx on-chain.`,
    {
      basketId: z.string().describe("Basket ID (MongoDB ObjectId)"),
      tokenAddresses: z
        .array(z.string().regex(/^0x[a-fA-F0-9]{40}$/, "Must be a valid Ethereum address"))
        .describe("Target token contract addresses"),
      tokenWeights: z
        .array(z.number().int().min(0).max(10000))
        .describe("Target weights in basis points (must sum to 10000)"),
      slippages: z
        .array(z.number().int().min(0).max(10000))
        .describe("Max slippage per target token in basis points"),
      useSwapData: z
        .boolean()
        .optional()
        .describe("Use 1inch swap routing (default: false)"),
    },
    (params) =>
      safeCall(async () => {
        const weightSum = params.tokenWeights.reduce((a, b) => a + b, 0);
        if (weightSum !== 10000) {
          return {
            content: [{ type: "text" as const, text: `Error: tokenWeights must sum to 10000 (got ${weightSum})` }],
            isError: true,
          };
        }

        if (params.tokenAddresses.length !== params.tokenWeights.length) {
          return {
            content: [{ type: "text" as const, text: `Error: tokenAddresses and tokenWeights must have the same length` }],
            isError: true,
          };
        }

        if (params.slippages.length !== params.tokenAddresses.length) {
          return {
            content: [{ type: "text" as const, text: `Error: slippages must have one entry per token (got ${params.slippages.length}, expected ${params.tokenAddresses.length})` }],
            isError: true,
          };
        }

        const data = await api.rebalanceBasket({
          basketId: params.basketId,
          tokenAddresses: params.tokenAddresses,
          tokenWeights: params.tokenWeights,
          slippages: params.slippages,
          isWethToToken: true,
          useSwapData: params.useSwapData ?? false,
          isEmergency: 2,
          mode: 0,
        });

        return {
          content: [{
            type: "text" as const,
            text: JSON.stringify({
              phase: 2,
              swapType: data.swapType,
              tokenAddresses: data.tokenAddresses,
              tokenWeights: data.tokenWeights,
              mode: data.mode,
              swapData: data.swapData,
              signature: data.signature,
              deadline: data.deadline,
              deadlineFormatted: data.deadlineFormatted,
              ...(data.wethUsed && { wethUsed: data.wethUsed }),
              ...(data.amountIn && { amountIn: data.amountIn }),
            }, null, 2),
          }],
        };
      }),
  );

  // -----------------------------------------------------------------------
  // Emergency rebalance (with confirmation)
  // -----------------------------------------------------------------------
  server.tool(
    "alvara_emergency_rebalance",
    `Trigger an emergency rebalance that liquidates the basket into safe assets (ALVA + USDC).
WARNING: This is destructive and irreversible. Only use in genuine emergencies.
You must pass confirm=true or the call will be rejected.`,
    {
      basketId: z.string().describe("Basket ID"),
      mode: z
        .enum(["emergency", "liquidate"])
        .describe("'emergency' = full emergency exit, 'liquidate' = liquidation revert"),
      confirm: z
        .boolean()
        .describe("Must be true to execute. Safety check to prevent accidental triggers."),
    },
    ({ basketId, mode, confirm }) =>
      safeCall(async () => {
        if (!confirm) {
          return {
            content: [{
              type: "text" as const,
              text: "Rejected: you must pass confirm=true to execute an emergency rebalance. This will liquidate the entire basket into safe assets.",
            }],
            isError: true,
          };
        }

        const isEmergency = mode === "emergency" ? 0 : 1;
        const data = await api.rebalanceBasket({
          basketId,
          isEmergency,
        });

        return {
          content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
        };
      }),
  );

  // -----------------------------------------------------------------------
  // Contribute to a basket
  // -----------------------------------------------------------------------
  server.tool(
    "alvara_contribute",
    `Contribute ETH to an existing basket. Returns swap data and a server signature
for the user to submit on-chain. The ETH will be swapped into the basket's
constituent tokens. Submit with msg.value = ethAmount on the basket contract's
payable contribute(swapData, signature, deadline). No ERC20 approval needed.
Call alvara_get_contribute_abi for the ABI fragment and flow.`,
    {
      basketId: z.string().describe("Basket ID (MongoDB ObjectId)"),
      ethAmount: z.string().describe("ETH amount in wei"),
      slippages: z
        .array(z.number().int().min(0).max(10000))
        .describe("Max slippage per constituent in basis points"),
    },
    (params) =>
      safeCall(async () => {
        const basket = await api.getBasket(params.basketId);
        const slippageErr = slippageCountError(
          params.slippages,
          basket.bts_tokens?.length ?? 0,
          "constituent",
        );
        if (slippageErr) return slippageErr;

        const data = await api.contributeBasket(params);
        return {
          content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
        };
      }),
  );

  // -----------------------------------------------------------------------
  // Redeem from a basket
  // -----------------------------------------------------------------------
  server.tool(
    "alvara_redeem",
    `Redeem LP tokens from a basket. Returns swap data and a server signature
for the user to submit on-chain. The basket tokens will be swapped back to ETH.

IMPORTANT: Before calling withdrawETH the caller MUST approve the basket
contract to spend their LP tokens (the LP token address is returned by
basket.bsktPair()). Otherwise the tx reverts with "ERC20: insufficient
allowance". Call alvara_get_withdraw_abi for the ABI fragments and flow.`,
    {
      basketId: z.string().describe("Basket ID (MongoDB ObjectId)"),
      lpTokenAmount: z.string().describe("LP token amount in wei"),
      slippages: z
        .array(z.number().int().min(0).max(10000))
        .describe("Max slippage per constituent in basis points"),
    },
    (params) =>
      safeCall(async () => {
        const basket = await api.getBasket(params.basketId);
        const slippageErr = slippageCountError(
          params.slippages,
          basket.bts_tokens?.length ?? 0,
          "constituent",
        );
        if (slippageErr) return slippageErr;

        const data = await api.redeemBasket(params);
        return {
          content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
        };
      }),
  );
}
