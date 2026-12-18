/**
 * Engine 05.22 (owner, 2026-12-16): capitalization in three components, with
 * no percentage reserve, and capital metrics in three distinct categories.
 * Synthetic figures only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5, syntheticV5Catalogue, syntheticV5Mix } from "./commercial/fixtures";
import type { InvestorV5Inputs } from "./commercial/types";
import { calculate } from "./investor-v5";
import { inactiveInputs } from "./inactive-inputs";
import { ENGINE_RELEASES } from "./versions";

const close = (a: number | null | undefined, b: number | null | undefined, msg?: string) =>
  assert.ok(a !== null && a !== undefined && b !== null && b !== undefined && Math.abs(a - b) < 1e-6, `${msg ?? ""} ${a} vs ${b}`);

test("05.22: the components of capitalization add to the funding requirement", () => {
  assert.equal(ENGINE_RELEASES["investor-v5"], "05.24");
  for (const fx of [syntheticV5, syntheticV5Catalogue, syntheticV5Mix]) {
    for (const reserve of [0, 15]) {
      const f = calculate({ ...fx, reserve, minimumLiquidity: 500 } as InvestorV5Inputs).network.funding;
      const opening = f.openingCash ?? 0;
      close(f.requiredOperatingCapital, Math.max(0, f.peak60 - opening), "required operating capital");
      close(f.liquidityReserve, 500, "liquidity reserve");
      close(f.contingencyReserve, (f.peak60 * reserve) / 100, "contingency reserve");
      close(f.minimumCapitalization, f.autoRaise60, "minimum capitalization");
      close((f.requiredOperatingCapital ?? 0) + (f.liquidityReserve ?? 0) + (f.contingencyReserve ?? 0) - (f.openingCashCredit ?? 0), f.autoRaise60, "components add up");
      if (opening === 0) close(f.openingCashCredit, 0, "no credit without opening cash");
    }
  }
});

test("05.22: opening cash beyond the need is credited against the reserves, so the components still reconcile", () => {
  const peak = calculate({ ...syntheticV5, reserve: 0, minimumLiquidity: 500 } as InvestorV5Inputs).network.funding.peak60;
  const f = calculate({ ...syntheticV5, reserve: 0, minimumLiquidity: 500, openingCash: peak + 250 } as InvestorV5Inputs).network.funding;
  close(f.requiredOperatingCapital, 0, "no operating capital required");
  close(f.minimumCapitalization, 250, "minimum capitalization");
  close(f.openingCashCredit, 250, "credit");
  close((f.requiredOperatingCapital ?? 0) + (f.liquidityReserve ?? 0) + (f.contingencyReserve ?? 0) - (f.openingCashCredit ?? 0), f.minimumCapitalization, "reconciles");
});

test("05.22: with no reserve percentage the requirement is the operating need plus the minimum cash balance", () => {
  const f = calculate({ ...syntheticV5, reserve: 0, minimumLiquidity: 500 } as InvestorV5Inputs).network.funding;
  close(f.autoRaise60, Math.max(0, f.peak60 + 500 - (f.openingCash ?? 0)));
});

test("05.22: strategic headroom is the external capital raised above the minimum capitalization", () => {
  const probe = calculate(syntheticV5).network.funding;
  const seed = probe.autoRaise60 + 1234;
  const f = calculate({ ...syntheticV5, fundingMode: 0, seedAmount: seed, seedMonth: 1 } as InvestorV5Inputs).network.funding;
  close(f.externalCapitalRaised, seed, "raised");
  close(f.strategicHeadroom, 1234, "headroom");
});

test("05.22: investment productivity divides by external capital raised; operating efficiency by the operating need; utilization is their ratio", () => {
  const probe = calculate(syntheticV5).network.funding;
  const seed = probe.autoRaise60 * 2;
  const r = calculate({ ...syntheticV5, fundingMode: 0, seedAmount: seed, seedMonth: 1 } as InvestorV5Inputs);
  for (const y of r.metrics.years) {
    close(y.externalCapitalRaised, seed, `Y${y.year} raised`);
    close(y.investmentProductivity.arr, y.arr / seed, `Y${y.year} ARR / raised`);
    close(y.investmentProductivity.crr, y.crr / seed, `Y${y.year} CRR / raised`);
    close(y.investmentProductivity.revenue, y.revenue / seed, `Y${y.year} revenue / raised`);
    close(y.investmentProductivity.ebitda, y.ebitda / seed, `Y${y.year} EBITDA / raised`);
    if (y.capitalConsumed > 0) {
      close(y.operatingEfficiency.arr, y.arr / y.capitalConsumed, `Y${y.year} ARR / need`);
      close(y.capitalUtilization, y.capitalConsumed / seed, `Y${y.year} utilization`);
    }
  }
  // The five-year operating funding need is the 60-month peak need before reserves, not gross expenditure.
  close(r.metrics.years[4].capitalConsumed, Math.max(0, r.network.funding.peak60), "need = peak60");
});

test("05.22: with central cost scaling with revenue, the later central budget inputs are inactive", () => {
  const off = inactiveInputs({ ...syntheticV5, capacityMode: 3 } as InvestorV5Inputs);
  const keys = new Set(off.keys() as Iterable<string>);
  for (const k of ["direct2", "centralGrowth"]) assert.ok(keys.has(k), `${k} inactive`);
  const on = new Set(inactiveInputs({ ...syntheticV5, capacityMode: 0 } as InvestorV5Inputs).keys() as Iterable<string>);
  assert.ok(!on.has("direct2") && !on.has("centralGrowth"), "budget inputs active in budget mode");
});

test("05.22: centralRule names the rule that sets the central cost charged", () => {
  assert.equal(calculate({ ...syntheticV5, capacityMode: 0 } as InvestorV5Inputs).centralRule, "budget");
  assert.equal(calculate({ ...syntheticV5, capacityMode: 3, centralRevenueShare: 5 } as InvestorV5Inputs).centralRule, "revenueShare");
});

test("05.22: with capacity steps after Year 2 the central budget growth is inactive", () => {
  assert.ok([...inactiveInputs({ ...syntheticV5, capacityMode: 1 } as InvestorV5Inputs).keys()].includes("centralGrowth"));
  assert.equal(calculate({ ...syntheticV5, capacityMode: 1 } as InvestorV5Inputs).centralRule, "capacity");
});
