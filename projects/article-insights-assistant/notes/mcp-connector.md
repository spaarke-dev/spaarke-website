# The Spaarke MCP connector (spaarke.com/mcp)

A public, read-only MCP server over the published articles. A reader adds
`https://www.spaarke.com/mcp` as a custom connector in Claude or ChatGPT, and
their own assistant can then list, search and read the articles and cite
spaarke.com URLs. It is the durable version of the "Learn more" prompt links
(`src/lib/ask-ai.ts`), which stay as they are.

Status: prototype on `feat/mcp-connector`, deployed to the PR 244 preview
(`https://ambitious-bay-0fb5bb10f-244.eastus2.1.azurestaticapps.net/mcp`),
where `npm run mcp:check -- --url` passes. Tested as a custom connector in
claude.ai on 2026-12-02 (see "claude.ai test"). Not yet tested in ChatGPT.

## What it serves

| Tool | Input | Returns |
|---|---|---|
| `list_articles` | none | Every article, newest first: slug, title, date, absolute URL, and the reviewed two-sentence summary from `content/insights/article-summaries.json`. About 13,000 characters. |
| `read_article` | `slug` (also accepts a pasted article URL, any case) | The article as the insights assistant reads it (`articleBlock` in `src/lib/insights/prompt.ts`), with the canonical URL in the header and each heading followed by its section URL, for example `(https://www.spaarke.com/why-spaarke/the-iq-stack#how-the-three-layers-compound)`. Unknown slugs are a tool error the model can read. |
| `search_articles` | `query`, at most 200 characters | Up to eight articles whose title, headings, tags or summaries contain the query words, best first. A keyword match, not semantic search. A buying word (price, pricing, fees, license, buy, pilot, partner, MSO and a few more) adds a first line pointing at `working_with_spaarke`. |
| `working_with_spaarke` | none | The Working with Spaarke guide: two ways to work with Spaarke, how fees work, what Managed Legal Operations is, getting started, the Design Partner Program, and what to take to `/meet`. Each heading is followed by the URL of the page that says it. About 3,700 characters. `read_article` also answers to its slug, `working-with-spaarke`. |

### Working with Spaarke (added 2026-12-02)

The articles are about legal operations, so before this a question such as
"how does pricing work?" got "ask the team" from every route, although the
site publishes an answer. `src/lib/working-with-spaarke.ts` assembles one
guide from the copy the pages render (home's two ways to work with Spaarke,
`/services`, `/design-partners`), so a copy change on a page reaches the
assistants with the next build. It feeds three routes:

- `/llms-full.txt`, after the article lists. This is the no-install route:
  the "Ask Claude / ChatGPT / Gemini" prompt links point there, work on a
  phone, and now offer "How do we buy Spaarke, and how does pricing work?" as
  a follow-up.
- The on-site Ask the Library assistant, as a block after the index in the
  cached prefix, with a citation marker per section. A guide citation
  resolves to the page that states it (`citations.ts`), and its chip
  navigates there instead of opening the article reader.
- This server, as `working_with_spaarke`.

Only sentences live on a page belong in the guide. The `/services` FAQ is
drafted but hidden (`SHOW_FAQ = false`), so it is not used. One sentence is
not from any page and needs the owner's confirmation: "Spaarke does not
publish platform license prices. The Spaarke team prices a license for each
organization; book a conversation to get one." (`PLATFORM_PRICE`).

All four are annotated read-only. The server's `instructions` tell the
assistant that the articles are Spaarke's own perspective, to cite spaarke.com
URLs, to label general knowledge, to answer buying and fee questions from
`working_with_spaarke`, never to estimate a price, and to send quote,
contract, security review and demo requests to `https://www.spaarke.com/meet`.

There is no new content source. Everything comes from the build-time corpus
(`src/generated/corpus.json` via `src/lib/corpus.ts`), so a newly published
article reaches the connector with the next deploy, the same way it reaches the
on-site assistant.

## How it runs

- `src/app/mcp/route.ts`: a Next.js route handler on the SWA hybrid runtime,
  the same as `/api/article-insights`. It uses the official
  `@modelcontextprotocol/sdk` (`WebStandardStreamableHTTPServerTransport`).
- Streamable HTTP, **stateless** (no `Mcp-Session-Id`; a fresh server per
  POST) and **JSON responses** rather than SSE. Consecutive requests can land
  on different instances, so a session held in memory could not be honored,
  and the platform buffers streams anyway. Every tool returns in milliseconds.
- `GET` with `Accept: text/event-stream` gets 405, which the transport spec
  allows for servers that offer no server-initiated stream. A browser `GET`
  gets one paragraph pointing at `/ask#connector`. Both answers are
  `no-store` with `Vary: Accept`: on the first preview deploy the edge cached
  the browser answer and served it to a stream request.
- Every URL the server prints comes from the `SITE_URL` app setting through
  `siteUrl()`, read at request time. The `/ask` page is prerendered, so its
  card uses the build-time value, where `SITE_URL` is unset and the default
  `https://www.spaarke.com` applies. `www` is the site's canonical host (every
  canonical tag, the sitemap and the OG URLs use it), so on 2026-12-02 the
  production and PR 244 app settings were changed from the apex to
  `https://www.spaarke.com` and the two now agree. Leave `SITE_URL` out of the
  build step: setting it there to the apex would move every canonical tag.
  Both hosts serve `/mcp` directly with no redirect, which matters because a
  redirected POST breaks some MCP clients.
- CORS is open (`*`), so browser-based MCP clients work. There is no auth: the
  content is already public. There are no cookies and nothing user-specific.
- `src/lib/mcp/tools.ts` holds the tools as plain functions;
  `src/lib/mcp/server.ts` registers them; `src/lib/mcp/limits.ts` holds the
  abuse controls.

## Abuse controls

Nothing behind `/mcp` costs money per call (no model, only reads of a bundled
JSON file), so the controls stop a single client scraping or hammering the
function rather than protect a budget.

| Control | Default | App setting |
|---|---|---|
| Request body cap | 64 KB, else 413 | none |
| `read_article` result cap | 60,000 characters (largest article is about 45,000 with URLs) | none |
| `list_articles` result cap | 40,000 characters | none |
| Search query cap | 200 characters; at most 8 results | none |
| Burst, every POST, in process per instance | 120 per minute per IP, else 429 | `MCP_BURST_PER_MINUTE` |
| Tool calls per IP per hour, durable | 600 | `MCP_TOOL_CALLS_PER_IP_HOUR` |
| Tool calls per IP per day, durable | 5,000 | `MCP_TOOL_CALLS_PER_IP_DAY` |

The durable counters reuse the insights counters table (`InsightsCounters`,
partitions `mcp-ip-hour` and `mcp-ip-day`) through `countInWindow` in
`src/lib/insights/rate-limit-durable.ts`, and are swept with the insights rows.
Unlike the insights endpoint they **fail open**: if Table Storage cannot count,
the call is served and `mcp.counters_error` is logged. A refused tool call
returns a tool error telling the assistant to try later or read the site, so
the reader sees a sentence rather than a broken connector.

**Why the limits are generous.** A connector's requests come from the
assistant vendor's servers, not from the reader's machine. Every claude.ai user
who adds the connector may share a handful of Anthropic egress addresses, and
the same holds for ChatGPT. A per-IP limit sized for one person would throttle
all of them. Watch `mcp.rate_limited` after launch and tune by app setting.

## What is logged

App Insights custom events, flushed per request. Nothing personal: no IP or IP
hash, no query text, no user agent, no conversation content.

| Event | Properties |
|---|---|
| `mcp.initialize` | `clientName`, `clientVersion`, `protocolVersion`, as the client declares them (product identifiers such as `claude-ai`), cut to 40 printable characters |
| `mcp.tool_call` | `tool`; `outcome` (`ok`, `truncated`, `not_found`, `no_match`, `rate_limited`); `resultChars`; `slug` for `read_article` (the resolved slug, or `unknown`); `matches` and `queryChars` (the length, not the text) for `search_articles` |
| `mcp.rate_limited` | `scope` (`burst`, `ip-hour`, `ip-day`) |
| `mcp.counters_error` | the storage error message |

Example queries:

```kusto
customEvents
| where name == "mcp.tool_call"
| summarize calls = count() by tool = tostring(customDimensions.tool), bin(timestamp, 1d)

customEvents
| where name == "mcp.tool_call" and customDimensions.tool == "read_article"
| summarize reads = count() by slug = tostring(customDimensions.slug)
| order by reads desc

customEvents
| where name == "mcp.initialize"
| summarize sessions = count() by client = tostring(customDimensions.clientName)
```

## Adding the connector

The `/ask` page carries these steps beside the existing prompt links
(`src/components/McpConnectorCard.tsx`). Vendor menus move, so check them
against the live products when either changes.

**Claude (claude.ai or the desktop app).** As of 2026-12-02 connectors live
under Plugins (`/settings/connectors` redirects there). Plugins, then Add, then
Add custom connector. Name it Spaarke, paste `https://www.spaarke.com/mcp`, and
select Continue. Claude probes the server and preselects No sign-in
("Detected"); leave it and select Add. The connector page then shows
Connected and the three tools as read-only, with a Try in chat button. In a
chat, Claude uses it when relevant; it can be turned on or off from the + menu.
On Team and Enterprise plans an owner adds it for the organization first.

**ChatGPT.** Settings, then Apps & Connectors, then Advanced settings, and turn
on Developer mode. Select Create, name it Spaarke, paste the URL, choose No
authentication, and confirm. Then add it to a chat from the tools menu.
Developer mode depends on the plan and workspace admins can restrict it.

**Claude Code**, for testing: `claude mcp add --transport http spaarke https://www.spaarke.com/mcp`.

## Testing

- `npm run mcp:check` runs the official MCP client against the route handler
  in process: initialize, instructions, `tools/list`, every tool on every
  article (section URLs present, caps respected), unknown slug, oversized query,
  413, 400, GET and CORS. No server, network or storage needed.
- `npm run mcp:check -- --url http://localhost:3123/mcp` runs the same checks
  against a running server (`npm run build` then `npx next start -p 3123`), or
  against a preview deployment URL.
- MCP Inspector: `npx @modelcontextprotocol/inspector`, transport Streamable
  HTTP, URL `http://localhost:3123/mcp`, Connect, then List Tools and run each.
  CLI form: `npx @modelcontextprotocol/inspector --cli http://localhost:3123/mcp --transport http --method tools/list`.

## claude.ai test (2026-12-02)

Added the PR 244 preview URL as "Spaarke (preview)" in claude.ai (Sonnet 5.5).
It connected with No sign-in detected and listed the three tools as read-only.

- **Two-article question** ("how does the ontology relate to the IQ stack?"):
  Claude called `search_articles` twice, `list_articles` once, then
  `read_article` on the ontology, IQ stack and knowledge management articles.
  The answer said up front that these are Spaarke's own articles, carried 18
  links, all `https://www.spaarke.com/why-spaarke/<slug>#<section>`, and the
  anchors checked resolve on the live pages.
- **Pricing question** ("what would it cost for a 40-lawyer department, and
  can we pilot next quarter?"): Claude declined to estimate, linked
  `https://www.spaarke.com/meet`, and offered scoping points from the articles.
- **App Insights**: `mcp.initialize` and `mcp.tool_call` events arrived within
  a minute. claude.ai opens several connections while adding and probing the
  connector, so one reader shows up as several `initialize` events with client
  names `Anthropic`, `Anthropic/Toolbox`, `Anthropic/ClaudeAI` and, for the chat
  itself, `claude-code`. Count readers by tool calls, not by `initialize`. The
  portal shows `protocolVersion` as a date (`2025-11-25T00:00:00Z`) because it
  parses ISO-looking strings; the client sends `2025-11-25`.

Screenshots: `mcp-connector-img/claude-ai-connected.jpg` and
`mcp-connector-img/claude-ai-answer.jpg` (sidebar cropped out).

## Before launch

1. ~~Run `npm run mcp:check -- --url <preview>/mcp` against the PR preview.~~
   Done, 20/20.
2. ~~Add the preview URL as a custom connector in claude.ai~~ (done, above) and
   in ChatGPT developer mode, and ask a question that needs two articles.
   Confirm the answers link to spaarke.com sections and that a pricing question
   goes to `/meet`.
3. ~~Confirm the `mcp.*` events arrive in App Insights.~~ Done.
4. Decide whether to add ChatGPT's `search` and `fetch` tool shapes. ChatGPT's
   deep research and company knowledge features only use connectors that expose
   tools with exactly those names and result shapes; developer mode uses any
   tools. Adding them would duplicate `search_articles` and `read_article` in
   Claude's tool list, so it is a product choice rather than a fix.
5. Consider listing the server in `public/llms.txt` and in the MCP registry once
   it is live.
