# Task 055: The deck on the page

**Phase:** 5 - What Ralph sees
**Status:** done (Ralph to review on the preview)
**Estimated:** 4 hours
**Dependencies:** 013, 053
**Tags:** nextjs, react, storage, accessibility

## Goal

The overview section shows the investor deck as a presentation: slide by slide on the page, a larger view, full screen, and the PDF download, with only the core slides, no appendix (spec FR-31).

## Context

Ralph, 2026-12-08: the updated deck should be "mounted into the investor page as a embedded presentation", with a larger view, full screen and the PDF, slides 1 to 14 only. The deck session exports PNGs, `slides.json` and a PDF to its private folder; the contract is in that folder's `HANDOFF-investor-page-deck.md`. No slide images, alt text or deck text go into git.

## Steps

1. `investor-files.ts`: `parseSlideManifest`, the current manifest (pointer `<campaign>/slides/current.json`, then `<campaign>/slides/<version>/manifest.json`, cached five minutes), and `deckSlides` with two-hour read links.
2. `/api/investor/slides`: fresh links for the session's campaign, rate limited.
3. `scripts/investor-upload.mjs <campaign> slides <folder>`: checks `slides.json` and the PNGs, converts to WebP (1920 px and 480 px thumbnails), uploads the slides and manifest, and writes the pointer last.
4. `DeckViewer`: the slide with arrows and "Slide n of N", thumbnails, "Larger view" (a dialog with keys, swipe, focus kept inside and returned on close), "Full screen" where the browser allows it, and "PDF". Links are refreshed if an image fails to load.
5. The page: the viewer leads the overview section; the old deck card shows only when there are no slides.
6. Checks in `scripts/check-investor.mts`; spec FR-31 and the owner row; setup doc.

## Acceptance Criteria

- [x] The upload writes WebP slides, thumbnails and the manifest, and switches the version last.
- [x] Links are signed and expire; unsigned access is refused.
- [x] A campaign without slides keeps the old deck card.
- [x] The core slides (22 in the 2026-12-08c export) uploaded to the UAT campaign, with the PDF.
- [ ] Ralph reviews it on the preview, on a computer and a phone.

## Notes

- The 2026-12-08c export still has the deck's placeholders; filling them and re-exporting is a launch gate (`notes/launch-gates.md`, gate 5).
- Re-export contract: stable file names, a new `version`, the PDF replaced.
