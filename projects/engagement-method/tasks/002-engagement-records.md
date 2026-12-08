# Task 002: Engagement records and participants

**Phase:** 0 - Foundations
**Status:** not-started
**Estimated:** 4 hours
**Dependencies:** 001
**Tags:** typescript, storage, api

## Goal

Programs have a type, every member belongs to an engagement, and the people at one fund share one engagement (FR-01, FR-02).

## Context

A raise is one engagement per person today. Ralph decided one engagement per fund, organization or domain (2026-12-08).

## Steps

1. Add `member` and `corporate` to `CAMPAIGN_KINDS`; `programType(campaign)` maps `raise` to `investor`. Visibility rules for the new kinds follow `raise` (investor role for investor programs; decide and record for the others).
2. `src/lib/engagement/records.ts` and the `MaEngagements` table (`tables.ts`): create, get, list by program, `engagementFor(campaign, contact)` applying the grouping rule from the contract, using `organizations.ts` and the personal-address and shared-inbox helpers.
3. Set `Member.engagementId` wherever a member is created: campaign add, share, join, access request approval, shared-inbox claim.
4. A backfill for existing raise members (run by the daily job or an admin action, idempotent).
5. `participantsOf(engagement)`: name, initials, contact ID, active or not.
6. Checks: two people at one domain share an engagement; a personal address gets its own; another domain never joins without approval; the backfill is idempotent; the UAT campaign still loads.
7. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/engagement/records.ts`
- `src/lib/market/campaigns.ts`, `tables.ts`, `share.ts`, `access-requests.ts`, `shared-inbox.ts`
- `scripts/check-investor.mts` (new checks)

## Acceptance Criteria

- [ ] Existing investor checks pass unchanged.
- [ ] Grouping checks pass.
- [ ] No investor-visible change.

## Notes

Engagement IDs are random (12 hex), never derived from a name or domain. Log changes to the activity log, not a new log.
