# Task 082: AI, MCP, walkthrough and headline bindings

**Phase:** 5C, Investor lab
**Status:** not-started
**Estimated:** 1.5 days
**Dependencies:** 080
**Tags:** typescript

## Goal

Every user of v4 fields outside the frozen v4 module moves to v5 or is marked v4-only (FR-81).

## Steps

1. What-if levers and previews (`levers.ts`, `what-if*.ts`): v5 fields, validated patches, never approve or publish.
2. Insights prompt and scenario tools; MCP investor tools.
3. Walkthrough steps and headlines: new wording, no automatic fee decline narrative.
4. A check in `engagement:check` that no v4 field is read outside the v4 module except where marked.
5. Update TASK-INDEX.md.

## Expected Outputs

- `src/lib/scenario/levers.ts`
- `src/lib/scenario/what-if.ts`
- `src/lib/insights/`
- `src/lib/mcp/`
- `src/components/scenario/investor/walkthrough-steps.ts`

## Acceptance Criteria

- [ ] No unmarked v4 field reference remains.
- [ ] AI proposals validate against v5.
- [ ] Walkthrough text passes voice lint.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.
