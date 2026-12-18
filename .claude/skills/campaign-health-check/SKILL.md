---
name: campaign-health-check
description: Read-only check that every open investor batch is complete and in step. It checks the model version and approval, releases on the live model, the deck version and files, investor texts filled in and the same across batches, and members coded with personal links. Use for "/campaign-health-check", "are the campaigns aligned", "check the batches", "is batch N ready", before inviting anyone, and after any pitch materials update.
---

# /campaign-health-check

One command, no writes. It finds the gaps that cost us before: blank batches, a stale model on a test campaign, and a rolled-back release.

## Run it

From the website repo:

```
STORAGE_ACCOUNT_CONNECTION="$(az storage account show-connection-string -n stspaarkewebsite -g rg-spaarke-website -o tsv 2>/dev/null)" npx tsx scripts/raise-admin.mts status [<slug>]
```

With no slug it checks every open raise campaign and compares their texts. It exits 1 when it finds a problem.

## What each line means

| Line | Good | Problem and fix |
|---|---|---|
| model | `v5 <version> (approved, served)`, the same version on every open batch | No v5 set or not approved: investors get the older v4 model. Fix with `copy-setup` from a good batch, or a model publish. |
| release | `matches` for both audiences | `none`: no release, so pages use the live model's default case. `behind`: the release is on an older model. `other`: not the default case. Fix: `publish-releases <slug>` (with Ralph's OK). Never publish an older release. |
| deck | Slides on the current deck version, a PDF and a photo | Missing or older: upload with `scripts/investor-upload.mjs` (see `/update-pitch-materials` step 3). |
| texts | No EMPTY required texts, no drafts waiting | EMPTY: copy the text from a good batch (`material-get`, then `material-set --approve`). Drafts waiting: Ralph approves on Investor material. Empty optional texts (tagline, fit questions, career highlights) are fine. |
| texts differ | None | A text differs between open batches. That is often a missed update. Ask Ralph whether it is intended. |
| members | Every coded member has a personal link | Run `codes <slug>`. |

Staff test campaigns (`uat-`) are checked but left out of the "texts differ" comparison. A publish never updates them; refresh one with `copy-setup` when Ralph wants.

## Report

Give Ralph the problems first, grouped by batch, each with its fix. Then a one-line all-clear for the batches with none. Make no change without his OK; this skill only reads.

What it cannot see: what an investor's page looks like. When a check passes but something looks wrong, ask Ralph to open the investor page. Claude never enters investor keys on production.
