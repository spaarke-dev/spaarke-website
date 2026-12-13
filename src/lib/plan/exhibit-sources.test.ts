import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5, syntheticV5Catalogue } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { networkAnnualRevenue } from "@/lib/reports/exhibits/network-annual-revenue";
import { calculatePlan } from "./engine";
import { EXHIBIT_BINDINGS, planNetworkSource } from "./exhibit-sources";
import { exhibitById } from "@/lib/reports/registry";
import { seedFromV5Set } from "./seed";
import type { PlanInputsV2 } from "./types";

const set = (inputs: InvestorV5Inputs) => ({ inputs, presets: [], reference: undefined, defaultPreset: undefined });
const close = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${what}: ${a} vs ${b}`);

for (const [name, inputs] of [["synthetic", syntheticV5], ["catalogue", syntheticV5Catalogue]] as const) {
  test(`network.annual-revenue: a plan seeded from the ${name} set matches the lab`, () => {
    const lab = calculate(inputs);
    const plan = calculatePlan(seedFromV5Set(set(inputs)).inputs as PlanInputsV2, undefined, "test");
    const fromPlan = planNetworkSource(plan);
    const e = networkAnnualRevenue;
    for (const s of e.series) {
      const a = s.values(fromPlan);
      const b = s.values(lab);
      a.forEach((v, i) => close(v ?? 0, b[i] ?? 0, `${s.seriesId} year ${i + 1}`));
    }
    for (const m of e.metrics) close(m.read(fromPlan) ?? 0, m.read(lab) ?? 0, m.metricId);
    assert.equal(e.conclusion(fromPlan), e.conclusion(lab));
  });
}

test("exhibit bindings point at registered exhibits", () => {
  for (const [tableId, exhibitId] of Object.entries(EXHIBIT_BINDINGS)) {
    assert.ok(exhibitById(exhibitId), `${tableId} -> ${exhibitId} is registered`);
  }
});