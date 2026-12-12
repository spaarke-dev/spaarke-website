# Commercial model v2 (BP-02): plan

From [spec.md](spec.md), approved by Ralph 2026-12-10. This is Phase 5 of the Engagement Method master plan, in five stages, each with an exit gate. Release 1 is stages A to D; release 2 is stage E.

## Approach

**A new engine version, not a mutation.** `investor-v5` sits beside `investor-v4`. Sets, snapshots, caches and the BP-01 locked reference key on the engine version, so v4 stays exactly as it is.

**Providers in the kernel.** The cohort kernel from task 041 takes two providers per cohort, one for fees and one for delivery cost. Today's formulas become the legacy configuration of those providers. The parity test proves v5 in legacy configuration equals v4.

**Contracts and fixtures first.**
- Task 070 writes the v5 schema and provider interfaces.
- Task 071 builds the fixture runner:
  - the contract's section 7 fixtures and the six script cases run privately against the package;
  - synthetic equivalents live in git.
- Every later task builds to these.

**No figures in git.** Prices, costs and the seed amount live in the private package and the approved assumption set. Tests use synthetic values. The `engagement:check` private-value scan extends to the new package.

| Spec concept | Built on |
|---|---|
| Fee and cost providers | `cohorts()` and `kernel()` in `src/lib/scenario/investor.ts` (task 041) |
| v5 engine module | `EngineModule` in `src/lib/scenario/types.ts`, registered beside v4 |
| v5 assumption set | `assumption-sets.ts` (private blobs, presets, reconciled status) |
| Saved scenario conversion | `store.ts` work, snapshot and named rows; engine `migrate` |
| BP-01 commercial mode | `src/lib/plan/` record schema, statements, checks, results, xlsx, publication |
| Lab views | `src/components/scenario/investor/` and `src/components/plan/` |

## Stages

### Stage A: Contract and fixtures

| Deliverable | Tasks | Spec |
|---|---|---|
| v5 contracts | 070 | FR-70 to FR-74 |
| Fixture runner, private and synthetic | 071 | FR-82, NFR-52 |

**Exit gate:** the contract is agreed in `notes/contracts.md`; the private fixtures run (failing until providers exist) and skip cleanly without the package.

### Stage B: Providers and kernel

| Deliverable | Tasks | Spec |
|---|---|---|
| Fee provider | 072 | FR-71 |
| Delivery cost provider | 073 | FR-72 |
| Kernel with providers, legacy parity | 074 | FR-70, FR-73 |
| Billing terms, contract assets and liabilities | 075 | FR-73 |
| investor-v5 engine: network, funding modes, sensitivities | 076 | FR-70, FR-74 |

**Exit gate:**
- v4 tests and private parity unchanged;
- v5 in legacy configuration equals v4 within 1e-6 K;
- contract fixtures 1 to 3 and 6 pass;
- the six script cases reproduce within 1e-7 K.

### Stage C: Investor lab

| Deliverable | Tasks | Spec |
|---|---|---|
| v5 assumption set: schema, upload, approval, serving gate | 077 | FR-76 |
| Member economics and Firm-MSO views | 078 | FR-75 |
| Network, funding and sensitivity views | 079 | FR-74, FR-75 |
| Lab wiring: v5 registry, staff-only until approved, premium default | 080 | FR-75, FR-76 |
| Saved scenario conversion | 081 | FR-77 |
| AI, MCP, walkthrough and headline bindings | 082 | FR-81 |

**Exit gate:**
- the v5 lab works for staff at four widths and passes axe;
- investors still see v4 until Ralph approves a v5 set;
- conversion is tested and repeatable.

### Stage D: BP-01 commercial mode

| Deliverable | Tasks | Spec |
|---|---|---|
| Plan record schema v2 and seeding from v5 sets | 083 | FR-78 |
| Contract assets and liabilities in the statements | 084 | FR-78 |
| Commercial assumptions in the Lab | 085 | FR-78 |
| Exports and the publication allowlist | 086 | FR-78 |
| Release 1 acceptance and isolation | 087 | all release 1 |

**Exit gate:**
- v5 plans pass every statement check over 1,000 variations;
- legacy plans and the reference are unchanged;
- `engagement:check` extended;
- release 1 on a PR preview.

### Stage E: Release 2, assurance and realization

| Deliverable | Tasks | Spec |
|---|---|---|
| Managed Capability Assurance engine | 090 | FR-79 |
| Productivity ledger | 091 | FR-80 |
| Assurance and productivity in both labs and exports | 092 | FR-79, FR-80 |
| Release 2 acceptance | 093 | FR-79, FR-80 |

**Exit gate:**
- contract fixtures 4, 5 and 7 pass;
- delayed readiness raises cost;
- released hours never become cash without removed spend;
- insufficient capacity blocks plan approval.

### Wrap-up

Task 099.

## Dependencies

- **Base:** BP-01, merged to main on 2026-12-10 (PR 304).
- **Order:** 070 before everything. 071 and 072 to 076 in order within stage B. Stage C needs 076. Stage D needs 075 and 076. Stage E needs stage D.
- **Coordination:** the investor Overview revision (PR 306) changes `src/components/engagement/investor-sections.tsx` only. The MLO lab and the public estimate calculators are out of scope.

## Milestones

| Milestone | Done when |
|---|---|
| M5.0 Contract | 070 and 071 done (2026-12-11) |
| M5.1 Engine | Stage B exit gate (met 2026-12-11) |
| M5.2 Investor lab (staff) | Stage C exit gate (met 2026-12-11) |
| M5.3 Release 1 | Stage D exit gate (met 2026-12-11); Ralph approves a v5 set for investors (open) |
| M5.4 Release 2 | Stage E exit gate (met 2026-12-11) |

## Risks

| Risk | Mitigation |
|---|---|
| The v5 kernel drifts from v4 | Parity in legacy configuration is a standing test, run in `test:scenario` |
| Package figures leak into git | Synthetic fixtures only; the private-value scan covers the new package |
| Investors see unapproved figures | A serving gate: v5 is served only from a set Ralph approved; illustrative labels otherwise |
| Saved scenarios break | Conversion keeps v4 originals readable and is repeatable |
| Contract liabilities unbalance BP-01 statements | The existing monthly checks gain the new accounts; 1,000-variation test |
| Scope creep into the MLO lab or entity accounting | Out of scope by spec; later phases |
