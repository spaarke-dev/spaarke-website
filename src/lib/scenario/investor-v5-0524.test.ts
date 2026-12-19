/**
 * Engine 05.24 (owner, 2026-12-18): the growth pass-through. The fees pass on
 * memberGrowth x growthPassThrough at each anniversary; delivery cost still
 * grows by memberGrowth x variableShareMlo; the member view and the growth
 * view use the same rule. Synthetic figures only: none of these are
 * Spaarke's set values.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { syntheticV5, syntheticV5Catalogue, syntheticV5Mix } from "./commercial/fixtures";
import { costProvider } from "./commercial/costs";
import { feeProvider } from "./commercial/fees";
import { capabilityFee, existingFee, passedGrowth, toTermsFromInvestor } from "./commercial/terms";
import type { CohortMonthContext, InvestorV5Inputs } from "./commercial/types";
import { V5_0505_KEYS, V5_0524_DEFAULTS, V5_0524_KEYS } from "./commercial/types";
import { calculate, crossoverGrowth, levers, member, memberAlternatives, contractedFee, upgradeTo0524, upgradeToCurrent, validate } from "./investor-v5";
import { inactiveInputs } from "./inactive-inputs";
import { axisOf, catalogEntry } from "./catalog";
import { validateAxisPatch } from "./assumption-sets";
import { ENGINE_RELEASES } from "./versions";

const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
const close = (a: number, b: number, msg?: string, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${msg ?? ""} ${a} vs ${b}`);
const zeroSign = Object.fromEntries(V5_0505_KEYS.filter((k) => k.startsWith("sign") && !k.startsWith("signQ")).map((k) => [k, 0]));

/** Synthetic levers and signings (not Spaarke's figures). */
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
  variableShareBaseline: 60,
  variableShareMlo: 25,
  demandGrowth: 40,
  launchDriver: 3,
  launchDelay: 0,
  comparableBaseline: 2000,
  costPersonnel: 1200,
  firmSizes: { small: { comparableBaseline: 1000, costPersonnel: 500 }, large: { comparableBaseline: 5000, costPersonnel: 3500 } },
  signSmall1: 2,
  signSmall2: 3,
  signMedium1: 1,
  signMedium2: 2,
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
const at = (monthsLive: number): CohortMonthContext => ({ month: monthsLive + 1, launchMonth: 1, monthsLive, contractYear: Math.floor(monthsLive / 12), activation: 1 });
const without0524 = (x: InvestorV5Inputs) => Object.fromEntries(Object.entries(x).filter(([k]) => !(V5_0524_KEYS as readonly string[]).includes(k)));

test("05.24 upgrade: a 05.23 record that grows its members passes on all of it, so every output equals 05.23", () => {
  assert.equal(ENGINE_RELEASES["investor-v5"], "05.24");
  assert.deepEqual(V5_0524_DEFAULTS, { growthPassThrough: 100 });
  for (const fx of [LEVERS, EARLY]) {
    const grown = { ...fx, memberGrowth: 6, capabilityGrowth: 4 };
    const up = upgradeTo0524(without0524(grown)) as InvestorV5Inputs;
    assert.equal(up.growthPassThrough, 100);
    assert.equal(digest(calculate(up)), digest(calculate({ ...grown, growthPassThrough: 100 })));
  }
});

test("05.24 upgrade: a record without member growth gets its variableShareMlo, so its growth view, crossover and results are unchanged", () => {
  for (const fx of [syntheticV5, syntheticV5Catalogue, syntheticV5Mix, LEVERS, EARLY]) {
    const up = upgradeToCurrent(without0524(fx)) as InvestorV5Inputs;
    assert.equal(up.growthPassThrough, fx.variableShareMlo);
    // With no member growth there is nothing to pass on: the network is the same at any pass-through.
    assert.equal(digest(calculate(up).network), digest(calculate(fx).network));
  }
  // The growth view's fee line grows at variableShareMlo, as it did before 05.24.
  const g = levers(upgradeToCurrent(without0524(LEVERS)) as InvestorV5Inputs)!.growth;
  close(g.atGrowth.mlo, g.fee * (1 + 0.25 * 0.4));
  // A record that already holds the key is left as it is.
  const held = { ...without0524(LEVERS), growthPassThrough: 30 };
  assert.equal(upgradeTo0524(held), held);
});

test("05.24 fees: each anniversary passes on memberGrowth x growthPassThrough, compounded, on top of escalation", () => {
  const a = { ...LEVERS, memberGrowth: 10, capabilityGrowth: 4, growthPassThrough: 50, feeEscalation: 2 };
  close(passedGrowth(a), 5);
  const fee = feeProvider(toTermsFromInvestor(a));
  for (const cy of [0, 1, 2, 3, 4]) {
    const f = fee(at(12 * cy + 5));
    const e = 1.02 ** cy;
    close(f.byComponent!.base * 12, existingFee(a) * 1.05 ** cy * e, `base, contract year ${cy}`);
    close(f.byComponent!.capability * 12, capabilityFee(a) * (1.05 * 1.04) ** cy * e, `capability, contract year ${cy}`);
  }
  // The fees match 05.23 at the passed-on rate: 10% at 50% is 5% at 100%.
  const full = feeProvider(toTermsFromInvestor({ ...a, memberGrowth: 5, growthPassThrough: 100 }));
  for (const m of [0, 13, 30, 59]) close(fee(at(m)).total, full(at(m)).total, `month ${m}`);
  // A pass-through of 0 leaves the fee on escalation alone.
  const none = feeProvider(toTermsFromInvestor({ ...a, growthPassThrough: 0, capabilityGrowth: 0 }));
  close(none(at(40)).byComponent!.base * 12, existingFee(a) * 1.02 ** 3);
});

test("05.24 delivery cost: the existing operations still grow by memberGrowth x variableShareMlo, whatever the pass-through", () => {
  const half = costProvider(toTermsFromInvestor({ ...LEVERS, memberGrowth: 10, growthPassThrough: 50 }));
  const all = costProvider(toTermsFromInvestor({ ...LEVERS, memberGrowth: 10, growthPassThrough: 100 }));
  const flat = costProvider(toTermsFromInvestor(LEVERS));
  for (const m of [0, 14, 30, 59]) {
    const cy = Math.floor(m / 12);
    close(half(at(m)).other, all(at(m)).other, `month ${m}`);
    close(half(at(m)).other, flat(at(m)).other * (1 + 0.1 * 0.25) ** cy, `month ${m}`);
  }
});

test("05.24 retention: with no churn, NRR equals 1 + memberGrowth x growthPassThrough, all of it scope", () => {
  const y = calculate({ ...EARLY, memberGrowth: 10, growthPassThrough: 50 }).metrics.years[2];
  close(y.nrr!, 105, "NRR");
  close(y.expansionPrice, 0, "price");
  close(y.expansionScope, y.openingArr * 0.05, "scope");
  // Passing on less earns less: 50% sits between no growth and 100%.
  const rev = (p: number) => calculate({ ...LEVERS, memberGrowth: 10, growthPassThrough: p }).network.annual[4].revenue;
  assert.ok(rev(0) < rev(50) && rev(50) < rev(100));
});

test("05.24 member view: the member's own cost grows by memberGrowth x variableShareBaseline, its fee by the pass-through", () => {
  const a = { ...LEVERS, memberGrowth: 10, growthPassThrough: 50 };
  const rows = member(a);
  const flat = member(LEVERS);
  rows.forEach((m, i) => {
    close(m.baseline, flat[i].baseline * (1 + 0.1 * 0.6) ** i, `own cost, Year ${i + 1}`);
    close(m.vcp, m.fee - m.baseline, `gap, Year ${i + 1}`);
  });
  // The fee grows more slowly than the member's own cost here (5% a year against 6%), so the member gains as it grows.
  assert.ok(rows[4].fee / flat[4].fee < rows[4].baseline / flat[4].baseline);
});

test("05.24 growth view: two lines, the firm's own cost B(1 + v g) and the fee F(1 + p g), and the gap between them", () => {
  const a = { ...LEVERS, growthPassThrough: 50 };
  const g = levers(a)!.growth;
  assert.equal(g.growthPassThrough, 50);
  assert.equal(g.variableShareMlo, 25);
  for (const p of g.curve) {
    const x = p.growth / 100;
    close(p.conventional, g.baseline * (1 + 0.6 * x), `own cost at ${p.growth}%`);
    close(p.mlo, g.fee * (1 + 0.5 * x), `fee at ${p.growth}%`);
    close(p.gap, p.conventional - p.mlo, `gap at ${p.growth}%`);
  }
  close(g.atGrowth.mlo, g.fee * (1 + 0.5 * 0.4));
  // The crossover uses the pass-through for the fee as well.
  const F = contractedFee(a);
  assert.equal(memberAlternatives(a).crossoverGrowth, crossoverGrowth(F, a.comparableBaseline, 60, 50));
  // The view is member side only: the pass-through moves no network result when the member does not grow.
  assert.equal(digest(calculate(a).network), digest(calculate(LEVERS).network));
});

test("05.24 validation, inactive inputs and the catalog question", () => {
  assert.throws(() => validate({ ...LEVERS, growthPassThrough: 101 }), /growthPassThrough/);
  assert.throws(() => validate({ ...LEVERS, growthPassThrough: -1 }), /growthPassThrough/);
  assert.ok(inactiveInputs(syntheticV5).has("growthPassThrough"));
  assert.ok(!inactiveInputs(LEVERS).has("growthPassThrough"));
  assert.equal(digest(calculate({ ...syntheticV5, memberGrowth: 9, growthPassThrough: 40 })), digest(calculate(syntheticV5)));
  const e = catalogEntry("growthPassThrough");
  assert.equal(e?.builder.question, "How much of the member's growth does the fee pass on?");
  assert.equal(e?.builder.stage, 2);
});

test("growth by case: memberGrowth and capabilityGrowth belong to the scenario axis, so a business scenario can carry them", () => {
  // Ralph, 2026-12-18: the Downside, Plan and Upside Cases set member and capability growth (0/10/20%).
  assert.equal(axisOf("memberGrowth"), "scenario");
  assert.equal(axisOf("capabilityGrowth"), "scenario");
  assert.deepEqual(validateAxisPatch("scenario", { memberGrowth: 7, capabilityGrowth: 3 }), { memberGrowth: 7, capabilityGrowth: 3 });
  // The pass-through and the cap are contract terms: they stay with the member profile, not the case.
  assert.equal(axisOf("growthPassThrough"), "profile");
  assert.equal(axisOf("capabilityCap"), "profile");
});
