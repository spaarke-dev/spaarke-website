/**
 * Cross-surface reconciliation (BP-03 task 015, contract L6, milestone M1).
 *
 * One exhibit, six surfaces: the lab's network model (and its print pack,
 * which prints the same view), Our Pitch, the Business Plan, the plan's print
 * report, the static export and Print Analysis from a stored snapshot (task
 * 052; every exhibit and mode in components/reports/print-analysis.test.tsx). Each surface builds its result its own way;
 * this suite checks they carry the same metric ids, values, periods, units and
 * series for the same inputs.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate, INVESTOR_V5_ENGINE_VERSION, network } from "@/lib/scenario/investor-v5";
import { syntheticV5, syntheticV5Catalogue } from "@/lib/scenario/commercial/fixtures";
import type { AssumptionSet } from "@/lib/scenario/assumption-sets";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { planResult } from "@/lib/engagement/plan-series";
import { calculatePlan } from "@/lib/plan/engine";
import { planNetworkSource } from "@/lib/plan/exhibit-sources";
import { seedFromV5Set } from "@/lib/plan/seed";
import type { PlanInputsV2 } from "@/lib/plan/types";
import { buildExhibitExport } from "@/components/reports/export";
import { exhibitIdentity } from "@/components/reports/ExhibitView";
import { networkAnnualRevenue as exhibit } from "./exhibits/network-annual-revenue";
import type { NetworkAnnualSource } from "./exhibits/network-annual-revenue";
import { makeSnapshot } from "./snapshot";
import { openPrintSnapshot } from "./print-snapshot";
import { printPlan, PRINT_MODES } from "./print-plan";
import { reportById } from "./registry";

type Carried = { metrics: { id: string; unit: string; value: number | null }[]; series: { id: string; unit: string; values: (number | null)[] }[]; periods: string[]; conclusion: string };

function carried(r: NetworkAnnualSource): Carried {
  return {
    metrics: exhibit.metrics.map((m) => ({ id: m.metricId, unit: m.unit, value: m.read(r) })),
    series: exhibit.series.map((s) => ({ id: s.seriesId, unit: s.unit, values: s.values(r) })),
    periods: [...exhibit.periods],
    conclusion: exhibit.conclusion(r),
  };
}

const close = (a: number | null, b: number | null, what: string) =>
  assert.ok(a !== null && b !== null && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${what}: ${a} vs ${b}`);

function same(name: string, got: Carried, want: Carried) {
  assert.deepEqual(got.metrics.map((m) => [m.id, m.unit]), want.metrics.map((m) => [m.id, m.unit]), `${name}: metric ids and units`);
  got.metrics.forEach((m, i) => close(m.value, want.metrics[i].value, `${name}: ${m.id}`));
  assert.deepEqual(got.series.map((s) => [s.id, s.unit, s.values.length]), want.series.map((s) => [s.id, s.unit, s.values.length]), `${name}: series`);
  got.series.forEach((s, i) => s.values.forEach((v, j) => close(v, want.series[i].values[j], `${name}: ${s.id}[${j}]`)));
  assert.deepEqual(got.periods, want.periods, `${name}: periods`);
  assert.equal(got.conclusion, want.conclusion, `${name}: conclusion`);
}

for (const [label, inputs] of [["synthetic", syntheticV5], ["catalog", syntheticV5Catalogue]] as const) {
  test(`network.annual-revenue reconciles on six surfaces (${label} inputs)`, async () => {
    const set = { engine: "investor-v5", engineVersion: "investor-v5", version: "test", status: "reconciled", inputs } as unknown as AssumptionSet<InvestorV5Inputs>;
    const engine = calculate(inputs);
    const reference = carried(engine);

    // 1. The lab's network model (ResultsV5) and its print pack, which prints the same view.
    same("lab", carried({ network: network(inputs) }), reference);

    // 2. Our Pitch: the served set through planResult.
    const pitch = planResult(set)?.resultFor(exhibit);
    assert.ok(pitch, "Our Pitch has a result");
    same("our-pitch", carried(pitch), reference);

    // 3 and 4. The Business Plan seeded from the same set; the plan print report renders the same source.
    const plan = calculatePlan(seedFromV5Set({ inputs, presets: [], reference: undefined, defaultPreset: undefined }).inputs as PlanInputsV2, undefined, "test");
    same("plan and plan print", carried(planNetworkSource(plan)), reference);

    // 5. The static export's sidecar.
    const identity = exhibitIdentity(exhibit, { scenarioLabel: "test", asOf: "2026-12-13", versionLine: "test" });
    const { sidecar } = await buildExhibitExport({ exhibit, result: engine, variant: "exhibit", identity, inputHash: "i", outputHash: "o" } as never);
    same(
      "export",
      {
        metrics: sidecar.metrics.map((m) => ({ id: m.metricId, unit: m.unit, value: m.value })),
        series: sidecar.series.map((s) => ({ id: s.seriesId, unit: s.unit, values: s.values })),
        periods: sidecar.periods,
        conclusion: sidecar.conclusion,
      },
      reference,
    );

    // 6. Print Analysis: a stored print snapshot, as written and read back, verified and reopened; printed in Standard and Detailed.
    const stored = JSON.parse(JSON.stringify(makeSnapshot({ engine: "investor-v5", engineVersion: INVESTOR_V5_ENGINE_VERSION, inputs, outputs: engine })));
    const opened = openPrintSnapshot(stored);
    assert.ok(opened.ok, "the stored print verifies");
    same("print analysis", carried(opened.result), reference);
    // Printed inside its report's chapter (the report's Analysis, which reads the same result).
    for (const mode of PRINT_MODES.filter((m) => m !== "executive"))
      assert.ok(
        printPlan(mode, "investor").some((e) => (e.kind === "exhibit" && e.exhibitId === exhibit.exhibitId) || (e.kind === "report" && (reportById(e.reportId)?.exhibits ?? []).includes(exhibit.exhibitId))),
        `${mode} prints ${exhibit.exhibitId}`,
      );
  });
}
