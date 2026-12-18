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
  capitalConclusion,
  SUSTAINABILITY_NOTE,
  exhibitDescriptions,
  exhibitHeadlines,
  headerSentence,
  scenarioCaseName,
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
  return [
    o.narrative,
    ...o.assessment.facts,
    o.assessment.label,
    ...Object.values(exhibitHeadlines(r)),
    capitalDistinction(r),
    ...Object.values(exhibitDescriptions(r, "investor")),
    ...Object.values(exhibitDescriptions(r, "staff")),
  ].join(" ");
};

test("rounding, with no ~ and at most one decimal (owner, 2026-12-16): $50K, $1.2M for gaps; $1.7M, $218K for member and Firm-MSO figures; money as elsewhere", () => {
  assert.equal(approxK(48.5), "$50K");
  assert.equal(approxK(4.2), "$4K");
  assert.equal(approxK(1234), "$1.2M");
  assert.equal(approxSig(1667.4), "$1.7M");
  assert.equal(approxSig(218.3), "$218K");
  assert.equal(approxSig(-218.3), "-$218K");
  assert.equal(approxSig(0), "$0");
  assert.equal(moneyK(7340), "$7.3M");
  assert.equal(moneyK(288.2), "$288K");
  assert.equal(moneyK(-3640), "-$3.6M");
});

test("four headline cards from summary.kpis: revenue, EBITDA, EBITDA margin and the month cash flow turns (owner review, 2026-12-16)", () => {
  const o = executiveOverview(base);
  assert.deepEqual(
    o.cards.map((c) => c.label),
    ["Revenue at Y5", "Operating EBITDA at Y5", "EBITDA margin at Y5", "Cash flow positive from"],
  );
  const f = (id: string, r = base) => {
    const m = summaryKpis.metrics.find((x) => x.metricId === id)!;
    const v = m.read(r);
    return v === null ? m.empty! : m.format(v);
  };
  assert.deepEqual(
    o.cards.map((c) => c.value),
    [f("revenue5"), f("ebitda5"), f("ebitdaMargin5"), f("cashPositive")],
  );
  assert.ok(o.cards.every((c) => !/NaN/.test(c.value)));
});

test("header sentence (owner wording, 2026-12-16): members, revenue, the month cash flow turns, EBITDA and its margin; each clause truthful", () => {
  const y5 = base.network.annual[4];
  const signed = (r: typeof base) => r.metrics.years[4].signedFirms;
  const margin = summaryKpis.metrics.find((m) => m.metricId === "ebitdaMargin5")!;
  const sustained = base.network.funding.firstSustainedPositiveMonth;
  assert.ok(y5.ebitda > 0 && sustained !== null);
  const members = signed(base) === y5.live ? `${signed(base)} Firm-MSO members` : `${signed(base)} Firm-MSO members (${y5.live} operating)`;
  assert.equal(
    headerSentence(base),
    `In this scenario, by Year 5 we add ${members}, earn ${moneyK(y5.revenue)} in revenue, are cash flow positive by Month ${sustained}, and generate ${moneyK(y5.ebitda)} in operating EBITDA at a ${margin.format(margin.read(base)!)} margin.`,
  );
  assert.match(headerSentence(base, "our Plan Case"), /^In our Plan Case, by Year 5 we add /);
  const n5 = negative.network.annual[4];
  assert.ok(n5.ebitda < 0, "the weak-price variant loses money in Year 5");
  assert.match(headerSentence(negative), new RegExp(`run an operating EBITDA loss of \\${moneyK(-n5.ebitda)}\\.$`));
  assert.doesNotMatch(headerSentence(negative), /margin/);
  if (negative.network.funding.firstSustainedPositiveMonth === null) assert.match(headerSentence(negative), /are not yet cash flow positive within 60 months/);
  for (const x of [base, short, negative]) assert.doesNotMatch(headerSentence(x), /funding|NaN/);
});

test("capital conclusion: supported only when the engine finds cash above zero and the reserve, and sustained positive cash flow; other outcomes named apart", () => {
  const a = capitalAssessment(base);
  assert.ok(a.sustainable && a.aboveZero && a.aboveReserve);
  assert.deepEqual(capitalConclusion(base), {
    kind: "sustainable",
    tone: "good",
    text: `The ${moneyK(base.network.funding.capitalSelected!)} of initial funding carries the plan: it needs ${moneyK(base.network.funding.fundingToSustainability!)}, and operating cash flow is positive from M${a.sustainedMonth} onward.`,
    note: SUSTAINABILITY_NOTE,
  });
  // The owner's sustainability line (2026-12-16) only under a sustainable conclusion.
  for (const x of [short, negative]) assert.equal(capitalConclusion(x).note, undefined);
  for (const x of [short, negative]) {
    const c = capitalConclusion(x);
    const s = capitalAssessment(x);
    assert.notEqual(c.kind, "sustainable");
    assert.doesNotMatch(c.text, /supports/);
    if (!s.sustainable) assert.equal(c.kind, "not-sustainable");
    else if (!s.aboveZero) assert.match(c.text, new RegExp(`^Additional funding required: .*M${s.firstNegativeMonth}\\.$`));
    else assert.equal(c.kind, "reserve");
  }
  assert.equal(capitalConclusion(short).kind, "below-zero");
  // Above zero but under the reserve reads as its own outcome.
  const reserveOnly = { ...short, network: { ...short.network, funding: { ...base.network.funding, minimumBreaches: 3 } } };
  assert.equal(capitalConclusion(reserveOnly).kind, "reserve");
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
  assert.equal(a.facts[0], `${approxK(short.network.funding.gapToZero)} shortfall`);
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
  assert.deepEqual(assessmentFacts(r), ["$50K shortfall", "First negative cash: M29", "Minimum liquidity assumption: $0"]);
  assert.equal(exhibitHeadlines(r).capital, "Cash flow turns sustainably positive, but the selected funding falls short.");
  // A shortfall to the reserve only, with cash above zero.
  const reserve = withFunding({ firstBreachMonth: null, minimumBreaches: 4, gapToZero: 0, gapToMinimum: 120, firstSustainedPositiveMonth: 31, minimumLiquidity: 500 });
  assert.equal(assessmentFacts(reserve)[0], "$120K shortfall to the minimum liquidity");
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
  assert.equal(good.capital, "Building a business that can fund its own growth.");
  assert.equal(good.firm, "Each Firm-MSO grows more profitable every contract year.");
  assert.equal(good.parent, "Firm-MSO contribution covers the parent's costs and becomes EBITDA.");
  // Owner wording (2026-12-16): the sensitivities strip names what it shows.
  assert.equal(good.risks, "Understanding the assumptions that drive capital requirements.");
  assert.equal(good.investment, "What could the modeled earnings support?");

  const bad = exhibitHeadlines(negative);
  assert.equal(bad.parent, "Firm-MSO contribution does not yet cover central SG&A and launch cost.");
  assert.notEqual(bad.capital, "Building a business that can fund its own growth.");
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

test("exhibit descriptions: one to three sentences, from the exhibits, truthful for growth, losses, shortfalls and empty results", () => {
  const empty = { ...base, maturity: base.maturity.map((y) => ({ ...y, revenue: 0, cost: 0, gross: 0, margin: null })) };
  for (const r of [base, short, negative, small, empty]) {
    for (const audience of ["investor", "staff"] as const) {
      for (const [k, t] of Object.entries(exhibitDescriptions(r, audience))) {
        const n = t.split(/(?<=[.])\s+(?=[A-Z])/).length;
        assert.ok(n >= 1 && n <= 3, `${k}: ${n} sentences: ${t}`);
        assert.doesNotMatch(t, /NaN|undefined|Infinity|null|—/, k);
      }
    }
  }
  const d = exhibitDescriptions(base);
  const y = base.network.annual;
  assert.ok(d.commercial.startsWith(`Operating Firm-MSOs grow from ${y[0].live} at the end of Year 1 to ${y[4].live} at the end of Year 5`));
  assert.ok(d.financial.includes(moneyK(y[4].revenue)) && d.financial.includes(moneyK(y[4].ebitda)));
  assert.match(d.financial, /turns positive in Year \d\./);
  // Owner wording (2026-12-16) while cash stays above zero.
  assert.match(d.capital, /^The modeled operating plan requires \$[\d.]+[KM] in initial capital before a liquidity reserve\. With \$[\d.]+[KM] in selected funding, the business maintains a minimum cash balance of \$[\d.]+[KM] and /);
  assert.match(d.capital, new RegExp(`achieves sustained positive monthly operating cash flow from Month ${base.network.funding.firstSustainedPositiveMonth}\\.$`));
  assert.match(exhibitDescriptions(short).capital, new RegExp(`after first falling below zero in M${short.network.funding.firstBreachMonth}`));
  assert.match(exhibitDescriptions(short).capital, /Keeping cash above zero needs \$/);
  assert.match(exhibitDescriptions(negative).unitEconomics, /Year 1 gross loss of \$/);
  assert.match(exhibitDescriptions(negative).financial, /stays negative in every year/);
  assert.match(exhibitDescriptions(negative).capital, /does not turn sustainably positive within 60 months/);
  assert.match(exhibitDescriptions(small).commercial, /^At the end of Year 5, 1 Firm-MSO is operating/);
  assert.equal(exhibitDescriptions(empty).unitEconomics, "No Year 1 fee is defined for the representative Firm-MSO, so no fee split or gross margin is shown.");
  // Block 07: no figure for investors; staff read Year 5 EBITDA.
  assert.doesNotMatch(exhibitDescriptions(base, "investor").investment, /\d/);
  assert.ok(exhibitDescriptions(base, "staff").investment.includes(moneyK(y[4].ebitda)));
  assert.match(exhibitDescriptions(negative, "staff").investment, /not meaningful/);
});

test("the header sentence names the selected plan (owner, 2026-12-16): In the Plan Case scenario, ...", () => {
  assert.equal(scenarioCaseName("Plan Case"), "the Plan Case scenario");
  assert.equal(scenarioCaseName("Downside Case (conservative)"), "the Downside Case scenario");
  assert.equal(scenarioCaseName("Your scenario"), "your scenario");
  assert.equal(scenarioCaseName(""), "your scenario");
  assert.equal(scenarioCaseName("Plan Case · Fixed seed"), "the Plan Case scenario");
  assert.match(headerSentence(base, scenarioCaseName("Plan Case")), /^In the Plan Case scenario, by Year 5 we add /);
});
