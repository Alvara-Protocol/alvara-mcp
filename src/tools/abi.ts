import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

const WITHDRAW_ETH_ABI = [
  {
    inputs: [
      { internalType: "uint256", name: "_liquidity", type: "uint256" },
      { internalType: "bytes[]", name: "_swapData", type: "bytes[]" },
      { internalType: "bytes", name: "_signature", type: "bytes" },
      { internalType: "uint256", name: "_deadline", type: "uint256" },
    ],
    name: "withdrawETH",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
];

const BSKT_PAIR_ABI = [
  {
    inputs: [],
    name: "bsktPair",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
];

const LP_ERC20_ABI = [
  {
    inputs: [
      { internalType: "address", name: "owner", type: "address" },
      { internalType: "address", name: "spender", type: "address" },
    ],
    name: "allowance",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "spender", type: "address" },
      { internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "approve",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "nonpayable",
    type: "function",
  },
];

const REBALANCE_ABI = [
  {
    inputs: [
      { internalType: "address[]", name: "_newTokens", type: "address[]" },
      { internalType: "uint256[]", name: "_newWeights", type: "uint256[]" },
      { internalType: "uint256[]", name: "_amountIn", type: "uint256[]" },
      { internalType: "bytes[]", name: "_swapData", type: "bytes[]" },
      { internalType: "bytes", name: "_signature", type: "bytes" },
      { internalType: "uint256", name: "_deadline", type: "uint256" },
      { internalType: "uint8", name: "_mode", type: "uint8" },
    ],
    name: "rebalance",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
];

const REBALANCE_FLOW_NOTE = `Rebalance flow (two phases, each a separate on-chain tx, manager-only):

Phase 1 — Liquidate current tokens into WETH:
1. Call alvara_rebalance_liquidate with the TARGET tokenAddresses + tokenWeights.
   The response returns { tokenAddresses, tokenWeights, amountIn, swapData, signature,
   deadline, mode }. Pass these directly to the basket.rebalance(...) call:
     basket.rebalance(tokenAddresses, tokenWeights, amountIn, swapData,
                      signature, deadline, mode)
   Wait for confirmation.

Phase 2 — Acquire target tokens from WETH:
2. Call alvara_rebalance_acquire with the same target tokenAddresses + tokenWeights.
   Submit the returned payload via the same rebalance(...) call with the
   NEW mode returned by the API.

Each phase has its own deadline — submit promptly. Only the basket manager
can call rebalance.`;

const CONTRIBUTE_ABI = [
  {
    inputs: [
      { internalType: "bytes[]", name: "_swapData", type: "bytes[]" },
      { internalType: "bytes", name: "_signature", type: "bytes" },
      { internalType: "uint256", name: "_deadline", type: "uint256" },
    ],
    name: "contribute",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
];

const CONTRIBUTE_FLOW_NOTE = `Contribute (deposit ETH) flow (on-chain, user-signed):

1. Call alvara_contribute to get: swapData, signature, deadline.
2. Submit contribute on the basket contract BEFORE the deadline, passing
   the ETH amount as msg.value (the function is payable):
     basket.contribute{value: ethAmount}(swapData, signature, deadline)

No ERC20 approval is needed — you are sending native ETH, which the basket
swaps into its constituent tokens.`;

const WITHDRAW_FLOW_NOTE = `Withdraw flow (on-chain, user-signed):

1. Read the LP token address from the basket:
     lpToken = IBSKT(basketAddress).bsktPair()
2. Check allowance:
     current = IERC20(lpToken).allowance(user, basketAddress)
   If current < lpTokenAmount, send an approve tx:
     IERC20(lpToken).approve(basketAddress, lpTokenAmount)     // or MaxUint256 for one-time setup
   Wait for confirmation before the next step.
3. Call the redeem intent (alvara_redeem) to get: lpTokenAmount, swapData, signature, deadline.
4. Submit withdrawETH on the basket with those four args BEFORE the deadline.

Skipping step 2 will revert with "ERC20: insufficient allowance".`;

export function registerAbiTools(server: McpServer) {
  server.tool(
    "alvara_get_withdraw_abi",
    `Returns the minimal ABI fragments needed to withdraw from a basket on-chain,
plus a note explaining the two-tx flow (ERC20 approve on the LP token, then
withdrawETH on the basket). Use together with alvara_redeem's payload.`,
    {},
    async () => ({
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              note: WITHDRAW_FLOW_NOTE,
              basketAbi: [...WITHDRAW_ETH_ABI, ...BSKT_PAIR_ABI],
              lpTokenAbi: LP_ERC20_ABI,
            },
            null,
            2,
          ),
        },
      ],
    }),
  );

  server.tool(
    "alvara_get_rebalance_abi",
    `Returns the minimal ABI fragment needed to rebalance a basket on-chain,
plus a note explaining the two-phase flow (liquidate → acquire). Use together
with alvara_rebalance_liquidate and alvara_rebalance_acquire.`,
    {},
    async () => ({
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            { note: REBALANCE_FLOW_NOTE, basketAbi: REBALANCE_ABI },
            null,
            2,
          ),
        },
      ],
    }),
  );

  server.tool(
    "alvara_get_contribute_abi",
    `Returns the minimal ABI fragment needed to deposit ETH into a basket on-chain,
plus a note explaining the single-tx payable flow. Use together with
alvara_contribute's payload.`,
    {},
    async () => ({
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              note: CONTRIBUTE_FLOW_NOTE,
              basketAbi: CONTRIBUTE_ABI,
            },
            null,
            2,
          ),
        },
      ],
    }),
  );
}
