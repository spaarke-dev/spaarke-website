import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { siteUrl } from "@/lib/ask-ai";
import { hashIp } from "@/lib/ip-hash";
import { flushTelemetry, trackEvent, trackException } from "@/lib/logger";
import { buildMcpServer, type ToolCallRecord } from "@/lib/mcp/server";
import { checkBurst, checkToolCall } from "@/lib/mcp/limits";

/**
 * spaarke.com/mcp: a public, read-only MCP server over the published articles.
 *
 * A reader adds this URL as a custom connector in Claude or ChatGPT, and their
 * own assistant gets three tools (list_articles, read_article, search_articles)
 * instead of a prompt pointing at /llms-full.txt. See projects/article-insights-assistant/notes/mcp-connector.md.
 *
 * Streamable HTTP, stateless, JSON responses. Stateless because consecutive
 * requests can land on different function instances, so a session held in
 * memory could not be honored. JSON rather than SSE because the platform
 * buffers streamed responses (proven for /api/article-insights), and nothing
 * here streams anyway: every tool returns in milliseconds.
 *
 * No auth: the content is already public. The controls are a request size cap,
 * per-result size caps in src/lib/mcp/tools.ts, and per-IP limits in
 * src/lib/mcp/limits.ts.
 */

export const dynamic = "force-dynamic";

/** A tool call is a few hundred bytes. Anything near this is not a reader's assistant. */
const MAX_BODY_BYTES = 64 * 1024;

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Max-Age": "86400",
};

function ipHashOf(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return hashIp(forwarded?.split(",")[0]?.trim() || "unknown");
}

function jsonRpcError(status: number, code: number, message: string, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code, message }, id: null }), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS, ...extra },
  });
}

/** Client name and version are product identifiers such as "claude-ai". Kept short and printable. */
function clean(value: unknown): string {
  return typeof value === "string" ? value.replace(/[^\w .:/@+-]/g, "").slice(0, 40) : "";
}

function noteInitialize(messages: unknown[]): void {
  for (const m of messages) {
    const msg = m as { method?: string; params?: { protocolVersion?: unknown; clientInfo?: { name?: unknown; version?: unknown } } };
    if (msg?.method !== "initialize") continue;
    trackEvent("mcp.initialize", {
      clientName: clean(msg.params?.clientInfo?.name) || "unknown",
      clientVersion: clean(msg.params?.clientInfo?.version),
      protocolVersion: clean(msg.params?.protocolVersion),
    });
  }
}

function record(r: ToolCallRecord): void {
  const props: Record<string, string> = { tool: r.tool, outcome: r.outcome, resultChars: String(r.resultChars) };
  if (r.slug) props.slug = r.slug;
  if (r.matches !== undefined) props.matches = String(r.matches);
  if (r.queryChars !== undefined) props.queryChars = String(r.queryChars);
  trackEvent("mcp.tool_call", props);
}

export async function POST(request: Request): Promise<Response> {
  const ipHash = ipHashOf(request);

  const burst = checkBurst(ipHash);
  if (!burst.allowed) {
    trackEvent("mcp.rate_limited", { scope: "burst" });
    await flushTelemetry();
    return jsonRpcError(429, -32000, "Too many requests. Slow down and retry shortly.", {
      "Retry-After": String(burst.retryAfter),
    });
  }

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return jsonRpcError(413, -32600, "Request body too large.");
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return jsonRpcError(413, -32600, "Request body too large.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return jsonRpcError(400, -32700, "Parse error: the body is not JSON.");
  }
  noteInitialize(Array.isArray(parsed) ? parsed : [parsed]);

  const server = buildMcpServer({ gate: () => checkToolCall(ipHash), record });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request, { parsedBody: parsed });
    const headers = new Headers(response.headers);
    for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
    headers.set("Cache-Control", "no-store");
    const body = await response.text();
    return new Response(body || null, { status: response.status, headers });
  } catch (err) {
    console.error("[mcp] request failed:", err);
    trackException(err instanceof Error ? err : new Error(String(err)), { route: "mcp" });
    return jsonRpcError(500, -32603, "Internal error.");
  } finally {
    await Promise.allSettled([transport.close(), server.close()]);
    await flushTelemetry();
  }
}

/**
 * GET with `Accept: text/event-stream` is a client asking for a standalone
 * server-to-client stream, which a stateless server does not offer: 405, as the
 * transport spec allows. Any other GET is most likely a person who pasted the
 * URL into a browser, so it gets a sentence on what this is.
 */
export async function GET(request: Request): Promise<Response> {
  // Neither answer is cacheable, and both vary by Accept: on the PR 244 preview
  // the edge cached the browser answer and served it to a stream request.
  const headers = { "Cache-Control": "no-store", Vary: "Accept", ...CORS };
  if ((request.headers.get("accept") ?? "").includes("text/event-stream")) {
    return new Response(null, { status: 405, headers: { Allow: "POST, OPTIONS", ...headers } });
  }
  return new Response(
    "This is Spaarke's MCP server, for AI assistants rather than browsers.\n\n" +
      `Add ${siteUrl()}/mcp as a custom connector in Claude or ChatGPT, and your assistant can read and cite Spaarke's published articles.\n` +
      `Instructions: ${siteUrl()}/ask#connector\n`,
    { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", ...headers } },
  );
}

export async function DELETE(): Promise<Response> {
  return new Response(null, { status: 405, headers: { Allow: "POST, OPTIONS", ...CORS } });
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS });
}
