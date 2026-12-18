import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate } from "@/lib/scenario/investor-v5";
import { catalogEntry } from "@/lib/scenario/catalog";
import { syntheticV5, syntheticV5Catalogue, syntheticV5Mix } from "@/lib/scenario/commercial/fixtures";
import { readExhibit } from "@/components/reports/ExhibitView";
import { exhibitById, reportById } from "./registry";
import { scaleOperatingLeverage } from "./exhibits/scale-operating-leverage";
import { scaleLaunchFeasibility } from "./exhibits/scale-launch-feasibility";
import { scaleTopDown } from "./exhibits/scale-top-down";
import { financeFiveYearSummary, financeFiveYearSummaryV2, NOT_MODELED } from "./exhibits/finance-five-year-summary";
import { financeRevenueToCash, financeRevenueToCashV2 } from "./exhibits/finance-revenue-to-cash";
import { capitalMonthlyCash } from "./exhibits/capital-monthly-cash";
import { capitalFundingSummary, capitalFundingSummaryV2 } from "./exhibits/capital-funding-summary";
import { capitalTornado } from "./exhibits/capital-tornado";

const EXHIBITS = [scaleOperatingLeverage, scaleLaunchFeasibility, scaleTopDown, financeFiveYearSummary, financeRevenueToCash, capitalMonthlyCash, capitalFundingSummary, capitalTornado];
const FIXTURES = { syntheticV5, syntheticV5Catalogue, syntheticV5Mix };

/** Resolves a dotted output path on a result; arrays resolve through their first element. */
function resolve(root: unknown, path: string): unknown {
  let v: unknown = root;
  for (const part of path.split(".")) {
    if (Array.isArray(v)) v = v[0];
    if (v === null || typeof v !== "object" || !(part in v)) return undefined;
    v = (v as Record<string, unknown>)[part];
  }
  return v;
}

test("R3 to R5 exhibits are registered, version 1, approved, and listed in their reports", () => {
  for (const e of EXHIBITS) {
    // The investor story (2026-12-16): the funding summary leads with the capital needed (version 2); the tests below read version 1.
    // Engine 05.19: both finance exhibits carry the figures below EBITDA and to free cash flow (version 2); the tests below read version 1.
    const latest = e === capitalFundingSummary ? capitalFundingSummaryV2 : e === financeFiveYearSummary ? financeFiveYearSummaryV2 : e === financeRevenueToCash ? financeRevenueToCashV2 : e;
    assert.equal(exhibitById(e.exhibitId), latest, e.exhibitId);
    // Engine 05.04: the launch feasibility names the launch driver (version 2). Model review 2026-12-15: it shows the pipeline
    // (version 3) and the tornado ranks the 60-month funding need (version 2). Earlier versions stay resolvable.
    assert.equal(e.version, e === scaleLaunchFeasibility ? 3 : e === capitalTornado ? 2 : 1);
    if (e === scaleLaunchFeasibility)
      for (const v of [1, 2])
        assert.equal(exhibitById(e.exhibitId, v)?.version, v);
    if (e === capitalTornado)
      assert.equal(exhibitById(e.exhibitId, 1)?.version, 1);
    assert.equal(e.engine, "investor-v5");
    assert.equal(e.status, "approved");
    assert.deepEqual(e.variants, ["card", "exhibit", "interactive", "detailed"]);
    assert.deepEqual(e.audiences, ["investor", "investor-plan", "staff"]);
  }
  // Enterprise Scale v7 (Round 2 working review v04, 2026-12-16): the five sections in order, then the top-down check held for Business Planning.
  assert.deepEqual(reportById("enterprise-scale")?.exhibits, [
    "network.annual-revenue",
    "scale.operating-leverage",
    "revenue.recurring",
    "scale.seasoned-margin",
    "scale.launch-feasibility",
    "scale.top-down",
  ]);
  // Financial Performance v3 (owner brief, 2026-12-16): growth and profitability leads, then the bridge and cash conversion.
  // Revenue against delivery cost moved from Enterprise Scale to Financial Performance section 03 (owner decision 2026-12-16).
  assert.deepEqual(reportById("financial-performance")?.exhibits, ["finance.five-year-summary", "finance.contribution-bridge", "scale.revenue-delivery", "finance.revenue-to-cash"]);
  assert.deepEqual(reportById("capital-requirements")?.exhibits, ["capital.funding-summary", "capital.monthly-cash", "capital.tornado"]);
});

for (const [name, inputs] of Object.entries(FIXTURES)) {
  const r = calculate(inputs);

  test(`${name}: dependencies are real output paths and catalog inputs; series match periods`, () => {
    for (const e of EXHIBITS) {
      for (const o of e.dependsOn.outputs) assert.notEqual(resolve(r, o), undefined, `${e.exhibitId}: output ${o}`);
      for (const p of e.dependsOn.parameters) assert.ok(catalogEntry(p), `${e.exhibitId}: parameter ${p}`);
      for (const s of e.series) assert.equal(s.values(r).length, e.periods.length, `${e.exhibitId}.${s.seriesId}`);
      for (const row of e.table.rows(r)) assert.equal(row.cells.length + 1, readExhibit(e, r).headers.length, `${e.exhibitId}: ${row.label}`);
      assert.ok(e.conclusion(r).length > 0);
      assert.doesNotMatch(e.conclusion(r), /—|partner/i, e.exhibitId);
    }
  });

  test(`${name}: scale exhibits select engine outputs`, () => {
    const e = scaleOperatingLeverage;
    assert.deepEqual(e.metrics.map((m) => m.read(r)), [r.scale.centralShare, r.scale.revenuePerCentralDollar, r.scale.centralPerMso, r.scale.breakEven, r.capacity.share]);
    assert.deepEqual(e.series.map((s) => s.values(r)), [r.network.annual.map((y) => y.revenue), r.network.annual.map((y) => y.gross), r.network.annual.map((y) => y.central)]);
    assert.deepEqual(e.table.rows(r)[3].cells, r.network.annual.map((y) => y.central));

    const f = scaleLaunchFeasibility;
    const lf = r.acquisition.launchFeasibility;
    assert.deepEqual(f.series[0].values(r), lf.years.map((y) => y.planned));
    assert.deepEqual(f.series[1].values(r), lf.years.map((y) => y.qualifiedNeeded));
    assert.deepEqual(f.table.rows(r)[2].cells, lf.years.map((y) => (y.shortfall ? "Shortfall" : "None")));
    assert.equal(f.metrics[0].read(r), r.acquisition.signed);
    assert.equal(f.metrics[3].read(r), lf.beyondHorizon);
  });

  test(`${name}: finance exhibits select engine outputs`, () => {
    const a = r.network.annual;
    const e = financeFiveYearSummary;
    assert.equal(e.metrics[0].read(r), a[4].ebitda);
    assert.equal(e.metrics[3].read(r), a[4].operatingCashFlow);
    const rows = e.table.rows(r);
    assert.deepEqual(rows.slice(0, 6).map((x) => x.cells), [a.map((y) => y.revenue), a.map((y) => y.gross), a.map((y) => y.central), a.map((y) => y.launchExpense), a.map((y) => y.ebitda), a.map((y) => y.operatingCashFlow)]);
    assert.equal(rows[4].label, "Operating EBITDA, before capex and tax");

    const c = financeRevenueToCash;
    assert.deepEqual(c.series.map((s) => s.values(r)), [a.map((y) => y.revenue), a.map((y) => y.billed), a.map((y) => y.collected)]);
    assert.equal(c.metrics[2].read(r), a[4].receivables);
  });

  test(`${name}: capital exhibits select engine outputs`, () => {
    const f = r.network.funding;
    const m = capitalMonthlyCash;
    assert.equal(m.periods.length, 60);
    assert.equal(m.periods[0], "M1");
    assert.equal(m.periods[59], "M60");
    assert.deepEqual(m.series[0].values(r), r.network.rows.map((x) => x.cash));
    assert.equal(m.metrics[0].read(r), f.troughCash);
    assert.equal(m.metrics[3].read(r), r.network.rows[59].cash);

    const s = capitalFundingSummary;
    assert.deepEqual(s.series[0].values(r), [f.peak24, f.peak60, f.autoRaise24, f.autoRaise60, f.troughCash]);
    assert.deepEqual(s.metrics.map((x) => x.read(r)), [f.autoRaise24, f.autoRaise60, f.mode === "fixedSeed" ? f.seedAmount : null, f.troughCash, f.gapToZero, f.firstSustainedPositiveMonth]);
    const sustained = s.table.rows(r).find((x) => x.label === "First month operating cash flow stays positive");
    assert.deepEqual(sustained?.cells, [f.firstSustainedPositiveMonth === null ? "Not within 60 months" : `Month ${f.firstSustainedPositiveMonth}`]);

    const t = capitalTornado;
    assert.deepEqual(t.series[0].values(r), [...r.tornado.ranked.map((x) => x.needDelta), r.tornado.combined.needDelta]);
    const rows = t.table.rows(r);
    assert.equal(rows.length, r.tornado.ranked.length + 1);
    assert.equal(rows[0].label, `1. ${r.tornado.ranked[0].label}`);
    assert.equal(rows[rows.length - 1].label, r.tornado.combined.label);
    assert.equal(t.metrics[1].read(r), r.tornado.combined.needDelta);
    assert.match(t.conclusion(r), new RegExp(r.tornado.ranked[0].label.replace(/[+$]/g, "\\$&")));
  });
}

test("finance.five-year-summary shows capex, tax and payables as Not modeled text, not zeros", () => {
  const r = calculate(syntheticV5);
  const rows = financeFiveYearSummary.table.rows(r);
  for (const label of ["Capital expenditure", "Income tax", "Payables"]) {
    const row = rows.find((x) => x.label === label);
    assert.ok(row, label);
    assert.equal(row.unit, "text");
    assert.deepEqual(row.cells, Array(5).fill(NOT_MODELED));
  }
  const rendered = readExhibit(financeFiveYearSummary, r).rows.find((x) => x.label === "Income tax");
  assert.deepEqual(rendered?.cells, Array(5).fill("Not modeled"));
});

test("a scenario with too little funding shows negative cash and names the shortfall", () => {
  const r = calculate({ ...syntheticV5, fundingMode: 0, seedAmount: 1000, seedMonth: 1 });
  const f = r.network.funding;
  assert.ok(f.troughCash < 0 && f.firstBreachMonth !== null, "fixture must go below zero");
  const cash = capitalMonthlyCash.series[0].values(r);
  assert.ok(cash.some((v) => v !== null && v < 0));
  assert.equal(Math.min(...(cash as number[])), f.troughCash);
  assert.match(capitalMonthlyCash.conclusion(r), new RegExp(`Shortfall: cash goes below zero in month ${f.firstBreachMonth}`));
  assert.match(capitalMonthlyCash.conclusion(r), /-\$/);
  assert.match(capitalFundingSummary.conclusion(r), /Shortfall/);
  assert.match(capitalFundingSummary.conclusion(r), /further/i);
  const first = capitalFundingSummary.table.rows(r).find((x) => x.label === "First month below zero");
  assert.deepEqual(first?.cells, [`Month ${f.firstBreachMonth}`]);
  // The rendered table keeps the sign.
  const trough = readExhibit(capitalFundingSummary, r).rows.find((x) => x.label === "Lowest cash balance");
  assert.match(trough?.cells[0] ?? "", /^-\$/);
});

test("conclusions state unfavorable results plainly on modified results", () => {
  const base = calculate(syntheticV5);

  // Funding: a reserve breach without going below zero.
  const reserve = { ...base, network: { ...base.network, funding: { ...base.network.funding, firstBreachMonth: null, minimumBreaches: 3, gapToMinimum: 250 } } };
  assert.match(capitalFundingSummary.conclusion(reserve), /^Reserve breach/);
  const never = { ...base, network: { ...base.network, funding: { ...base.network.funding, firstSustainedPositiveMonth: null } } };
  assert.match(capitalFundingSummary.conclusion(never), /does not stay positive within 60 months/);
  assert.deepEqual(capitalFundingSummary.table.rows(never).at(-1)?.cells, ["Not within 60 months"]);

  // Five-year summary: EBITDA still negative in Year 5.
  const loss = { ...base, network: { ...base.network, annual: base.network.annual.map((y) => ({ ...y, ebitda: -100, operatingCashFlow: -100 })) } };
  assert.match(financeFiveYearSummary.conclusion(loss), /still negative in Year 5/);
  assert.match(financeFiveYearSummary.conclusion(base), /turns positive in Year \d|positive from Year 1/);

  // Revenue to cash: collections trail revenue.
  const slow = { ...base, network: { ...base.network, annual: base.network.annual.map((y) => ({ ...y, collected: y.revenue - 10 })) } };
  assert.match(financeRevenueToCash.conclusion(slow), /^Collections trail revenue earned/);

  // Launch feasibility: names every shortfall year; a clean funnel says so.
  const lf = base.acquisition.launchFeasibility;
  const short = { ...base, acquisition: { ...base.acquisition, launchFeasibility: { ...lf, years: lf.years.map((y) => ({ ...y, shortfall: y.year === 2 || y.year === 4 })) } } };
  assert.match(scaleLaunchFeasibility.conclusion(short), /^Shortfall: .*Year 2 and Year 4/);
  const clean = { ...base, acquisition: { ...base.acquisition, launchFeasibility: { ...lf, years: lf.years.map((y) => ({ ...y, shortfall: false })), anyShortfall: false } } };
  assert.match(scaleLaunchFeasibility.conclusion(clean), /cover the planned launches in every year/);
  if (lf.anyShortfall) assert.match(scaleLaunchFeasibility.conclusion(base), /^Shortfall/);

  // Operating leverage: gross profit does not cover the central budget.
  const thin = { ...base, scale: { ...base.scale, afterCentral: -500 } };
  assert.match(scaleOperatingLeverage.conclusion(thin), /does not cover the central budget/);
  const none = { ...base, scale: { ...base.scale, breakEven: null } };
  assert.match(scaleOperatingLeverage.conclusion(none), /no network size covers/);

  // Tornado: the combined downside below zero is named.
  const combined = { ...base.tornado.combined, firstBreachMonth: 30, troughCash: -1200 };
  assert.match(capitalTornado.conclusion({ ...base, tornado: { ...base.tornado, combined } }), /goes below zero in month 30/);
});
