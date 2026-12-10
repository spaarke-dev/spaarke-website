# Task 030: Share flow

**Phase:** 3 (Share with a colleague)
**Status:** done
**Estimated:** 4 hours
**Dependencies:** 012, 020
**Tags:** nextjs, react, forms, api, security

## Goal

An investor can add colleagues to the campaign from the page, and each one becomes a coded "Referred" member.

## Context

FR-14 and FR-16, and the owner's decision on "Share with a colleague".

## Steps

1. The share form: up to 5 people (name and email each) and a note of up to 500 characters; a clear button on the page; also opened by "Not you? Get your own access".
2. `POST /api/investor/share` and `src/lib/market/share.ts`: for each person, the phase 1 contact resolution with investor visibility; `addMember` in group "Referred" with `referredBy`; a code and key (phase 2 FR-03, FR-04); `investor.shared` on the sharer and `investor.invited_by` on the new member.
3. Skip existing members and opted-out contacts. The response is the same for every address.
4. Limits: 10 people a day per sharer, the rate limiter, reCAPTCHA. Idempotency keys so a repeat adds nothing.
5. Hand each new member to the invitation sender (task 031). Until 031 lands, queue nothing and log that the invitation is pending.
6. Checks: new address, existing member, opted out, the daily limit, a repeat, the neutral response.
7. Update TASK-INDEX.md.

## Expected outputs

- `src/lib/market/share.ts`
- `src/app/api/investor/share/route.ts`
- `src/components/investor/ShareForm.tsx`
- Additions to `scripts/check-market.mts`

## Acceptance criteria

- [x] A new address becomes a coded "Referred" member with "referred by" set.
- [x] The response never reveals who is already a member.
- [x] The 11th person in a day is refused with a plain message.

## Notes

Spec references: FR-14, FR-16, NFR-03, NFR-05.

## As built

- `src/lib/market/share.ts`: `parseShare` (up to 5 people, a name for each email, repeats and blank rows dropped, a note of up to 500 characters) and `shareWith`. For each person: the phase 1 contact resolution with investor visibility; an `investor.shared` entry on the sharer (one per person, idempotent, and what the daily limit counts); then, unless they are already a member or opted out, `addMember` in group "Referred" with `referredBy`, a code from the new `assignMemberCode` (this member only, nobody else in the campaign), a brief key, `investor.invited_by` on them, and the invitation (task 031).
- The daily limit (10 people per sharer per campaign, UTC day) is checked before anyone is added, with a plain message saying how many more fit today.
- `POST /api/investor/share`: session, same-site, rate limit, reCAPTCHA; the same answer for every address.
- `ShareForm`: a dark block at the foot of the page with rows of name and work email (add up to 5), a note with a counter, and the confirmation. The header's "Not you? Get your own access" (FR-04) opens it with the cursor in the first box; "Sign out" moved to the footer.
- Checks: 4 more. Checked in the browser on fake local data, including the header link.
