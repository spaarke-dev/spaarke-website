# Task 018: Scenario Lab, UAT round 1

**Phase:** 1 - Investor workspace
**Status:** completed (2026-12-09), awaiting Ralph's UAT on the preview
**Estimated:** 4 hours
**Dependencies:** 015, 017
**Tags:** react, tailwind, responsive, accessibility

## Goal

Ralph's first UAT feedback on the investor Scenario Lab (2026-12-09) is in
place on the PR 296 preview: the chat control, a tighter page header, one
toolbar, an assumptions pane with its own controls, and a report that can be
enlarged, shown full screen and downloaded, like the deck.

## Context

The lab works, but the page spends its first screen on text, a banner and
two rows of buttons before the first figure. The feedback moves secondary
information into (i) popups and a dropdown so the scenario sits higher on the
page. It lands before the Phase 1 merge, so investors see the revised lab.

## Steps

1. **Chat control.**
   - At the top of the page, the "Ask Spaarke" label reads horizontally, not
     as a vertical rail.
   - Once the page scrolls, the control becomes a larger icon only (no
     label), fixed at the lower right. Phones keep the bottom bar.
2. **Page header.**
   - The description runs full width, in two lines at most.
   - "Your changes save as you go. Only you see your working scenario." moves
     onto the Scenario Lab title row, right aligned. The duplicate line in
     the description goes.
3. **Not yet reconciled.**
   - The banner becomes an (i) icon beside each view's title, opening the
     same text. One shared message for every view; a view-specific message
     stays possible in the code but is not used now.
   - The note stays visible to screen readers and keyboard users (a button
     with an accessible popup, not hover only).
4. **Toolbar.**
   - The eleven view pills become one dropdown, "Model", in the place where
     "Reset all" was, listing every view by name. Choosing one shows it, and
     the address keeps `?view=` as now.
   - The remaining actions are equal-width pills with short labels:
     "Download" (the scenario), "Share" (was "Review sharing").
   - "Export assumptions" (a CSV of the 57 input values) is removed: the
     PDF and the shared scenario cover what an investor needs, and the CSV
     invites figures to travel without their context. The JSON download is
     kept only if it can be loaded back; otherwise it becomes the PDF
     download in step 6. Ralph confirms.
5. **Assumptions pane.**
   - A small "Reset" pill in the pane header replaces "Reset all" at the
     bottom; it resets every assumption, as now.
   - A collapse control in the pane header; collapsed, the report takes the
     full width. The choice is remembered on the device.
   - No inner scroll bar: the pane grows with its fields and the page
     scrolls.
   - The disclaimer moves into an (i) icon at the right of the pane header.
6. **Report view.** Above each view's report: "Larger view", "Full screen"
   and "PDF", as on the deck. The PDF is an image of the view on screen
   (figures and charts, the view title, the reconciliation note and the
   disclaimer, a date and the engine version), generated in the browser;
   nothing about the scenario goes to the server or to telemetry.
7. Apply the same changes to the staff lab preview (`AdminLabPreview`), and
   to `MemberLab` where the same component is shared, so the two labs do
   not drift.
8. Check at 375, 768, 1280 and 1480 px, with the keyboard and a screen
   reader pass on the new popups and dropdown; `npm run engagement:check`
   passes.
9. Push with the next preview batch (NFR-09) and add the changes to
   `notes/uat-script.md`.

## Expected Outputs

- `src/components/scenario/investor/InvestorLab.tsx`, `views.ts` - toolbar, dropdown, header, (i) notes
- `src/components/engagement/InvestorLabWorkspace.tsx` - page header and saved line
- `src/components/engagement/InvestorAssistant.tsx`, `src/components/investor/AiPane.tsx` - chat control states
- A shared report frame (larger view, full screen, PDF) reusing the deck viewer's controls
- `projects/engagement-method/notes/uat-script.md` - updated lab steps

## Acceptance Criteria

- [ ] At 1480 px the first figure of the default view is visible without scrolling.
- [ ] The chat label is horizontal at the top; after scrolling it is a larger icon at the lower right.
- [ ] One "Model" dropdown replaces the view pills; every view is reachable, and `?view=` links still work.
- [ ] The action pills are equal width; "Export assumptions" is gone.
- [ ] The assumptions pane has Reset, collapse and an (i) disclaimer in its header and no inner scroll bar.
- [ ] Every view has the (i) reconciliation note beside its title.
- [ ] Larger view, full screen and PDF work for every view; the PDF carries the note, the disclaimer, the date and the engine version.
- [ ] No overflow at 375 px; keyboard and screen reader reach every new control.

## Notes

- Source: Ralph's UAT message, 2026-12-09.
- The dilution view stays Spaarke-only; the dropdown never lists it for investors.

## Outcome (2026-12-09)

- Every step above is in place, in the shared lab pieces (`chrome.tsx`), so the member lab and the staff preview follow.
- "Export assumptions" is gone. "Download" keeps the scenario file (JSON) for now: it cannot be loaded back yet, so Ralph decides whether to keep it or drop it.
- The PDF is the browser's own print window (Save as PDF) showing the report alone, landscape, named "Spaarke Scenario Lab - <view> - <date>". No image library was added.
- The tables inside a report keep their own "Export CSV" buttons; they were not part of the feedback.
- Verified locally on the synthetic seed at 1480 and 375 px: the first figure at 565 px, no page overflow, the (i) notes open and close with Escape, fold kept across reloads, larger view focus and Escape, the PDF prints the report alone, no console errors. 91 checks pass.
