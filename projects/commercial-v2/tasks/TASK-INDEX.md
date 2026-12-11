# Task index

Commercial model v2 (BP-02), Phase 5 of the Engagement Method master plan. Status: not-started, in-progress, done.

## Stage A: Contract and fixtures

| Task | Title | Depends on | Status |
|---|---|---|---|
| [070](070-v5-contracts.md) | v5 contracts | none | not-started |
| [071](071-fixture-runner.md) | Fixture runner, private and synthetic | 070 | not-started |

## Stage B: Providers and kernel

| Task | Title | Depends on | Status |
|---|---|---|---|
| [072](072-fee-provider.md) | Fee provider | 070, 071 | not-started |
| [073](073-cost-provider.md) | Delivery cost provider | 070, 071 | not-started |
| [074](074-kernel-providers.md) | Kernel with providers and legacy parity | 072, 073 | not-started |
| [075](075-billing-terms.md) | Billing terms, contract assets and liabilities | 074 | not-started |
| [076](076-v5-engine.md) | investor-v5 engine: network, funding modes, sensitivities | 075 | not-started |

## Stage C: Investor lab

| Task | Title | Depends on | Status |
|---|---|---|---|
| [077](077-v5-assumption-set.md) | v5 assumption set: schema, upload, approval, serving gate | 076 | not-started |
| [078](078-member-and-mso-views.md) | Member economics and Firm-MSO views | 076 | not-started |
| [079](079-network-funding-views.md) | Network, funding and sensitivity views | 076 | not-started |
| [080](080-lab-wiring.md) | Lab wiring: v5 registry, staff-only until approved, premium default | 077, 078, 079 | not-started |
| [081](081-scenario-conversion.md) | Saved scenario conversion | 080 | not-started |
| [082](082-downstream-bindings.md) | AI, MCP, walkthrough and headline bindings | 080 | not-started |

## Stage D: BP-01 commercial mode

| Task | Title | Depends on | Status |
|---|---|---|---|
| [083](083-plan-schema-v2.md) | Plan record schema v2 and seeding from v5 sets | 076 | not-started |
| [084](084-plan-contract-balances.md) | Contract assets and liabilities in the statements | 075, 083 | not-started |
| [085](085-plan-commercial-ui.md) | Commercial assumptions in the Lab | 083 | not-started |
| [086](086-plan-exports-publication.md) | Exports and the publication allowlist | 084, 085 | not-started |
| [087](087-release-1-acceptance.md) | Release 1 acceptance and isolation | all of 070 to 086 | not-started |

## Stage E: Release 2, assurance and realization

| Task | Title | Depends on | Status |
|---|---|---|---|
| [090](090-assurance-engine.md) | Managed Capability Assurance engine | 087 | not-started |
| [091](091-productivity-ledger.md) | Productivity ledger | 087 | not-started |
| [092](092-assurance-in-labs.md) | Assurance and productivity in both labs and exports | 090, 091 | not-started |
| [093](093-release-2-acceptance.md) | Release 2 acceptance | 092 | not-started |

## Wrap-up

| Task | Title | Depends on | Status |
|---|---|---|---|
| [099](099-phase-5-wrap-up.md) | Phase 5 wrap-up | all | not-started |
