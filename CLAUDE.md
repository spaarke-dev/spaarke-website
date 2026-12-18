# Spaarke website — session start

This is the root routing doc. Before doing anything, identify what
kind of work the session is about and route to the right place.

> **Work in progress:** [`current-task.md`](current-task.md) records the
> state of the Legal Operations Intelligence series, what it is waiting
> on, and the conventions that apply to it. Read it before picking that
> work up. Delete it when the series closes.
>
> **Also in progress:** The Imperative to Transform, a four-article series
> for law firm leaders plus an IP companion, publishing 2026-12-11 to
> 2027-01-01. Schedule, release procedure and open questions are in
> [`content-platform/articles/imperative-to-transform/README.md`](content-platform/articles/imperative-to-transform/README.md).
>
> **Also in progress:** the paid LinkedIn program, run as two standing
> tracks (brand and lead gen). Its state, launch order, and the next
> Campaign Manager steps are in
> [`content-platform/advertising/handoff.md`](content-platform/advertising/handoff.md).
> The Design Partner Program's Lead Gen Form and Document Ad (starting
> 2026-12-19) are detailed in
> [`projects/overview-landing-page/current-task.md`](projects/overview-landing-page/current-task.md).
> Remove this note when the Design Partner Document Ad launches.

## Domain dispatcher

| If the work is… | Read first |
|---|---|
| Writing or editing content (blog posts, LinkedIn posts, white papers, tweets, marketing copy) | [`content-platform/CLAUDE.md`](content-platform/CLAUDE.md) |
| Site features, components, build config, infrastructure | (no per-domain CLAUDE.md yet — read this file's §Site work below) |
| Bug fixes or maintenance | (read this file's §Site work below) |
| Marketing operations (campaigns, calendar, GitHub Project) | [`content-platform/CLAUDE.md`](content-platform/CLAUDE.md) + [`content-platform/github-setup.md`](content-platform/github-setup.md) |

When the user's request is ambiguous, ask which domain before
loading anything else. Loading the wrong domain wastes the context
window and produces grounded-in-the-wrong-thing output.

## Skills

The `.claude/skills/` directory holds skills that enforce the
gated workflows. Use them — they are not optional.

| Skill | When to use |
|---|---|
| `idea-to-brief` | Writer has dropped an `idea.md` in `content-platform/articles/<slug>/`. Run this skill to produce `brief.md`. |
| `content-pipeline` | A `brief.md` is signed off. Run this skill to produce `plan.md` + `tasks.md` + per-piece `CLAUDE.md`, create the GitHub Issue, add to the Project. |
| `design-to-spec` | (software) Producing `spec.md` from a design idea. |
| `project-pipeline` | (software) Producing plan + tasks from a `spec.md`. |
| `task-execute` | (software) Working through a generated task. |
| `push-to-github` | Push the current branch and open a PR. |
| `update-pitch-materials` | (investor raise) Carry a model, deck or wording change to every surface and every open batch: model, releases, deck, deck text, figure texts, tear sheet. |
| `campaign-create-new` | (investor raise) Create a batch and make it complete (setup copied, releases published) before anyone is invited. |
| `campaign-create-emails` | (investor raise) Contacts to members, codes and personal links, personal tear sheets and one `.eml` per investor. Ralph sends. |
| `campaign-health-check` | (investor raise) Read-only check that every open batch is complete and in step. |
| `investor-follow-up` | (investor raise) Pipeline review, action list and reply drafts. Nothing is sent. |
| `update-admin-help` | Keep `/admin/help` (text and private screenshots) current after admin changes. |

If a skill exists for the work being asked, invoke it. Don't write
a content brief from scratch when `idea-to-brief` is the
codified, voice-aware, taxonomy-aware path.

## Content-platform — quick orientation

Active operating program for everything Spaarke publishes. Lives at
[`content-platform/`](content-platform/). The structure mirrors the
software project pattern — per-piece workspace with idea, brief,
plan, tasks, CLAUDE.md, and draft.

```
content-platform/
├── CLAUDE.md                    ← writing-session router
├── spec.md                      ← architectural spec
├── voice/                       ← the constitution (style, brand, personas, vocab)
├── content-types/               ← per-type calibration (blog-post, linkedin-post, …)
├── templates/                   ← per-type workspace templates (copied when starting a piece)
│   ├── blog-post/{idea,brief,plan,tasks,CLAUDE}.md
│   ├── linkedin-post/...
│   ├── white-paper/...
│   └── tweet/...
├── articles/                    ← per-piece workspaces (actual pieces only)
│   └── <slug>/                  ← one directory per piece
│       ├── idea.md              ← writer's raw idea
│       ├── brief.md             ← formal brief (the spec)
│       ├── plan.md              ← outline + sections + sources
│       ├── tasks.md             ← workflow gates
│       ├── CLAUDE.md            ← per-piece session contract
│       └── draft.{mdx|md}       ← the working draft
├── campaigns/                   ← multi-asset coordinated pushes
├── calendar.md                  ← cadence record (with GitHub Project cross-ref)
├── github-setup.md              ← GitHub Project + Issues + Milestones layout
└── published/                   ← finalized linkedin posts, tweets, papers
```

The 16 already-published blog articles live at `content/blog/`
(the site's existing publish target). For new pieces, the workflow
is: idea → `idea-to-brief` → `content-pipeline` → write → publish
to `content/blog/<date>-<slug>.mdx`.

## Site work — quick orientation

Until a per-domain CLAUDE.md exists for site code, here's the
shortest loading list:

- `package.json` + `next.config.ts` — Next.js 16.1.6 (Turbopack), Sharp, MDX
- `src/app/` — App Router routes
- `src/components/` — React components
- `src/lib/blog.ts` — MDX frontmatter shape (load when touching blog frontmatter)
- `public/articles/<slug>/` — per-article static assets (heroes, LinkedIn headers)
- Deploy: Azure Static Web Apps via GitHub Actions (`.github/workflows/`)

When site work grows enough to warrant its own routing doc (a
`docs/dev/CLAUDE.md` or similar), add a row to the dispatcher above.

## Repo conventions

- **Per-batch workflow:** `git fetch origin --prune` →
  `git checkout -b <type>/<slug> origin/main` → edit → commit →
  push → `gh pr create` → `gh pr merge --merge`
- **Commit prefixes:** `content:`, `feat:`, `fix:`, `chore:`,
  `docs:`. Content commits use the slug (e.g.,
  `content: <slug> -> outline`).
- **Worktrees:** the repo uses git worktrees for parallel work.
  `c:\code_files\spaarke-website` is the main worktree on `main`;
  `c:\code_files\spaarke-website-wt-<feature>` are branch-isolated
  worktrees. Create a worktree only when you need parallel work
  on multiple pieces; for one-piece-at-a-time, a regular branch is
  fine.
- **Don't** push directly to `main`. Don't `--force` push. Don't
  skip hooks. Don't auto-publish content.
- **Branch protection on `main`** (since 2026-12-08): every change
  goes through a PR, the "Build and Deploy Job" check must pass
  before a merge, and force-pushes and deletion are blocked. The
  rules apply to admins too. No approval is required on GitHub:
  the owner approves each merge in chat ("Yes, merge"), and a
  session merges only after that. If `gh pr merge` refuses because
  the build is still running, wait for it to finish; don't enable
  auto-merge unless the owner asks.
- **Resolving merge conflicts:** other sessions merge to `main`
  in parallel, so a conflict usually means someone else's work is
  on the other side. Merge `origin/main` into the branch (don't
  rebase a pushed branch), keep both sides' changes, and before
  pushing check `git diff origin/main...HEAD` shows only this
  branch's own changes. Never resolve by taking "ours" or "theirs"
  for a whole file.
- **Stale PRs:** a PR that conflicts with `main` or was built
  against a much older `main` is converted to draft
  (`gh pr ready <n> --undo`) with a comment saying why. Drafts
  can't be merged; mark it ready only after it's updated and its
  build passes again.
