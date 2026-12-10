import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { hashIp } from "@/lib/ip-hash";
import { flushTelemetry, trackEvent, trackException } from "@/lib/logger";
import { buildMcpServer, type InvestorTools, type ToolCallRecord, type ToolGate } from "./server";
import { checkBurst, checkToolCall } from "./limits";

/**
 * The HTTP side of Spaarke's MCP servers, shared by the public /mcp route and
 * the personal investor address /mcp/i/<key> (investor raise FR-21).
 *
 * Streamable HTTP, stateless, JSON responses. Stateless because consecutive
 * requests can land on different function instances, so a session held in
 * memory could not be honored. JSON rather than SSE because the platform
 * buffers streamed responses (proven for /api/article-insights), and nothing
 * here streams anyway.
 *
 * The controls are a request size cap, per-result size caps in tools.ts, and
 * per-IP limits in limits.ts; the personal address adds per-key limits.
 */

/** A tool call is a few hundred bytes. Anything near this is not a reader's assistant. */
const MAX_BODY_BYTES = 64 * 1024;

export const MCP_CORS: Record<string, string> = {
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
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...MCP_CORS, ...extra },
  });
}

/** Client name and version are product identifiers such as "claude-ai". Kept short and printable. */
function clean(value: unknown): string {
  return typeof value === "string" ? value.replace(/[^\w .:/@+-]/g, "").slice(0, 40) : "";
}

function noteInitialize(messages: unknown[], extra: Record<string, string>): void {
  for (const m of messages) {
    const msg = m as { method?: string; params?: { protocolVersion?: unknown; clientInfo?: { name?: unknown; version?: unknown } } };
    if (msg?.method !== "initialize") continue;
    trackEvent("mcp.initialize", {
      clientName: clean(msg.params?.clientInfo?.name) || "unknown",
      clientVersion: clean(msg.params?.clientInfo?.version),
      protocolVersion: clean(msg.params?.protocolVersion),
      ...extra,
    });
  }
}

function recorder(extra: Record<string, string>) {
  return (r: ToolCallRecord): void => {
    const props: Record<string, string> = { tool: r.tool, outcome: r.outcome, resultChars: String(r.resultChars), ...extra };
    if (r.slug) props.slug = r.slug;
    if (r.matches !== undefined) props.matches = String(r.matches);
    if (r.queryChars !== undefined) props.queryChars = String(r.queryChars);
    trackEvent("mcp.tool_call", props);
  };
}

/** What the personal address adds to a request, once its key checks out. */
export type InvestorConnector = InvestorTools & {
  /** A further limit, counted for the key rather than the address. */
  gate: ToolGate;
  /** Called on each tool call; the caller keeps it to one log entry a day. */
  onToolCall: () => void;
  /** Awaited before the response is returned: the log write, if one started. */
  settle: () => Promise<void>;
};

/**
 * One MCP POST. `investor` is resolved only after the burst limit and the body
 * checks pass, so a flood of bad requests never reaches storage. When it
 * resolves to null the request is served with the public tools only.
 */
export async function handleMcpPost(
  request: Request,
  opts: { route: string; investor?: () => Promise<InvestorConnector | null> } = { route: "mcp" },
): Promise<Response> {
  const ipHash = ipHashOf(request);
  // The personal route's telemetry says which route it was and nothing about the key.
  const extra: Record<string, string> = opts.route === "mcp" ? {} : { route: opts.route };

  const burst = checkBurst(ipHash);
  if (!burst.allowed) {
    trackEvent("mcp.rate_limited", { scope: "burst", ...extra });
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
  noteInitialize(Array.isArray(parsed) ? parsed : [parsed], extra);

  let investor: InvestorConnector | null = null;
  if (opts.investor) {
    try {
      investor = await opts.investor();
    } catch (err) {
      // A storage failure serves the public tools, as a bad key does.
      console.error("[mcp] investor lookup failed:", (err as Error)?.message);
      investor = null;
    }
  }

  const server = buildMcpServer({
    gate: async (tool) => {
      const ip = await checkToolCall(ipHash);
      if (!ip.allowed || !investor) return ip;
      return investor.gate(tool);
    },
    record: (r) => {
      recorder(extra)(r);
      if (investor && r.outcome !== "rate_limited") investor.onToolCall();
    },
    investor: investor ?? undefined,
  });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request, { parsedBody: parsed });
    const headers = new Headers(response.headers);
    for (const [k, v] of Object.entries(MCP_CORS)) headers.set(k, v);
    headers.set("Cache-Control", "no-store");
    const body = await response.text();
    if (investor) await investor.settle().catch(() => undefined);
    return new Response(body || null, { status: response.status, headers });
  } catch (err) {
    console.error("[mcp] request failed:", err);
    trackException(err instanceof Error ? err : new Error(String(err)), { route: opts.route });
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
export function mcpGet(request: Request, browserText: string): Response {
  // Neither answer is cacheable, and both vary by Accept: on the PR 244 preview
  // the edge cached the browser answer and served it to a stream request.
  const headers = { "Cache-Control": "no-store", Vary: "Accept", ...MCP_CORS };
  if ((request.headers.get("accept") ?? "").includes("text/event-stream")) {
    return new Response(null, { status: 405, headers: { Allow: "POST, OPTIONS", ...headers } });
  }
  return new Response(browserText, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", ...headers } });
}

export function mcpMethodNotAllowed(): Response {
  return new Response(null, { status: 405, headers: { Allow: "POST, OPTIONS", ...MCP_CORS } });
}

export function mcpOptions(): Response {
  return new Response(null, { status: 204, headers: MCP_CORS });
}
