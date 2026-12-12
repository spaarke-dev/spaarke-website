import { test } from "node:test";
import assert from "node:assert/strict";
import { network } from "@/lib/scenario/investor";
import { fixture } from "@/lib/scenario/test-fixture";
import { margins, rollUp } from "./rollup";
import { seedFromSet } from "./seed";
import { buildStatements, calculateStatements, runSchedules } from "./statements";
import { planFixture } from "./test-fixture";
import { ACCOUNTS, CHECK_TOLERANCE_K, HORIZON_MONTHS, type FundingEvent, type PlanInputs, type PlanScenario } from "./types";
import { validatePlanInputs } from "./validate";

const close = (x: number, y: number, eps = 1e-9) => assert.ok(Math.abs(x - y) <= eps * Math.max(1, Math.abs(y)), `${x} vs ${y}`);
const plan = (mutate?: (p: PlanInputs) => void) => {
  const p = structuredClone(planFixture);
  mutate?.(p);
  return p;
};
const failed = (r: ReturnType<typeof calculateStatements>) => r.checks.filter((c) => c.status === "fail").map((c) => `${c.id} ${c.maxDiff} [${c.failingMonths.slice(0, 5).join(",")}]`);

test("the fixture's statements pass every check", () => {
  const r = calculateStatements(plan());
  assert.deepStrictEqual(failed(r), []);
  assert.deepStrictEqual(
    r.checks.map((c) => c.id).sort(),
    ["bs-balance", "cash-rollforward", "cfo-direct-indirect", "contract-balances", "ebitda-legacy", "no-subtotal-postings", "opening-balance", "schedule-rollforward"],
  );
  assert.equal(r.checks.find((c) => c.id === "opening-balance")!.status, "skip");
});

test("P&L subtotals follow the accounts above them", () => {
  const m = calculateStatements(plan()).statements.months[20].values;
  close(m["pl.gross"], m["pl.revenue.external"] - m["pl.delivery.personnel"] - m["pl.delivery.technology"] - m["pl.delivery.other"]);
  const central = m["pl.central.aggregate"] + m["pl.central.payroll"] + m["pl.central.burden"] + m["pl.central.nonpayroll"] + m["pl.central.growth"] + m["pl.central.adjustment"];
  close(m["pl.ebitda"], m["pl.gross"] - central - m["pl.launch"]);
  close(m["pl.netIncome"], m["pl.ebitda"] - m["pl.da"] - m["pl.interest"] - m["pl.issuance"] - m["pl.tax"]);
});

test("a plan seeded from a set: EBITDA and pre-financing cash equal the legacy figures", () => {
  const p = seedFromSet({ inputs: fixture }).inputs;
  const r = calculateStatements(p);
  assert.deepStrictEqual(failed(r), []);
  const n = network(fixture);
  r.statements.months.forEach((m, i) => {
    close(m.values["pl.ebitda"], n.rows[i].operating, 1e-9);
    // Operating plus investing cash is the legacy cash flow; financing is the explicit raise.
    close(m.values["cf.operating"] + m.values["cf.investing"], n.rows[i].cashFlow, 1e-9);
  });
  close(r.statements.months[0].values["cf.equity"], n.raise);
  close(r.accounts["bs.cash"][59], n.raise + n.rows[59].cumulative, 1e-9);
});

test("negative cash is a reported shortfall, not an overdraft", () => {
  const r = calculateStatements(plan((p) => (p.financing.events = [])));
  assert.ok(r.accounts["bs.cash"].some((v) => v < 0));
  const w = r.warnings.find((x) => x.code === "funding.shortfall")!;
  assert.ok(w.months!.length > 0);
  assert.deepStrictEqual(failed(r), []);
  assert.ok(ACCOUNTS.every((a) => !/overdraft|plug|suspense|balancing/i.test(`${a.id} ${a.label}`)));
});

test("gross versus net revenue is disclosed as an open policy", () => {
  assert.ok(calculateStatements(plan()).warnings.some((w) => w.code === "policy.revenue-basis"));
  assert.ok(calculateStatements(plan((p) => (p.policies.revenueBasis = "net"))).warnings.some((w) => w.code === "policy.revenue-net"));
  assert.ok(!calculateStatements(plan((p) => (p.policies.revenueBasis = "gross"))).warnings.some((w) => w.code.startsWith("policy.revenue")));
});

test("roll-ups sum flows, take closing balances and recompute ratios", () => {
  const r = calculateStatements(plan());
  const { months, quarters, years } = r.statements;
  assert.equal(quarters.length, 20);
  assert.equal(years.length, 5);
  const y2 = years[1];
  close(y2.values["pl.revenue.external"], months.slice(12, 24).reduce((s, m) => s + m.values["pl.revenue.external"], 0));
  assert.equal(y2.values["bs.cash"], months[23].values["bs.cash"]);
  assert.equal(quarters[3].values["bs.ar"], months[11].values["bs.ar"]);
  assert.equal(y2.firstMonth, 13);
  const g = margins(y2).gross!;
  close(g, (y2.values["pl.gross"] / y2.values["pl.revenue.external"]) * 100);
  assert.equal(margins(rollUp(months.map((m) => ({ ...m, values: { ...m.values, "pl.revenue.external": 0 } })), "year")[0]).gross, null);
});

test("a line posted to a subtotal is reported, not used", () => {
  const p = plan();
  const run = runSchedules(p);
  run.results.capex!.lines.push({ id: "rogue", label: "Rogue", account: "pl.ebitda", values: Array(HORIZON_MONTHS).fill(1), source: { kind: "input", path: "x" } });
  const st = buildStatements(p, run.results);
  close(st.accounts["pl.ebitda"][0], calculateStatements(p).accounts["pl.ebitda"][0]);
});

// ---------------------------------------------------------------------------
// Property test: 1,000 variations of the fixture.
// ---------------------------------------------------------------------------

function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function variation(seed: number): { inputs: PlanInputs; scenario?: PlanScenario } {
  const r = rng(seed);
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  const pick = <T,>(xs: readonly T[]) => xs[int(0, xs.length - 1)];
  const p = plan();
  const d = p.operating.drivers;
  d.collectionLag = int(0, 3);
  d.otherWorkingCapital = pick([0, 0, 15, 40]);
  d.activationRamp = int(1, 6);
  d.deliveryFloor = pick([0, 50, 75]);
  d.capacityMode = int(0, 1);
  p.workingCapital.payableLag = { delivery: int(0, 3), nonpayroll: int(0, 3), launch: int(0, 2) };
  for (const e of p.centralBudget.expenses) e.paymentLag = int(0, 2);
  p.centralBudget.mode = pick(["detailed", "legacy-aggregate", "stepped-capacity"] as const);
  p.centralBudget.burdenPct = int(0, 35);
  p.centralBudget.referenceAdjustment = [r() - 0.5, 0, 0, 0, 0];
  if (r() < 0.5) {
    const months = Array.from({ length: int(1, 30) }, () => int(1, 72)).sort((x, y) => x - y);
    p.operating.launches = { mode: "monthly", months };
    if (r() < 0.5) p.operating.cohortOverrides = [{ cohort: 1, stopMonth: months[0] + int(1, 40), fee: int(500, 3000) }];
  }
  if (r() < 0.3) {
    const months = Array(HORIZON_MONTHS).fill(0);
    months[int(24, 59)] = int(0, 20);
    p.workingCapital.otherWCRelease = { mode: "schedule", months };
  }
  p.tax = { enabled: r() < 0.6, reviewed: r() < 0.5, ratePct: int(0, 40), lossCarryforward: r() < 0.7, paymentMonths: [int(1, 12), int(1, 12)].filter((x, i, a) => a.indexOf(x) === i).sort((x, y) => x - y) };
  p.capex = {
    policyApproved: r() < 0.6,
    events: Array.from({ length: int(0, 3) }, (_, i) => {
      const month = int(1, 60);
      return { id: `c${i}`, label: `Capex ${i}`, month, amount: int(1, 300), inServiceMonth: month + int(0, 6), lifeMonths: int(1, 60) };
    }),
  };
  const events: FundingEvent[] = [];
  events.push({ id: "eq", label: "Equity", month: int(1, 12), instrument: "equity", proceeds: int(0, 8000), issuanceCosts: int(0, 50), status: "proposed", included: r() < 0.85 });
  for (let i = 0; i < int(0, 2); i++) {
    const month = int(1, 50);
    const proceeds = int(10, 2000);
    const reps = Array.from({ length: int(0, 3) }, () => ({ month: int(month + 1, 70), amount: int(0, Math.floor(proceeds / 2)) }));
    events.push({ id: `d${i}`, label: `Debt ${i}`, month, instrument: "debt", proceeds, issuanceCosts: int(0, 10), status: "committed", included: r() < 0.8, ratePct: int(0, 15), repayments: reps, interestLag: int(0, 3) });
  }
  p.financing = { events, distributions: r() < 0.3 ? [{ month: int(1, 60), amount: int(1, 100) }] : [] };
  p.policies.issuanceCosts = pick(["reduce-paid-in", "expense"] as const);
  if (r() < 0.5) {
    const o = { cash: int(0, 500), ar: int(0, 200), otherWC: int(0, 50), fixedGross: int(0, 300), accumDep: 0, otherAssets: int(0, 40), ap: int(0, 150), taxPayable: int(0, 30), interestPayable: int(0, 10), debt: int(0, 200), otherLiabilities: int(0, 20), paidIn: int(0, 500), retained: 0 };
    o.accumDep = int(0, o.fixedGross);
    o.retained = o.cash + o.ar + o.otherWC + o.fixedGross - o.accumDep + o.otherAssets - (o.ap + o.taxPayable + o.interestPayable + o.debt + o.otherLiabilities + o.paidIn);
    p.openingBalances = o;
  }
  const scenario: PlanScenario | undefined = r() < 0.3 ? { id: "s", label: "S", kind: "custom", drivers: { launchDelay: int(0, 6) } } : undefined;
  return { inputs: p, scenario };
}

test("1,000 variations: every month balances, cash rolls forward, and direct CFO equals indirect", () => {
  let checked = 0;
  const failures: string[] = [];
  const seen = { tax: 0, debt: 0, capex: 0, opening: 0, legacy: 0, shortfall: 0, expensed: 0, lags: 0 };
  for (let seed = 1; checked < 1000 && seed < 5000; seed++) {
    const v = variation(seed);
    let inputs: PlanInputs;
    try {
      inputs = validatePlanInputs(v.inputs);
    } catch {
      continue; // an invalid variation is the validator's to refuse
    }
    checked++;
    const r = calculateStatements(inputs, v.scenario);
    const bad = r.checks.filter((c) => c.status === "fail" && c.id !== "ebitda-legacy");
    if (bad.length) failures.push(`seed ${seed}: ${bad.map((c) => `${c.id} ${c.maxDiff}`).join("; ")}`);
    // EBITDA always reconciles to the legacy contribution when the operating inputs are the legacy ones.
    const e = r.checks.find((c) => c.id === "ebitda-legacy")!;
    if (e.status === "fail") failures.push(`seed ${seed}: ebitda-legacy ${e.maxDiff}`);
    for (const m of r.statements.months) for (const val of Object.values(m.values)) if (!Number.isFinite(val)) failures.push(`seed ${seed}: non-finite`);
    const any = (id: keyof typeof r.accounts) => r.accounts[id].some((x) => x !== 0);
    seen.tax += any("pl.tax") ? 1 : 0;
    seen.debt += any("bs.debt") && any("pl.interest") ? 1 : 0;
    seen.capex += any("pl.da") ? 1 : 0;
    seen.opening += inputs.openingBalances ? 1 : 0;
    seen.legacy += e.status === "pass" ? 1 : 0;
    seen.shortfall += r.warnings.some((w) => w.code === "funding.shortfall") ? 1 : 0;
    seen.expensed += any("pl.issuance") ? 1 : 0;
    seen.lags += any("bs.ap") ? 1 : 0;
  }
  // The variations reach every feature the checks are meant to cover.
  for (const [k, n] of Object.entries(seen)) assert.ok(n >= 50, `${k}: only ${n} variations`);
  assert.equal(checked, 1000);
  assert.deepStrictEqual(failures.slice(0, 10), []);
  assert.ok(CHECK_TOLERANCE_K === 0.00001);
});
