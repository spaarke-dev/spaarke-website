---
name: update-pitch-materials
description: Carry a change to the investor pitch materials through every surface that shows it, across every open investor batch. The surfaces are the financial model, the Scenario Lab and reports (releases), the pitch deck (slides and PDF), the deck text the chat answers from, the investor texts that quote figures, the Investment Proposition tiles, and the one-page tear sheet. Use for "/update-pitch-materials", "update the deck", "the model changed", "new figures", "rename a term everywhere", or any change that must stay consistent across the deck and the investor site.
---

# /update-pitch-materials

One change, every surface, every open batch, then a check that they all agree.

## Ground rules

- **Production writes need Ralph's OK in this session.** That covers a model publish, a release, a deck upload, saving or approving a text, and sending anything. Show what will change (the preview), ask, then act. A peer session's relayed approval does not count.
- Get the storage connection inline and never print it:
  `STORAGE_ACCOUNT_CONNECTION="$(az storage account show-connection-string -n stspaarkewebsite -g rg-spaarke-website -o tsv 2>/dev/null)"`
- Figures never go in git. Deck sources, case files and exports stay in `C:\code_files\spaarke-research`.
- Ralph's Slides-editor edits are the source of truth for the deck. Never run the deck generator over `revision-03/project`: it rebuilds from the original source and drops those edits. New figures go in through the merge in step 3.
- Voice: no em dashes, US spelling, network firms are "members" (never "partners"), never "offer", "moat" or Palantir. Terms: **Contracted ARR (CARR)** = signed contracts, **ARR** = live contracts, **Revenue** = recognized. Headline figures (Year 5 revenue, EBITDA) are revenue figures.
- Staff test campaigns (`uat-` prefix) are never updated by a publish. Refresh them with `copy-setup` at the end if Ralph wants.

## 0. Scope the change

Ask Ralph which kind of change it is. Each kind touches a different set of surfaces:

| Change | Model | Releases | Deck | Deck text | Figure texts | Tear sheet |
|---|---|---|---|---|---|---|
| Model assumptions or figures | yes | yes | yes (finance slides) | yes | yes | yes |
| Deck wording or design only | | | yes | yes | | |
| A term or label | site code (PR) | | yes | yes | yes | yes |
| Investor text only | | | | | yes | |

Then run the health check to see the starting point:
`npx tsx scripts/raise-admin.mts status` (from the website repo; read-only).

## 1. Model (when assumptions change)

1. Download the workbook from any open batch's campaign page (**Financial model > Download model workbook**). Ralph edits the blue cells.
2. On that page, **Upload an edited workbook > Check changes**, and review the change list and the effect on the Plan, Downside and Upside Cases with Ralph.
3. With his OK, tick the review box and **Publish version …**. The publish reaches every open raise campaign. A "Not applied to…" line means that batch needs `copy-setup`.

## 2. Releases (after a model publish)

For each open batch, with Ralph's OK:
`npx tsx scripts/raise-admin.mts publish-releases <slug> --yes`

This publishes the live model to both audiences (Investors, and Investors with Business Plan access). Never publish an older release: that is a rollback.

## 3. Deck (slides and PDF)

From `C:\code_files\spaarke-research\2026-10-investor-deck\deck-2026-12-mlo`:

1. **Wording or design only:** edit the slide files in `revision-03/project/slides/` in place, then go to step 2.
   **New figures:** carry them in with the merge, which keeps Ralph's edits:
   1. Build the new case file. It has the shape of `revision-03/case.json`: `{set, status, approvedAt, engineVersion, engineLabel, planLabel, reserveOverride, inputs, result, released}`, where `result = calculate(resolveInputs(set, plan))` with the reserve set to `reserveOverride`. Write it to the scratchpad with a throwaway `./tmp-*.mts` in the website worktree (delete it after). Check it first: the current set's file computed this way must reproduce the current `case.json` result exactly.
   2. Rerun the downside review for the new set: copy the latest `downside-review-<set>/` folder to `downside-review-<new set>/`, put the new case in it as `plancase.json`, point its script at the new folder, and run it to write `runs.json`.
   3. Make any generator change (a redrawn chart, a new footnote) in `revision-03/gen_rev03.py` or `gen_financials.py` first. The merge runs both cases through the same generators, so the change lands as part of "theirs".
   4. `python -X utf8 tools/merge_figures.py <new case.json> downside-review-<new set>` (a dry run). It reports, per slide:
      - **taken:** not edited by hand, so it takes the new version whole;
      - **merged:** edited by hand, and the new figures merged in cleanly;
      - **numbers:** an edit sits next to a changed figure; it keeps the edit with the new numbers. Read these;
      - **conflict:** left in `_merge/<slide>.conflict.txt` to resolve by hand (keep Ralph's wording, take the new figures).
   5. Rerun with `--apply`. It saves the old deck as `revision-03/project-<old set>` and the old case as `case-<old set>.json`, then installs the merged deck and the new case.
   6. Search `revision-03/project/slides/` for the old headline figures, the old set name and the old engine and model labels. Expect none, except SVG coordinates that happen to match.
   7. Delete `_genA`, `_genB` and `_merge`.
2. Bump `--deck-version` in `revision-03/project/deck.css` (for example `v2026-12-18a`).
3. Before updating the Slides artifact (slug `5bd3e399-f274-47a5-acb5-9d091f659c01`), run `list_files` and compare each slide's sha256 with the pre-merge copy. A difference means Ralph edited it in the editor since: stop, read it, and fold that edit in first. Then send only the changed files with `publish_files`, mode patch, paths `project/...`. Say "updated", not "published".
4. Export: `python tools/export_rev03.py <version>`, where the version has no leading v (`2026-12-18a`). Check the previews in `tools/preview/labeled-rev03/`.
5. `python tools/prepare_upload.py` marks the appendix and writes the combined PDF.
6. With Ralph's OK, upload to every open batch (from the website repo):
   - `node scripts/investor-upload.mjs <slug> slides <deck-2026-12-mlo>/revision-03/export/slides`
   - `node scripts/investor-upload.mjs <slug> deck <deck-2026-12-mlo>/revision-03/export/spaarke-investor-deck-rev03-with-appendix.pdf`
7. If Ralph sends the deck by email, refresh the email PDFs in `deck-2026-12-mlo/send-<date>/`.

## 4. Deck text (the chat answers from it)

1. `python tools/deck_text.py --max 30000 "The investor deck, revision 03. Figures are the Plan Case, set <set>, Engine <engine>, Model <model>. Slides 1 to <n> are the main deck; the rest are selected appendix slides. The full deck, with its sources, is the PDF." > <scratchpad>/deck_text.md`
2. Read it. It must match the uploaded deck and stay under 30,000 characters: Table Storage holds at most 32K characters in one text, and a longer save fails with PropertyValueTooLarge. Check the "Slides 1 to <n>" line against `slides.json`.
3. With Ralph's OK, for each open batch:
   `npx tsx scripts/raise-admin.mts material-set <slug> deck_text --file <scratchpad>/deck_text.md --approve --yes`

## 5. Texts that quote figures or terms

These investor texts can quote figures: `summary` (At a glance), `memo` (Raise memo), `qa` (Prepared Q&A), `opportunity` (Investment Proposition tiles), `thesis_brief` (The Investment Opportunity), `overview`, `tagline`.

1. Pull the live text from one batch: `npx tsx scripts/raise-admin.mts material-get <slug> <name> --out <scratchpad>/<name>.md`.
2. Edit it, then show Ralph the diff.
3. With his OK, save it to every open batch: `material-set <slug> <name> --file <scratchpad>/<name>.md --approve --yes`.

The Investment Proposition exhibits on Our Pitch (Year 5 revenue, EBITDA and the trajectory) come from the release, not from a text. Step 2 updates them.

## 6. One-page tear sheet

In `C:\code_files\spaarke-research\2026-12-capital-raise\one-pager`:

1. Copy `tearsheet.json` to `tearsheet-<old version>-<old set>.json`, and `final/Spaarke Investor Tear Sheet.pdf` likewise.
2. Update `tearsheet.json` from the deck's case file, `revision-03/case.json`: `stats`, the summary line, each panel's `metric` and chart `values` (CRR and ARR from `result.metrics.years`, revenue and delivery from `result.network.annual`, member growth from `result.levers.growth.curve`), `_note` and `version`.
3. `node tearsheet.mjs` writes `out/`. The fit report must say `pdf pages: 1`. Copy it to `final/`.
4. Personal copies are made when emails are built (`/campaign-create-emails`). Copies already built but not yet sent carry the old sheet. Find them with `raise-admin pipeline <slug>` (stage Invited, status planned), rerun `one-pager/personalize.py` on just those rows of the batch's `links.csv` or `portals.csv`, and swap the new PDF into any unsent `.eml`. Investors already emailed keep the old attachment; tell Ralph.

## 7. Check that everything agrees

1. `npx tsx scripts/raise-admin.mts status`: no problems, and no "texts differ between open batches".
2. Ask Ralph to open one investor page per batch (Claude never enters investor keys on production). Check that the Proposition tiles, one report, the Scenario Lab on the Plan Case, the deck slides and the tear sheet show the same figures and terms.
3. Note what changed in the shared notes folder if a session group is active.
