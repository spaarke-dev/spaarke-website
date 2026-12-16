/**
 * Engine 05.19: capital expenditure and depreciation, income tax with losses
 * carried forward, days payable outstanding, bad debt and the onboarding
 * limit. Synthetic figures only: none of these are Spaarke's set values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { convertedFromV4Fixture, syntheticV5, syntheticV5Catalogue } from "./commercial/fixtures";
import type { InvestorV5Inputs } from "./commercial/types";
import { V5_0519_DEFAULTS, V5_0519_KEYS } from "./commercial/types";
import { calculate, limitOnboardings, network, upgradeTo0519, validate } from "./investor-v5";
import { CATALOG, catalogEntry } from "./catalog";
import { allInvestorFieldsV5 } from "@/components/scenario/investor/views-v5";
import { ENGINE_0519_ANNUAL_FIELDS, ENGINE_0519_ROW_FIELDS, withoutSummaryOutputs } from "./summary-outputs.test-helper";
import { ENGINE_RELEASES } from "./versions";

const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
const sum = (x: readonly number[]) => x.reduce((t, v) => t + v, 0);
const close = (a: number, b: number, msg?: string) => assert.ok(Math.abs(a - b) < 1e-6, `${msg ?? ""} ${a} vs ${b}`);
const A = syntheticV5;
const run = (patch: Partial<InvestorV5Inputs>) => calculate({ ...A, ...patch });

test("05.19 upgrade: a record without the new inputs gets 0 for each, and the defaults reproduce 05.18", () => {
  assert.equal(ENGINE_RELEASES["investor-v5"], "05.21");
  const old = Object.fromEntries(Object.entries(A).filter(([k]) => !(V5_0519_KEYS as readonly string[]).includes(k)));
  const up = upgradeTo0519(old) as InvestorV5Inputs;
  for (const k of V5_0519_KEYS) assert.equal(up[k], V5_0519_DEFAULTS[k], k);
  assert.equal(digest(calculate(old as InvestorV5Inputs)), digest(calculate(A)));
  for (const f of [syntheticV5, syntheticV5Catalogue, convertedFromV4Fixture]) {
    const r = calculate(f);
    for (const m of r.network.rows) {
      assert.equal(m.ebit, m.ebitda);
      assert.equal(m.ebita, m.ebitda);
      assert.equal(m.netIncome, m.ebitda);
      assert.equal(m.freeCashFlow, m.operatingCashFlow);
      for (const k of ["badDebt", "depreciation", "tax", "capex", "taxPaid", "payables"] as const) assert.equal(m[k], 0, k);
    }
    assert.deepEqual(r.network.financials.entered, { capex: false, tax: false, payables: false, badDebt: false, onboardingLimit: false });
    assert.equal(r.network.financials.onboarding.binding, false);
    // The fields 05.19 added are the only difference the helper removes: what is left is the 05.18 output.
    const stripped = withoutSummaryOutputs(r as unknown as Record<string, unknown>).network as { rows: object[]; annual: object[]; financials?: unknown };
    assert.equal(stripped.financials, undefined);
    for (const row of stripped.rows) for (const k of ENGINE_0519_ROW_FIELDS) assert.ok(!(k in row), k);
    for (const y of stripped.annual) for (const k of ENGINE_0519_ANNUAL_FIELDS) assert.ok(!(k in y), k);
  }
});

test("capex lowers cash and free cash flow and raises the funding need; depreciation is below EBITDA, never cash", () => {
  const base = run({});
  const c = run({ capex1: 600, capex3: 1200, depreciationLife: 3 });
  const b = base.network;
  const n = c.network;
  // Spent evenly over its year.
  close(n.rows[0].capex, 50);
  close(sum(n.annual.map((y) => y.capex)), 1800);
  // EBITDA and operating cash flow do not move; free cash flow and cash fall by the capex.
  assert.deepEqual(n.rows.map((r) => r.ebitda), b.rows.map((r) => r.ebitda));
  assert.deepEqual(n.rows.map((r) => r.operatingCashFlow), b.rows.map((r) => r.operatingCashFlow));
  n.annual.forEach((y, i) => close(y.freeCashFlow, b.annual[i].freeCashFlow - y.capex));
  close(n.rows[59].cash, b.rows[59].cash - 1800);
  assert.ok(n.funding.troughCash < b.funding.troughCash);
  assert.ok(n.funding.peak60 > b.funding.peak60);
  assert.ok((n.funding.fundingToSustainability ?? 0) >= (b.funding.fundingToSustainability ?? 0));
  assert.ok(run({ capex1: 600, depreciationLife: 3, fundingMode: 1 }).network.funding.autoRaise24 > run({ fundingMode: 1 }).network.funding.autoRaise24);
  // Straight line from the month spent: Year 1's capex is fully depreciated after 36 months; EBIT is EBITDA less depreciation.
  close(n.rows[0].depreciation, 50 / 36);
  const y1 = run({ capex1: 600, depreciationLife: 3 }).network;
  close(sum(y1.rows.map((r) => r.depreciation)), 600);
  for (const r of n.rows) close(r.ebit, r.ebitda - r.depreciation);
  assert.ok(n.annual[4].depreciation > 0 && n.annual[4].ebit < b.annual[4].ebit);
  // The investor metrics' free cash flow is the network's, after capex.
  close(c.metrics.years[0].freeCashFlow, n.annual[0].freeCashFlow);
});

test("capex needs a depreciation life; the new inputs are bounded", () => {
  assert.throws(() => run({ capex2: 100 }), /depreciation life/);
  assert.throws(() => run({ depreciationLife: 31 }), /depreciation life/);
  assert.throws(() => run({ taxRate: 100 }), /tax rate/);
  assert.throws(() => run({ payablesDays: 400 }), /payable/);
  assert.throws(() => run({ badDebtRate: 100 }), /Bad debt/);
  assert.throws(() => run({ depreciationLife: 2.5 }), /whole number/);
  assert.throws(() => run({ taxRate: -1 }), /Invalid input: taxRate/);
  assert.doesNotThrow(() => validate({ ...A, capex2: 100, depreciationLife: 5 }));
});

test("tax is paid only once the losses carried forward are used, in each year's last month", () => {
  const base = run({}).network;
  const t = run({ taxRate: 25 }).network;
  // Pre-tax income does not move.
  assert.deepEqual(t.annual.map((y) => y.ebit), base.annual.map((y) => y.ebit));
  let losses = 0;
  t.annual.forEach((y, i) => {
    const ebt = y.ebit;
    const used = ebt > 0 ? Math.min(losses, ebt) : 0;
    const expected = ebt > 0 ? (ebt - used) * 0.25 : 0;
    losses = ebt > 0 ? losses - used : losses - ebt;
    close(y.tax, expected, `Year ${i + 1}`);
    close(y.lossCarryforward, losses, `Year ${i + 1} carryforward`);
    close(y.netIncome, y.ebit - y.tax);
    close(y.taxPaid, y.tax);
  });
  // The synthetic plan loses money first: no tax until the losses are used, then tax.
  assert.ok(t.annual[0].ebit < 0 && t.annual[0].tax === 0);
  const firstProfit = t.annual.findIndex((y) => y.ebit > 0);
  assert.ok(firstProfit > 0 && t.annual[firstProfit].tax < t.annual[firstProfit].ebit * 0.25, "the first profitable year uses the losses");
  assert.ok(t.annual[4].tax > 0);
  for (const r of t.rows) if (r.month % 12 !== 0) assert.equal(r.tax, 0);
  close(t.rows[59].cash, base.rows[59].cash - sum(t.annual.map((y) => y.tax)));
});

test("days payable outstanding move cash timing only", () => {
  const base = run({}).network;
  const p = run({ payablesDays: 45 }).network;
  assert.deepEqual(p.rows.map((r) => [r.revenue, r.ebitda, r.collected]), base.rows.map((r) => [r.revenue, r.ebitda, r.collected]));
  assert.ok(p.rows.every((r) => r.payables >= -1e-9));
  assert.ok(p.annual[4].payables > 0);
  // Costs paid plus what is still payable equal the costs incurred, so cash differs only by the payables at month end.
  p.rows.forEach((r, i) => close(r.cash, base.rows[i].cash + r.payables, `month ${r.month}`));
  assert.ok(p.funding.troughCash >= base.funding.troughCash);
  // Days convert at 365/12 a month, split between the two months around the lag: 30 days pays about 1/73 of a month's costs at once.
  const month = run({ payablesDays: 30 }).network;
  const incurred = (r: (typeof base.rows)[number]) => r.delivery + r.central + r.launchExpense;
  close(month.rows[0].costsPaid, incurred(base.rows[0]) * (1 - 30 / (365 / 12)));
  close(month.rows[1].costsPaid, incurred(base.rows[1]) * (1 - 30 / (365 / 12)) + incurred(base.rows[0]) * (30 / (365 / 12)));
});

test("bad debt lowers EBITDA and the cash collected, not revenue", () => {
  const base = run({}).network;
  const d = run({ badDebtRate: 2 }).network;
  assert.deepEqual(d.rows.map((r) => r.revenue), base.rows.map((r) => r.revenue));
  d.rows.forEach((r, i) => {
    close(r.badDebt, base.rows[i].billed * 0.02);
    close(r.ebitda, base.rows[i].ebitda - r.badDebt);
    close(r.collected, base.rows[i].collected * 0.98);
  });
  assert.ok(d.annual[4].ebitda < base.annual[4].ebitda);
  assert.ok(d.rows[59].cash < base.rows[59].cash);
});

test("limitOnboardings: at most the limit a year, the rest carried to the next year's start, order kept", () => {
  assert.deepEqual(limitOnboardings([3, 5, 7, 9], 0), [3, 5, 7, 9]);
  assert.deepEqual(limitOnboardings([3, 5, 7, 14, 15], 2), [3, 5, 13, 14, 25]);
  const months = [1, 1, 1, 2, 30, 40, 50, 55, 58, 59, 60];
  const out = limitOnboardings(months, 2);
  for (let y = 0; y < 5; y++) assert.ok(out.filter((m) => m > 12 * y && m <= 12 * y + 12).length <= 2);
  for (let i = 1; i < out.length; i++) assert.ok(out[i] >= out[i - 1], "go-live order kept");
  out.forEach((m, i) => assert.ok(m >= months[i], "never earlier"));
  assert.ok(out.some((m) => m > 60), "past month 60 is outside the horizon");
});

test("the onboarding limit delays operating members and carries the excess forward", () => {
  const base = run({});
  const l = run({ onboardingLimit: 2 });
  const o = l.network.financials.onboarding;
  assert.equal(o.binding, true);
  assert.deepEqual(o.plannedByYear, base.network.annual.map((y) => y.launches));
  assert.ok(o.startedByYear.every((n) => n <= 2));
  assert.deepEqual(l.network.annual.map((y) => y.launches), o.startedByYear);
  o.carriedByYear.forEach((c, y) => assert.equal(c, sum(o.plannedByYear.slice(0, y + 1)) - sum(o.startedByYear.slice(0, y + 1))));
  assert.equal(o.carriedByYear[4], o.beyondHorizon);
  assert.ok(l.network.annual[4].live < base.network.annual[4].live);
  assert.ok(l.network.annual[4].revenue < base.network.annual[4].revenue);
  // A limit no year reaches changes nothing.
  const loose = run({ onboardingLimit: 1000 });
  assert.deepEqual(loose.network.rows, base.network.rows);
  assert.equal(loose.network.financials.onboarding.binding, false);
  // Under signings by size the go-live months are limited the same way.
  const tiers: InvestorV5Inputs = { ...A, launchDriver: 3, signMedium1: 3, signMedium2: 5, signMedium3: 5, signMedium4: 5, signMedium5: 5, onboardingLimit: 3 };
  const t = network(tiers);
  assert.ok(t.financials.onboarding.startedByYear.every((n) => n <= 3));
  assert.ok(t.financials.onboarding.binding);
});

test("Rule of 40 and the free cash flow margin, from the annual figures", () => {
  const n = run({ capex2: 300, depreciationLife: 4, taxRate: 21 }).network;
  assert.equal(n.annual[0].ruleOf40, null);
  for (const [i, y] of n.annual.entries()) {
    close(y.fcfMargin!, (y.freeCashFlow / y.revenue) * 100);
    close(y.ebitdaMargin!, (y.ebitda / y.revenue) * 100);
    if (i === 0) continue;
    const g = ((y.revenue - n.annual[i - 1].revenue) / n.annual[i - 1].revenue) * 100;
    close(y.revenueGrowth!, g);
    close(y.ruleOf40!, g + y.ebitdaMargin!);
    close(y.ruleOf40Fcf!, g + y.fcfMargin!);
  }
});

test("05.19 inputs are in the catalog and the lab's fields", () => {
  for (const k of V5_0519_KEYS) {
    const e = catalogEntry(k);
    assert.ok(e, k);
    assert.ok(!/\u2014|\boffer|partner/i.test(e.name + e.definition), k);
    assert.ok(allInvestorFieldsV5.some((f) => f.key === k), `${k} has a lab field`);
  }
  assert.equal(catalogEntry("taxRate")!.unit, "%");
  assert.equal(catalogEntry("payablesDays")!.unit, "days");
  assert.equal(catalogEntry("depreciationLife")!.type, "years");
  assert.equal(CATALOG.filter((e) => (V5_0519_KEYS as readonly string[]).includes(e.id)).length, V5_0519_KEYS.length);
});
