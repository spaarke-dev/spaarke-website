import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { approxK, executiveOverview, moneyK, OVERVIEW_FOOTNOTE } from "./executive-overview";
import { capitalAssessment } from "./exhibits/summary-dashboard";

// Synthetic figures only. Engine amounts are $K.
const base = calculate(syntheticV5);
const withFunding = (patch: Record<string, unknown>) => ({ ...base, network: { ...base.network, funding: { ...base.network.funding, ...patch } } });

test("rounding for prose: ~$50K, ~$1.2M; exact money as elsewhere", () => {
  assert.equal(approxK(48.5), "~$50K");
  assert.equal(approxK(4.2), "~$4K");
  assert.equal(approxK(1234), "~$1.2M");
  assert.equal(moneyK(7340), "$7.34M");
  assert.equal(moneyK(288.2), "$288.2K");
});

test("four simple cards, no links, Year 5 notes", () => {
  const o = executiveOverview(base);
  assert.deepEqual(
    o.cards.map((c) => c.label),
    ["Member network", "Annual revenue", "Operating EBITDA", "EBITDA margin"],
  );
  assert.equal(o.cards[0].note, "Operating Firm-MSOs");
  assert.ok(o.cards.slice(1).every((c) => c.note === "Year 5"));
  assert.equal(o.footnote, OVERVIEW_FOOTNOTE);
});

test("funded: a good tone, no shortfall and the sustained month", () => {
  const r = withFunding({ firstBreachMonth: null, minimumBreaches: 0, gapToZero: 0, gapToMinimum: 0, firstSustainedPositiveMonth: 30, capitalSelected: 5000 });
  assert.equal(capitalAssessment(r).status, "funded");
  const o = executiveOverview(r);
  assert.equal(o.assessment.tone, "good");
  assert.equal(o.assessment.headline, "Fully funded under the selected assumptions.");
  assert.deepEqual(o.assessment.items.map((i) => i.value), ["$5.00M", "None", "Month 30"]);
  assert.match(o.narrative, /carries it to sustained positive cash flow\.$/);
});

test("a modest shortfall (up to a tenth of the capitalization) reads near fully funded", () => {
  const r = withFunding({ firstBreachMonth: 29, minimumBreaches: 3, gapToZero: 48.5, gapToMinimum: 48.5, firstSustainedPositiveMonth: 31, capitalSelected: 7340 });
  const o = executiveOverview(r);
  assert.equal(o.assessment.tone, "caution");
  assert.equal(o.assessment.headline, "Near fully funded under the selected assumptions.");
  assert.deepEqual(o.assessment.items.map((i) => i.value), ["$7.34M", "~$50K", "Month 31"]);
  assert.ok(o.assessment.items[1].emphasis);
  assert.match(o.narrative, /requires a modest increase in initial capitalization to avoid a cash shortfall\.$/);
});

test("a larger shortfall names the amount; never silently softened", () => {
  const r = withFunding({ firstBreachMonth: 12, minimumBreaches: 20, gapToZero: 2400, gapToMinimum: 2600, firstSustainedPositiveMonth: 40, capitalSelected: 5000 });
  const o = executiveOverview(r);
  assert.equal(o.assessment.headline, "Additional funding required under the selected assumptions.");
  assert.equal(o.assessment.items[1].value, "~$2.6M");
  assert.match(o.narrative, /requires about \$2\.6M more initial capitalization/);
});

test("not sustainable: a risk tone, and the narrative says so", () => {
  const r = withFunding({ firstSustainedPositiveMonth: null });
  const o = executiveOverview(r);
  assert.equal(o.assessment.tone, "risk");
  assert.equal(o.assessment.items[2].value, "Not within 60 months");
  assert.match(o.narrative, /does not reach sustained positive cash flow within five years\.$/);
});

test("the narrative uses the rounded Year 5 revenue and margin, never an em dash", () => {
  const o = executiveOverview(base);
  const y5 = base.network.annual[4];
  assert.ok(o.narrative.startsWith(`The selected scenario builds a $${Math.round(y5.revenue / 1000)}M revenue enterprise`));
  assert.doesNotMatch(o.narrative, /—/);
});
