# Task 032: Reviewed investor scenarios

**Phase:** 3 - Intelligence
**Status:** built and verified locally (2026-12-09)
**Estimated:** 2 days
**Dependencies:** 030
**Tags:** storage

## Goal

Named and Spaarke-published scenarios (FR-41, detailed 2026-12-09).

## Steps

1. Store: up to five named scenarios per investor beside the working copy, in the existing scenario store (FR-12); no second store.
2. Published cases: named, read-only scenarios on the approved assumption set (Base, Conservative, Accelerated, and others Ralph adds in admin), shown to every investor in the program.
3. Lab: a scenario menu (open, save as, rename, duplicate, delete, share), "Published by Spaarke" cases with "Save a copy", and a compare-with view of the headline figures.
4. Isolation tests: one investor never sees another's named scenarios; investors cannot change published cases.
5. Update the UAT script.

## Acceptance Criteria

- [x] Five named scenarios save and reopen across devices.
- [x] Published cases show for every investor, read-only, labeled as illustrative.
- [x] Compare shows the working copy against one other scenario.
- [x] Isolation tests pass in `engagement:check`.

## Outcome (2026-12-09)

- Store: named scenarios are a new row kind in the existing scenario partition, `named:<contactId>:<engine>:<id>` (`listNamed`, `createNamed`, `updateNamed`, `deleteNamed` in `src/lib/scenario/store.ts`). Five per participant (a sixth is a 409 with a plain reason), names one line of at most 60 characters, inputs merged over the approved set and checked by the engine like the working copy. Only the participant's own row prefix is ever read or written, so a colleague's id changes nothing.
- Route: `/api/engagement/scenarios/named` (GET, POST, PATCH, DELETE), each through `investorRequest` with `ownDraft`.
- Published cases: the approved set's Base and its presets, read from the set; no participant route writes a set, so investors cannot change them. Conservative and Accelerated are the deck's appendix presets, loaded with the set (2026-12-09).
- Lab (`src/components/engagement/ScenarioShelf.tsx`, under the lab): "In the lab" line; Save as new scenario; Save changes to the open one; per scenario Open, Compare, Rename, Duplicate, Share, Delete (confirmed); Published by Spaarke with Open, Compare and Save a copy, labeled illustrative, not a forecast or commitment. Opening any scenario loads it into the working copy, which keeps autosaving. Nothing is opened or saved while an assistant change is under review.
- Compare: the lab's scenario beside one other on six headline figures (`headlineFigures` in `what-if.ts`), differences in blue.
- Sharing a named scenario carries its name to the shared list (optional `title` on the snapshot).
- Checks: store and real-route isolation (a colleague in the same engagement and another engagement see, rename and delete nothing of Ann's), the limit, names, published cases unwritable; the store's new functions joined the authorize search. 94 checks plus 43 scenario tests pass. Verified in the browser: save, edit and save changes, duplicate, rename, delete, share with the name, compare, reload.
- UAT step 6b added.

## Revision (Ralph, 2026-12-09)

The shelf under the lab is replaced by one Save button beside "Saved" at
the top (`ScenarioSave.tsx`): save under a name or into the opened one,
Your saved scenarios (Open, Compare, Rename, Delete) and Spaarke's cases
(Open, Compare). Duplicate, Save a copy and per-scenario Share are gone:
open one and save it under a new name; Share beside the model's title
shares the scenario in the lab.

Second revision (Ralph, 2026-12-09): `ScenarioSave.tsx` became
`ScenarioMenus.tsx`, two buttons. Presets (left of Save) lists Spaarke's
presets (Standard, which was Base, then Conservative and Accelerated) and
the investor's saved scenarios, each with a pencil to rename and a bin to
delete; choosing one puts it in the lab. The preset buttons above the
assumptions are gone from the workspace (`presetPills={false}`). Save holds
only a name and Save; the name of a saved scenario updates it. Compare is
dropped. Opening a preset whose changes the model on screen does not use
shows a note linking to the models that do change (the presets move
launches, margins, budgets and funding, so Member economics never moves).

