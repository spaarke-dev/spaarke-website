# Task 009: The engagement acceptance suite

**Phase:** 0 - Foundations
**Status:** done (2026-12-08). Routes take no engagement or resource ID from the request, so isolation is checked by calling `investorRequest` as a participant of another engagement with each resource class, and the real scenario routes across engagements. `investorRequest` now reads the session cookie and client IP from the request (as Next's cookies() and headers() would), so routes can be called directly.
**Estimated:** 3 hours
**Dependencies:** 003
**Tags:** testing

## Goal

`npm run engagement:check` runs every investor-raise check plus isolation, revocation, replay, connector key and sharing alert checks (FR-14).

## Context

One shared acceptance suite before the tracks diverge (guide, page 12).

## Steps

1. Rename `scripts/check-investor.mts` to `scripts/check-engagement.mts`; keep `investor:check` as an alias for a while.
2. An isolation section that, for each resource class, calls the route directly as a participant of another engagement and expects 404.
3. A search that fails if an investor API route or file signer does not call `authorize`.
4. Document the suite in the README.
5. Update TASK-INDEX.md.

## Expected Outputs

- `scripts/check-engagement.mts`
- `package.json`

## Acceptance Criteria

- [ ] All prior checks pass.
- [ ] Isolation section covers every resource class in the contract.

## Notes

Tasks 004 to 008 add their checks here as they land.
