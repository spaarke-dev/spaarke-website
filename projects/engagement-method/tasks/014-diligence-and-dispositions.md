# Task 014: Diligence activation and dispositions

**Phase:** 1 - Investor workspace
**Status:** done (2026-12-08, branch claude/em-014-diligence-bf9aca)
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

- [x] FR-25 and FR-26 acceptance.

## Notes

Which materials go in diligence is Ralph's (unresolved question); the mechanism does not wait for it.

## As built (2026-12-08)

- **Records** (`src/lib/engagement/records.ts`): `openDiligence`, `closeDiligence`, `recordDisposition`, with `parseDiligenceReason`, `parseDisposition`, `isInformational` and `DISPOSITION_LABELS`. Each change is an ETag update of the engagement row, an audit entry (`engagement.diligence_open`, `engagement.diligence_close`, `engagement.disposition`; the reason and rationale by length, not copied) and one activity per participant (`diligence.opened`, `diligence.closed`, `disposition.recorded`). Opening an open diligence, or closing a closed one, is a 409. Reopening after a close starts a new period; the audit keeps the earlier one.
- **Admin**: an Engagements section on the raise campaign page (`src/app/admin/campaigns/[slug]/EngagementsSection.tsx`, actions in `src/components/admin/EngagementActions.tsx`), each action with a confirm. Routes `POST /api/admin/campaigns/<slug>/engagements/<id>/diligence` (`{ action: "open", reason }` or `{ action: "close" }`) and `.../disposition` (`{ state, rationale, nextAction? }`), behind `raiseRequest`. Only the diligence route calls `openDiligence` (checked).
- **Diligence view** (`src/app/investor/diligence/page.tsx`): before activation and after closing, the explanation; while open, after `authorizeAudited(actor, "read", ownDiligence(actor))`, the approved diligence texts (`approvedMaterial(slug, "diligence")`: at a glance, overview, memo, Q&A, bio, whichever Ralph marks for diligence) and the files.
- **Files**: blobs at `private-investor/<campaign>/diligence/<name>`, listed by `listDiligenceFiles` and signed by `signedDiligenceUrl` (`src/lib/market/investor-files.ts`). Links go through `GET /api/investor/diligence?f=<name>` (`investorRequest` with `ownDiligence`), which redirects to a 10-minute read link, so a kept link stops when diligence closes. Upload: `node scripts/investor-upload.mjs <campaign> diligence <file>` (PDF, Word, Excel, PowerPoint; type checked from the bytes).
- **Informational view**: `shown.informational` (also `informational` on the `investorWorkspace()` result). `investorNav` drops Fit; `investorNextStep` drops the button for the fit, booking and round steps; the Overview drops Meet Ralph from its actions and shows At a glance for reference (terms folded); the phone bar drops Book. Every view stays reachable. The Fit view applies the flag in task 012.
- **Not done here**: the FR-27 phased-activation disclosure in the diligence area waits for the lab (task 015).
