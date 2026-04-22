# Security Policy

## Supported Versions

This project is pre-1.0 and provided **as-is, with no warranty**. Only the
latest `main` branch is supported. Older tags and versions receive no fixes.

## Reporting a Vulnerability

**Please do not open public GitHub issues for security problems.**

If you believe you have found a vulnerability in this MCP server, report it
privately:

- Email: **security@alvara.xyz**
- Or use GitHub's private vulnerability reporting on this repository.

Include, where possible:

- A description of the issue and its impact
- Steps to reproduce (PoC code, tool call sequence, sample inputs)
- The affected commit SHA or version
- Any suggested fix

We will acknowledge receipt within a reasonable timeframe and work with you on
a coordinated disclosure. Please give us time to ship a fix before any public
write-up.

## Scope

In scope:

- Flaws in this MCP server (the code in this repository)
- Input validation gaps that could let a malicious MCP client or LLM exfiltrate
  data, tamper with a JWT, or construct unsafe API requests
- Dependency vulnerabilities reachable from this code

**Out of scope:**

- The Alvara API itself and its smart contracts (report those to the
  Alvara team directly)
- User-side wallet or key management
- Issues in third-party MCP clients (Claude Desktop, Cursor, etc.)
- Social-engineering a user into signing a malicious transaction. The user is
  always the final authority on what they sign; this server never broadcasts
  anything

## What this server does and does not do

This matters for triage, so:

- It **reads** from the Alvara API.
- It **constructs and returns** unsigned transaction data plus a server-side
  EIP-712 signature required by the basket contract.
- It **does not** hold, generate, or transmit private keys or mnemonics.
- It **does not** broadcast transactions on-chain.
- It **stores** an optional JWT only in the running process's memory.

A report claiming this server "stole funds" is almost certainly a report about
a signed transaction the user authorized, not a vulnerability in this code.
Please include the tool-call payload and the resulting on-chain tx so we can
tell the difference.
