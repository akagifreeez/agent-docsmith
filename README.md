# agent-docsmith

A minimal **documentation agent built on the [Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview)** — the same agent loop, built-in tools, and context management that power Claude Code, used as a library (`@anthropic-ai/claude-agent-sdk`).

You give it a natural-language instruction; it autonomously reads and edits files, shows you a **live diff of every change**, and can render a document to HTML through a **custom in-process MCP tool**.

```
npm install
ANTHROPIC_API_KEY=... npm start "summarize ./workspace into SUMMARY.md and export it to HTML"
```

## What it demonstrates

This is a small, focused demo of the building blocks needed to **embed an AI agent into a web service** — request in, file operations + tool calls, diffs out:

| Capability | Where | Notes |
|---|---|---|
| **Autonomous agent loop** | `query()` in `src/agent.ts` | The SDK runs the tool-use loop; no manual `while (stop_reason === "tool_use")` plumbing. |
| **Built-in tools** | `allowedTools` | `Read` / `Write` / `Edit` / `Glob` / `Grep` — file ops out of the box. |
| **Live unified diffs** | `PreToolUse` / `PostToolUse` hooks | Snapshot before each edit, render a colored diff after — mirrors a "view changes" UI. |
| **Custom MCP tool** | `src/doc-tools.ts` | An in-process MCP server (`createSdkMcpServer` + `tool()` with a zod schema) exposing `markdown_to_html`. |
| **Permission scoping** | `allowedTools` + `permissionMode` | Least-privilege: only the listed tools are permitted to run. |

The default run reads `./workspace`, writes `SUMMARY.md`, then calls the `markdown_to_html` MCP tool to produce `SUMMARY.html` — printing a diff for each file it touches.

## How the pieces fit

```
                 ┌─────────────────────────── query() ───────────────────────────┐
  your prompt ──▶│  Claude Agent SDK loop  (built-in Read/Write/Edit/Glob/Grep)   │──▶ result
                 │      │                                   ▲                      │
                 │      │ PreToolUse / PostToolUse hooks    │ mcpServers           │
                 │      ▼                                   │                      │
                 │   unified diff printed         doc-tools MCP: markdown_to_html  │
                 └────────────────────────────────────────────────────────────────┘
```

Connecting an **external** MCP server is the same one-line `mcpServers` option — e.g. the author's published read-only Hyperliquid MCP server, [`hl-read`](https://github.com/akagifreeez/hl-read), plugs in the same way a real integration would.

## Requirements

- Node.js 18+ (the SDK bundles a native Claude Code binary as an optional dependency — no separate Claude Code install needed).
- An `ANTHROPIC_API_KEY` (`cp .env.example .env`, or export it in your shell).

## Scripts

- `npm start "<instruction>"` — run the agent (omit the instruction to use the default summarize-and-export task).
- `npm run typecheck` — `tsc --noEmit`.

## About this demo

Built by [@akagifreeez](https://github.com/akagifreeez) as a focused study of the Claude Agent SDK. I use Claude Code daily and have published an MCP server (`hl-read`); this repo is where I exercise the Agent SDK's agent loop, hooks, and in-process MCP tools directly. Deliberately small and readable rather than a full product.
