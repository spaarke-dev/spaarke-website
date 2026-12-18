---
name: update-admin-help
description: Keep the admin Help page (/admin/help) current after admin changes. Edits the guide text in content/admin-help/guide.md, and retakes and uploads screenshots to the private storage container. Use for "/update-admin-help", "update the help page", "the guide is out of date", or after a PR that changes an admin screen.
---

# /update-admin-help

## Where things live

- Text: `content/admin-help/guide.md`, in the website repo. Ordinary markdown. A screenshot is written `![caption](shot:<name>.jpg)`.
- Screenshots: the private blob container `private-admin-help`, never in git (they show real contacts and figures). The page signs a short-lived link for each. A test fails if an image file is added under `content/admin-help/`.
- Page: `src/app/admin/help/page.tsx` and `src/lib/admin-help.ts`. Only admins with the investor role see it.

## 1. Find what changed

Read the merged PRs since the guide's last change (`git log --oneline -- content/admin-help/guide.md`, then `git log` for `src/app/admin`). Then read the changed admin pages. Quote labels exactly as the code has them (button text, headings).

## 2. Edit the text

- Keep the five sections: Overview, Campaigns, Investor material, Business plan, Reports. Add a section only for a new admin area.
- Voice: short sentences, plain words, no em dashes, US spelling. Never "partners" for network firms. No figures from a set.
- Check claims against the code, not memory: what a button does, who may use it (approvers only?), what it writes.
- Run `node scripts/voice-lint.mjs content/admin-help/guide.md`. The "one-sentence paragraph" warnings on image lines are expected.

## 3. Retake screenshots (when a screen changed)

1. Open production admin in the browser pane. Ralph must be signed in there. Set the viewport to 1280 x 860.
2. On each page, hide the site header and footer, but not a `header` inside `main` (the Business Planning Lab has its own). Scroll to the section, then take a screenshot.
3. Copy each screenshot from the tool-results folder into a folder of its own in the scratchpad, named as the guide names it (`campaign-model.jpg` and so on).
4. Upload: `STORAGE_ACCOUNT_CONNECTION="$(az storage account show-connection-string -n stspaarkewebsite -g rg-spaarke-website -o tsv 2>/dev/null)" node scripts/admin-help-upload.mjs <folder>`. A file with the same name replaces the old one. No deploy is needed.
5. Reset the viewport to desktop.

## 4. Check and ship

1. `node --import tsx --test src/lib/admin-help.test.ts`.
2. Locally, with a dev admin (the `help-dev` launch config sets `MA_DEV_PRINCIPAL=admin,investor` and reads production storage): open `/admin/help`, confirm every image loads and no "Screenshot not available" note shows, and try the contents links.
3. Commit with `docs(admin): …` on a branch, open a PR, and merge only with Ralph's OK.
