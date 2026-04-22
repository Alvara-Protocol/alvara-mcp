# Contributing

Thanks for taking the time to contribute. This project is small by design.
Keep changes focused and the surface area narrow.

## Ground rules

- By submitting a contribution you agree it is licensed under the project's
  [MIT License](./LICENSE).
- Contributions are accepted on a **best-effort, no-warranty** basis. Nothing
  here is guaranteed to be merged, supported, or maintained.
- Be kind. See the [Code of Conduct](./CODE_OF_CONDUCT.md).

## Reporting bugs

Before opening an issue:

1. Search existing issues (open and closed).
2. Confirm the bug is in this server, not in the Alvara API, a wallet, or the
   MCP client.
3. Include:
   - Node version, OS, MCP client (Claude Desktop / Cursor / etc.)
   - The tool call and arguments that triggered it
   - Full error output (redact any secrets)
   - Minimal reproduction if you can

For anything that looks like a security problem, **do not open a public issue**.
Follow [SECURITY.md](./SECURITY.md) instead.

## Suggesting changes

Open an issue describing the problem you want to solve before starting a large
PR. Small, self-contained PRs (typo fixes, tool-description wording, a single
new observation tool) can skip this step.

## Development setup

```bash
git clone <fork-url>
cd alvara-mcp
npm install
cp .env.example .env
npm run dev
```

The server speaks MCP over stdio. The fastest feedback loop is to point a local
MCP client at `node dist/index.js` after `npm run build`.

## Coding conventions

- **TypeScript, strict mode.** `npm run build` must pass with no errors.
- **No new runtime dependencies** unless the PR explains why the feature can't
  be done without one. The dependency list is deliberately tiny.
- **No custody, ever.** The server must not store, generate, or transmit
  private keys, mnemonics, or signed on-chain transactions. Intent tools return
  unsigned data plus the server-side EIP-712 signature required by the
  contract, and that's it.
- **Input validation.** Validate wallet addresses (`0x` + 40 hex) and basket
  IDs (24-char hex ObjectId) at the client boundary. Prefer `zod` schemas on
  tool inputs.
- **Error handling.** Wrap tool handlers in `safeCall` so a thrown error turns
  into an MCP error response rather than crashing the server.
- **Tool descriptions are prompts.** The description string is what the LLM
  reads to decide when and how to call the tool. Be precise, list required
  arguments, and note any pre-conditions (auth, order of calls, etc.).
- **No comments that restate the code.** Only add a comment when the *why* is
  non-obvious.

## Adding a new tool

1. Add the underlying method to `src/api-client.ts` with a typed response.
2. Register the tool in the appropriate `src/tools/*.ts` file (`observation`,
   `intent`, `advisory`, or `auth`).
3. Keep the Zod schema tight. Use `.describe()` on every field so the LLM has
   a hint.
4. If the tool mutates state on-chain, it goes in `intent.ts` and must return
   unsigned tx data, not broadcast anything.
5. Update the README tool list if the new tool is user-facing.

## Commit and PR style

- One logical change per PR. Refactors and features in separate PRs.
- Conventional-commit-ish messages are nice but not required. A clear
  imperative subject line is enough: `Add ohlcv interval validation`.
- Rebase on `main` before requesting review; avoid merge commits in the PR
  branch.
- In the PR description, include:
  - What changed and why
  - How you tested it (tool calls, sample output, or a screenshot of the MCP
    client)
  - Any breaking changes for existing tool consumers

## Testing

There is no automated test suite yet. At minimum:

- `npm run build` must succeed.
- Exercise the affected tools against a live Alvara API from a connected MCP
  client.
- For intent tools: verify the returned payload on a block explorer or
  simulator before signing. Do not assume correctness.

Contributions that add a test harness are welcome.

## Release

Maintainers cut releases. Contributors don't need to bump the version in their
PRs. That happens at release time.
