# Task 010: Raise campaign and new fields

**Phase:** 1 (Foundations)
**Status:** done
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

- [x] A raise campaign cannot be made general.
- [x] Close and Reopen work and are audited.
- [x] Each new activity type shows on a contact with its label.
- [x] Existing campaigns behave exactly as before.

## Notes

Spec references: FR-12, FR-16, FR-24, FR-25, NFR-02, NFR-03.

## As built

- `raise` kind; `visibilityFor` forces investor-only on create, edit and upsert, so a raise campaign cannot be made general (silently, rather than an error, because the create form defaults to general).
- `closedAt` is set by `{ closed: true }` on the campaign PATCH and cleared by `{ closed: false }`; it is audited inside `campaign.edit`. Close and Reopen sit beside Edit on the campaign page, with a Closed badge.
- Member `notNow`, `notNowAt`, `notNowReason` (`setNotNow`) and `referredBy` (set through `addMember`, first referrer kept). Both survive re-add and merge.
- Contact `emailOptOut` and `emailOptOutAt` (`setEmailOptOut` in contacts.ts; `setContactOptOut` in contact-admin.ts audits `contact.email_opt_out`). The contact PATCH takes `{ emailOptOut: boolean }` on its own. A "No email from the site" box on the contact page and a "No email" badge. Merge carries an opt-out from either record.
- Stage mapping in `results.ts`: visit, video, overview, deck, chat, resumed and connector count as engaged; fit, more info and not right now count as replied; shared, invited by, stage marked and opted out count toward no stage. They skip the scanner filter because they are only logged behind a signed-in session.
- Checks live in a new `scripts/check-investor.mts` (`npm run investor:check`), so the 3,500-line market check stays as it is. 7 checks; `market:check` still passes all 84.
- Not done: a member whose `referredBy` points at a contact that is later merged away keeps the old ID. Rare; the pipeline shows "unknown referrer" for it (task 050).
