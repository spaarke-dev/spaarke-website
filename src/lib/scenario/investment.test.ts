/**
 * The R6 investment module (BP-03 task 070). Synthetic fixture: the structure
 * follows the design's worked example; every figure is invented and none
 * comes from a private set (contract C4).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { calculate } from "./investor-v5";
import { syntheticV5 } from "./commercial/fixtures";
import {
  EBITDA_YEAR,
  EV_FLOOR_RULE,
  investment,
  InvestmentInputError,
  netDebtOf,
  ownershipBridge,
  QUALIFICATIONS,
  readEngine,
  simpleIrr,
  validateInvestmentInputs,
  type EbitdaCase,
  type InvestmentInputs,
} from "./investment";

const here = dirname(fileURLToPath(import.meta.url));
const near = (x: number, y: number, tol = 1e-9) => assert.ok(Math.abs(x - y) <= tol, `${x} is not ${y}`);

/** Invented inputs in the worked example's shape: cap-only SAFE, one later round. */
const inputs: InvestmentInputs = {
  multiples: { low: 6, mid: 10, high: 14 },
  netDebt: "model",
  safeAmount: 400,
  valuationCap: 25000,
  capBasis: "postMoney",
  optionPoolIncrease: 0,
  laterRoundDilution: [25],
  exitYears: 4,
};

const scenario: EbitdaCase = {
  analysis: true,
  label: "Scenario",
  year: EBITDA_YEAR,
  ebitda: 9000,
  cashEnd: 3000,
  funding: { mode: "fixedSeed", seedAmount: 7000, autoRaise24: 6500, troughCash: 400 },
};
const downside: EbitdaCase = { ...scenario, label: "Downside", ebitda: 2500, cashEnd: -1500 };

test("the worked example's structure: ownership at the cap, dilution, proceeds, MOIC and IRR", () => {
  const out = investment(inputs, [scenario]);
  near(out.ownership.atCap, 400 / 25000); // 1.6%
  assert.equal(out.ownership.withDiscount, null);
  assert.equal(out.ownership.conversionBasis, "cap");
  near(out.ownership.postDilution, 0.016 * 0.75); // 1.2%
  const mid = out.matrix[0][1];
  assert.equal(mid.level, "mid");
  near(mid.enterpriseValue, 90000);
  near(mid.netDebt, -3000);
  near(mid.equityValue, 93000);
  near(mid.proceeds, 0.012 * 93000);
  near(mid.moic, (0.012 * 93000) / 400);
  near(mid.irr, Math.pow(mid.moic, 1 / 4) - 1);
  assert.equal(mid.evFloored, false);
});

test("the matrix is multiples by EBITDA cases", () => {
  const out = investment(inputs, [scenario, downside]);
  assert.equal(out.matrix.length, 2);
  assert.deepEqual(out.matrix.map((row) => row.map((c) => c.multiple)), [[6, 10, 14], [6, 10, 14]]);
  assert.deepEqual(out.matrix.map((row) => row[0].caseLabel), ["Scenario", "Downside"]);
  // Downside: net debt from negative closing cash reduces equity value.
  const d = out.matrix[1][2];
  near(d.enterpriseValue, 2500 * 14);
  near(d.netDebt, 1500);
  near(d.equityValue, 35000 - 1500);
  // Proceeds rise with the multiple.
  for (const row of out.matrix) assert.ok(row[0].proceeds < row[1].proceeds && row[1].proceeds < row[2].proceeds);
});

test("pre-money cap: ownership is amount / (cap + amount)", () => {
  const b = ownershipBridge({ ...inputs, capBasis: "preMoney" });
  near(b.atCap, 400 / 25400);
});

test("a discount applies only when the discounted round price is below the cap", () => {
  const low = ownershipBridge({ ...inputs, pricedRoundValuation: 28000, safeDiscount: 20 }); // 22,400 < 25,000
  near(low.withDiscount!, 400 / 22400);
  assert.equal(low.conversionBasis, "discountedRound");
  near(low.atConversion, 400 / 22400);
  near(low.postDilution, (400 / 22400) * 0.75);
  const high = ownershipBridge({ ...inputs, pricedRoundValuation: 40000, safeDiscount: 20 }); // 32,000 > cap
  assert.equal(high.withDiscount, null);
  assert.equal(high.conversionBasis, "cap");
  near(high.atConversion, 400 / 25000);
});

test("the option pool and each later round dilute in order, and the SAFE is not counted twice", () => {
  const b = ownershipBridge({ ...inputs, optionPoolIncrease: 10, laterRoundDilution: [20, 15] });
  near(b.atConversion, 0.016);
  near(b.afterOptionPool, 0.016 * 0.9);
  near(b.postDilution, 0.016 * 0.9 * 0.8 * 0.85);
  assert.deepEqual(b.steps.map((s) => s.label), ["Option pool increase", "Later round 1", "Later round 2"]);
  for (let n = 1; n < b.steps.length; n++) near(b.steps[n].before, b.steps[n - 1].after);
  const none = ownershipBridge({ ...inputs, laterRoundDilution: [] });
  near(none.postDilution, none.atCap);
});

test("share counts follow from the ownership when pre-money shares are given", () => {
  const b = ownershipBridge({ ...inputs, preMoneyShares: 9_840_000 });
  near(b.shares!.postMoney, 9_840_000 / (1 - 0.016), 1e-6);
  near(b.shares!.conversion / b.shares!.postMoney, 0.016);
  assert.equal(ownershipBridge(inputs).shares, null);
});

test("net debt treatments", () => {
  near(netDebtOf(inputs, scenario), -3000);
  near(netDebtOf({ ...inputs, netDebt: "modelDebtOnly" }, scenario), 0);
  near(netDebtOf({ ...inputs, netDebt: "modelDebtOnly" }, downside), 1500);
  near(netDebtOf({ ...inputs, netDebt: "override", netDebtOverride: 2000 }, scenario), 2000);
});

test("negative EBITDA: EV is floored at zero by the stated rule; with no net cash, proceeds are zero, MOIC 0, IRR -100%", () => {
  const loss: EbitdaCase = { ...scenario, label: "Loss", ebitda: -1200, cashEnd: -800 };
  const out = investment(inputs, [loss]);
  for (const c of out.matrix[0]) {
    assert.equal(c.evFloored, true);
    assert.equal(c.enterpriseValue, 0);
    assert.equal(c.equityValue, 0);
    assert.equal(c.proceeds, 0);
    assert.equal(c.moic, 0);
    assert.equal(c.irr, -1);
  }
  assert.match(out.evFloorRule, /floored at zero/);
  assert.equal(out.evFloorRule, EV_FLOOR_RULE);
});

test("total loss: EV at or below net debt gives zero equity and MOIC 0", () => {
  const out = investment({ ...inputs, netDebt: "override", netDebtOverride: 9000 * 14 }, [scenario]);
  for (const c of out.matrix[0]) {
    assert.equal(c.equityValue, 0);
    assert.equal(c.proceeds, 0);
    assert.equal(c.moic, 0);
    assert.equal(c.irr, -1);
  }
});

test("simple IRR is MOIC^(1/years) - 1", () => {
  near(simpleIrr(1, 5), 0);
  near(simpleIrr(4, 2), 1);
  near(simpleIrr(2.5, 3), Math.pow(2.5, 1 / 3) - 1);
  assert.equal(simpleIrr(0, 5), -1);
});

test("every output is labeled analysis and carries the qualifications", () => {
  const out = investment(inputs, [scenario, downside]);
  assert.equal(out.analysis, true);
  assert.equal(out.ownership.analysis, true);
  for (const c of out.cases) assert.equal(c.analysis, true);
  for (const row of out.matrix) for (const c of row) assert.equal(c.analysis, true);
  const q = out.qualifications.join(" ");
  assert.match(q, /Illustrative/);
  assert.match(q, /not a valuation opinion/);
  assert.match(q, /Total loss is possible/);
  assert.doesNotMatch(q, /offer/i, "never described as an offer of securities");
  assert.doesNotMatch(q + EV_FLOOR_RULE, /\u2014/, "no em dashes");
  assert.equal(out.qualifications, QUALIFICATIONS);
});

test("validation names the field and defaults nothing silently", () => {
  const bad = (patch: Record<string, unknown>, re: RegExp) =>
    assert.throws(() => validateInvestmentInputs({ ...inputs, ...patch }), (e: unknown) => e instanceof InvestmentInputError && re.test((e as Error).message));
  bad({ multiples: { low: 10, mid: 10, high: 14 } }, /rise/);
  bad({ multiples: { low: 0, mid: 10, high: 14 } }, /multiples\.low/);
  bad({ multiples: undefined }, /multiples/);
  bad({ netDebt: "assume" }, /netDebt/);
  bad({ netDebt: "override" }, /netDebtOverride/);
  bad({ netDebtOverride: 5 }, /override treatment only/);
  bad({ safeAmount: 0 }, /safeAmount/);
  bad({ safeAmount: 30000 }, /below a post-money/);
  bad({ valuationCap: Number.NaN }, /valuationCap/);
  bad({ capBasis: undefined }, /capBasis/);
  bad({ safeDiscount: 20 }, /needs pricedRoundValuation/);
  bad({ pricedRoundValuation: 30000 }, /needs a safeDiscount/);
  bad({ safeDiscount: 100, pricedRoundValuation: 30000 }, /safeDiscount/);
  bad({ optionPoolIncrease: undefined }, /optionPoolIncrease/);
  bad({ laterRoundDilution: undefined }, /laterRoundDilution/);
  bad({ laterRoundDilution: [10, 100] }, /laterRoundDilution 2/);
  bad({ exitYears: 0 }, /exitYears/);
  bad({ preMoneyShares: -1 }, /preMoneyShares/);
  assert.throws(() => investment(inputs, []), /one to four/);
  assert.throws(() => investment(inputs, [{ ...scenario, ebitda: Number.NaN }]), /readEngine/);
  // The documented optional fields stay absent rather than defaulted.
  const v = validateInvestmentInputs(inputs);
  assert.equal("safeDiscount" in v, false);
  assert.equal("pricedRoundValuation" in v, false);
  assert.equal("netDebtOverride" in v, false);
});

test("reads Year 5 EBITDA and cash from the engine and never feeds back", () => {
  const outputs = calculate(syntheticV5);
  const before = JSON.stringify(outputs);
  const c = readEngine(outputs, "Scenario");
  assert.equal(c.ebitda, outputs.network.annual[4].ebitda);
  assert.equal(c.cashEnd, outputs.network.annual[4].cashEnd);
  assert.equal(c.funding.autoRaise24, outputs.network.funding.autoRaise24);
  assert.equal(c.funding.troughCash, outputs.network.funding.troughCash);
  assert.equal(c.funding.seedAmount, outputs.network.funding.seedAmount);
  const out = investment(inputs, [c]);
  assert.equal(out.matrix[0][0].ebitda, outputs.network.annual[4].ebitda);
  assert.equal(JSON.stringify(outputs), before, "the engine's outputs are unchanged");
});

test("the module is pure: no React, storage, node or engine-internal imports, and the engine does not import it", () => {
  const text = readFileSync(join(here, "investment.ts"), "utf8");
  const imports = [...text.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);
  assert.deepEqual(imports.sort(), ["./investor-dilution", "./investor-v5"]);
  assert.match(text, /import type \{ InvestorV5Outputs \} from "\.\/investor-v5"/, "the engine is a type-only import");
  assert.doesNotMatch(readFileSync(join(here, "investor-v5.ts"), "utf8"), /investment["']/);
});
