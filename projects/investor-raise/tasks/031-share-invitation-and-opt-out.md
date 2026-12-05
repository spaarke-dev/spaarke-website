# Task 031: Share invitation and opt-out

**Phase:** 3 (Share with a colleague)
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 002, 030
**Tags:** api, email, forms

## Goal

Each person added through share gets their invitation by SendGrid, with a working one-click opt-out.

## Context

FR-15 and FR-16. The only email this phase sends to investors.

## Steps

1. The invitation from the sender in the spec's assumption, Reply-To the same: names the sharer, includes the note, the personal link and the code, and "Don't email me about this".
2. Text from the share invitation template in the material editor, with a plain default in code. Voice rules apply.
3. `/email/opt-out?t=<signed token>`: one click, no sign-in, sets `emailOptOut` and logs `email.opted_out`. A short confirmation page, `noindex`.
4. Every site send in this phase checks `emailOptOut`; the links export flags opted-out members.
5. Checks and a real send to a test address: the link works, the opt-out works, a second share to the same address sends nothing.
6. Update TASK-INDEX.md.

## Expected outputs

- `src/lib/market/opt-out.ts`
- `src/app/email/opt-out/page.tsx`
- Invitation sender in `src/lib/market/share.ts`
- Change to `links-csv.ts`

## Acceptance criteria

- [ ] The invitation arrives with a working personal link.
- [ ] The opt-out link works without signing in and stops later sends.
- [ ] No address or key in logs.

## Notes

Spec references: FR-15, FR-16, NFR-01, NFR-07. Reuse the SendGrid setup in `src/lib/investor-overview.ts`.
