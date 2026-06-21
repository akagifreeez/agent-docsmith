import { readFile } from "node:fs/promises";
import { createTwoFilesPatch } from "diff";
import { query, type HookCallback } from "@anthropic-ai/claude-agent-sdk";
import { docToolsServer } from "./doc-tools";

/**
 * agent-docsmith
 * --------------
 * A minimal documentation agent built on the Claude Agent SDK (the same agent
 * loop + built-in tools that power Claude Code, as a library).
 *
 * What it demonstrates, mapped to the kind of feature a web product would embed:
 *   - Natural-language request -> the agent autonomously reads/edits files
 *     using the SDK's built-in tools (Read / Write / Edit / Glob / Grep).
 *   - Live unified diffs for every file the agent changes (via lifecycle hooks).
 *   - A custom in-process MCP tool (Markdown -> HTML) the agent calls mid-loop.
 *   - Permission scoping: only an explicit allow-list of tools is permitted.
 *
 * Run:  ANTHROPIC_API_KEY=... npm start "your instruction here"
 */

// Snapshot file contents before each edit so we can render a real diff after.
const before = new Map<string, string>();

async function safeRead(path: string): Promise<string> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return "";
  }
}

function filePathOf(input: unknown): string | undefined {
  const fp = (input as { tool_input?: { file_path?: unknown } }).tool_input?.file_path;
  return typeof fp === "string" ? fp : undefined;
}

function colorizeDiff(patch: string): string {
  return patch
    .split("\n")
    .map((line) => {
      if (line.startsWith("+") && !line.startsWith("+++")) return `\x1b[32m${line}\x1b[0m`;
      if (line.startsWith("-") && !line.startsWith("---")) return `\x1b[31m${line}\x1b[0m`;
      if (line.startsWith("@@")) return `\x1b[36m${line}\x1b[0m`;
      return line;
    })
    .join("\n");
}

// PreToolUse: capture the on-disk content right before an Edit/Write runs.
const capture: HookCallback = async (input) => {
  const fp = filePathOf(input);
  if (fp) before.set(fp, await safeRead(fp));
  return {};
};

// PostToolUse: read the new content and print a colored unified diff.
const showDiff: HookCallback = async (input) => {
  const fp = filePathOf(input);
  if (!fp) return {};
  const oldText = before.get(fp) ?? "";
  const newText = await safeRead(fp);
  if (oldText === newText) return {};
  const patch = createTwoFilesPatch(fp, fp, oldText, newText, "before", "after");
  process.stdout.write(`\n${colorizeDiff(patch)}\n`);
  return {};
};

const prompt =
  process.argv.slice(2).join(" ").trim() ||
  "Read the files under ./workspace, then write ./workspace/SUMMARY.md summarizing " +
    "what this project does. Then call the markdown_to_html tool on that summary and " +
    "save the result to ./workspace/SUMMARY.html.";

for await (const message of query({
  prompt,
  options: {
    systemPrompt:
      "You are a documentation assistant embedded in a web service. " +
      "Operate only inside the ./workspace directory. Keep edits small and explain each step briefly.",
    // Permission scoping: only these tools are allowed (least privilege).
    allowedTools: [
      "Read",
      "Write",
      "Edit",
      "Glob",
      "Grep",
      "mcp__doc-tools__markdown_to_html",
    ],
    permissionMode: "acceptEdits",
    mcpServers: { "doc-tools": docToolsServer },
    hooks: {
      PreToolUse: [{ matcher: "Edit|Write", hooks: [capture] }],
      PostToolUse: [{ matcher: "Edit|Write", hooks: [showDiff] }],
    },
    maxTurns: 20,
  },
})) {
  if (message.type === "assistant") {
    for (const block of message.message.content) {
      if (block.type === "text") process.stdout.write(block.text);
    }
  } else if (message.type === "result") {
    const turns = "num_turns" in message ? message.num_turns : "?";
    process.stdout.write(`\n\n--- done (${turns} turns) ---\n`);
  }
}
