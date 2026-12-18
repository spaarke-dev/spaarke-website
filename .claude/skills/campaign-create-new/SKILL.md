---
name: campaign-create-new
description: Create a new investor raise campaign (a batch) and make sure every setting and every piece of investor content is in place, complete and what Ralph wants, before anyone is added or invited. Use for "/campaign-create-new", "new investor batch", "set up batch N", or "create a campaign" for the raise. For marketing (non-raise) campaigns, use the admin form directly.
---

# /campaign-create-new

A new raise campaign starts empty: no model, no deck, no texts. Investors invited to an empty batch see blank pages (this happened to batches 2 and 3 on 2026-12-16). This skill closes that gap.

## Ground rules

- **Production writes need Ralph's OK in this session.** Each write command below previews first. Add `--yes` only after he confirms the preview.
- Storage connection, inline, never printed:
  `STORAGE_ACCOUNT_CONNECTION="$(az storage account show-connection-string -n stspaarkewebsite -g rg-spaarke-website -o tsv 2>/dev/null)"`
- Run commands from the website repo. The audit log records "claude (asked by Ralph)".

## 1. Collect the settings

Ask Ralph for anything he has not given. Propose defaults from the last batch (`npx tsx scripts/raise-admin.mts status` lists the open batches):

| Setting | Rule | Default |
|---|---|---|
| Name | What admins see | "Investor Batch N" |
| Short name (slug) | Lowercase letters, digits, dashes. It cannot change later, and it starts every code. `uat-` makes a staff test campaign that model publishes skip. | `inv-bN` |
| Kind | Always Investor raise. This gives the investor stages. | raise |
| Visibility | Always investor role only | investor |
| Notes | Source list, batch purpose, date | "Seed raise, outreach batch N (list in the private capital-raise repo, batch-0N). Created <date>." |
| Start and end dates | Optional. Emails and meetings count toward the campaign from the start date to 60 days after the end. | none |
| Copy setup from | The live batch whose model, deck, photo, slides and texts are current | the newest open batch with no problems in `status` |
| Workspace features | Scenario Lab, Scenario Builder and Investment Fit shown or hidden | all shown |
| Variations | Any text that should differ for this batch (for example a different tagline or raise memo) | none |

Read the settings back as one table and get Ralph's OK.

## 2. Create and fill it

1. `npx tsx scripts/raise-admin.mts create <slug> --name "<name>" --notes "<notes>" [--start ..] [--end ..]`, then the same command with `--yes`.
2. `npx tsx scripts/raise-admin.mts copy-setup <from> <slug>`, then with `--yes`. Check that it reports the three sets (investor-v5, investor, investor-dilution), the files (deck.pdf, photo.jpg and the slides) and the texts. A set listed under "sets NOT copied" must be fixed before going on.
3. `npx tsx scripts/raise-admin.mts publish-releases <slug>`, then with `--yes`, so both investor audiences have a release on the live model.
4. Variations: for each text that should differ, use `material-get <from> <name> --out <file>`, edit the file, and run `material-set <slug> <name> --file <file> --approve --yes`.
5. Workspace features that should be hidden: set them on the campaign page under **Investor workspace** (no script). Ask Ralph to do it, or use the browser pane if he asks.

## 3. Verify before anyone is added

`npx tsx scripts/raise-admin.mts status <slug>` must show:

- model: v5 approved and served, on the same version as the other open batches;
- both releases `matches`;
- slides and PDF on the current deck version, and a photo;
- no EMPTY required texts. Empty optional texts (tagline, fit questions, career highlights) are listed separately and are fine;
- members 0.

Then ask Ralph to open the campaign's **Scenario Lab preview** and one page of the investor site with a test member. A staff test member is fine. Claude never enters investor keys on production.

## 4. Hand off

Report the slug, what was copied, and the release ids. The next step is `/campaign-create-emails`.
