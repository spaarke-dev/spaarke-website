import { siteUrl } from "@/lib/ask-ai";
import { handleMcpPost, mcpGet, mcpMethodNotAllowed, mcpOptions } from "@/lib/mcp/http";

/**
 * spaarke.com/mcp: a public, read-only MCP server over the published articles.
 *
 * A reader adds this URL as a custom connector in Claude or ChatGPT, and their
 * own assistant gets the tools (list_articles, read_article, search_articles,
 * working_with_spaarke) instead of a prompt pointing at /llms-full.txt. See
 * projects/article-insights-assistant/notes/mcp-connector.md.
 *
 * No auth: the content is already public. The transport, limits and size caps
 * live in src/lib/mcp/http.ts, shared with the personal investor address at
 * /mcp/i/<key>.
 */

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  return handleMcpPost(request, { route: "mcp" });
}

export async function GET(request: Request): Promise<Response> {
  return mcpGet(
    request,
    "This is Spaarke's MCP server, for AI assistants rather than browsers.\n\n" +
      `Add ${siteUrl()}/mcp as a custom connector in Claude or ChatGPT, and your assistant can read and cite Spaarke's published articles.\n` +
      `Instructions: ${siteUrl()}/ask#connector\n`,
  );
}

export async function DELETE(): Promise<Response> {
  return mcpMethodNotAllowed();
}

export async function OPTIONS(): Promise<Response> {
  return mcpOptions();
}
