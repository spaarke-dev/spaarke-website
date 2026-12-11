/**
 * BP-01 commercial mode (BP-02 FR-78, task 083). Synthetic v5 inputs only;
 * failures name the case and measure, never a value from a set.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";
import { network as networkV5 } from "@/lib/scenario/investor-v5";
import { syntheticV5, syntheticV5Catalogue } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { CommercialPatchError, effectiveCommercial, patchSection, splitV5Inputs } from "./commercial";
import { assertSameMode, ComparabilityError, varianceBridge, MEASURES } from "./compare";
import { calculatePlan } from "./engine";
import { hasShortfall, reviewChecklist } from "./approval";
import { missingForApproval } from "./edit";
import { buildReport } from "./reports";
import { composeResultSet, resultHash } from "./results";
import { aggregateProvider, commercialProvider, providerFor } from "./network";
import { seedFromV5Set } from "./seed";
import { planSensitivities } from "./sensitivities";
import { planFixture } from "./test-fixture";
import { PLAN_COMMERCIAL_ENGINE, PLAN_OPERATING_ENGINE, SECTION_KEYS, accountsFor, type PlanInputsV2, type PlanRecord, type PlanScenario } from "./types";
import { PlanInputError, validatePlanInputs, validateScenarios } from "./validate";

const TOL = 1e-6;
const set = (inputs: InvestorV5Inputs, presets: { id: string; label: string; inputs: Partial<InvestorV5Inputs> }[] = []) => ({ inputs, presets, reference: undefined, defaultPreset: undefined });
const seeded = (inputs: InvestorV5Inputs = syntheticV5) => seedFromV5Set(set(inputs)).inputs as PlanInputsV2;
const close = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) <= TOL * Math.max(1, Math.abs(b)), what);

test("a v5 set seeds a schema-2 plan that validates and keeps each term in one place", () => {
  const s = seedFromV5Set(
    set(syntheticV5, [
      { id: "premium-stress", label: "Premium stress", inputs: { costDecline: 1, launchDelay: 2, collectionLag: 1, costPersonnel: 1600 } },
      { id: "neutral", label: "Neutral", inputs: { priceAdjustment: 0, baseFee: 2000 } },
    ]),
  );
  const p = s.inputs as PlanInputsV2;
  assert.equal(p.schemaVersion, 2);
  assert.deepStrictEqual(validatePlanInputs(p), p, "the seeded plan validates and comes back equal");
  for (const k of SECTION_KEYS) assert.ok(!(k in p.operating.drivers), `drivers hold no section key (${k})`);
  assert.equal(p.commercial.pricing.basis, "relative");
  assert.deepStrictEqual(p.commercial.costLines.map((l) => l.id), ["personnel", "technology", "other"]);
  assert.equal(p.financing.events[0].id, "seed", "fixed-seed funding seeds a proposed seed event");
  assert.equal(p.financing.events[0].status, "proposed");
  assert.deepStrictEqual(s.scenarios.map((x) => x.id), ["base", "premium-stress", "neutral"]);
  assert.equal(validateScenarios(s.scenarios, p).length, 3, "the presets validate as scenarios");
});

test("the commercial provider reproduces the investor-v5 network, relative and catalog pricing, every billing term", () => {
  for (const [name, a] of [
    ["relative", syntheticV5],
    ["catalogue", syntheticV5Catalogue],
    ["relative with lag and escalation", { ...syntheticV5, collectionLag: 2, feeEscalation: 3, costDecline: 4 }],
    ["quarterly advance billing", { ...syntheticV5, baseBilling: 1, advanceMonths: 3, collectionLag: 1 }],
    ["catalog, annual advance base and arrears options", { ...syntheticV5Catalogue, baseBilling: 1, advanceMonths: 12, optionBilling: 2, collectionLag: 2 }],
  ] as const) {
    const p = seeded(a);
    const rows = networkV5(a).rows;
    const months = commercialProvider.calculate(p).months;
    const r = calculatePlan(p, undefined, "test");
    assert.equal(r.operatingEngineVersion, PLAN_COMMERCIAL_ENGINE, `${name}: runs on the v5 engine`);
    for (let i = 0; i < 60; i++) {
      const m = months[i];
      const delivery = m.delivery.personnel + m.delivery.technology + m.delivery.other;
      close(m.revenue, rows[i].revenue, `${name}: revenue, month ${i + 1}`);
      close(delivery, rows[i].delivery, `${name}: delivery, month ${i + 1}`);
      close(m.collected, rows[i].collected, `${name}: collections, month ${i + 1}`);
      close(m.billing!.billed, rows[i].billed, `${name}: billed, month ${i + 1}`);
      const bs = r.statements.months[i].values;
      close(bs["bs.ar"], rows[i].receivables, `${name}: receivables, month ${i + 1}`);
      close(bs["bs.contractAssets"], rows[i].contractAssets, `${name}: contract assets, month ${i + 1}`);
      close(bs["bs.contractLiabilities"], rows[i].contractLiabilities, `${name}: contract liabilities, month ${i + 1}`);
      assert.equal(m.active, rows[i].live, `${name}: live firms, month ${i + 1}`);
      // The seed has no reference tables, so the plan runs the legacy aggregate central budget: EBITDA is the lab's.
      close(r.statements.months[i].values["pl.ebitda"], rows[i].ebitda, `${name}: EBITDA, month ${i + 1}`);
    }
  }
});

test("every statement check passes every month over 1,000 commercial-mode variations, advance and arrears billing included", () => {
  let seedN = 7;
  const rnd = () => ((seedN = (seedN * 48271) % 2147483647) / 2147483647);
  let advance = 0;
  let liabilities = 0;
  for (let n = 0; n < 1000; n++) {
    const a: InvestorV5Inputs = {
      ...(n % 2 ? syntheticV5Catalogue : syntheticV5),
      priceAdjustment: Math.round(rnd() * 30 - 10),
      feeEscalation: Math.round(rnd() * 6),
      costPersonnel: 800 + rnd() * 1200,
      costDecline: Math.round(rnd() * 8),
      collectionLag: Math.floor(rnd() * 4),
      activationRamp: 1 + Math.floor(rnd() * 12),
      launchDelay: Math.floor(rnd() * 6),
      resourceFloor: rnd() < 0.3 ? 2500 : 0,
      assuranceCost: rnd() < 0.3 ? 50 : 0,
      baseBilling: Math.floor(rnd() * 3),
      optionBilling: Math.floor(rnd() * 3),
      advanceMonths: 1 + Math.floor(rnd() * 12),
    };
    const p = seeded(a);
    // Some variations stop or slow a cohort, so contracts end and lags differ between cohorts.
    if (rnd() < 0.3) p.operating.cohortOverrides = [{ cohort: 1, stopMonth: 20 + Math.floor(rnd() * 30), collectionLag: Math.floor(rnd() * 3) }];
    const r = calculatePlan(p, undefined, "fuzz");
    for (const c of r.checks) assert.notEqual(c.status, "fail", `variation ${n}: ${c.id}`);
    assert.equal(r.checks.find((c) => c.id === "contract-balances")?.status, "pass", `variation ${n}: contract balances checked`);
    if (a.baseBilling === 1) advance++;
    if (r.statements.months.some((m) => m.values["bs.contractLiabilities"] > 1e-6)) liabilities++;
  }
  assert.ok(advance > 200 && liabilities > 200, "the variations exercise advance billing and contract liabilities");
});

test("legacy plans carry no contract balances and do not show them", () => {
  const r = calculatePlan(planFixture, undefined, "x");
  for (const m of r.statements.months) {
    assert.equal(m.values["bs.contractAssets"], 0);
    assert.equal(m.values["bs.contractLiabilities"], 0);
  }
  assert.ok(!accountsFor(planFixture).some((a) => a.id.includes("contract")), "legacy views and exports leave the rows out");
  assert.ok(accountsFor(seeded()).some((a) => a.id === "bs.contractLiabilities"), "commercial-mode views show them");
});

test("legacy plans keep their engine and provider", () => {
  assert.equal(providerFor(planFixture), aggregateProvider);
  assert.equal(calculatePlan(planFixture, undefined, "x").operatingEngineVersion, PLAN_OPERATING_ENGINE);
  assert.throws(() => aggregateProvider.calculate(seeded()), /commercial-mode plan/);
  assert.throws(() => commercialProvider.calculate(planFixture), /legacy-mode plan/);
});

test("comparisons, bridges and sensitivities refuse mixed engines", () => {
  const v2 = seeded();
  assert.throws(() => assertSameMode(v2, planFixture, "The reference"), ComparabilityError);
  assert.throws(() => varianceBridge(planFixture, v2, MEASURES[0]), ComparabilityError);
  const legacy = calculatePlan(planFixture, undefined, "x");
  assert.throws(() => planSensitivities(v2, undefined, legacy), ComparabilityError);
  const own = calculatePlan(v2, undefined, "x");
  const rows = planSensitivities(v2, undefined, own);
  assert.equal(rows.length, 7);
  assert.ok(rows.every((r) => r.result !== null), "every v5 case runs");
  // A bridge between two commercial-mode plans closes exactly.
  const other = structuredClone(v2);
  other.commercial.pricing.priceAdjustment += 5;
  const b = varianceBridge(v2, other, MEASURES[0]);
  close(b.steps.reduce((s, x) => s + x.delta, 0), b.total, "bridge steps add up");
});

test("scenario patches reach the section: same result as seeding the patched inputs", () => {
  const patch = { priceAdjustment: 3, costPersonnel: 1700, costDecline: 2, launchDelay: 1, seedAmount: 8000 };
  const scenario: PlanScenario = { id: "x", label: "X", kind: "custom", drivers: patch };
  const viaScenario = calculatePlan(seeded(), scenario, "s");
  const viaSeed = calculatePlan(seeded({ ...syntheticV5, ...patch }), undefined, "s");
  for (let i = 0; i < 60; i++) close(viaScenario.statements.months[i].values["pl.ebitda"], viaSeed.statements.months[i].values["pl.ebitda"], `EBITDA, month ${i + 1}`);
  const run = effectiveCommercial(seeded(), scenario);
  assert.equal(run.commercial.funding.seedAmount, 8000);
  assert.ok(run.commercial.costLines.every((l) => l.annualChange === -2), "the cost decline is every planned line's negative change");
});

test("patches that would restructure the section are refused, naming the key", () => {
  const p = seeded();
  // Catalog amounts are ignored in the relative basis, as the investor lab ignores them.
  assert.deepStrictEqual(patchSection(p.commercial, { baseFee: 1 }), p.commercial);
  for (const key of ["pricingBasis", "baseBilling", "dedicatedLoadedCost"] as const) {
    assert.throws(() => patchSection(p.commercial, { [key]: 1 }), (e: unknown) => e instanceof CommercialPatchError && e.key === key, key);
  }
  const cat = seeded(syntheticV5Catalogue);
  assert.equal(patchSection(cat.commercial, { optionFees: 200 }).components.find((c) => c.kind === "option")?.annual, 200);
  assert.throws(() => validateScenarios([{ id: "base", label: "B", kind: "base", drivers: {} }, { id: "y", label: "Y", kind: "custom", drivers: { discount: 5 } }], p), /not an assumption/);
  assert.throws(() => validateScenarios([{ id: "base", label: "B", kind: "base", drivers: {} }, { id: "y", label: "Y", kind: "custom", drivers: { pricingBasis: 1 } }], p), /drivers\.pricingBasis/);
});

test("validation refuses what a commercial-mode plan cannot hold", () => {
  const refused = (mutate: (p: PlanInputsV2 & Record<string, unknown>) => void, path: RegExp) => {
    const p = structuredClone(seeded()) as PlanInputsV2 & Record<string, unknown>;
    mutate(p);
    assert.throws(() => validatePlanInputs(p), (e: unknown) => e instanceof PlanInputError && path.test(e.path), String(path));
  };
  refused((p) => p.commercial.components.push({ ...p.commercial.components[0] }), /^commercial$/);
  refused((p) => p.commercial.costLines.push({ ...p.commercial.costLines[0] }), /^commercial$/);
  refused((p) => ((p.commercial.costLines[0] as unknown as Record<string, unknown>).inFee = true), /costLines\[0\]\.inFee$/);
  refused((p) => (p.operating.cohortOverrides = [{ cohort: 1, fee: 10 } as never]), /cohortOverrides\[0\]\.fee$/);
  refused((p) => ((p.operating as unknown as Record<string, unknown>).deliverySplit = { personnel: 100, technology: 0, other: 0 }), /deliverySplit$/);
  refused((p) => (p.operating.cohortOverrides = [{ cohort: 999 }]), /^operating\.cohortOverrides$/);
  refused((p) => (p.commercial.funding.seedMonth = 61), /seedMonth$/);
  refused((p) => ((p.operating.drivers as unknown as Record<string, number>).discount = 5, delete (p.operating.drivers as Partial<Record<string, number>>).smallCost), /smallCost$/);
  // A legacy plan may not carry a commercial section.
  const legacy = structuredClone(planFixture) as unknown as Record<string, unknown>;
  legacy.commercial = splitV5Inputs(syntheticV5).commercial;
  assert.throws(() => validatePlanInputs(legacy), (e: unknown) => e instanceof PlanInputError && e.path === "commercial");
});

test("a commercial-mode cohort may change its timing only", () => {
  const p = seeded();
  p.operating.cohortOverrides = [{ cohort: 1, stopMonth: 30, activationRamp: 2 }];
  const v = validatePlanInputs(p) as PlanInputsV2;
  const r = calculatePlan(v, undefined, "x");
  assert.ok(r.operating[40].active < calculatePlan(seeded(), undefined, "x").operating[40].active, "the stopped cohort leaves");
  for (const c of r.checks) assert.notEqual(c.status, "fail", c.id);
});

// Private: plans seeded from the approved-to-be v5 sets in the BP-02 package. Skipped unless
// COMMERCIAL_V2_PACKAGE names it; failures name the set file, the preset and the measure, never a value.
const pkg = process.env.COMMERCIAL_V2_PACKAGE?.trim();
const setsDir = pkg ? join(pkg, "sets") : "";
const privateSkip = !pkg ? "COMMERCIAL_V2_PACKAGE is not set" : !existsSync(setsDir) ? "private sets not found" : false;

/** The commercial report tables for a base result, as the CSV and XLSX exports build them. */
function commercialReportTables(inputs: PlanInputsV2, result: ReturnType<typeof calculatePlan>) {
  const record = { planId: "0123456789ab", version: 1, parentVersion: null, name: "Synthetic", status: "draft", seed: { kind: "plan", planId: "000000000000", version: 1 }, locked: false, engineVersion: "x", operatingEngineVersion: "x", inputHash: "h", scenarios: [], createdBy: "t", createdAt: "2026-12-11T00:00:00.000Z", updatedBy: "t", updatedAt: "2026-12-11T00:00:00.000Z" } as unknown as PlanRecord;
  return buildReport(composeResultSet(record, inputs, null, "r", result, null, new Date("2026-12-11T00:00:00Z")), "schedules").tables;
}

test("plans seeded from the private v5 sets pass every check and match the investor lab, every preset", { skip: privateSkip }, () => {
  const files = readdirSync(setsDir).filter((f) => f.endsWith(".json"));
  assert.ok(files.length > 0, "at least one private v5 set");
  for (const f of files) {
    const raw = JSON.parse(readFileSync(join(setsDir, f), "utf8")) as { inputs: InvestorV5Inputs; presets?: { id: string; label: string; inputs: Partial<InvestorV5Inputs> }[] };
    const s = seedFromV5Set(set(raw.inputs, raw.presets ?? []));
    const p = s.inputs as PlanInputsV2;
    assert.deepStrictEqual(validatePlanInputs(p), p, `${f}: the seeded plan validates`);
    validateScenarios(s.scenarios, p);
    for (const scenario of s.scenarios) {
      const what = `${f}, ${scenario.id}`;
      const r = calculatePlan(p, scenario.kind === "base" ? undefined : scenario, "private");
      for (const c of r.checks) assert.notEqual(c.status, "fail", `${what}: ${c.id}`);
      const rows = networkV5({ ...raw.inputs, ...(scenario.drivers as Partial<InvestorV5Inputs>) }).rows;
      for (let i = 0; i < 60; i++) {
        close(r.statements.months[i].values["pl.revenue.external"], rows[i].revenue, `${what}: revenue, month ${i + 1}`);
        close(r.operating[i].collected, rows[i].collected, `${what}: collections, month ${i + 1}`);
        close(r.statements.months[i].values["bs.contractLiabilities"], rows[i].contractLiabilities, `${what}: contract liabilities, month ${i + 1}`);
      }
      // Contract fixture 6: the exports tie to the same result (task 087).
      const tables = commercialReportTables(p, r);
      const line = (id: string, label: string) => tables.find((t) => t.id === id)!.rows.find((x) => x[0] === label)!.slice(1, 61) as number[];
      const earned = line("schedule-commercial-fees", "Earned revenue");
      const assets = line("schedule-commercial-billing-balances", "Contract assets (earned, not yet billed)");
      for (let i = 0; i < 60; i++) {
        close(earned[i], r.statements.months[i].values["pl.revenue.external"], `${what}: exported revenue, month ${i + 1}`);
        close(assets[i], r.statements.months[i].values["bs.contractAssets"], `${what}: exported contract assets, month ${i + 1}`);
      }
    }
  }
});

test("contract fixture 7: approval controls in commercial mode (task 087)", () => {
  const p = seeded();
  // Negative cash flags review: with no funding in cash, the plan shows a shortfall and approval needs a corrective plan.
  const unfunded = structuredClone(p);
  unfunded.financing.events = unfunded.financing.events.map((e) => ({ ...e, included: false }));
  const r = calculatePlan(unfunded, undefined, "x");
  assert.ok(r.funding.firstBreachMonth !== null, "cash goes negative without funding");
  assert.equal(hasShortfall(r), true);
  const liquidity = reviewChecklist({ record: { status: "under-review", locked: false }, inputs: unfunded, result: r, reference: { kind: "current", failingChecks: [] } }).find((c) => c.id === "liquidity")!;
  assert.equal(liquidity.state, "blocked", "the liquidity item blocks approval until a corrective plan is recorded");
  // Missing approved service or cost assumptions flag review: an illustrative cost line blocks approval.
  const flagged = { ...p, illustrative: ["commercial.costLines.0.annual"] };
  assert.ok(missingForApproval(flagged).some((m) => m.path === "illustrative"), "an illustrative input blocks approval");
  // Reproducible output hash: the same inputs give the same result and the same hash; a change gives another.
  assert.deepStrictEqual(calculatePlan(p, undefined, "x"), calculatePlan(structuredClone(p), undefined, "x"));
  assert.equal(resultHash(p, null), resultHash(structuredClone(p), null));
  const moved = structuredClone(p);
  moved.commercial.pricing.feeEscalation += 1;
  assert.notEqual(resultHash(moved, null), resultHash(p, null));
});
