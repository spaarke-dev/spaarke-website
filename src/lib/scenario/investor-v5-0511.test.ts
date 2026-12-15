/**
 * Engine 05.11 (financial spec Phase C): contract term, renewal and early
 * termination, and the contract durability metrics. Synthetic figures only:
 * none of these are Spaarke's set values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { syntheticV5 } from "./commercial/fixtures";
import type { InvestorV5Inputs } from "./commercial/types";
import { V5_0505_KEYS, V5_0511_DEFAULTS, V5_0511_KEYS } from "./commercial/types";
import { calculate, contractStops, network, operatingBySize, upgradeTo0511 } from "./investor-v5";
import { inactiveInputs } from "./inactive-inputs";
import { ENGINE_RELEASES } from "./versions";

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
const zeroSign = Object.fromEntries(V5_0505_KEYS.filter((k) => k.startsWith("sign") && !k.startsWith("signQ")).map((k) => [k, 0]));

/** Synthetic signings by size (not Spaarke's figures). */
const PLAN: InvestorV5Inputs = {
  ...syntheticV5,
  ...zeroSign,
  launchDriver: 3,
  launchDelay: 0,
  feeEscalation: 0,
  firmSizes: { small: { comparableBaseline: 1800, costPersonnel: 900 }, large: { comparableBaseline: 4600, costPersonnel: 2400 } },
  signSmall1: 2,
  signSmall2: 3,
  signMedium1: 2,
  signMedium2: 2,
  signMedium3: 3,
  signLarge2: 1,
  onboardSmall: 2,
  onboardMedium: 3,
  onboardLarge: 6,
  rampSmall: 2,
  rampMedium: 3,
  rampLarge: 4,
};
const contract = (term: number, renewalRate = 100, notice = 0, fee = 0) => ({ term, renewalRate, notice, fee });

// ---------------------------------------------------------------------------
// Release pattern
// ---------------------------------------------------------------------------

test("05.11 upgrade: a record without the contract inputs gets no fixed term, full renewal and no notice or fee", () => {
  assert.equal(ENGINE_RELEASES["investor-v5"], "05.12");
  const old = Object.fromEntries(Object.entries(PLAN).filter(([k]) => !(V5_0511_KEYS as readonly string[]).includes(k)));
  const up = upgradeTo0511(old) as InvestorV5Inputs;
  for (const k of V5_0511_KEYS) assert.equal(up[k], V5_0511_DEFAULTS[k], k);
  assert.deepEqual(V5_0511_DEFAULTS, { contractTerm: 0, renewalRate: 100, terminationNotice: 0, terminationFee: 0 });
  // The upgraded record runs exactly as one carrying the defaults.
  assert.equal(digest(network(old as InvestorV5Inputs).rows), digest(network(PLAN).rows));
});

test("a fixed term with full renewal, notice and a termination fee leave revenue and cash unchanged", () => {
  const base = network(PLAN);
  const termed = network({ ...PLAN, contractTerm: 24, renewalRate: 100, terminationNotice: 3, terminationFee: 6 });
  assert.equal(digest(termed.rows), digest(base.rows));
  assert.equal(digest(termed.funding), digest(base.funding));
});

// ---------------------------------------------------------------------------
// Renewal
// ---------------------------------------------------------------------------

test("non-renewals are picked deterministically so the count tracks the rate", () => {
  const four = (rate: number) => contractStops({ exitAfterMonths: 0 }, [1, 1, 2, 3].map((m) => ({ launchMonth: m, contract: contract(12, rate) })));
  const lapsedAtFirstEnd = (rate: number) => four(rate).filter((s) => s.reason === "nonRenewal" && s.termEnds.length === 1).length;
  assert.equal(lapsedAtFirstEnd(100), 0);
  assert.equal(lapsedAtFirstEnd(75), 1);
  assert.equal(lapsedAtFirstEnd(50), 2);
  assert.equal(lapsedAtFirstEnd(0), 4);
  // Same inputs, same firms.
  assert.deepEqual(four(75), four(75));
  // The term end is twelve months from go-live, inclusive.
  const s = four(0);
  assert.deepEqual(s.map((x) => x.stopMonth), [12, 12, 13, 14]);
  // Firms that renew reach the next term end, and are decided again there.
  const kept = four(100)[0];
  assert.deepEqual(kept.termEnds.map((e) => e.month), [12, 24, 36, 48, 60]);
  assert.ok(kept.termEnds.every((e) => e.renewed));
  assert.equal(kept.stopMonth, null);
});

test("the exit input still applies, and an exit at a term end is not a renewal decision", () => {
  const [s] = contractStops({ exitAfterMonths: 24 }, [{ launchMonth: 1, contract: contract(12, 100) }]);
  assert.equal(s.stopMonth, 24);
  assert.equal(s.reason, "exit");
  assert.deepEqual(s.termEnds.map((e) => e.month), [12]);
  const [none] = contractStops({ exitAfterMonths: 0 }, [{ launchMonth: 1, contract: contract(0, 0) }]);
  assert.equal(none.stopMonth, null);
});

test("firms that do not renew leave the network: fewer live firms, less revenue, fewer operating at month 60", () => {
  const lapsing = { ...PLAN, contractTerm: 12, renewalRate: 50 };
  const base = network(PLAN);
  const net = network(lapsing);
  assert.ok(net.annual[4].revenue < base.annual[4].revenue);
  assert.ok(net.annual[4].live < base.annual[4].live);
  const count = (x: Record<string, number>) => Object.values(x).reduce((s, v) => s + v, 0);
  assert.ok(count(operatingBySize(lapsing)) < count(operatingBySize(PLAN)));
  assert.equal(count(operatingBySize(lapsing)), net.rows[59].live);
});

test("a size's own term and renewal rate apply to its firms only", () => {
  const smallOnly = { ...PLAN, firmSizes: { ...PLAN.firmSizes, small: { ...PLAN.firmSizes!.small, contractTerm: 12, renewalRate: 0 } } };
  const m = calculate(smallOnly).metrics;
  const b = network(smallOnly, { metrics: true }).metricsBasis!;
  for (const c of b.cohorts) {
    if (c.size === "small") assert.equal(c.durability!.stopReason, "nonRenewal");
    else assert.equal(c.durability!.stopReason, null);
  }
  assert.ok(m.years[4].churnNonRenewal > 0 || m.years[3].churnNonRenewal > 0 || m.years[2].churnNonRenewal > 0 || m.years[1].churnNonRenewal > 0);
});

test("renewal rate is greyed without a fixed term", () => {
  assert.ok(inactiveInputs(PLAN).has("renewalRate"));
  assert.ok(!inactiveInputs({ ...PLAN, contractTerm: 36 }).has("renewalRate"));
});

// ---------------------------------------------------------------------------
// Commitments, term and termination exposure
// ---------------------------------------------------------------------------

test("TCV is the contracted fee over the initial term; escalation raises it", () => {
  const flat = network({ ...PLAN, contractTerm: 36 }, { metrics: true }).metricsBasis!.cohorts[0];
  close(flat.durability!.tcv, (flat.crr[flat.signMonth - 1] * 36) / 12, 1e-6);
  const up = network({ ...PLAN, contractTerm: 36, feeEscalation: 4 }, { metrics: true }).metricsBasis!.cohorts[0];
  assert.ok(up.durability!.tcv > (up.crr[up.signMonth - 1] * 36) / 12);
  // No fixed term: no TCV, no remaining commitment, all CRR at will.
  const none = calculate(PLAN).metrics.years[4];
  assert.equal(none.tcvSigned, 0);
  assert.equal(none.remainingCommitment, 0);
  assert.equal(none.crrFixedTerm, 0);
  close(none.crrNoTerm, none.crr);
  assert.equal(none.weightedRemainingTerm, null);
  assert.equal(none.terminationExposure, 0);
});

test("the remaining commitment runs down to each term end and resets at renewal", () => {
  const firm = network({ ...PLAN, contractTerm: 12 }, { metrics: true }).metricsBasis!.cohorts[0];
  const d = firm.durability!;
  const live = firm.goLiveMonth;
  const monthly = firm.crr[live - 1] / 12;
  // Signed and onboarding: the whole first term remains.
  if (firm.signMonth < live) close(d.remaining[firm.signMonth - 1], d.tcv);
  close(d.remaining[live - 1], 11 * monthly);
  assert.equal(d.remainingMonths[live - 1], 11);
  close(d.remaining[live + 10 - 1], 1 * monthly);
  close(d.remaining[live + 11 - 1], 0);
  // Month 13 of service starts the second term.
  close(d.remaining[live + 12 - 1], 11 * monthly);
});

test("termination exposure is the remaining commitment less notice and the termination fee", () => {
  const a = { ...PLAN, contractTerm: 36, terminationNotice: 2, terminationFee: 4 };
  const m = calculate(a).metrics;
  const b = network(a, { metrics: true }).metricsBasis!;
  m.years.forEach((y, i) => {
    const at = 12 * i + 11;
    let exposure = 0;
    let secured = 0;
    for (const c of b.cohorts) {
      if (!(c.crr[at] > 0)) continue;
      const s = Math.min(c.durability!.remaining[at], (6 * c.crr[at]) / 12);
      close(c.durability!.secured[at], s);
      secured += s;
      exposure += c.durability!.remaining[at] - s;
    }
    close(y.securedOnTermination, secured);
    close(y.terminationExposure, exposure);
    assert.ok(y.terminationExposure <= y.remainingCommitment + 1e-9);
    if (y.crrFixedTerm > 0) {
      close(y.weightedOriginalTerm!, 36);
      assert.ok(y.weightedRemainingTerm! > 0 && y.weightedRemainingTerm! <= 36);
    }
  });
  // With no fixed term, notice and fee are what an exit would still pay.
  const atWill = calculate({ ...PLAN, terminationNotice: 3 }).metrics.years[4];
  close(atWill.securedOnTermination, (atWill.crr * 3) / 12, 1e-6);
});

// ---------------------------------------------------------------------------
// GRR, NRR, the ARR bridge, retention and renewal
// ---------------------------------------------------------------------------

test("the ARR bridge closes on the opening firms' year-end ARR; GRR and NRR follow it", () => {
  for (const a of [PLAN, { ...PLAN, feeEscalation: 3 }, { ...PLAN, contractTerm: 12, renewalRate: 60 }, { ...PLAN, exitAfterMonths: 20 }]) {
    const m = calculate(a).metrics;
    const b = network(a, { metrics: true }).metricsBasis!;
    assert.equal(m.years[0].grr, null);
    assert.equal(m.years[0].nrr, null);
    m.years.forEach((y, i) => {
      if (i === 0) return;
      const p = 12 * i - 1;
      const opening = b.cohorts.filter((c) => c.contractYear[p] >= 0);
      assert.equal(y.openingFirms, opening.length);
      close(y.openingArr, opening.reduce((s, c) => s + c.arr[p], 0));
      close(y.closingArrRetained, opening.reduce((s, c) => s + c.arr[12 * i + 11], 0), 1e-6);
      if (y.openingArr > 0) {
        close(y.grr!, Math.min(100, ((y.openingArr - y.churnExit - y.churnNonRenewal - y.contraction) / y.openingArr) * 100));
        close(y.nrr!, (y.closingArrRetained / y.openingArr) * 100, 1e-6);
        assert.ok(y.nrr! >= y.grr! - 1e-9);
      }
      assert.equal(y.retainedFirms, opening.filter((c) => c.contractYear[12 * i + 11] >= 0).length);
    });
  }
});

test("without exits or step-downs GRR is 100%; escalation shows as price expansion", () => {
  const m = calculate({ ...PLAN, feeEscalation: 5 }).metrics;
  for (const y of m.years.slice(1)) {
    if (y.openingArr === 0) continue;
    close(y.grr!, 100);
    assert.equal(y.churnExit + y.churnNonRenewal, 0);
    close(y.contraction, 0);
  }
  assert.ok(m.years.slice(2).some((y) => y.expansionPrice > 0));
  const flat = calculate(PLAN).metrics;
  for (const y of flat.years) close(y.expansionPrice, 0);
});

test("non-renewals show as churn, retention below 100% and a realized renewal rate", () => {
  const m = calculate({ ...PLAN, contractTerm: 12, renewalRate: 50 }).metrics;
  const due = m.years.reduce((s, y) => s + y.renewalsDue, 0);
  const renewed = m.years.reduce((s, y) => s + y.renewed, 0);
  assert.ok(due > 0);
  assert.ok(Math.abs(renewed / due - 0.5) <= 0.5 / due + 1e-9);
  assert.ok(m.years.some((y) => y.churnNonRenewal > 0 && y.grr! < 100 && y.firmRetention! < 100));
  for (const y of m.years) if (y.renewalsDue === 0) assert.equal(y.renewalRate, null);
  // No fixed term: no renewals due.
  for (const y of calculate(PLAN).metrics.years) assert.equal(y.renewalRate, null);
});

// ---------------------------------------------------------------------------
// Concentration
// ---------------------------------------------------------------------------

test("concentration: one firm holds everything; top five never below the largest", () => {
  const one = calculate({ ...PLAN, ...zeroSign, signLarge1: 1 } as InvestorV5Inputs).metrics.years[4];
  close(one.largestArrShare!, 100);
  close(one.topFiveRevenueShare!, 100);
  const m = calculate(PLAN).metrics;
  for (const y of m.years) {
    if (y.largestArrShare === null) continue;
    assert.ok(y.topFiveArrShare! >= y.largestArrShare - 1e-9 && y.topFiveArrShare! <= 100 + 1e-9);
    assert.ok(y.largestArrShare >= 100 / y.liveFirms - 1e-9);
  }
  // The large firm signed in Year 2 is the largest by ARR once fully live.
  const b = network(PLAN, { metrics: true }).metricsBasis!;
  const large = b.cohorts.find((c) => c.size === "large")!;
  close(m.years[4].largestArrShare!, (large.arr[59] / m.years[4].arr) * 100, 1e-6);
});

