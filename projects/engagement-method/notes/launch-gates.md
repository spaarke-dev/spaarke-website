# Engagement Method: Phase 1 launch gates

Invitations stay held (FR-29) until every gate below is closed. Each one is
Ralph's step or decision; none is a code change.

1. **A raise campaign in production.** Production storage has no campaign of
   type Investor raise yet (2026-12-09: only `tltf-2026`, an outreach
   campaign), so no one can sign in to the investor workspace on the preview
   or the live site. Create it in the admin area (`/admin/campaigns`, New
   campaign, type Investor raise; the short name is permanent), add yourself
   as a member, and write and approve the material.
2. **Assumption sets uploaded.** With the campaign's short name, upload the
   investor set and the staff-only dilution set:
   `npm run engagement:upload -- <short name> assumptions <file.json>`.
   Until one is uploaded the Scenario Lab is not in the navigation.
3. **Figures reconciled.** The lab shows "Not yet reconciled" until a set
   marked `reconciled` replaces the first one. The deck should use only
   figures from an approved set, so the financial reconciliation covers the
   deck and the labs together.
4. **Diligence materials.** Nothing in diligence for now (Ralph, 2026-12-08).
   Before diligence opens for any engagement, upload and approve them.
5. **Fit texts and rules.** The drafted fit score rules and texts are in use
   for testing (Ralph, 2026-12-08). Review them at
   `/admin/campaigns/<short name>/fit-rules` before invitations go out.
6. **Privacy policy.** Live since the 2026-12-10 merge. Read the updated investor sections of `/privacy`
   (device records, fit answers and score, the Scenario Lab, diligence
   records, the assistant's view context). It goes live with the Phase 1
   merge.
7. **UAT key rotated.** Click New key on the UAT member after deploy (FR-09).
8. **UAT passed.** Ralph walks the UAT script (`notes/uat-script.md`) on the
   preview.
9. **Merge.** Done: PR 296 merged to main on 2026-12-10 at Ralph's say-so
   (merge commit 76740a0), after the preview was rebuilt with main's standalone
   build (PR 281). Invitations stay held until the other gates close. Later
   changes go in a new PR from `feat/engagement-method`.
10. **Material reviewed.** On 2026-12-09, at Ralph's request, Claude wrote and
    approved every material section on `inv-1` (tagline, At a glance, overview,
    bio, raise memo, deck text, Q&A, disclaimer, suggested questions, share
    email) from the v7 deck (2026-12-09b) and the approved November investor
    overview, so the complete workspace could be reviewed. The terms read "to be
    confirmed". Ralph reviews and rewrites them in `/admin/investor-material`;
    the disclaimer goes to counsel. Fit uses the standard question wording. The
    Fit card's "What would help you decide?" offers customer references and a
    product demo: check those options suit the raise. No welcome video yet: the
    page hides the video until one is uploaded.

Deleting a person's records on request is manual for scenarios: their working
copy and shared snapshots sit in the `scenarios` table and are not removed
with the contact record. If deletion requests are expected, a small admin
action for it is a follow-up.
