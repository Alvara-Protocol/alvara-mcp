# Alvara MCP Server

A lightweight [Model Context Protocol](https://modelcontextprotocol.io) server
that lets AI assistants (Claude Desktop, Cursor, etc.) interact with the
[Alvara](https://alvara.xyz) basket platform. Alvara is live on both Ethereum
mainnet and Base; the MCP server works with either.

Reads go through the public Alvara API. Writes return **unsigned transaction
data and a server signature**. The user (or their wallet) submits the
transaction on-chain. The server never holds keys, never signs on-chain
transactions, and never custodies funds.

> ⚠️ **Provided as-is, with no warranty of any kind.** This software interacts
> with on-chain smart contracts and real assets. You are solely responsible for
> reviewing every transaction before you sign it. See [DISCLAIMER.md](./DISCLAIMER.md).

## Features

- **Observation:** discover baskets, fetch details, TVL, NAV, OHLCV, activity,
  portfolio, fees, trending, managers, token lists.
- **Intents:** build contribute, redeem, and two-phase rebalance transactions.
  Returns unsigned calldata plus the server signature required by the basket
  contract.
- **Advisory:** pre-flight checks for rebalances (concentration, turnover,
  slippage, low TVL) that surface warnings before the user signs.
- **Auth:** EIP-712 nonce/verify flow to obtain a JWT for authenticated
  endpoints. The JWT lives only in the running process.

## Requirements

- Node.js >= 20
- An Alvara API endpoint (see [Networks](#networks))
- A wallet with ETH for gas (only needed for intent tools)

## Networks

Pick one API endpoint per server instance. Set it via `ALVARA_API_URL`.

| Network           | API endpoint                      |
| ----------------- | --------------------------------- |
| Ethereum mainnet  | `https://web1-api.alvara.xyz`     |
| Base              | `https://base-api.alvara.xyz`     |

The server talks to one API at a time. To use both chains from the same MCP
client, run two copies of the server under different names (see [Switching
networks](#switching-networks) below).

## Install

```bash
npm install
npm run build
```

## Configure

Copy `.env.example` to `.env` and set the endpoint for the chain you want:

```bash
ALVARA_API_URL=https://web1-api.alvara.xyz    # Ethereum mainnet
# ALVARA_API_URL=https://base-api.alvara.xyz  # Base
ALVARA_JWT=             # optional: pre-auth JWT
```

### Claude Desktop

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "alvara": {
      "command": "node",
      "args": ["/absolute/path/to/alvara-mcp/dist/index.js"],
      "env": {
        "ALVARA_API_URL": "https://web1-api.alvara.xyz"
      }
    }
  }
}
```

Change `ALVARA_API_URL` to `https://base-api.alvara.xyz` to work with Base
instead.

### Switching networks

To use both chains from the same MCP client, register two servers:

```json
{
  "mcpServers": {
    "alvara-eth": {
      "command": "node",
      "args": ["/absolute/path/to/alvara-mcp/dist/index.js"],
      "env": { "ALVARA_API_URL": "https://web1-api.alvara.xyz" }
    },
    "alvara-base": {
      "command": "node",
      "args": ["/absolute/path/to/alvara-mcp/dist/index.js"],
      "env": { "ALVARA_API_URL": "https://base-api.alvara.xyz" }
    }
  }
}
```

### Cursor and other stdio MCP clients

Point the client at `node dist/index.js` with the same env vars. Transport is
stdio.

## Usage

```bash
npm run dev      # run from source
npm run start    # run compiled
npm run build    # type-check + emit dist/
```

Once the server is connected, the assistant can call tools such as
`alvara_list_baskets`, `alvara_get_basket`, `alvara_contribute`,
`alvara_rebalance_liquidate` / `alvara_rebalance_acquire`, etc.

For write operations the assistant first calls `alvara_get_nonce`, has the user
sign it with their wallet, and then calls `alvara_authenticate` with the
signature to populate the JWT.

## Architecture

```
src/
  index.ts           # stdio bootstrap + tool registration
  api-client.ts      # typed fetch client for the Alvara API
  tools/
    auth.ts          # nonce + verify
    observation.ts   # read-only tools
    intent.ts        # contribute, redeem, rebalance (two-phase, emergency)
    advisory.ts      # pre-flight policy checks
    safe-call.ts     # error wrapper to MCP error response
```

No database. No key material. Every intent tool returns a payload the user must
sign and submit themselves.

## Contributing

We welcome issues and pull requests. Please read
[CONTRIBUTING.md](./CONTRIBUTING.md) before opening a PR, and follow the
[Code of Conduct](./CODE_OF_CONDUCT.md). Security issues should be reported
privately per [SECURITY.md](./SECURITY.md).

## License

[MIT](./LICENSE). See the disclaimer below for limits on that permission.

## Disclaimer

This software is **experimental** and provided **"as is"**, without warranty of
any kind, express or implied. It is not financial, investment, legal, or tax
advice. Interacting with smart contracts is irreversible and can result in the
total loss of funds. The authors and contributors accept no liability for any
loss, damage, or claim arising from use of this software. Read
[DISCLAIMER.md](./DISCLAIMER.md) in full before using.
