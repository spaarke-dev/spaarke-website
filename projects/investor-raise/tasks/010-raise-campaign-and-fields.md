# Task 010: Raise campaign and new fields

**Phase:** 1 (Foundations)
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** none
**Tags:** typescript, storage, api

## Goal

A campaign can be a raise campaign with an open or closed state, and the new member, contact and activity fields exist with timeline labels.

## Context

Every later task reads these. FR-25 and the plan's decisions on raise campaigns and open or closed.

## Steps

1. Add `raise` to `CAMPAIGN_KINDS`. A raise campaign forces investor visibility on create and edit.
2. Add `closedAt` to campaigns, with Close and Reopen on the campaign page, audited.
3. Add member `notNow` (with `notNowAt` and an optional reason) and `referredBy` (a contact ID), kept on re-add and merge like `stopSteps`.
4. Add contact `emailOptOut` (with `emailOptOutAt`), settable by Ralph on the contact page, audited.
5. Add the activity types: `investor.visit`, `investor.video`, `investor.overview`, `investor.deck`, `investor.chat`, `investor.fit`, `investor.more_info`, `investor.not_now`, `investor.resumed`, `investor.shared`, `investor.invited_by`, `investor.connector`, `stage.marked`, `email.opted_out`. Give each an icon and a plain label on the contact timeline.
6. Decide in `results.ts` which new types count toward the phase 1 member stages (for example `investor.visit` as engaged), and record it.
7. Checks: kinds, visibility forced, close and reopen, the new fields kept on re-add and merge, labels for every type.
8. Update TASK-INDEX.md.

## Expected outputs

- Changes to `src/lib/market/campaigns.ts`, `types.ts`, `contacts.ts`, `results.ts`, `contact-admin.ts`
- Timeline icons in `src/components/admin/icons.tsx`
- Additions to `scripts/check-market.mts`

## Acceptance criteria

- [ ] A raise campaign cannot be made general.
- [ ] Close and Reopen work and are audited.
- [ ] Each new activity type shows on a contact with its label.
- [ ] Existing campaigns behave exactly as before.

## Notes

Spec references: FR-12, FR-16, FR-24, FR-25, NFR-02, NFR-03.
