# Business Planning Lab: lessons

Phase 4, tasks 040 to 069, 2026-12-10.

## What worked

- **Refactor, then prove.** The cohort kernel (041) moved out of the investor engine with a before-and-after test over 5,000 scenarios and the private parity tests. It merged alone, so the plan engine was built on a kernel the investor lab already trusted.
- **One result object.** Statements, CSV, XLSX, PDF and the Lab all read the same calculated result. The export tests compare cells with the result instead of recalculating, which kept them short and exact.
- **Checks over plugs.** The balance, cash and direct-versus-indirect checks ran on 1,000 variations from the start, so every new schedule had to reconcile before it was wired into the views.
- **Private values stay outside.** The parity tests and the private-value scan read the private package from an environment variable and report counts and file names only. The repository never held a figure, and the scan now proves it on each run.

## What to do differently

- **Run the shared check with storage early.** The scenario-store import check flagged the plan store from task 043 only in task 061, because the storage section had not run on this branch before. Run `engagement:check` with Azurite at least once per stage.
- **Store responses carry no row key on update.** Azure Table update responses in a transaction come back without a row key, so ETags must be matched by action position (`headEtagOf`). It cost a debugging round in 059.
- **Anchor ignore rules.** A bare `review/` in `.gitignore` hid the code folders named review. Anchor ignore patterns to the root unless they are meant to match everywhere.
- **Hidden text needs a positioned parent.** An `sr-only` label inside a sideways-scrolling table escaped the scroll box and widened the page at narrow widths. Give its cell `relative`.
- **Heading levels come from the page, not the component.** The shared lab block used H4. That was right in the investor lab and skipped levels in the plan. A context sets the level per page (`BlockHeadingLevel`).
- **Run the accessibility audit per task, not at the end.** The axe run in 069 found the empty headers, the focusable scroll regions and the heading order in one pass. Running it from 050 onward would have kept each fix with the task that caused it.
- **No formatter on edited files.** Running Prettier rewrote whole files, because the repository does not use it. Edit narrowly and run `eslint` only.

## Tools

- **Playwright** is borrowed from `C:\code_files\spaarke\node_modules\playwright`, and **axe-core** is already in this repository's `node_modules`. Together they give a full accessibility and layout audit without adding a package.
- **PDF pages** were inspected without poppler. Headless Chrome prints the page, and `Windows.Data.Pdf` renders it to images.
