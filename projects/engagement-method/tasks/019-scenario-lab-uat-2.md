# Task 019: Scenario Lab, UAT round 2

**Phase:** 1 - Investor workspace
**Status:** completed (2026-12-09), awaiting Ralph's UAT on the preview
**Estimated:** 4 hours
**Dependencies:** 018
**Tags:** react, tailwind, print, accessibility

## Goal

Ralph's second round of lab feedback (2026-12-09, after reviewing task 018 on the preview) is in place.

## Steps

1. **PDF.** Portrait, each model on one page (scaled to fit). The PDF button offers "This model" or "All models", and "Include assumptions", which adds each model's assumptions on a page of its own.
2. **Save line.** Just "Saved" or "Unsaved" (an error still says what went wrong), right aligned on the title row.
3. **Model menu.** The view's title is the model menu: large, blue, with "Select model:" above it. The separate Model pill goes.
4. **Reconciliation note.** The (i) moves to the right of Reset all, as a circle the size of the pills.
5. **Assumptions.**
   - No (i) in the pane.
   - Folded by default; clicking "Assumptions" opens the side pane.
   - A caret to the left of the label shows open or folded.
   - No count of assumptions.
   - Reset at the right of the pane header, smaller.
6. **Ask Spaarke.** The floating button uses the site's square Spaarke icon. "Use your own AI" is hidden for this release. The pane opens on the Overview.

## Acceptance Criteria

- [ ] A one-model PDF is one portrait page; "All models" gives one page per model; "Include assumptions" adds an assumptions page after each.
- [ ] The save line reads Saved or Unsaved.
- [ ] The view title is the model menu, with "Select model:" above it.
- [ ] The (i) sits right of Reset all, pill-sized.
- [ ] Assumptions start folded, with a caret, no count and no (i); Reset is small and right aligned.
- [ ] The floating button matches the site's; no "Use your own AI" link; the pane opens on the Overview on a wide screen.
- [ ] No console errors; 91 checks pass.

## Outcome (2026-12-09)

- All six steps are in place. The PDF builds its own pages off screen, one per model (and one per model's assumptions when ticked), each scaled to one Letter portrait page; verified at 22 pages for All models with assumptions, the largest 717 x 951 px of a 725 x 960 px page.
- Each PDF page keeps a short footer (the reconciliation note and the illustrative-modeling line), since the file leaves the site; the on-screen caveat in the Assumptions pane is gone.
- "Use your own AI" is hidden by one switch (`OWN_AI_LINK` in investor-workspace.ts); its page and the connector stay.
- The pane opens on the Overview on a wide screen each time it loads; other views keep the visitor's choice.
- 91 checks pass; no console errors on the lab.
- Follow-up (2026-12-09): the PDF prints edge to edge on white (no page margin, so no browser address or date lines), each page scaled to the Letter sheet; verified at 22 pages, the largest 807 x 1031 px of 816 x 1056 px.
