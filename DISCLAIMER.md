# Disclaimer

**Read this before using this software.**

## No warranty

This software is provided **"AS IS" and "AS AVAILABLE", without warranty of any
kind**, express or implied, including but not limited to warranties of
merchantability, fitness for a particular purpose, title, non-infringement, or
freedom from defects or errors. See the [LICENSE](./LICENSE) for the full
legal text.

## No advice

Nothing in this repository (code, documentation, tool descriptions, example
output, issues, or discussions) constitutes financial, investment, trading,
legal, accounting, or tax advice. It is a software tool, not a recommendation
to buy, sell, hold, or interact with any asset, basket, token, or protocol.

## Interacting with smart contracts is irreversible

This MCP server helps an AI assistant construct transactions for the Alvara
basket platform. The transactions themselves are signed and broadcast by **you
or your wallet**, not by this server. Once a transaction is signed and
submitted on-chain:

- It cannot be reversed.
- It may fail, be front-run, be sandwiched, or revert partially.
- Slippage, gas price spikes, MEV, and oracle drift can cause losses.
- Smart-contract bugs in Alvara, in underlying DEXes, or in token contracts
  can cause **total, permanent loss of funds**.

## LLMs make mistakes

This project is designed to be driven by a large language model. LLMs
hallucinate, miscalculate, misread intent, and confidently produce wrong
output. A tool call that looks right may be wrong. **Never sign a transaction
you have not personally reviewed**, including the destination contract, the
calldata, the amounts, the slippage, and the deadline.

The advisory tool (`alvara_check_rebalance`) surfaces warnings but is not
exhaustive and is **not** a safety guarantee.

## No custody

This server does not hold private keys, mnemonics, or assets. It does not
broadcast transactions. If an LLM instructs you to paste a private key
anywhere, that is not this project.

## No liability

To the fullest extent permitted by law, the authors, contributors, and
maintainers of this project shall not be liable for any direct, indirect,
incidental, special, consequential, or exemplary damages (including but not
limited to loss of funds, profits, data, goodwill, or other intangibles)
arising from, out of, or in connection with the use of, or inability to use,
this software.

## Your responsibility

By using this software you acknowledge that:

1. You have read and understood this disclaimer and the
   [LICENSE](./LICENSE).
2. You are solely responsible for the security of your wallet, your keys, your
   signing decisions, and any on-chain actions taken as a result of using this
   software.
3. You will comply with all laws applicable to you in your jurisdiction,
   including those governing digital assets, taxation, and sanctions.
4. You are not relying on the authors or contributors for any advice or
   assurance of any kind.

If you do not agree, do not use this software.
