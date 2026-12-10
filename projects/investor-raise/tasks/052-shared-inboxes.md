# Task 052: Shared inboxes

**Phase:** 5 (What Ralph sees)
**Status:** done
**Estimated:** 6 hours
**Dependencies:** 030, 051
**Tags:** api, forms, email

## Goal

Someone who reads an invitation sent to a shared inbox (contact@firm.com) gets their own page, under their own work email.

## Context

FR-27, added by Ralph at UAT on 2026-12-05: some firms receive invitations at a shared address, and each person there should have their own access. Ralph chose email verification over a key for the whole domain, the request form only on the shared link, and personal email services refused on that form only.

## Steps

1. `src/lib/market/shared-inbox.ts`: the usual shared names, personal email domains, the organization's domain, and `isSharedInbox` (a hand setting on the member wins; otherwise the address decides).
2. `Member.sharedInbox` (`yes`, `no` or unset), kept by `addMember`, set by `setSharedInbox`.
3. `investor-access.ts`: a two-hour claim cookie (`inv_c`), sealed under its own key. A shared inbox never gets a session; a session ends if the member is marked shared.
4. `/i/[key]` and the email-and-code route set the claim for a shared inbox. The connector treats a shared key as unknown.
5. `src/lib/market/access-requests.ts`: the request (limits, same organization, approval), the email with the person's own link, `MaAccessRequests`, approve and decline, the 90-day purge in the daily job. `addReferredMember` comes out of the share flow so both use it.
6. `/api/investor/claim`, the `ClaimForm` on `/investor`, the "Shared inbox" switch and the "Access requests" list on the campaign page, the `access_request` alert, the `investor.access_requested` activity.
7. Checks in `scripts/check-investor.mts`.

## Expected outputs

- `src/lib/market/shared-inbox.ts`, `src/lib/market/access-requests.ts`
- `src/app/api/investor/claim/route.ts`, `src/app/api/admin/campaigns/[slug]/access-requests/[id]/route.ts`, `src/app/api/admin/campaigns/[slug]/members/[contactId]/shared-inbox/route.ts`
- `src/components/investor/ClaimForm.tsx`, `src/components/admin/SharedInbox.tsx`
- Changes to the access, link, connector, pipeline, alert and report code

## Acceptance criteria

- [x] A shared inbox's link opens only the request form; it has no session and no connector tools.
- [x] An address at the same organization gets a Referred member and an email with their link; a repeat sends the same link.
- [x] Another organization's address waits for approval, alerts once, and gets its link only on approval; a decline sends nothing.
- [x] Personal and shared addresses are refused on the form; five requests a day per shared inbox.
- [x] The pipeline counts leave the shared inbox out; the hand setting decides.
- [ ] On the preview: the flow with a test shared inbox and Ralph's own address (UAT).
