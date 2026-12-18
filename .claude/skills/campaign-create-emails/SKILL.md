---
name: campaign-create-emails
description: Turn a list of investor contacts into ready-to-send personal invitation emails for a raise campaign. It adds the contacts as members, gives each a code and personal link, exports the links, builds a personal one-page tear sheet per member, and writes one .eml per member with the "View your Spaarke investor site" button and the tear sheet attached. Use for "/campaign-create-emails", "invite batch N", "build the emails", "make the .eml files", "personal links and tear sheets".
---

# /campaign-create-emails

From a contact list to one personal `.eml` per investor, checked before anything is sent.

## Ground rules

- **Sending is Ralph's decision, per batch.** Claude builds and checks. It never sends without an explicit yes in this session, and the send runs from Ralph's own mailbox.
- Adding members, issuing codes and personal links are production writes. Preview first, and add `--yes` only after Ralph confirms.
- Output files hold personal keys. Keep them in the capital-raise `out/` folders (git-ignored) or the scratchpad, never in the website repo. Never paste a personal link or key into a reply.
- Storage connection, inline, never printed:
  `STORAGE_ACCOUNT_CONNECTION="$(az storage account show-connection-string -n stspaarkewebsite -g rg-spaarke-website -o tsv 2>/dev/null)"`
- Run `raise-admin.mts` from the website repo. The outreach tools live in `C:\code_files\spaarke-research\2026-12-capital-raise\`.

## 1. Ask what to build

Ask Ralph:

1. **Which campaign?** Run `npx tsx scripts/raise-admin.mts status <slug>` first. If it reports a problem (no release, missing deck, empty required text), fix that with `/campaign-create-new` or `/update-pitch-materials` before inviting anyone.
2. **Which contacts?** Usually a batch file in `target-list/batches/` (columns: Email, First name, Last name, Job title, Organization, LinkedIn, Group, Template, Note), or a list Ralph pastes. Check it for duplicates, members already in another open batch, and portal-only contacts (the `-portals.csv` files are not emailed).
3. **Which email (the trigger)?** `build_eml.py --body`:
   - `seed-intro` (default): the first introduction to the seed round.
   - `mso-process`: leads with how the MSO model works.
   - `standard`: the shorter general version.

   Also confirm the subject (default "Spaarke - Legal MSO - Seed Round"; a TLTF follow-up uses its own subject via a Subject column), any Cc, and whether some members get a personal opening line (a `lines.csv` with Email, Line, or drafts in `batches/batch-NN-drafts.md`).
4. **How to send?** Either Ralph opens each `.eml` in Outlook (they open as drafts with a Send button), or Ralph runs `send_eml.ps1` himself, which signs in to his mailbox and sends one every 60 seconds.

## 2. Members, codes and links

1. `npx tsx scripts/raise-admin.mts add-members <slug> --file <batch.csv> [--group "Batch 0N"]`. The preview lists contacts that will be created first. Confirm with Ralph, then add `--yes`.
2. `npx tsx scripts/raise-admin.mts codes <slug>`, then `--yes`. Every member gets a code and a personal link.
3. `npx tsx scripts/raise-admin.mts links <slug> --out <capital-raise>/outreach/out/<batch>/links.csv`. Check that every row has a Personal link and that none is flagged "No email".

## 3. Personal tear sheets and emails

1. Check that the tear sheet is current: `one-pager/tearsheet.json` has the live set's figures and a bumped `version`. If not, run `/update-pitch-materials` step 6 first.
2. Build the emails, which also makes each member's personal tear sheet (link, QR code, access code in the footer):
   `python outreach/build_eml.py <links.csv> outreach/out/<batch>-<date> --body <trigger> [--lines <lines.csv>] [--subject "..."]`
3. Check the output:
   - one `.eml` per member, named `<NN> <Org> - <Name>.eml`;
   - open two of them: right greeting, right personal line, the button opens a `/i/` link, and the tear sheet is attached and has one page;
   - the count matches the links export, less anyone flagged "No email".
4. Show Ralph the list (names and organizations only) and one sample.

## 4. Send (Ralph's yes)

- Outlook: Ralph opens the folder and sends each draft.
- Or Ralph runs, in his own terminal:
  - a dry run first: `.\send_eml.ps1 -Folder out\<batch>-<date> -DryRun`
  - then the send: `.\send_eml.ps1 -Folder out\<batch>-<date>`

  It logs each send to `sent-log.csv` and skips anything already sent, so it is safe to re-run.

The mailbox sync records each send, which completes the "Invited" stage. Check the campaign's Pipeline the next day, or run `/investor-follow-up`.
