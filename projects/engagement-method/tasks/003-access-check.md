# Task 003: One access check

**Phase:** 0 - Foundations
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 002
**Tags:** typescript, security, api

## Goal

`authorize(principal, action, resource)` decides every investor page section, file link, API route, chat and connector call (FR-04).

## Context

Isolation between engagements becomes essential once one engagement holds several people and, later, organizations' data.

## Steps

1. `src/lib/engagement/authorize.ts` per the contract: principals from the session (participant) and the admin session (staff); resource classes; stage never grants access.
2. Route every `/api/investor/**` handler, `investor-files.ts` link signing, `/investor` sections, the chat and `/mcp/i/**` through it. Refusals return 404.
3. Audit grants and refusals for diligence and internal resources (`audit.ts`).
4. Checks: a participant of engagement A gets 404 for B's files and routes, by direct call; a removed member loses access; staff can preview.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/engagement/authorize.ts`
- `src/app/api/investor/**`, `src/lib/market/investor-files.ts`, `src/app/mcp/i/**`, `src/app/investor/page.tsx`

## Acceptance Criteria

- [ ] No investor route bypasses `authorize`, verified by a search in the checks.
- [ ] Isolation checks pass.
- [ ] No visible change for an investor.

## Notes

Keep the check cheap: the session already loads campaign, member and contact; add the engagement in the same reads.
