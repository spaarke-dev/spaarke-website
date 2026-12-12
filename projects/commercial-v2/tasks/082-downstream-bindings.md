# Task 082: AI, MCP, walkthrough and headline bindings

**Phase:** 5C, Investor lab
**Status:** done (2026-12-11); investors switch to v5 when Ralph approves the v5 set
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

- [x] No unmarked v4 field reference remains.
- [x] AI proposals validate against v5.
- [x] Walkthrough text passes voice lint.

## Notes

Spec: `projects/commercial-v2/spec.md`. No prices, costs, seed amounts or plan figures in git, logs or telemetry; synthetic fixtures in tests, private fixtures through `COMMERCIAL_V2_PACKAGE`.

## Outcome (2026-12-11)

- **What-if** (`what-if-v5.ts`): the v5 catalog.
  - The levers for discount, fee decline, transferable spend and starting margin are replaced by price adjustment, fee escalation, comparable baseline and delivery cost by line. `service-fee` sets the price adjustment (relative pricing) or the catalog base fee.
  - The headline figures are the contracted fee, the Value Capture Premium (analysis), EBITDA, the auto-sized raise and the lowest cash balance with the chosen funding.
  - Every patch is checked by the v5 engine first. No lever sets the funding choice or the seed, and nothing approves or publishes a set.
  - `levers.ts` now serves both engines. `what-if.ts` is marked v4-only.
- **Assistant and connector** (`scenario-tools.ts`, `prompt.ts`, `mcp/server.ts`, `mcp/tools.ts`): tools, levers, cases and rules follow the edition.
  - The v5 rules say the fee changes only by a contractual escalation, with no automatic fee decline. The funding view, the seed and the round's terms are not levers and stay with Ralph.
  - The approach tool offers the Standard case and the presets marked for investors.
- **Walkthrough:** `Walkthrough.tsx` takes its content as a prop. `walkthrough-steps-v5.ts` asks about firm size, comparable baseline, price, escalation and delivery cost by line, then network, ramp, central budget and launch cost. Figures come from the v5 engine. The v5 lab now shows the walkthrough. The text is a draft for Ralph's approval (FR-10).
- **The switch** (`served.ts`, `requestedEngine`): `servedInvestorLab` gives the edition, the set, the investor presets and the opening point (the set's default case, premium).
  - The workspace, the lab page, the chat, the connector and held changes all read it.
  - The scenario routes accept only the served engine: "investor-v5" only once the v5 set is approved; "investor" only until then. Withdrawing approval returns investors to v4.
  - The lab workspace and menus send the served engine.
- **Guards:**
  - `v4-fields.test.ts`: no unmarked v4-only field read outside the frozen v4 module. The v4 lab, its views and results, the legacy parity adapters, the conversion and the v4 fixture are marked v4-only.
  - `import-graph.test.ts`: investor-facing files never read an investor set directly; they go through `servedInvestorLab`.
- **Tests:** `what-if-v5.test.ts` (8); check-engagement adds the route gate before and after approval, the v5 runner on Azurite (v5 levers, held patch, v4 levers refused, a v5 held change never opens on v4) and the v5 rules in the prompt.
- **Production:** inv-1's v5 set is still unreconciled and unapproved, so investors see the v4 lab and assistant until Ralph approves it. Nothing in production changes until then.
