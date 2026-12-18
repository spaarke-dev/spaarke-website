/**
 * Engine 05.23 (owner, 2026-12-18): member revenue growth, capability growth
 * with an optional cap, and pooled delivery. Synthetic figures only: none of
 * these are Spaarke's set values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { syntheticV5, syntheticV5Catalogue, syntheticV5Mix } from "./commercial/fixtures";
import { costProvider } from "./commercial/costs";
import { feeProvider } from "./commercial/fees";
import { capabilityFee, existingFee, toTermsFromInvestor } from "./commercial/terms";
import type { CohortMonthContext, InvestorV5Inputs } from "./commercial/types";
import { V5_0505_KEYS, V5_0523_DEFAULTS, V5_0523_KEYS } from "./commercial/types";
import { calculate, member, upgradeTo0523, upgradeToCurrent, validate } from "./investor-v5";
import { inactiveInputs } from "./inactive-inputs";
import { catalogEntry } from "./catalog";
import { ENGINE_RELEASES } from "./versions";

const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
const close = (a: number, b: number, msg?: string, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${msg ?? ""} ${a} vs ${b}`);
const zeroSign = Object.fromEntries(V5_0505_KEYS.filter((k) => k.startsWith("sign") && !k.startsWith("signQ")).map((k) => [k, 0]));

/** Synthetic levers and signings by size (not Spaarke's figures). */
const LEVERS: InvestorV5Inputs = {
  ...syntheticV5,
  ...zeroSign,
  leverMode: 1,
  operatingSavings: 15,
  capabilityPremium: 8,
  capabilityCostShare: 40,
  transformationReduction: 30,
  transformationMonths: 12,
  ongoingEfficiency: 5,
  deliveryFloor: 60,
  variableShareMlo: 25,
  launchDriver: 3,
  launchDelay: 0,
  comparableBaseline: 2000,
  costPersonnel: 1200,
  firmSizes: { small: { comparableBaseline: 1000, costPersonnel: 500 }, large: { comparableBaseline: 5000, costPersonnel: 3500 } },
  signSmall1: 2,
  signSmall2: 3,
  signMedium1: 1,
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
/** Every firm signs in Year 1, so all are fully active by Year 3: a clean retention year. */
const EARLY: InvestorV5Inputs = { ...LEVERS, ...zeroSign, signSmall1: 2, signMedium1: 2, signLarge1: 1 };
const GROWTH = { memberGrowth: 6, capabilityGrowth: 4 };
const at = (monthsLive: number): CohortMonthContext => ({ month: monthsLive + 1, launchMonth: 1, monthsLive, contractYear: Math.floor(monthsLive / 12), activation: 1 });
const without0523 = (x: InvestorV5Inputs) => Object.fromEntries(Object.entries(x).filter(([k]) => !(V5_0523_KEYS as readonly string[]).includes(k)));

test("05.23 upgrade: a record without the new inputs gets 0 for each, and every output equals 05.22", () => {
  assert.equal(ENGINE_RELEASES["investor-v5"], "05.23");
  for (const fx of [syntheticV5, syntheticV5Catalogue, syntheticV5Mix, LEVERS, EARLY]) {
    const up = upgradeTo0523(without0523(fx)) as InvestorV5Inputs;
    for (const k of V5_0523_KEYS) assert.equal(up[k], V5_0523_DEFAULTS[k], k);
    assert.equal(digest(calculate(up)), digest(calculate(fx)));
    assert.deepEqual(upgradeToCurrent(without0523(fx)), { ...V5_0523_DEFAULTS, ...without0523(fx) });
  }
  // At the defaults the new outputs are absent: no pooled cost and no pooled FTEs.
  const r = calculate({ ...LEVERS, deliveryFteCost: 100 });
  assert.ok(r.network.annual.every((y) => !("pooled" in y.costs)));
  assert.ok(r.metrics.years.every((y) => y.pooledFtes === null && y.pooledFtesEnd === null));
  // A record that already holds a 05.23 key is left as it is.
  const partial = { ...without0523(LEVERS), memberGrowth: 3 };
  assert.equal(upgradeTo0523(partial), partial);
});

test("05.23 member growth: both fees step up on each anniversary by the compounded rates, on top of escalation", () => {
  const a = { ...LEVERS, ...GROWTH, feeEscalation: 2 };
  const fee = feeProvider(toTermsFromInvestor(a));
  for (const cy of [0, 1, 2, 3, 4]) {
    const f = fee(at(12 * cy + 5));
    const e = 1.02 ** cy;
    close(f.byComponent!.base * 12, existingFee(a) * 1.06 ** cy * e, `base, contract year ${cy}`);
    close(f.byComponent!.capability * 12, capabilityFee(a) * (1.06 * 1.04) ** cy * e, `capability, contract year ${cy}`);
    close(f.contractedAnnual, f.total * 12, `contracted, contract year ${cy}`);
  }
  // Within a contract year the fee does not move: it steps on the anniversary.
  close(fee(at(12)).total, fee(at(23)).total);
  assert.ok(fee(at(24)).total > fee(at(23)).total);
});

test("05.23 member growth: existing-operations cost grows by memberGrowth x variableShareMlo, capability cost with its fee", () => {
  const base = costProvider(toTermsFromInvestor(LEVERS));
  const grown = costProvider(toTermsFromInvestor({ ...LEVERS, ...GROWTH }));
  const capShare = (LEVERS.capabilityCostShare / 100) * capabilityFee(LEVERS);
  for (const m of [0, 7, 14, 30, 47, 59]) {
    const cy = Math.floor(m / 12);
    const b = base(at(m));
    const g = grown(at(m));
    // The existing operations (classed "other") on the same path, times (1 + 6% x 25%)^cy.
    close(g.other, b.other * (1 + 0.06 * 0.25) ** cy, `existing, month ${m}`);
    // The capability cost stays at its share of the grown capability fee.
    close(g.technology * 12, capShare * (1.06 * 1.04) ** cy * Math.max(1, LEVERS.deliveryFloor / 100), `capability, month ${m}`);
  }
});

test("05.23 retention: with no churn and no capability growth, NRR equals 1 + memberGrowth and the change is scope, not price", () => {
  const r0 = calculate(EARLY).metrics.years[2];
  assert.ok(r0.nrr !== null && Math.abs(r0.nrr - 100) < 1e-9, `05.22 NRR ${r0.nrr}`);
  const y = calculate({ ...EARLY, memberGrowth: 7 }).metrics.years[2];
  close(y.nrr!, 107, "NRR");
  close(y.expansionPrice, 0, "price");
  close(y.expansionScope, y.openingArr * 0.07, "scope");
  // With escalation, price is the escalation alone and NRR compounds both.
  const e = calculate({ ...EARLY, memberGrowth: 7, feeEscalation: 3 }).metrics.years[2];
  close(e.nrr!, 107 * 1.03, "NRR with escalation");
  close(e.expansionPrice, e.openingArr * 0.03, "price with escalation");
  close(e.expansionScope, e.openingArr * 1.03 * 0.07, "scope with escalation");
});

test("05.23 capability cap: the capability fee stops at its share of the comparable spend, growing with the member", () => {
  const a = { ...LEVERS, memberGrowth: 2, capabilityGrowth: 20, capabilityCap: 12 };
  const fee = feeProvider(toTermsFromInvestor(a));
  let capped = 0;
  for (const cy of [0, 1, 2, 3, 4]) {
    const capability = fee(at(12 * cy)).byComponent!.capability * 12;
    const ceiling = a.comparableBaseline * 0.12 * 1.02 ** cy;
    const uncapped = capabilityFee(a) * (1.02 * 1.2) ** cy;
    close(capability, Math.min(uncapped, ceiling), `contract year ${cy}`);
    if (uncapped > ceiling) capped++;
  }
  assert.ok(capped >= 2, "the cap binds in the later years");
  // Its cost is held to the same ceiling, at its share.
  const cost = costProvider(toTermsFromInvestor(a));
  close(cost(at(48)).technology * 12, a.comparableBaseline * 0.12 * 1.02 ** 4 * 0.4 * Math.max(1, a.deliveryFloor / 100));
  // A cap below today's capability fee binds from the start, in the fee bridge too.
  const low = calculate({ ...LEVERS, capabilityCap: 4 });
  close(feeProvider(toTermsFromInvestor({ ...LEVERS, capabilityCap: 4 }))(at(0)).byComponent!.capability * 12, LEVERS.comparableBaseline * 0.04);
  assert.ok(low.network.annual[4].revenue < calculate(LEVERS).network.annual[4].revenue);
});

test("05.23 pooled delivery: Firm-MSO plus pooled cost equals 05.22 delivery less the pooled saving, and the FTEs reconcile", () => {
  const staffed = { ...LEVERS, deliveryFteCost: 90 };
  const pooled = { ...staffed, pooledShare: 30, pooledEfficiency: 25, poolStart: 6 };
  const before = calculate(staffed);
  const after = calculate(pooled);
  // Revenue never moves.
  after.network.annual.forEach((y, i) => close(y.revenue, before.network.annual[i].revenue, `revenue, Year ${i + 1}`));
  // Month by month: the existing operations' moved share leaves the Firm-MSO, and the center serves it 25% cheaper.
  let saved = 0;
  after.network.rows.forEach((r, i) => {
    const b = before.network.rows[i];
    const moved = b.costs.other - r.costs.other;
    close(r.costs.pooled ?? 0, moved * 0.75, `pooled, month ${r.month}`);
    close(r.delivery, b.delivery - moved * 0.25, `delivery, month ${r.month}`);
    saved += moved * 0.25;
  });
  assert.ok(saved > 0);
  // Annual cost lines carry the pooled cost, and gross margin counts it.
  after.network.annual.forEach((y, i) => {
    const b = before.network.annual[i];
    close(y.costs.pooled!, after.network.rows.slice(12 * i, 12 * i + 12).reduce((s, r) => s + (r.costs.pooled ?? 0), 0));
    close(y.gross, y.revenue - y.delivery);
    assert.ok(y.delivery <= b.delivery + 1e-9);
  });
  // FTEs: the Firm-MSOs' plus the pooled center's at the pre-saving cost equal 05.22's delivery FTEs.
  after.metrics.years.forEach((y, i) => {
    const b = before.metrics.years[i];
    assert.ok(y.pooledFtes !== null && y.deliveryFtes !== null && b.deliveryFtes !== null);
    close(y.deliveryFtes + y.pooledFtes / 0.75, b.deliveryFtes, `FTEs, Year ${i + 1}`);
    close(y.revenuePerDeliveryFte!, y.revenue / (y.deliveryFtes + y.pooledFtes), `revenue per delivery FTE, Year ${i + 1}`);
  });
  // The pool starts at the end of the transformation by default (12 months, no lead).
  const byDefault = costProvider(toTermsFromInvestor({ ...pooled, poolStart: 0 }));
  assert.equal(byDefault(at(11)).pooled, 0);
  assert.ok(byDefault(at(12)).pooled! > 0);
  assert.ok(costProvider(toTermsFromInvestor(pooled))(at(6)).pooled! > 0);
});

test("05.23 member view: the comparable spend grows with the member, so the savings stay proportional", () => {
  const rows = member({ ...LEVERS, memberGrowth: 6 });
  const flat = member(LEVERS);
  rows.forEach((m, i) => {
    close(m.baseline, flat[i].baseline * 1.06 ** i, `baseline, Year ${i + 1}`);
    close(m.vcp / m.baseline, flat[i].vcp / flat[i].baseline, `VCP share, Year ${i + 1}`);
  });
});

test("05.23 validation, inactive inputs and catalog questions", () => {
  assert.throws(() => validate({ ...LEVERS, pooledEfficiency: 100 }), /pooled efficiency/);
  assert.throws(() => validate({ ...LEVERS, memberGrowth: 101 }), /memberGrowth/);
  assert.throws(() => validate({ ...LEVERS, poolStart: 2.5 }), /poolStart/);
  // Without the levers every 05.23 input is unread, and changing it leaves every result the same.
  const off = inactiveInputs(syntheticV5);
  for (const k of V5_0523_KEYS) assert.ok(off.has(k), k);
  assert.equal(digest(calculate({ ...syntheticV5, memberGrowth: 9, capabilityGrowth: 9, capabilityCap: 5, pooledShare: 40, pooledEfficiency: 30, poolStart: 4 })), digest(calculate(syntheticV5)));
  // Without a pooled share, its efficiency and start are unread.
  const on = inactiveInputs(LEVERS);
  assert.ok(on.has("pooledEfficiency") && on.has("poolStart") && !on.has("memberGrowth"));
  assert.equal(digest(calculate({ ...LEVERS, pooledEfficiency: 30, poolStart: 4 })), digest(calculate(LEVERS)));
  // Plain-language questions in the member economics stage.
  for (const [k, q] of [["memberGrowth", "How much does the member's business grow each year?"], ["capabilityGrowth", "How fast do members add capabilities?"]] as const) {
    const e = catalogEntry(k);
    assert.equal(e?.builder.question, q);
    assert.equal(e?.builder.stage, 2);
  }
});
