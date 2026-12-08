# Task 014: Diligence activation and dispositions

**Phase:** 1 - Investor workspace
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 003, 006
**Tags:** admin, security, content

## Goal

Spaarke opens and closes diligence per engagement with an audit record, diligence files are reachable only after, and Ralph records dispositions that switch deferred and not-aligned engagements to an informational view (FR-25, FR-26).

## Context

Diligence is a formal, Spaarke-activated phase (owner answer, 2026-12-08).

## Steps

1. Engagement fields: diligence (opened at, by, reason; closed at), disposition (state, rationale, next action, by, at); every change in the activity log and audit.
2. Admin actions on the engagement: Open diligence, Close diligence, Record disposition.
3. Diligence view: before, an explanation; after, approved diligence material and files (signed links through `authorize`).
4. Informational view for deferred and not aligned: no funding prompts, access kept.
5. Checks: 404 before activation by direct URL; audit; closing removes access; informational view.
6. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/engagement/records.ts`
- `src/app/admin/campaigns/[slug]/**`
- `src/app/investor/diligence/**`
- upload script: a `diligence <file>` mode

## Acceptance Criteria

- [ ] FR-25 and FR-26 acceptance.

## Notes

Which materials go in diligence is Ralph's (unresolved question); the mechanism does not wait for it.
