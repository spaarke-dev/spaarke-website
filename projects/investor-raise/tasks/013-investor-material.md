# Task 013: Investor material

**Phase:** 1 (Foundations)
**Status:** done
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

- [x] A saved text appears on the next request without a deploy.
- [x] An admin without the investor role cannot open the page or the API.
- [x] Upload refuses a non-PDF deck and a non-MP4 video.
- [x] Nothing written to the repo.

## Notes

Spec references: FR-20, FR-22, FR-23, NFR-01, NFR-02.

## As built

- `src/lib/market/investor-material.ts`: `MaInvestorMaterial`, eight texts (`overview`, `bio`, `memo`, `deck_text`, `qa`, `disclaimer`, `questions`, `share_template`), save with the previous text kept on the row, undo that toggles, `materialBrief`, `suggestedQuestions`. The audit holds lengths, never text.
- `/admin/investor-material` (nav link only for the investor role): a plain markdown box per text, Save, Undo last save, a character count, and the deck and video with size and upload date. Routes `PUT /api/admin/investor-material/[slug]/[name]` and `POST .../undo` go through the new `raiseRequest`, which answers 404 to an admin without the investor role or for a campaign that is not a raise.
- `src/lib/market/investor-files.ts`: `fileInfo`, `signedFileUrl` (read-only SAS, 2 hours, content type and optional download name), `formatSize`. Task 021 uses the signed links.
- `scripts/investor-upload.mjs`: checks the bytes (`%PDF-` for the deck, an `ftyp` box for the video), warns when the video's `moov` box comes after `mdat`, uploads to `private-investor/<campaign>/deck.pdf|video.mp4` with the content type set, and prints the size. The connection string comes from the environment only.
- `getPrivateBrief`: a key from a raise campaign serves the overview, bio, raise memo and Q&A (plus the disclaimer), framed for investors, and returns nothing once the campaign is closed. While the material is empty it serves one line saying it is being prepared.
- Checks: 6 more, 28 in all, including an upload through the script to the blob emulator and a fetch through the signed link. The investor checks now run under their own table suffix (`Inv`); the market check passes (84) on a fresh emulator.
