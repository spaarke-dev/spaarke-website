# Commercial model v2 (BP-02)

**Status:** Built and deployed, 2026-12-11 (PR 311). Tasks 070 to 099 are done. Ralph approved v5 for investors on 2026-12-12: inv-1 is served the approved investor-v5 set, now version 2026-12-12 ("Engine v05.02 | Model v05.01"; same figures and approval as 2026-12-11b). Left: Lighthouse on the live labs, which needs Ralph's signed-in session; see [notes/lessons.md](notes/lessons.md).
**Master plan:** Phase 5 of the [Engagement Method](../engagement-method/README.md).
**Branch:** `feat/commercial-v2`, worktree `C:\code_files\spaarke-website-wt-business-planning`.

Spaarke's revised commercial model, brought into the investor Scenario Lab and the Business Planning Lab (BP-01) on one engine:

- **Pricing:** fees priced from capability (Managed Operating Capacity base, options, overage, dedicated capacity at cost plus markup, credits), not discounted from a firm's spend. No automatic annual decline.
- **Cost:** delivery cost planned independently of price; margin derived.
- **Billing:** advance, same month or arrears, with contract assets and liabilities.
- **Funding:** a choice of a fixed proposed seed or the auto-sized raise, with sustainability measures.
- **Release 2:** Managed Capability Assurance (readiness-gated cost retirement) and the productivity ledger.

`investor-v4` stays frozen as the historical reference. Investors see v5 figures only from an assumption set Ralph approves.

## Documents

- [spec.md](spec.md): requirements FR-70 to FR-82, Ralph's decisions.
- [plan.md](plan.md): stages, exit gates, milestones.
- [tasks/TASK-INDEX.md](tasks/TASK-INDEX.md): tasks 070 to 099.
- [current-task.md](current-task.md): the active task, for recovery.
- **Private, outside git:** the revision 02 package and the assessment in `C:\code_files\spaarke-research\2026-12-commercial-v2\`.

## Running it

- Dev server: `npx next dev --webpack -p 3125`. For admin and investor access and local storage, set `MA_DEV_PRINCIPAL=admin,investor`, `STORAGE_ACCOUNT_CONNECTION="UseDevelopmentStorage=true"` and `MA_TABLE_SUFFIX=Lab`. Azurite serves the local storage.
- Tests: `npm run test:scenario`, `npm run test:plan` and `npm run engagement:check`.
- Private fixtures: set `COMMERCIAL_V2_PACKAGE` to the private BP-02 folder (`C:/code_files/spaarke-research/2026-12-commercial-v2`). Without it, the private fixtures skip and say why. The same variable adds the package to the `engagement:check` private-value scan. Rerun `python -I fixtures/generate.py` there if the package changes.
- Deploy: a PR to main builds a preview; main deploys production (Azure Static Web Apps).
