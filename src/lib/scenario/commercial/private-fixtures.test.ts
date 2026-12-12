/**
 * Private acceptance fixtures for commercial model v2 (task 071).
 *
 * Skipped unless COMMERCIAL_V2_PACKAGE names the private BP-02 folder, which
 * holds fixtures/script-cases.json (the sensitivity script's cases, run through
 * the script itself) and fixtures/contract-fixtures.json (the calculation
 * contract's section 7 fixtures). Nothing from that folder is in git, and a
 * failure names the case and measure, never a value.
 *
 * Now: the two legacy script cases and contract fixture 1 run against
 * investor-v4. Later tasks fill in the rest; until their module exists each
 * is reported as a todo naming the task.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import * as investor from "../investor";
import type { InvestorInputs } from "../investor";
import { fixture as v4Fixture } from "../test-fixture";
import { assuranceBlockers, assuranceMonth, assuranceSchedule, type ServiceAssurance } from "./assurance";
import { billingSchedule } from "./billing";
import { allocate, available, cashSavings, claimableSavings, humanEquivalent, ledgerHours, modeledCost } from "./productivity";
import { costProvider } from "./costs";
import { feeBridge, feeProvider, overageMonthly } from "./fees";
import { providerKernel } from "./kernel";
import { syntheticV5 } from "./fixtures";
import { toTermsFromInvestor } from "./terms";
import type { FundingSummary, InvestorV5Inputs, NetworkMonthV5 } from "./types";

const root = process.env.COMMERCIAL_V2_PACKAGE?.trim();
const casesFile = root ? join(root, "fixtures", "script-cases.json") : "";
const contractFile = root ? join(root, "fixtures", "contract-fixtures.json") : "";
const skip = !root ? "COMMERCIAL_V2_PACKAGE is not set" : !existsSync(casesFile) || !existsSync(contractFile) ? "private fixtures not found" : false;

type Args = {
  price: number;
  decline: number;
  lag: number;
  ramp: number;
  floor: number;
  extra: number;
  delay: number;
  costdecl: number;
  readiness_months: number;
  retirement_months: number;
  resource_floor: number;
  assurance_extra: number;
};
type Row = { m: number; rev: number; cost: number; op: number; cf: number; cash: number; cum: number; live: number };
type Case = { name: string; args: Args; funding: number; cash24: number; min: number; trough: number; sustained: number | null; rows: Row[] };
type Base = {
  comparable: number;
  deliveryCost: number;
  counts: number[];
  direct1: number;
  direct2: number;
  indirectShare: number;
  centralGrowth: number;
  launchExpense: number;
  seedAmount: number;
  seedMonth: number;
  reserve: number;
  openingCash: number;
};
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const load = () => {
  const s = JSON.parse(readFileSync(casesFile, "utf8")) as { base: Base; cases: Case[] };
  const contract = JSON.parse(readFileSync(contractFile, "utf8")) as Any;
  return { ...s, contract };
};

/** Compares without printing either value. */
function close(actual: number | null, expected: number | null, label: string, tol = 1e-7): void {
  if (actual === null || expected === null) {
    assert.ok(actual === expected, label);
    return;
  }
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tol, label);
}

/** First month from which monthly cash flow stays at or above zero through month 60. */
const sustainedFrom = (flows: number[]) => {
  for (let i = 0; i < flows.length; i++) if (flows.slice(i).every((f) => f >= 0)) return i + 1;
  return null;
};

/** A script case as investor-v4 inputs. Only cases with no cost independence beyond a fixed margin map. */
function toV4(base: Base, a: Args): InvestorInputs {
  const fee = base.comparable * (1 + a.price);
  return {
    ...v4Fixture,
    firmRevenue: base.comparable * 10,
    partnerProfit: 0,
    transferable: base.comparable,
    discount: -a.price * 100,
    feeDecline: a.decline * 100,
    initialMargin: (1 - (base.deliveryCost + a.extra) / fee) * 100,
    costDecline: a.costdecl * 100,
    directLaborShare: 0,
    techShare: 0,
    launches1: base.counts[0],
    launches2: base.counts[1],
    launches3: base.counts[2],
    launches4: base.counts[3],
    launches5: base.counts[4],
    launchDelay: a.delay,
    activationRamp: a.ramp,
    deliveryFloor: a.floor * 100,
    collectionLag: a.lag,
    direct1: base.direct1,
    direct2: base.direct2,
    indirectShare: base.indirectShare,
    centralGrowth: base.centralGrowth,
    capacityMode: 0,
    launchExpense: base.launchExpense,
    otherWorkingCapital: 0,
    reserve: base.reserve,
    openingCash: base.openingCash,
  };
}

/** A script case as investor-v5 inputs (relative pricing, no automatic decline). */
function toV5(base: Base, a: Args): InvestorV5Inputs {
  if (a.decline !== 0) throw new Error("v5 has no automatic fee decline; legacy cases run on v4");
  return {
    ...syntheticV5,
    pricingBasis: 0,
    comparableBaseline: base.comparable,
    priceAdjustment: a.price * 100,
    feeEscalation: 0,
    optionFees: 0,
    includedUnits: 0,
    expectedUnits: 0,
    dedicatedLoadedCost: 0,
    dedicatedInCost: 1,
    reimbursables: 0,
    credits: 0,
    costPersonnel: base.deliveryCost + a.extra,
    costTechnology: 0,
    costOther: 0,
    costDecline: a.costdecl * 100,
    resourceFloor: a.resource_floor,
    assuranceCost: a.assurance_extra,
    readinessLag: a.readiness_months,
    retirementLag: a.retirement_months,
    launches1: base.counts[0],
    launches2: base.counts[1],
    launches3: base.counts[2],
    launches4: base.counts[3],
    launches5: base.counts[4],
    launchDelay: a.delay,
    activationRamp: a.ramp,
    deliveryFloor: a.floor * 100,
    collectionLag: a.lag,
    baseBilling: 0,
    direct1: base.direct1,
    direct2: base.direct2,
    indirectShare: base.indirectShare,
    centralGrowth: base.centralGrowth,
    capacityMode: 0,
    launchExpense: base.launchExpense,
    otherWorkingCapital: 0,
    fundingMode: 0,
    seedAmount: base.seedAmount,
    seedMonth: base.seedMonth,
    minimumLiquidity: 0,
    reserve: base.reserve,
    openingCash: base.openingCash,
  };
}

const LEGACY = ["legacy", "legacy phased"];

test("legacy script cases reproduce on investor-v4 within 1e-7 K", { skip }, () => {
  const { base, cases } = load();
  const legacy = cases.filter((c) => LEGACY.includes(c.name));
  assert.equal(legacy.length, 2, "both legacy cases present");
  for (const c of legacy) {
    const n = investor.network(toV4(base, c.args));
    assert.equal(n.rows.length, 60);
    n.rows.forEach((r, i) => {
      const e = c.rows[i];
      const at = `${c.name}, month ${r.month}`;
      assert.equal(r.live, e.live, `${at}: live`);
      close(r.revenue, e.rev, `${at}: revenue`);
      close(r.delivery, e.cost, `${at}: delivery`);
      close(r.operating, e.op, `${at}: operating`);
      close(r.cashFlow, e.cf, `${at}: cash flow`);
      close(r.cumulative, e.cum, `${at}: cumulative`);
      close(base.seedAmount + base.openingCash + r.cumulative, e.cash, `${at}: cash under the fixed seed`);
    });
    close(n.raise60, c.funding, `${c.name}: 60-month requirement with reserve`, 1e-6);
    assert.equal(n.troughMonth, c.trough, `${c.name}: trough month`);
    close(base.seedAmount + n.last24.cumulative, c.cash24, `${c.name}: cash at month 24`);
    assert.equal(sustainedFrom(n.rows.map((r) => r.cashFlow)), c.sustained, `${c.name}: first sustained positive month`);
  }
});

test("contract fixture 1 reproduces on investor-v4", { skip }, () => {
  const { base, cases, contract } = load();
  const f1 = contract.f1 as Any;
  const legacy = investor.network(toV4(base, cases.find((c) => c.name === "legacy")!.args));
  const phased = investor.network(toV4(base, cases.find((c) => c.name === "legacy phased")!.args));
  close(legacy.annual[4].revenue, f1.legacyY5Revenue, "legacy: year 5 revenue", 1e-6);
  close(legacy.raise60, f1.legacyFundingWithReserve, "legacy: funding with reserve", 1e-5);
  assert.equal(legacy.troughMonth, f1.legacyTroughMonth, "legacy: trough month");
  assert.equal(Math.round(phased.raise60 * 100) / 100, f1.phasedFunding, "legacy phased: funding, rounded");
});

const v5Path = join(process.cwd(), "src", "lib", "scenario", "investor-v5.ts");
const v5Todo = existsSync(v5Path) ? false : "investor-v5 engine (task 076)";

test("v5 script cases reproduce on investor-v5 within 1e-7 K", { skip, todo: v5Todo }, async () => {
  const { base, cases } = load();
  const v5 = (await import(pathToFileURL(v5Path).href)) as Any;
  for (const c of cases.filter((x) => !LEGACY.includes(x.name))) {
    const out = v5.calculate(toV5(base, c.args)) as { network: { rows: NetworkMonthV5[]; funding: FundingSummary } };
    const { rows, funding } = out.network;
    rows.forEach((r, i) => {
      const e = c.rows[i];
      const at = `${c.name}, month ${r.month}`;
      assert.equal(r.live, e.live, `${at}: live`);
      close(r.revenue, e.rev, `${at}: revenue`);
      close(r.delivery, e.cost, `${at}: delivery`);
      close(r.ebitda, e.op, `${at}: EBITDA`);
      close(r.operatingCashFlow, e.cf, `${at}: operating cash flow`);
      close(r.cash, e.cash, `${at}: cash`);
    });
    close(funding.autoRaise60, c.funding, `${c.name}: 60-month requirement`, 1e-6);
    close(funding.troughCash, c.min, `${c.name}: trough cash`);
    assert.equal(funding.troughMonth, c.trough, `${c.name}: trough month`);
    close(funding.cash24, c.cash24, `${c.name}: cash at month 24`);
    assert.equal(funding.firstSustainedPositiveMonth, c.sustained, `${c.name}: first sustained positive month`);
  }
});

test("contract fixture 2: fee bridge, VCP, price cases, dedicated capacity and overage (task 072)", { skip }, () => {
  const { contract } = load();
  const f = contract.f2 as Any;
  const q = f.quote;
  const bridge = feeBridge({
    ...toTermsFromInvestor(syntheticV5),
    basis: "catalogue",
    comparableBaseline: f.comparable,
    components: [
      { id: "base", kind: "base", annual: q.base, billing: "sameMonth" },
      { id: "option", kind: "option", annual: q.option, billing: "sameMonth" },
      // The expected overage as a forecast: one unit above capacity a month at the annual amount's rate.
      { id: "overage", kind: "overage", includedUnits: 0, expectedUnits: 1, unitRate: (q.overage * 1000) / 12, billing: "arrears" },
      { id: "dedicated", kind: "dedicated", loadedCost: f.dedicated.loadedCost, markup: f.dedicated.markup, billing: "sameMonth" },
    ],
  });
  close(bridge.dedicated, f.dedicated.fee, "dedicated capacity at loaded cost plus markup");
  close(bridge.total, q.total, "quote total");
  close(bridge.vcp, f.vcp, "VCP");
  close(bridge.vcpPercent, f.vcpPercent, "VCP percent", 1e-6);
  for (const [i, p] of (f.priceCases as Any[]).entries()) {
    const adjustment = (p.fee / f.comparable - 1) * 100;
    const t = toTermsFromInvestor({ ...syntheticV5, pricingBasis: 0, comparableBaseline: f.comparable, priceAdjustment: adjustment });
    close(feeBridge(t).total, p.fee, `price case ${i + 1}: fee`);
  }
  const o = f.overage;
  close(overageMonthly({ includedUnits: o.included, expectedUnits: o.accepted, unitRate: o.rate }), o.dollars / 1000, "overage above included");
  for (const u of o.atOrBelow as number[]) close(overageMonthly({ includedUnits: o.included, expectedUnits: u, unitRate: o.rate }), 0, "no overage at or below included");
});

test("contract fixture 2: gross profit at fixed cost as price changes; dedicated cost added once (task 073)", { skip }, () => {
  const { contract } = load();
  const f = contract.f2 as Any;
  const full = { month: 1, launchMonth: 1, monthsLive: 0, contractYear: 0, activation: 1 };
  const costs: number[] = [];
  for (const [i, p] of (f.priceCases as Any[]).entries()) {
    const adjustment = (p.fee / f.comparable - 1) * 100;
    const t = toTermsFromInvestor({
      ...syntheticV5,
      pricingBasis: 0,
      comparableBaseline: f.comparable,
      priceAdjustment: adjustment,
      costPersonnel: f.cost,
      costTechnology: 0,
      costOther: 0,
      deliveryFloor: 0,
    });
    const cost = costProvider(t)(full).total * 12;
    costs.push(cost);
    close(cost, f.cost, `price case ${i + 1}: cost unchanged`);
    close(feeBridge(t).total - cost, p.gp, `price case ${i + 1}: gross profit`);
  }
  const catalogue = (inCost: number) =>
    costProvider(
      toTermsFromInvestor({
        ...syntheticV5,
        pricingBasis: 1,
        costPersonnel: f.cost,
        costTechnology: 0,
        costOther: 0,
        dedicatedLoadedCost: f.dedicated.loadedCost,
        dedicatedMarkup: f.dedicated.markup,
        dedicatedInCost: inCost,
      }),
    )(full).total * 12;
  close(catalogue(1), f.cost, "dedicated cost already included: not added again");
  close(catalogue(0) - catalogue(1), f.dedicated.loadedCost, "dedicated cost not included: added once");
});

test("contract fixture 6: advance and arrears billing (task 075)", { skip }, () => {
  const { contract } = load();
  const f = contract.f6 as Any;
  const run = (annual: number, billing: "advance" | "arrears", launchMonth: number, stopMonth: number, lag: number, advanceMonths = 1) => {
    const terms = { ...toTermsFromInvestor(syntheticV5), basis: "catalogue" as const, components: [{ id: "fee", kind: "base" as const, annual, billing, advanceMonths }] };
    const rows = providerKernel([{ cohort: 1, launchMonth, stopMonth, activationRamp: 1, collectionLag: lag, fee: feeProvider(terms), cost: () => ({ personnel: 0, technology: 0, other: 0, dedicated: 0, assurance: 0, total: 0 }) }], { detail: true });
    return { rows, bill: billingSchedule(rows, () => ({ components: terms.components, collectionLag: lag })) };
  };
  const a = f.advance;
  const adv = run(a.monthlyEarned * 12, "advance", a.firstEarnMonth, a.firstEarnMonth + a.months - 1, 0, a.months);
  const m1 = adv.bill.months[a.billMonth - 1];
  close(adv.rows[a.billMonth - 1].revenue, 0, "advance: no revenue in the billing month");
  close(m1.billed, a.billed, "advance: billed");
  close(m1.collected, a.billed, "advance: cash received");
  close(m1.contractLiabilities, a.billed, "advance: liability after billing");
  close(adv.rows[a.firstEarnMonth - 1].revenue, a.monthlyEarned, "advance: first month earned");
  close(adv.bill.months[a.firstEarnMonth - 1].contractLiabilities, a.liabilityAfterM2, "advance: liability after the first month earned");
  const r = f.arrears;
  const arr = run(r.earned * 12, "arrears", r.month, r.month, r.collectMonth - r.month);
  close(arr.bill.months[r.month - 1].receivables, r.earned, "arrears: receivable when billed");
  close(arr.bill.months[r.collectMonth - 1].receivables, 0, "arrears: receivable cleared when collected");
  close(arr.bill.months[r.collectMonth - 1].collected, r.earned, "arrears: collected");
  close(arr.rows[r.month - 1].revenue, r.earned, "arrears: revenue unchanged");
});

test("contract fixture 3: VCP and the Capability Dividend are not revenue (task 076)", { skip }, async () => {
  const { contract } = load();
  const f = contract.f2 as Any;
  const v5 = (await import(pathToFileURL(v5Path).href)) as Any;
  const a = { ...syntheticV5, pricingBasis: 0, comparableBaseline: f.comparable, priceAdjustment: f.vcpPercent };
  const out = v5.calculate(a);
  close(out.bridge.vcp, f.vcp, "VCP of the quote case");
  const withDividend = v5.calculate({ ...a, avoidedInvestment: a.avoidedInvestment + f.vcp });
  (out.network.rows as NetworkMonthV5[]).forEach((r, i) => close(withDividend.network.rows[i].revenue, r.revenue, `month ${r.month}: revenue unchanged by the Capability Dividend`));
  close(
    (out.network.rows as NetworkMonthV5[]).reduce((s, r) => s + r.revenue, 0),
    (out.network.rows as NetworkMonthV5[]).reduce((s, r) => s + r.fees.total, 0),
    "revenue is the fees earned, with no VCP added",
  );
  // The parent and local allocation part of this fixture is out of scope (spec).
});

test("contract fixture 4: readiness, retirement, floors, fallback, suspension (task 090)", { skip }, () => {
  const f = load().contract.f4 as { readinessMonth: number; retirementMonth: number; plannedReduction: number; requiredFloor: number; plannedCost: number; floorResult: number; fallback: number; withFallback: number; suspendMonth: number };
  const svc = (over: Partial<ServiceAssurance>): ServiceAssurance => ({
    id: "f4", label: "Fixture 4", plannedCost: 0, plannedReduction: 0, requiredFloor: 0, fallbackCost: 0, fallbackIncluded: false, overlapCost: 0,
    pilotMonth: null, acceptanceMonth: null, scheduledExitMonth: null, suspensions: [], requiredCapacity: 1, providedCapacity: 1, projected: false, ...over,
  });
  // Timing: no reduction before both acceptance and the scheduled exit; a suspension restores the cost.
  const full = f.plannedCost + f.plannedReduction;
  const timing = svc({ plannedCost: full, plannedReduction: f.plannedReduction, acceptanceMonth: f.readinessMonth, scheduledExitMonth: f.retirementMonth, suspensions: [{ from: f.suspendMonth }] });
  for (let m = 1; m < f.retirementMonth; m++) close(assuranceMonth(timing, m).total, full, `month ${m}: no reduction`);
  for (let m = f.retirementMonth; m < f.suspendMonth; m++) close(full - assuranceMonth(timing, m).total, f.plannedReduction, `month ${m}: the planned reduction`);
  close(assuranceMonth(timing, f.suspendMonth).total, full, "suspension restores the required cost");
  assert.ok(!assuranceMonth(svc({ ...timing, providedCapacity: 0 }), f.retirementMonth).retired, "no retirement while coverage is inadequate");
  assert.ok(!assuranceMonth(svc({ ...timing, scheduledExitMonth: null }), f.retirementMonth).retired, "no retirement unless an exit is actually scheduled");
  // Floor and fallback, each once.
  const floor = svc({ plannedCost: f.plannedCost, requiredFloor: f.requiredFloor, fallbackCost: f.fallback });
  close(assuranceMonth(svc({ ...floor, fallbackCost: 0 }), 1).total, f.floorResult, "the floor binds");
  close(assuranceMonth(floor, 1).total, f.withFallback, "separate fallback added once");
  close(assuranceMonth(svc({ ...floor, fallbackIncluded: true }), 1).total, f.floorResult, "fallback already included is not added again");
  // Insufficient throughput blocks approval; delayed readiness costs more than an otherwise identical case.
  assert.equal(assuranceBlockers([svc({ requiredCapacity: 2, providedCapacity: 1 })]).length, 1, "insufficient throughput blocks approval");
  const sum = (s: ServiceAssurance) => assuranceSchedule([s], 24).reduce((a, b) => a + b, 0);
  assert.ok(sum(svc({ ...timing, suspensions: [], acceptanceMonth: f.readinessMonth + 3, scheduledExitMonth: f.retirementMonth + 3 })) > sum(svc({ ...timing, suspensions: [] })), "delayed readiness raises cost");
});

test("contract fixture 5: productivity ledger (task 091)", { skip }, () => {
  const f = load().contract.f5 as { items: number; beforeMinutes: number; afterMinutes: number; hours: number; productiveHours: number; fte: number; baselineCost: number; residualHuman: number; ai: number; allocated: number; reductionPercent: number; released: number; redeployed: number; monetized: number; rejectedRetirement: number };
  const h = ledgerHours([{ id: "f5", volume: f.items, baselineMinutes: f.beforeMinutes, actualMinutes: f.afterMinutes }]);
  close(h.released, f.hours, "released hours", 1e-4);
  close(humanEquivalent(h.released, f.productiveHours), f.fte, "human equivalent", 1e-6);
  const m = modeledCost(f.baselineCost, f.residualHuman, f.ai);
  close(m.allocated, f.allocated, "allocated cost");
  close(m.reductionPercent, f.reductionPercent, "modeled reduction", 1e-3);
  assert.equal(m.cash, false, "the modeled reduction is not cash");
  assert.equal(cashSavings({ removedSpend: 0, incrementalRecurring: 0, oneTime: 0, avoidedHiring: 0, basis: "projected" }).net, 0, "not cash unless expenditure is retired");
  const a = allocate(f.released, { redeployed: f.redeployed, monetized: f.monetized });
  close(available(a), 0, "nothing left for retirement");
  assert.throws(() => allocate(f.released, { redeployed: f.redeployed, monetized: f.monetized, retired: f.rejectedRetirement }), /retired hours exceed/, "the extra retirement is refused");
  const s = cashSavings({ removedSpend: 1, incrementalRecurring: 0, oneTime: 0, avoidedHiring: 1, basis: "realized" });
  assert.equal(s.net, 1, "avoided hiring and cash savings are not double counted");
});

test("contract fixture 7: a quality or attorney-burden breach blocks claimed savings (task 093)", { skip }, () => {
  const behaviors = (load().contract.f7 as { behaviors: string[] }).behaviors;
  assert.equal(behaviors.filter((b) => /quality|attorney/i.test(b)).length, 1, "the control is in the fixture");
  const claim = cashSavings({ removedSpend: 2, incrementalRecurring: 1, oneTime: 0, avoidedHiring: 0, basis: "projected" });
  assert.ok(claim.net > 0);
  assert.deepEqual([claimableSavings(claim, true).net, claimableSavings(claim, true).withheld], [0, true], "a breach withholds the claim");
  assert.equal(claimableSavings(claim, false).net, claim.net, "no breach, the claim stands");
  // The approval block itself: plan/commercial-ui.test.ts, "a quality or attorney-burden breach withholds claimed savings and blocks approval".
});

// Contract fixture 6's balanced statements and tied exports run in the plan suite, on plans seeded
// from every private v5 set and preset (src/lib/plan/commercial.test.ts); its billing part is above.

/**
 * Contract fixture 7 lists the approval controls. Each is proven where its code lives; this test
 * fails if the private list changes, so a new control cannot go unassigned (task 087).
 */
const CONTROLS: [RegExp, string][] = [
  [/quality|attorney/i, "the test above; plan/commercial-ui.test.ts: a breach withholds claimed savings and blocks approval (task 093)"],
  [/negative cash/i, "plan/commercial.test.ts, fixture 7: a shortfall blocks the liquidity item"],
  [/missing approved service or cost/i, "plan/commercial.test.ts and commercial-ui.test.ts: illustrative inputs block approval; an unapproved v5 set seeds nothing (engagement check)"],
  [/snapshot/i, "plan/store.test.ts: plan saves add versions and the reference is locked; engagement check: a set version cannot change once uploaded"],
  [/investor cannot retrieve private/i, "plan/publication.test.ts and bundle.test.ts: no investor route reads plans except /investor/plan, behind the contact's Business Plan access (2026-12-12; engagement check), and the allowlist"],
  [/authori[sz]ed principal/i, "engagement check: approval by another admin is 403"],
  [/reproducible output hash/i, "plan/commercial.test.ts, fixture 7: same inputs, same result and hash"],
];
test("contract fixture 7: every approval control is assigned to a test", { skip }, () => {
  const behaviors = (load().contract.f7 as { behaviors: string[] }).behaviors;
  assert.equal(behaviors.length, CONTROLS.length, "the number of controls");
  behaviors.forEach((b, i) => assert.ok(CONTROLS.some(([re]) => re.test(b)), `control ${i + 1} is assigned`));
  CONTROLS.forEach(([re], i) => assert.ok(behaviors.some((b) => re.test(b)), `assignment ${i + 1} matches a control`));
});
