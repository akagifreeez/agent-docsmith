import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

/**
 * A tiny, dependency-free Markdown -> HTML renderer.
 *
 * The point of this file is not the renderer itself but how it is *exposed*:
 * an in-process MCP tool the agent can call mid-loop, defined with a typed
 * (zod) input schema. This is the same pattern used to plug a real MCP server
 * (e.g. the author's published `hl-read` MCP) into an agent.
 */
function renderMarkdown(md: string): string {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const out: string[] = [];
  let inList = false;
  const closeList = () => {
    if (inList) {
      out.push("</ul>");
      inList = false;
    }
  };

  for (const line of md.split(/\r?\n/)) {
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    const item = line.match(/^[-*]\s+(.*)$/);
    if (heading) {
      closeList();
      const level = heading[1].length;
      out.push(`<h${level}>${esc(heading[2])}</h${level}>`);
    } else if (item) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${esc(item[1])}</li>`);
    } else if (line.trim() === "") {
      closeList();
    } else {
      closeList();
      out.push(`<p>${esc(line)}</p>`);
    }
  }
  closeList();

  return [
    "<!doctype html>",
    '<html lang="en"><head><meta charset="utf-8"><title>Document</title></head>',
    "<body>",
    out.join("\n"),
    "</body></html>",
  ].join("\n");
}

/**
 * An in-process MCP server exposing one tool. Registered on the agent via
 * `options.mcpServers`; the agent reaches the tool as
 * `mcp__doc-tools__markdown_to_html`.
 */
export const docToolsServer = createSdkMcpServer({
  name: "doc-tools",
  version: "1.0.0",
  tools: [
    tool(
      "markdown_to_html",
      "Convert a Markdown string into a standalone HTML document. Call this when the user asks to export or preview a document as HTML.",
      { markdown: z.string().describe("The Markdown source to convert") },
      async ({ markdown }) => ({
        content: [{ type: "text", text: renderMarkdown(markdown) }],
      }),
      { annotations: { readOnlyHint: true, openWorldHint: false } },
    ),
  ],
});
