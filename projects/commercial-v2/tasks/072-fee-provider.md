# Task 072: Fee provider

**Phase:** 5B, Providers and kernel
**Status:** not-started
**Estimated:** 2 days
**Dependencies:** 070, 071
**Tags:** typescript

## Goal

Fees come from components with a signed price adjustment, explicit escalation and credits, and no automatic decline (FR-71).

## Steps

1. Build `src/lib/scenario/commercial/fees.ts`: MOC base, optional capabilities, overage above included monthly capacity, dedicated capacity at loaded cost times one plus markup, gross reimbursables, less credits.
2. Price adjustment: signed against the normalized comparable baseline; VCP computed as analysis, undefined at a zero baseline.
3. Escalation and credit events at explicit months only; no anniversary decline in v5.
4. Legacy configuration: transferable less discount, anniversary decline, for parity.
5. Validation: finite values, units, no duplicate component IDs, dedicated capacity not also in base.
6. Tests: fixture 2 (bridge total, overage, retries not billed, no overage at or under capacity), fixture 3 (VCP never revenue), zero-baseline handling.
7. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/commercial/fees.ts`
- `src/lib/scenario/commercial/fees.test.ts`

## Acceptance Criteria

- [ ] Changing price alone never changes cost.
- [ ] Fees change only at explicit events in v5.
- [ ] Legacy configuration equals `annualFee` and the v4 decline.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
