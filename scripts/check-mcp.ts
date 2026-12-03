// Check the public MCP server at /mcp with the official MCP client.
//
// Offline (the default), the client's fetch is wired straight to the route
// handler in src/app/mcp/route.ts, so no server, network or storage is needed.
// With --url it runs the same checks against a running server, for example
// `npm run dev` or a preview deployment.
//
//   npm run mcp:check                                     offline, free
//   npm run mcp:check -- --url http://localhost:3000/mcp  against a server
//
// It never sets STORAGE_ACCOUNT_CONNECTION, so offline runs use only the
// in-process burst limit and never touch the production counters.

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { allArticles } from "@/lib/corpus";
import { MAX_ARTICLE_CHARS, MAX_INDEX_CHARS, articleUrl } from "@/lib/mcp/tools";

delete process.env.STORAGE_ACCOUNT_CONNECTION;
delete process.env.APPLICATIONINSIGHTS_CONNECTION_STRING;

const urlArg = process.argv.indexOf("--url");
const target = urlArg > -1 ? process.argv[urlArg + 1] : null;
const endpoint = target ?? "https://www.spaarke.com/mcp";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures += 1;
}

type Handler = (req: Request) => Promise<Response>;
let route: { POST: Handler; GET: Handler; OPTIONS: () => Promise<Response> } | null = null;

/** Offline, a Request goes straight to the route handler. */
async function send(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const req = new Request(input, init);
  if (!route) return fetch(req);
  if (req.method === "POST") return route.POST(req);
  if (req.method === "GET") return route.GET(req);
  if (req.method === "OPTIONS") return route.OPTIONS();
  return new Response(null, { status: 405 });
}

function textOf(result: unknown): string {
  const content = (result as { content?: Array<{ type: string; text?: string }> }).content ?? [];
  return content.map((c) => c.text ?? "").join("\n");
}

async function main(): Promise<void> {
  if (!target) route = (await import("../src/app/mcp/route")) as unknown as typeof route;
  console.log(`MCP check against ${target ?? "the route handler, offline"}\n`);

  // ---------------------------------------------------------------------------
  // Protocol, through the official client
  // ---------------------------------------------------------------------------

  const client = new Client({ name: "spaarke-mcp-check", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(endpoint), { fetch: send }));

  const info = client.getServerVersion();
  check("initialize returns the spaarke server", info?.name === "spaarke", `${info?.name} ${info?.version}`);
  const instructions = client.getInstructions() ?? "";
  check("instructions send commercial questions to /meet", instructions.includes("/meet"));
  check("instructions ask for spaarke.com citations", /cite/i.test(instructions) && instructions.includes("spaarke.com"));

  const { tools } = await client.listTools();
  const names = tools.map((t) => t.name).sort();
  check(
    "tools/list has the four tools",
    names.join(",") === "list_articles,read_article,search_articles,working_with_spaarke",
    names.join(","),
  );
  check("every tool is marked read-only", tools.every((t) => t.annotations?.readOnlyHint === true));

  const articles = allArticles();

  const list = textOf(await client.callTool({ name: "list_articles", arguments: {} }));
  check("list_articles names every article", articles.every((a) => list.includes(`- ${a.slug} |`)), `${articles.length} articles`);
  // The host comes from the server's SITE_URL, which differs by environment (www
  // by default locally, the apex on the deployed app), so take it from the list.
  const base = /https:\/\/[^/\s]+(?=\/why-spaarke\/)/.exec(list)?.[0] ?? "";
  const urlOf = (a: (typeof articles)[number], anchor?: string) => `${base}${a.url}${anchor ? `#${anchor}` : ""}`;
  check("list_articles carries absolute article URLs", base !== "" && articles.every((a) => list.includes(urlOf(a))), base);
  check("list_articles is under its cap", list.length <= MAX_INDEX_CHARS, `${list.length} chars`);

  let readOk = 0;
  let largest = 0;
  for (const a of articles) {
    const result = await client.callTool({ name: "read_article", arguments: { slug: a.slug } });
    const t = textOf(result);
    largest = Math.max(largest, t.length);
    const anchorsPresent = a.headings.every((h) => t.includes(`(${urlOf(a, h.anchor)})`));
    if (!result.isError && t.includes(`url: ${urlOf(a)}\n`) && anchorsPresent && t.length <= MAX_ARTICLE_CHARS + 100) {
      readOk += 1;
    } else {
      check(`read_article ${a.slug}`, false, anchorsPresent ? "missing url or over cap" : "a heading has no section URL");
    }
  }
  check("read_article returns every article with section URLs", readOk === articles.length, `${readOk}/${articles.length}, largest ${largest} chars`);

  const sample = articles.find((a) => /[A-Z]/.test(a.slug)) ?? articles[0];
  const byUrl = await client.callTool({ name: "read_article", arguments: { slug: articleUrl(sample) } });
  check("read_article accepts a pasted article URL", !byUrl.isError);
  const lower = await client.callTool({ name: "read_article", arguments: { slug: sample.slug.toLowerCase() } });
  check("read_article ignores slug case", !lower.isError, sample.slug);

  const missing = await client.callTool({ name: "read_article", arguments: { slug: "no-such-article" } });
  check("read_article on an unknown slug is a tool error, not a crash", missing.isError === true);

  const search = textOf(await client.callTool({ name: "search_articles", arguments: { query: "ontology" } }));
  check("search_articles finds the ontology article", search.includes("legal-operations-ontology"));
  const none = await client.callTool({ name: "search_articles", arguments: { query: "zzqqxx" } });
  check("search_articles with no match says so", textOf(none).startsWith("No article"));

  const guide = textOf(await client.callTool({ name: "working_with_spaarke", arguments: {} }));
  check(
    "working_with_spaarke covers ways to buy, fees, getting started and design partners",
    ["Two ways to work with Spaarke", "How fees work", "Getting started", "Design Partner Program"].every((h) => guide.includes(h)),
  );
  check(
    "working_with_spaarke links absolute spaarke.com pages and /meet",
    guide.includes(`(${base}/platform#two-ways)`) && guide.includes(`${base}/meet`) && !/\(\/[a-z]/.test(guide),
  );
  check("working_with_spaarke states no price figure", !/\$\s?\d/.test(guide));
  const pricing = textOf(await client.callTool({ name: "search_articles", arguments: { query: "how does pricing work" } }));
  check("search_articles points pricing questions at working_with_spaarke", pricing.includes("working_with_spaarke"));
  const ontologyOnly = textOf(await client.callTool({ name: "search_articles", arguments: { query: "ontology" } }));
  check("search_articles leaves topical queries alone", !ontologyOnly.includes("working_with_spaarke"));
  check("instructions route buying questions to working_with_spaarke", instructions.includes("working_with_spaarke"));

  let rejected = false;
  try {
    const long = await client.callTool({ name: "search_articles", arguments: { query: "x".repeat(500) } });
    rejected = long.isError === true;
  } catch {
    rejected = true;
  }
  check("search_articles rejects an oversized query", rejected);

  await client.close();

  // ---------------------------------------------------------------------------
  // HTTP edges, raw
  // ---------------------------------------------------------------------------

  const headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" };

  const big = await send(endpoint, { method: "POST", headers, body: "x".repeat(70 * 1024) });
  check("a body over 64 KB is refused with 413", big.status === 413, String(big.status));

  const garbage = await send(endpoint, { method: "POST", headers, body: "{not json" });
  check("a body that is not JSON is a 400 parse error", garbage.status === 400, String(garbage.status));

  const browser = await send(endpoint, { method: "GET", headers: { Accept: "text/html" } });
  check("a browser GET explains the endpoint", browser.status === 200 && (await browser.text()).includes("connector"));

  const sse = await send(endpoint, { method: "GET", headers: { Accept: "text/event-stream" } });
  check("a GET for a server stream is 405", sse.status === 405, String(sse.status));

  const preflight = await send(endpoint, { method: "OPTIONS" });
  check("CORS preflight is allowed", preflight.status === 204 && preflight.headers.get("access-control-allow-origin") === "*");

  console.log(`\n${failures === 0 ? "All checks passed." : `${failures} check(s) failed.`}`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
