# Task 005: Sharing alert, key reset, UAT key rotated

**Phase:** 0 - Foundations
**Status:** done, except step 4 (Ralph runs New key on the UAT member after deploy)
**Estimated:** 3 hours
**Dependencies:** 003
**Tags:** security, email

## Goal

A personal key used on more than three devices or from two countries in seven days alerts Ralph once; Ralph can issue a new key in one click; the UAT test key is replaced (FR-08, FR-09).

## Context

Owner decision 1: prevent sharing without adding friction.

## Steps

1. Record a device fingerprint hash (a random device cookie) and the country (from the request's geo header when Azure provides it) per visit, kept 7 days, hashed.
2. Raise a `sharing` alert through `alerts.ts` once per key per week.
3. Admin: New key on the member row; the old key, its sessions, transfer codes and connector key stop; the new link goes by email (SendGrid, no click tracking).
4. Rotate the UAT test member's key with that action.
5. Checks: the fourth device alerts once; a reset key's old session fails; the email carries the new link.
6. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/engagement/sharing.ts`
- `src/lib/market/alerts.ts`
- admin member actions

## Acceptance Criteria

- [ ] FR-08 and FR-09 acceptance.
- [ ] Privacy text covers the device record (task 017).

## Notes

Session invalidation: include a key generation number in the sealed cookie, checked on each request.

Done differently (2026-12-08): the sealed cookie already carries the personal key, checked against the brief row and the member's key hash on every request, so a reset that replaces the key and deletes the old row ends every old session with no generation number. See contracts.md, Entry.
