# Task 013: Investor material

**Phase:** 1 (Foundations)
**Status:** not-started
**Estimated:** 3 hours
**Dependencies:** 002, 010
**Tags:** nextjs, react, storage, api

## Goal

Ralph edits the investor texts in admin, uploads the deck and video with a script, and a raise member's brief serves the material.

## Context

FR-20 (the brief), FR-22, FR-23 and the material clarification.

## Steps

1. `MaInvestorMaterial` (partition campaign slug, row key the text name) and `src/lib/market/investor-material.ts`. Texts: overview, bio, raise memo, deck text, Q&A, disclaimer, suggested questions, share invitation template. The previous text is kept on the row for undo. Investor role only.
2. `/admin/investor-material`: pick a raise campaign, edit each text in a markdown editor, save, undo to the previous version. Shows whether `deck.pdf` and `video.mp4` exist, with size and upload date.
3. `scripts/investor-upload.mjs <campaign> deck|video <file>`: checks the type, uploads to `private-investor/<campaign>/`, prints the size. Reads the connection string from the environment, never from a file in the repo.
4. `getPrivateBrief`: for a key that belongs to a raise campaign, serve the overview, bio, raise memo and Q&A, framed for investors, in place of the campaign brief text.
5. Checks: save and undo, investor role required, the brief for a raise member, the brief for other campaigns unchanged.
6. Update TASK-INDEX.md.

## Expected outputs

- `src/lib/market/investor-material.ts`
- `src/app/admin/investor-material/`
- `src/app/api/admin/investor-material/**/route.ts`
- `scripts/investor-upload.mjs`
- Changes to `src/lib/private-brief.ts`
- Additions to `scripts/check-market.mts`

## Acceptance criteria

- [ ] A saved text appears on the next request without a deploy.
- [ ] An admin without the investor role cannot open the page or the API.
- [ ] Upload refuses a non-PDF deck and a non-MP4 video.
- [ ] Nothing written to the repo.

## Notes

Spec references: FR-20, FR-22, FR-23, NFR-01, NFR-02.
