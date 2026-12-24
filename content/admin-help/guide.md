# Admin guide

How the admin area works, for the people who run it. It covers what each part is for and the everyday tasks. It does not cover every button.

To change this guide, edit `content/admin-help/guide.md` in the website repository (or ask Claude to) and merge the change. The screenshots live in private storage, not in the repository; `scripts/admin-help-upload.mjs` replaces them.

## 1. Overview

The menu across the top holds every section. The last five (Engagements, Investor material, Business plan, Reports and Help) show only to admins with the investor role.

![The admin home page: follow-ups due, the triage count and this week's new contacts.](shot:home.jpg)

| Section | What it is for |
|---|---|
| **Home** | Follow-ups due today, the triage count and the week's new contacts. |
| **Contacts** | Everyone the site knows: their activity, campaigns and notes. |
| **Organizations** | The firms and companies the contacts belong to. |
| **Campaigns** | Outreach, events and investor raises. Each campaign has its members, results and pipeline. Investor batches are campaigns of kind Investor raise. |
| **Triage** | New senders from the shared mailboxes, waiting to become contacts or be ignored. |
| **Mailboxes** | The mailboxes the site reads, and their sync status. |
| **Import** | Add contacts from a CSV, such as a target list or LinkedIn leads. |
| **Email footer** | The footer added to mail the site sends. |
| **Engagements** | One engagement per investor firm: diligence, disposition and what the firm can see. |
| **Investor material** | The texts on each investor's page and in the investor chat, per campaign. |
| **Business plan** | The Business Planning Lab: the internal five-year plan and 24-month budget. |
| **Reports** | Report releases (what investors are served), the pitch deck versions and a renderer preview. |
| **Help** | This guide. |

### Claude skills for this work

In Claude Code, in the website repository, these commands run the main admin processes step by step. Each one previews production changes and waits for your OK. Under the hood they use `scripts/raise-admin.mts`.

| Command | What it does |
|---|---|
| `/campaign-create-new` | Creates an investor batch and fills it: setup copied, releases published, checked complete. |
| `/campaign-create-emails` | Adds contacts, issues codes and personal links, and builds the personal tear sheets and `.eml` invitations. You send them. |
| `/update-pitch-materials` | Carries a model, deck or wording change to every surface and every open batch. |
| `/campaign-health-check` | Checks that every open batch is complete and in step. Changes nothing. |
| `/investor-follow-up` | Lists who needs what next and drafts replies in your mailbox. Sends nothing. |
| `/update-admin-help` | Updates this guide and its screenshots. |

## 2. Campaigns

A campaign is a group of people you contact for one purpose. Investor outreach runs as campaigns of kind **Investor raise**, one per batch: Investor Batch 1, 2 and 3, plus the Test Investor Campaign and the staff test campaign UAT BP-03.

![The campaign list. "Investor only" means only admins with the investor role see it.](shot:campaigns-list.jpg)

### Create a campaign

1. Open **Campaigns** and select **New campaign**.
2. Fill in the form:
   - **Name**: what admins see, such as "Investor Batch 4".
   - **Short name**: used in links and investor codes. Lowercase letters, digits and dashes, such as `inv-b4`. It cannot change later.
   - **Kind**: **Investor raise** for an investor batch. It gives the campaign the investor stages. The other kinds (Outreach, Event, LinkedIn, Website, Other) are for marketing work.
   - **Who can see this campaign**: choose **Investor role only** for any raise.
   - Dates and notes are optional.
3. Select **Create**.

![The New campaign form.](shot:campaign-new.jpg)

A short name that starts with `uat-` marks a staff test campaign. Model publishes from other campaigns skip it, so a test never changes what investors see.

### Set up a new investor batch

A new raise campaign starts empty: no model, no deck and no texts. Its investors would see blank pages. Fill it in before anyone is invited:

1. Open the new campaign and scroll to **Investor setup**.
2. In **Copy investor setup from**, choose a batch that is ready (the latest live batch) and select **Copy investor setup**.
3. This copies the model sets, the deck, the photo, the slides and the investor texts with their approval. Members, releases, snapshots and scenarios stay where they are.
4. Check **What investors see** on the same page. Publish both groups if they show "No release yet" (see section 5).
5. Only then add members and invite them (see "Invite investors" below).

![Investor setup, with the campaign to copy from.](shot:campaign-setup-engagements.jpg)

### The campaign page, top to bottom

![The top of a raise campaign: details, results and the start of the pipeline.](shot:campaign-top.jpg)

- **Results**: members, sent, delivered, engaged, replied and meetings. Select **Update statuses** to refresh the counts.
- **Pipeline**: how many members are at each stage. Select a count to list those members.
- **Investor workspace**: show or hide the Scenario Lab, the Scenario Builder and the Investment Fit for this campaign. A change applies at each investor's next page load.
- **Financial model**: the model behind the Scenario Lab, the reports and the deck (see "Models" below).
- **What investors see**: which release each investor group is served (see section 5).
- **Investor setup**: copy a ready batch into this one.
- **Engagements**: one row per investor firm. **Open diligence** opens the firm's diligence material; **Record disposition** records where the firm landed.
- **Brief**: the investor overview text for this campaign.
- **Links**: each member's personal links, to paste into emails or export.
- **Stages**: the steps an investor moves through (see "Stages" below).
- **Follow-up steps** and **Open follow-ups**: automatic reminders, for example a nudge a week after an invitation.
- **Members**: the people in the campaign, with their stage, code, group, last activity and status.

### Models

Every raise campaign has its own copy of the financial model: the assumption set behind the Scenario Lab, the reports and the deck figures. There is one live model version at a time (for example 2026-12-16i), and every open batch should show the same one.

![The Financial model and What investors see sections of a campaign.](shot:campaign-model.jpg)

To change the model:

1. Select **Download model workbook**. The Excel file is generated when you download it, so it always matches the live model.
2. Edit the assumptions in Excel.
3. Under **Upload an edited workbook**, choose the file and select **Check changes**. Nothing is saved yet: you see every change and its effect on the Plan, Downside and Upside Cases.
4. Tick the box that you have reviewed the changes and select **Publish version …**. Only a plan approver can publish; anyone else sends the workbook to an approver.
5. The publish goes to every open investor campaign, so each batch shows the same model. Staff test campaigns (`uat-`) are left alone; use **Copy investor setup** to bring one up to date.

A published version is approved at once. Where a campaign has a release (section 5), investors keep seeing that release until you publish a new one. Where it has none, they see the new version at their next page load. The pitch deck figures change only when the deck is re-exported (section 3).

### Invite investors

1. Under **Members**, select **Add members** and paste the email addresses, one per line.
2. Give each member a code, if the page offers **Give everyone a code**. A member with a code and a link reaches "Ready to invite".
3. Under **Links**, select **Show links** and paste each member's personal links into your own email to them. The mailbox sync records the send, which completes "Invited".

The site also emails a link itself in a few cases: when an investor shares the page with a colleague, when you approve an access request, when an invited firm's colleague asks for a link from the sign-in page, and when you select **New key**.

### Stages

Stages are the steps an investor moves through. They show on the campaign's Pipeline and, for investor stages, on each investor's own page as their progress.

![The Pipeline: how many members are at each stage. Gray stages are Spaarke's own.](shot:campaign-pipeline.jpg)

![The Stages section: order, who the stage belongs to, and when it counts as done.](shot:campaign-stages.jpg)

- **Spaarke stages** (Researched, Ready to invite, Invited) are our own work. Investors never see them.
- **Investor stages** (You're invited, Get to know Spaarke, Meet Ralph, Intro call, Is this a fit?, Go deeper, Review the documents, Sign, Welcome aboard) show on the investor's page.
- **Done when** says what completes a stage. Most complete on their own from activity:
  - Researched: added to the campaign. Ready to invite: has a code and a link. Invited: the invitation was sent.
  - You're invited: the first visit. Get to know Spaarke: watched the video, read the overview or deck, or used the chat.
  - Meet Ralph: booked a call. Intro call: the calendar shows the call held (or you mark it). Is this a fit?: answered the fit questions.
- You mark the rest by hand on the member's row: Go deeper (once you have answered their request for more information), Review the documents, Sign and Welcome aboard.
- A member's stage is the first one not yet done.
- Use **Up** and **Down** to reorder a stage and **Edit** to rename or reword it. What completes a stage cannot be changed. Clear **On** to switch a stage off: it leaves the investor's page and the pipeline.

![Members: each person's stage, code and status, with the stage links you mark by hand.](shot:campaign-members.jpg)

On a member's row:

- **Mark … done** completes a hand-marked stage.
- **New key** emails the investor a new personal link, if the old one was lost or forwarded. The old link stops working.
- The status menu keeps the status that comes from activity, or overrides it.
- **Stop steps** leaves the member out of automatic follow-ups.

## 3. Investor material

Investors see four kinds of material. Each is stored per campaign, so every batch has its own copy:

| Material | Where it is kept | How it changes |
|---|---|---|
| Investor texts (tagline, at a glance, overview, founder bio, raise memo, deck text, prepared Q&A, disclaimer, suggested questions, fit questions, proposition tiles and more) | **Investor material**, per campaign | Edit and approve in the admin area |
| The model (Scenario Lab, reports, proposition figures) | The campaign's **Financial model** | Workbook upload and publish (section 2), then a release (section 5) |
| The pitch deck (slides on the page and the PDF download) | Private storage, per campaign | Upload script, from the deck's export |
| The welcome video and Ralph's photo | Private storage, per campaign | Upload script |

### Edit an investor text

1. Open **Investor material** and choose the **Campaign** at the top.
2. Pick a text in the list on the left.
3. Edit it. **Save draft** keeps a draft; investors still see the last approved version.
4. Select **Approve** (or **Save and approve**) to show it to investors from their next page load. The label then reads "Approved: shown to investors".
5. **Undo last save** brings back the version before your last save.

The **For** menu next to the approval sets who sees a text: **Everyone invited**, **Diligence only** (firms with diligence open) or **One organization**. Leave it on **Everyone invited** unless a text is written for one group.

![Investor material for one campaign: the list of texts on the left, with each text's approval.](shot:material-top.jpg)

![A text with its approval state, its For menu, and Saved, Approved and Undo last save.](shot:material-text-approve.jpg)

Material is per campaign. An edit on Investor Batch 3 does not change Batch 1 or Batch 2. Make the same edit on each open batch, or make it on one batch and use **Copy investor setup** on a new one. Copy investor setup is for empty batches. On a batch with live investors, edit the texts one by one instead.

### Update the slide deck

The deck is a Slides artifact. Its source files are in the `spaarke-research` repository (`2026-10-investor-deck`). To publish a change:

1. Edit the slides in the Slides editor. Your editor edits are the source of truth.
2. Update the version label in the deck's footer (for example `v2026-12-17c`).
3. Export the slides and the PDFs with the deck's export tool. It writes one image per slide and a `slides.json`.
4. Upload the slides and the PDF to each open batch:
   - `node scripts/investor-upload.mjs <campaign> slides <folder>`
   - `node scripts/investor-upload.mjs <campaign> deck <file.pdf>`
5. Update **Deck text** on each campaign with the new slide text, so the chat answers from the current deck. Then approve it.

The page shows a new deck within five minutes. **Reports > Pitch deck versions** shows the published deck version for each campaign.

![Deck text: the words of every slide, which the investor chat answers from.](shot:material-deck-text.jpg)

### Why the campaigns differ

Each batch holds its own model sets, deck, photo, slides, texts, releases and members. That keeps a batch stable while investors are in it, and lets a batch get a variation when needed. It also means a change has to reach every open batch:

- **The model** reaches every open batch in one publish.
- **The deck and the texts** do not. Upload or edit them on each open batch.
- **A new batch** gets everything at once through **Copy investor setup**.
- **Staff test campaigns** (`uat-`) are never updated by a publish. Use **Copy investor setup** to refresh one.

### Keep the deck and the site aligned

The site and the deck must show the same figures and use the same terms. The model is the one source: the deck's finance slides, the Scenario Lab, the reports and the proposition tiles all come from the live model's **Plan Case**.

When the model changes:

1. Publish the new model version (section 2). Every open batch gets it.
2. On each campaign, publish **What investors see** for both groups, so the reports and the Scenario Lab show the new version (section 5).
3. Re-export the deck with the new figures, and upload it to each open batch.
4. Update the texts that quote figures on each batch: **Deck text**, **Prepared Q&A**, **At a glance**, **Raise memo** and **Investment Proposition tiles**.
5. Check one investor page end to end: the proposition tiles, a report, the Scenario Lab on the Plan Case and the deck should all show the same figures.

When only the deck's words change, re-export, upload and update **Deck text**. Nothing else moves.

Use the same terms everywhere:

- **Contracted ARR (CARR)**: the annual value of signed member contracts.
- **ARR**: the annual value of live contracts.
- **Revenue**: what is recognized in the year.

The deck's headline figures (Year 5 revenue and EBITDA) are revenue figures. ARR and CARR appear only where recurring revenue is the point.

![Investment Proposition tiles: the figures on Our Pitch, one line per tile.](shot:material-proposition-tiles.jpg)

## 4. Business plan

The **Business Planning Lab** holds Spaarke's internal five-year business plan and 24-month budget. It runs on the same engine as the Scenario Lab and adds the central team, the budget and the three financial statements, month by month. Plans stay internal. Investors never see them, and only Ralph approves and publishes a plan.

![The list of plans, and New plan.](shot:plan-list.jpg)

### Start a plan

1. Open **Business plan**.
2. Under **New plan**, give it a name and choose where it starts from:
   - the approved assumptions of a campaign (the Scenario Lab and the deck);
   - the approved commercial v2 assumptions;
   - the historical reference (locked);
   - a copy of another plan.
3. Select **Create plan**.

### Work on a plan

![A plan's Overview: the headline figures, the five-year chart and the statement checks.](shot:plan-overview.jpg)

The tabs across the top:

- **Overview**: the headline figures, revenue, EBITDA and closing cash by year, and the statement checks.
- **Assumptions**: the inputs, which you edit here.
- **Operating plan**: the network of Firm-MSOs, the central workforce, the central budget and launch working capital.
- **Financial statements**: the income statement, balance sheet and cash flow.
- **Funding**: the planned financing, the capital schedule, liquidity and sensitivities.
- **Review & reports**: the approval checklist and the reports.

**Save draft** keeps your work. **Compare** shows two versions side by side. **Export** downloads the plan as an Excel workbook or a printable PDF report.

### Review and approval

![Review & reports: the checklist that must pass before a plan can be approved.](shot:plan-review.jpg)

1. Select **Submit for review** when the plan is ready.
2. The checklist on **Review & reports** shows what passes, what needs attention and what blocks approval. Examples are reconciliation checks, opening balances and the tax and accounting policy.
3. The plan approver selects **Approve**, or returns the plan with a reason. Approval is blocked while a reconciliation check fails, a required input is missing, or a funding shortfall has no plan to cover it.

The business plan and the investor model can show different figures, because the plan is a separate management view. Investor figures always come from the campaign's model and releases, never from a plan.

## 5. Reports

**Reports** in the menu opens **Report releases**. A release is an approved snapshot of the model. It fixes what an audience sees in the reports and where the Scenario Lab opens. It is set per campaign and per audience:

- **Investors**: everyone invited to the campaign.
- **Investors with Business Plan access**: investors who also see the business plan reports.

With no release, investors see the live model's Plan Case.

### The easy way: from the campaign page

On each campaign, **What investors see** shows each group's release and whether it matches the live model. If it does not, select **Publish the live model to these investors** and confirm. Only approvers see the button.

![What investors see: each group's release, and the publish button.](shot:campaign-what-investors-see.jpg)

### The releases page

**Release history and rollback** on the campaign page, or **Reports** in the menu, opens the full page for one campaign.

![Report releases for one campaign: the current release and what it serves.](shot:reports-releases.jpg)

For each audience it shows:

- **Current release**: the release, model, snapshot, approver and date, and each report (exhibit) it serves.
- **Pointer history**: every publish and rollback, with who did it.
- **Publish or roll back**: point the audience at another stored release. Publishing an older release is a rollback, and the page warns you. Check the model version before you confirm.
- **Propose a release**: make a release from the current served set, a stored snapshot or a shared scenario. **Stage proposal** only reads; nothing is stored until an approver approves.

![Publish or roll back, and Propose a release.](shot:reports-publish-rollback.jpg)

Releases are never changed once stored. A rollback only points the audience at an earlier release.

### Pitch deck versions

**Reports > Pitch deck versions** shows the deck each campaign publishes: version, slide count and how it was published. The **Slide map** chooses which report each finance slide shows. A slide left on **Keep as published** stays exactly as uploaded.

![Pitch deck versions: the published deck for a campaign.](shot:reports-deck.jpg)

![The slide map: each slide, and what it shows.](shot:reports-deck-slide-map.jpg)

To stage a new deck from a scenario:

1. Open the campaign's **Scenario Lab preview** (from **Stages**).
2. Set up the scenario and select **Update Pitch Deck**.
3. The mapped finance slides are redrawn from that scenario. Investors keep the published deck until an approver publishes the staged version on **Pitch deck versions**.

![The Scenario Lab preview, with Update Pitch Deck.](shot:lab-preview.jpg)

### Report renderer preview

**Report renderer preview** shows one sample report in every layout (card, exhibit, interactive, detailed and performance), plus the staff-only valuation views. It uses synthetic test figures, not Spaarke's assumptions. Use it to check how a report looks, never to check figures.

![The report renderer preview, on synthetic figures.](shot:reports-preview.jpg)

## 6. Fee calculator

**Fee calculator** in the admin menu holds every figure behind the public legal fee calculator. Any admin can edit and publish. Visitors see the published figures only.

### Edit the figures

- **Matter types** holds the saved example, prices, value and pricing for each type, and each provider's hours, technology, risk and price list on that work. The box under the list shows the fees as you type.
- **Providers** holds rates, costs and platform spend. A new provider starts as a copy of one you pick.
- **In-house** holds the starting figures for the in-house option, with an outside counsel share for each matter type.
- **Complexity** holds the levels and their factors.

Each group of figures shows as **Unverified** until you enter a source and a date. Sources stay in the admin area.

Select **Save draft** to keep your work. If someone else saved first, the page says so and keeps your changes on screen. Export them before you reload.

### Publish

1. Open **Review and publish**. It lists what changed and how each fee moves.
2. Fix anything listed under **Fix before publishing**.
3. Write a note and select **Publish**. Visitors see the new fees within about a minute.

A provider or matter type that has been published cannot be deleted. Clear **Active** to take it off the calculator.

### Go back to an earlier version

Open **History** and select **Restore** beside a version. It goes into the draft and nothing changes for visitors until you publish it.

### Test sites

A pull request's test site keeps its own drafts and versions. To carry fees to the live site, select **Export** on the test site and **Import** on the live one.
