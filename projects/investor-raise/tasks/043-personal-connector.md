# Task 043: Personal connector

**Phase:** 4 (Chat and connector)
**Status:** done
**Estimated:** 3 hours
**Dependencies:** 001, 012, 013
**Tags:** api, mcp, security

## Goal

`spaarke.com/mcp/i/<key>` gives an investor's own assistant the public tools plus the investor material, and use shows on their contact.

## Context

FR-21 and owner decision 5.

## Steps

1. `src/app/mcp/i/[key]/route.ts`, using the same stateless server build as `/mcp`, with the routing the spike settled.
2. `read_investor_material` in `src/lib/mcp/tools.ts`: the campaign's material texts and nothing else, within the per-result size caps.
3. An unknown, switched-off or closed key gets the public tools only, with no error that reveals why.
4. Limits in `limits.ts` per key as well as per IP.
5. Log `investor.connector` on the first tool call each day.
6. On the page: the address and short steps for adding it to Claude and to ChatGPT.
7. Test with Claude as a custom connector; confirm `/mcp` is unchanged.
8. Update TASK-INDEX.md.

## Expected outputs

- `src/app/mcp/i/[key]/route.ts`
- Changes to `src/lib/mcp/tools.ts`, `server.ts`, `limits.ts`
- Connector section on the page

## Acceptance criteria

- [ ] Claude reads the material through the personal address. (At UAT: Claude needs a public address, so add the preview environment's /mcp/i/<key> as a custom connector.)
- [x] A bad key gets only the public tools.
- [x] Use shows on the contact once a day.
- [ ] The key never appears in telemetry. (Custom events carry only the route name and counters use a hash. App Insights request collection may still record the URL; the redaction is task 090's, as for /i/<key>.)

## Notes

Spec references: FR-21, NFR-01, NFR-05.

## As built

- The shared HTTP handling moved from `src/app/mcp/route.ts` to `src/lib/mcp/http.ts` (`handleMcpPost`, `mcpGet`, `mcpOptions`). `/mcp` behaves as before: `npm run mcp:check` passes unchanged.
- `src/app/mcp/i/[key]/route.ts` resolves the key through `src/lib/mcp/investor.ts` only after the burst limit and body checks, using `accessForKey`, so the connector stops when the link does (closed campaign, key switched off, member removed). A bad key, or a storage failure, gets the public tools with no error.
- `read_investor_material` (in `server.ts`, text shaping in `tools.ts`): with no part, the list of parts and then the overview and the round (with the disclaimer); with `part`, one of overview, bio, memo, qa, deck_text. Each part carries the investor page URL for that section, capped at 45,000 characters. The instructions add the same handoff topics as the page chat.
- Limits: the per-IP limits of `/mcp` plus 200 tool calls an hour and 1,000 a day per key (`MCP_TOOL_CALLS_PER_KEY_HOUR`, `_DAY`), counted under a hash of the key.
- `investor.connector` on the contact once a day (idempotent source ID, plus an in-process skip), awaited before the response returns.
- Page: an "Add Spaarke to your assistant" card under Use your own AI, with the address for the host the page was opened on, a copy button, and the Claude and ChatGPT steps, now shared with `/ask` through `ConnectorSteps`.
- Checked: `investor:check` (40) covers the tool text, a good key, two bad keys, a closed campaign and the once-a-day log through the MCP client; a live call to the dev server gave five tools for the seed key and four for a made-up one.
