# Task 043: Personal connector

**Phase:** 4 (Chat and connector)
**Status:** not-started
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

- [ ] Claude reads the material through the personal address.
- [ ] A bad key gets only the public tools.
- [ ] Use shows on the contact once a day.
- [ ] The key never appears in telemetry.

## Notes

Spec references: FR-21, NFR-01, NFR-05.
