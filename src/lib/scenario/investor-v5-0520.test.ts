/**
 * Engine 05.20 (owner, 2026-12-16): the sized funding requirement holds the
 * minimum cash balance on top of the reserve. Synthetic figures only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5, syntheticV5Catalogue, syntheticV5Mix } from "./commercial/fixtures";
import type { InvestorV5Inputs } from "./commercial/types";
import { calculate } from "./investor-v5";
import { ENGINE_RELEASES } from "./versions";

const close = (a: number, b: number, msg?: string) => assert.ok(Math.abs(a - b) < 1e-6, `${msg ?? ""} ${a} vs ${b}`);

test("05.20: the requirement is the peak need with the reserve, plus the minimum cash balance, less opening cash", () => {
  assert.equal(ENGINE_RELEASES["investor-v5"], "05.24");
  for (const fx of [syntheticV5, syntheticV5Catalogue, syntheticV5Mix]) {
    const f = calculate(fx).network.funding;
    const reserve = (f.reservePercent ?? 0) / 100;
    const floor = f.minimumLiquidity ?? 0;
    const opening = f.openingCash ?? 0;
    close(f.autoRaise60, Math.max(0, f.peak60 * (1 + reserve) + floor - opening), "60-month");
    close(f.autoRaise24, Math.max(0, f.peak24 * (1 + reserve) + floor - opening), "24-month");
  }
});

test("05.20: with no minimum cash balance the requirement is the 05.19 sizing", () => {
  const f = calculate({ ...syntheticV5, minimumLiquidity: 0 } as InvestorV5Inputs).network.funding;
  close(f.autoRaise60, Math.max(0, f.peak60 * (1 + (f.reservePercent ?? 0) / 100) - (f.openingCash ?? 0)));
});

test("05.20: raising the requirement in month 1 leaves cash at its lowest at the minimum plus the reserve", () => {
  const probe = calculate(syntheticV5).network.funding;
  const seeded = calculate({ ...syntheticV5, fundingMode: 0, seedAmount: probe.autoRaise60, seedMonth: 1 } as InvestorV5Inputs).network.funding;
  const floor = seeded.minimumLiquidity ?? 0;
  close(seeded.troughCash, floor + (seeded.peak60 * (seeded.reservePercent ?? 0)) / 100, "trough");
  assert.equal(seeded.minimumBreaches, 0, "never below the minimum");
});
