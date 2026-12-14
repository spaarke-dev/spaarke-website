import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import {
  approxK,
  approxSig,
  ASSESSMENT_LABEL,
  assessmentFacts,
  capitalDistinction,
  executiveOverview,
  exhibitHeadlines,
  headerSentence,
  moneyK,
  troughWindow,
} from "./executive-overview";
import { capitalAssessment, summaryKpis } from "./exhibits/summary-dashboard";

// Synthetic figures only. Engine amounts are $K.
const base = calculate(syntheticV5);
const short = calculate({ ...syntheticV5, seedAmount: 1000, fundingMode: 0 });
/** A weak price: Year 5 EBITDA negative, a Year 1 gross loss, not sustainable. */
const negative = calculate({ ...syntheticV5, priceAdjustment: -40 });
/** Too few launches for the network to cover central cost. */
const small = calculate({ ...syntheticV5, launches1: 1, launches2: 0, launches3: 0, launches4: 0, launches5: 0 });
const withFunding = (patch: Record<string, unknown>) => ({ ...base, network: { ...base.network, funding: { ...base.network.funding, ...patch } } });

const allText = (r: typeof base) => {
  const o = executiveOverview(r);
  return [o.narrative, ...o.assessment.facts, o.assessment.label, ...Object.values(exhibitHeadlines(r)), capitalDistinction(r)].join(" ");
};

test("rounding: ~$50K, ~$1.2M for gaps; ~$1.67M, ~$218K for member and Firm-MSO figures; exact money as elsewhere", () => {
  assert.equal(approxK(48.5), "~$50K");
  assert.equal(approxK(4.2), "~$4K");
  assert.equal(approxK(1234), "~$1.2M");
  assert.equal(approxSig(1667.4), "~$1.67M");
  assert.equal(approxSig(218.3), "~$218K");
  assert.equal(approxSig(-218.3), "~-$218K");
  assert.equal(approxSig(0), "~$0");
  assert.equal(moneyK(7340), "$7.34M");
  assert.equal(moneyK(288.2), "$288.2K");
  assert.equal(moneyK(-3640), "-$3.64M");
});

test("four headline cards from summary.kpis, labeled as the design", () => {
  const o = executiveOverview(base);
  assert.deepEqual(
    o.cards.map((c) => c.label),
    ["Y5 operating Firm-MSOs", "Y5 recognized revenue", "Y5 operating EBITDA", "Y5 EBITDA margin"],
  );
  for (const c of o.cards) {
    const m = summaryKpis.metrics.find((x) => x.metricId === c.id)!;
    assert.equal(c.value, m.format(m.read(base)!), c.id);
  }
});

test("header sentence: positive EBITDA uses the margin; negative EBITDA states the loss; each status has its capital clause", () => {
  const y5 = base.network.annual[4];
  assert.ok(base.network.annual[4].ebitda > 0);
  assert.match(headerSentence(base), new RegExp(`^Year 5 modeled revenue reaches ${moneyK(y5.revenue).replace(/[$.]/g, "\\$&")} at a \\d+\\.\\d% operating EBITDA margin; `));
  assert.match(headerSentence(base), /; the selected funding carries the plan to sustained positive cash flow\.$/);
  assert.equal(capitalAssessment(short).status, "additional-funding");
  assert.match(headerSentence(short), /; selected funding falls short of the modeled cash requirement\.$/);
  const n5 = negative.network.annual[4];
  assert.ok(n5.ebitda < 0, "the weak-price variant loses money in Year 5");
  assert.equal(headerSentence(negative), `Year 5 modeled revenue reaches ${moneyK(n5.revenue)} with operating EBITDA of ${moneyK(n5.ebitda)}; monthly cash flow does not turn sustainably positive within five years.`);
  assert.doesNotMatch(headerSentence(negative), /margin/);
});

test("capital assessment: status labels from assessFunding, facts as computed", () => {
  const funded = executiveOverview(base).assessment;
  assert.equal(funded.status, "funded");
  assert.equal(funded.label, "Funded through sustainability");
  assert.equal(funded.tone, "good");
  assert.match(funded.facts[0], /^Lowest cash \$[\d.]+[MK] in M\d+$/);
  assert.equal(funded.facts[1], `Sustained positive cash flow: M${base.network.funding.firstSustainedPositiveMonth}`);
  assert.match(funded.facts[funded.facts.length - 1], /^Minimum liquidity assumption: /);

  const a = executiveOverview(short).assessment;
  assert.equal(a.label, ASSESSMENT_LABEL["additional-funding"]);
  assert.equal(a.tone, "caution");
  assert.equal(a.facts[0], `Approx. ${approxK(short.network.funding.gapToZero).slice(1)} shortfall`);
  assert.equal(a.facts[1], `First negative cash: M${short.network.funding.firstBreachMonth}`);

  const n = executiveOverview(negative).assessment;
  assert.equal(n.label, "Sustainability not achieved");
  assert.equal(n.tone, "risk");
  assert.equal(n.facts[0], "Sustained positive cash flow: Not within 60 months");
});

test("a small shortfall is stated as computed, never softened", () => {
  const r = withFunding({ firstBreachMonth: 29, minimumBreaches: 3, gapToZero: 48.5, gapToMinimum: 48.5, firstSustainedPositiveMonth: 31, capitalSelected: 7340, minimumLiquidity: 0 });
  const o = executiveOverview(r);
  assert.equal(o.assessment.label, "Additional funding required");
  assert.deepEqual(assessmentFacts(r), ["Approx. $50K shortfall", "First negative cash: M29", "Minimum liquidity assumption: $0"]);
  assert.equal(exhibitHeadlines(r).capital, "Cash flow turns sustainably positive, but the selected funding falls short.");
  // A shortfall to the reserve only, with cash above zero.
  const reserve = withFunding({ firstBreachMonth: null, minimumBreaches: 4, gapToZero: 0, gapToMinimum: 120, firstSustainedPositiveMonth: 31, minimumLiquidity: 500 });
  assert.equal(assessmentFacts(reserve)[0], "Approx. $120K shortfall to the minimum liquidity");
});

test("no softening words anywhere, and no em dashes", () => {
  const tiny = withFunding({ firstBreachMonth: 29, minimumBreaches: 3, gapToZero: 1, gapToMinimum: 1, firstSustainedPositiveMonth: 31, capitalSelected: 7340 });
  for (const r of [base, short, negative, small, tiny]) {
    const t = allText(r);
    assert.doesNotMatch(t, /near fully|modest|nearly|almost|slight/i);
    assert.doesNotMatch(t, /—/);
    assert.doesNotMatch(t, /NaN|undefined/);
    assert.doesNotMatch(t, /\bpartners?\b|\boffer\b/i);
  }
});

test("exhibit headlines are positive only when the results support them", () => {
  const good = exhibitHeadlines(base);
  assert.equal(good.commercial, "A growing network of recurring relationships.");
  assert.equal(good.financial, "Growth translates into operating earnings.");
  assert.equal(good.unitEconomics, "Technology-led margin expansion.");
  assert.equal(good.leverage, "Technology-led delivery. Network-level scale.");
  assert.equal(good.capital, "The path to financial sustainability.");
  assert.equal(good.investment, "What could the modeled earnings support?");

  const bad = exhibitHeadlines(negative);
  assert.equal(bad.financial, "Growth has not yet reached operating earnings.");
  assert.notEqual(bad.unitEconomics, "Technology-led margin expansion.", "a Year 1 gross loss is not called expansion");
  assert.equal(bad.capital, "Cash flow does not turn sustainably positive within five years.");
  assert.equal(bad.investment, "Modeled earnings do not yet support an earnings-based value.");
  assert.equal(exhibitHeadlines(small).leverage, "Network gross profit does not yet cover central cost.");
  assert.equal(exhibitHeadlines(small).commercial, "The operating network does not grow over five years.");

  // Flat or falling Firm-MSO margins and a loss through Year 5.
  const maturity = (m1: number, m5: number) => ({ ...base, maturity: base.maturity.map((y, i) => ({ ...y, margin: i === 0 ? m1 : i === 4 ? m5 : y.margin })) });
  assert.equal(exhibitHeadlines(maturity(30, 30)).unitEconomics, "Firm-MSO margins do not expand over five years.");
  assert.equal(exhibitHeadlines(maturity(-10, -2)).unitEconomics, "Delivery cost exceeds the fee through Year 5.");
  assert.equal(exhibitHeadlines({ ...base, maturity: base.maturity.map((y) => ({ ...y, margin: null })) }).unitEconomics, "No Firm-MSO gross margin is defined.");
});

test("the capital distinction keeps profitability, sustainability and funding apart", () => {
  assert.match(capitalDistinction(base), /\(operating profitability\); .*\(cash-flow sustainability\); .*\(funding sufficiency\)\.$/);
  assert.match(capitalDistinction(short), new RegExp(`cash falls below zero in M${short.network.funding.firstBreachMonth}`));
  assert.match(capitalDistinction(negative), /not positive \(operating profitability\); monthly cash flow does not turn sustainably positive within 60 months/);
});

test("trough window: the trough and nine months either side, clipped to months 1 to 60", () => {
  assert.deepEqual(troughWindow(30), { start: 21, end: 39 });
  assert.deepEqual(troughWindow(3), { start: 1, end: 12 });
  assert.deepEqual(troughWindow(58), { start: 49, end: 60 });
  for (const m of [1, 2, 14, 29, 59, 60]) {
    const w = troughWindow(m);
    assert.ok(w.start <= m && m <= w.end && w.start >= 1 && w.end <= 60, `M${m}`);
  }
});
