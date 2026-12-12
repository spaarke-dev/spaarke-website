/**
 * Commercial mode in the Business Planning Lab (BP-02 FR-78, task 085):
 * the assumption groups, the shared seed, illustrative flags and the funding
 * switch. Synthetic v5 inputs only; failures name the case, never a value.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5, syntheticV5Catalogue } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { assumptionGroups, groupPaths, type FieldDef } from "../../components/plan/assumptions/groups";
import { eventsFor } from "../../components/plan/funding/FundingChoice";
import { hasShortfall, reviewChecklist } from "./approval";
import { planAssurance } from "./assurance";
import { workflowLedger } from "@/lib/scenario/commercial/productivity";
import { CommercialPatchError, patchSection } from "./commercial";
import { applyEdits, getAt, missingForApproval } from "./edit";
import { calculatePlan } from "./engine";
import { seedFromV5Set } from "./seed";
import { AUTO_EVENT_ID, SEED_EVENT_ID, SECTION_KEYS, type PlanInputsV2, type PlanRecord } from "./types";
import { PlanInputError, validatePlanInputs, validateScenarios } from "./validate";
import { planFixture } from "./test-fixture";

const seeded = (a: InvestorV5Inputs = syntheticV5) => seedFromV5Set({ inputs: a, presets: [], reference: undefined, defaultPreset: undefined }).inputs as PlanInputsV2;
const fields = (p: PlanInputsV2): FieldDef[] => assumptionGroups(p).flatMap((g) => g.fields);
const field = (p: PlanInputsV2, path: string) => fields(p).find((f) => f.path === path)!;
const edit = (p: PlanInputsV2, f: FieldDef, v: unknown) => applyEdits(p, f.edits ? f.edits(v, p) : [[f.path, v]]);

test("commercial groups show the section and no v4 fee, margin or split input", () => {
  for (const [name, a] of [
    ["relative", syntheticV5],
    ["catalog", syntheticV5Catalogue],
  ] as const) {
    const p = seeded(a);
    const paths = assumptionGroups(p).flatMap(groupPaths);
    assert.equal(new Set(paths).size, paths.length, `${name}: paths are unique`);
    // Opening balances are entered later as a set; every other path is a seeded input.
    for (const path of paths.filter((x) => !x.startsWith("openingBalances."))) assert.notEqual(getAt(p, path), undefined, `${name}: ${path} exists`);
    for (const k of ["discount", "feeDecline", "initialMargin", "costDecline", "transferable", "deliveryFloor", ...SECTION_KEYS]) {
      assert.ok(!paths.includes(`operating.drivers.${k}`), `${name}: no driver ${k}`);
    }
    assert.ok(!paths.some((x) => x.startsWith("operating.deliverySplit")), `${name}: no delivery split`);
    for (const id of ["pricing", "costs", "billing", "funding-choice"]) assert.ok(assumptionGroups(p).some((g) => g.id === id), `${name}: group ${id}`);
    assert.ok(p.commercial.costLines.every((_, i) => paths.includes(`commercial.costLines.${i}.annual`)), `${name}: every cost line is editable`);
    assert.ok(p.commercial.components.every((_, i) => paths.includes(`commercial.components.${i}.billing`)), `${name}: every component has its billing term`);
  }
  // The relative basis prices the base from the baseline; it is not an input there.
  assert.ok(!fields(seeded()).some((f) => f.path === "commercial.components.0.annual"));
  assert.ok(fields(seeded()).some((f) => f.path === "commercial.pricing.priceAdjustment"));
  assert.ok(!fields(seeded(syntheticV5Catalogue)).some((f) => f.path === "commercial.pricing.priceAdjustment"));
});

test("every commercial field takes an edit and the plan still calculates and checks", () => {
  const p = seeded(syntheticV5Catalogue);
  for (const f of fields(p)) {
    if (f.derived || f.batch || f.kind !== "number" || !f.path.startsWith("commercial.")) continue;
    const v = Number(getAt(p, f.path));
    const r = edit(p, f, f.unit === "%" ? v + 1 : f.unit === "months" || f.unit === "month" ? Math.max(1, v) : v * 1.1 + 1);
    assert.ok(r.ok, `${f.path}: ${r.ok ? "" : r.error}`);
    if (r.ok) for (const c of calculatePlan(r.inputs, undefined, "x").checks) assert.notEqual(c.status, "fail", `${f.path}: ${c.id}`);
  }
});

test("billing is chosen per component; an advance term starts at one month a block", () => {
  const p = seeded();
  const f = field(p, "commercial.components.0.billing");
  const r = edit(p, f, "advance");
  assert.ok(r.ok);
  const next = r.ok ? (r.inputs as PlanInputsV2) : p;
  assert.equal(next.commercial.components[0].billing, "advance");
  assert.equal(next.commercial.components[0].advanceMonths, 1);
  assert.ok(fields(next).some((x) => x.path === "commercial.components.0.advanceMonths"), "the block length appears for an advance term");
  assert.ok(calculatePlan(next, undefined, "x").statements.months.some((m) => m.values["bs.contractLiabilities"] > 0), "advance billing creates contract liabilities");
});

test("the seed is entered once: either field moves both, and a mismatch is refused", () => {
  const p = seeded();
  const seed = p.financing.events.findIndex((e) => e.id === SEED_EVENT_ID);
  assert.ok(seed >= 0);
  for (const [path, event] of [
    ["commercial.funding.seedAmount", "proceeds"],
    [`financing.events.${seed}.proceeds`, "proceeds"],
  ] as const) {
    const r = edit(p, field(p, path), 1234);
    assert.ok(r.ok, path);
    if (!r.ok) continue;
    const n = r.inputs as PlanInputsV2;
    assert.equal(n.commercial.funding.seedAmount, 1234, `${path}: funding choice`);
    assert.equal(n.financing.events[seed][event], 1234, `${path}: seed event`);
  }
  const month = edit(p, field(p, "commercial.funding.seedMonth"), 9);
  assert.ok(month.ok && month.inputs.financing.events[seed].month === 9);
  const alone = applyEdits(p, [[`financing.events.${seed}.proceeds`, 1]]);
  assert.equal(alone.ok, false, "the event alone cannot drift from the funding choice");
  const raw = structuredClone(p);
  raw.financing.events[seed].proceeds += 1;
  assert.throws(() => validatePlanInputs(raw), (e: unknown) => e instanceof PlanInputError && e.path === `financing.events[${seed}].proceeds`);
});

test("a scenario that changes the seed moves cash; one that switches the funding mode is refused", () => {
  const p = seeded();
  const base = calculatePlan(p, undefined, "x");
  const more = calculatePlan(p, { id: "s", label: "S", kind: "custom", drivers: { seedAmount: p.commercial.funding.seedAmount + 500 } }, "x");
  const m = p.commercial.funding.seedMonth - 1;
  assert.ok(Math.abs(more.statements.months[m].values["cf.equity"] - base.statements.months[m].values["cf.equity"] - 500) < 1e-6, "the seed event follows the scenario");
  assert.throws(() => patchSection(p.commercial, { fundingMode: 1 }), (e: unknown) => e instanceof CommercialPatchError && e.key === "fundingMode");
});

test("switching the funding mode decides which proposed event enters cash", () => {
  const p = seeded();
  const auto = eventsFor(p, "autoSized", 4321);
  const r = applyEdits(p, [["commercial.funding.mode", "autoSized"], ["financing.events", auto]]);
  assert.ok(r.ok, r.ok ? "" : r.error);
  const a = r.ok ? (r.inputs as PlanInputsV2) : p;
  assert.equal(a.financing.events.find((e) => e.id === SEED_EVENT_ID)?.included, false);
  const ie = a.financing.events.find((e) => e.id === AUTO_EVENT_ID)!;
  assert.ok(ie.included && ie.proceeds === 4321 && ie.status === "proposed", "the auto-sized raise is proposed at the requirement");
  // Back to the fixed seed: the seed event returns at the funding choice's amount and month.
  const back = applyEdits(a, [["commercial.funding.mode", "fixedSeed"], ["financing.events", eventsFor(a, "fixedSeed", null)]]);
  assert.ok(back.ok);
  const b = back.ok ? (back.inputs as PlanInputsV2) : a;
  const s = b.financing.events.find((e) => e.id === SEED_EVENT_ID)!;
  assert.ok(s.included && s.proceeds === b.commercial.funding.seedAmount && s.month === b.commercial.funding.seedMonth);
  assert.equal(b.financing.events.find((e) => e.id === AUTO_EVENT_ID)?.included, false);
  // Both events can not be in cash at once.
  const both = structuredClone(b);
  both.financing.events.find((e) => e.id === AUTO_EVENT_ID)!.included = true;
  assert.throws(() => validatePlanInputs(both), PlanInputError);
});

test("an input flagged illustrative blocks approval until it is confirmed", () => {
  const p = seeded();
  const material = fields(p).filter((f) => f.material).map((f) => f.path);
  assert.ok(material.includes("commercial.pricing.comparableBaseline") && material.some((x) => x.startsWith("commercial.costLines.")), "material inputs can be flagged");
  const flagged = applyEdits(p, [["illustrative", ["commercial.costLines.0.annual"]]]);
  assert.ok(flagged.ok);
  const f = flagged.ok ? (flagged.inputs as PlanInputsV2) : p;
  const req = missingForApproval(f).find((r) => r.path === "illustrative");
  assert.ok(req && req.anchor === "commercial.costLines.0.annual", "the requirement links to the flagged input");
  const record = { status: "draft", correctivePlan: null } as unknown as PlanRecord;
  const list = reviewChecklist({ record, inputs: f, result: calculatePlan(f, undefined, "x"), reference: { kind: "missing" } } as Parameters<typeof reviewChecklist>[0]);
  assert.equal(list.find((i) => i.id === "commercial")?.state, "blocked");
  assert.equal(validatePlanInputs(f).schemaVersion, 2);
  for (const bad of [["no.such.input"], ["commercial.costLines.0.annual", "commercial.costLines.0.annual"], ["commercial.costLines"]]) {
    assert.equal(applyEdits(p, [["illustrative", bad]]).ok, false, `refused: ${bad.join(", ")}`);
  }
  const cleared = applyEdits(f, [["illustrative", []]]);
  assert.ok(cleared.ok && !missingForApproval(cleared.inputs).some((r) => r.path === "illustrative"));
});

test("a catalog patch that sets one overage term adds a complete overage component", () => {
  const cat = seeded({ ...syntheticV5Catalogue, overageRate: 0, expectedUnits: 0, includedUnits: 0 });
  assert.ok(!cat.commercial.components.some((c) => c.kind === "overage"), "the fixture starts without overage");
  for (const key of ["includedUnits", "expectedUnits", "overageRate"] as const) {
    const patched = patchSection(cat.commercial, { [key]: 100 });
    const o = patched.components.find((c) => c.kind === "overage")!;
    assert.ok([o.includedUnits, o.expectedUnits, o.unitRate].every((v) => typeof v === "number"), `${key}: every volume term is set`);
    const scenarios = [
      { id: "base", label: "B", kind: "base" as const, drivers: {} },
      { id: "x", label: "X", kind: "custom" as const, drivers: { [key]: 100 } },
    ];
    assert.equal(validateScenarios(scenarios, cat).length, 2, `${key}: the scenario validates`);
  }
});

test("the minimum cash balance is enforced apart from the reserve", () => {
  const p = seeded();
  const r = calculatePlan(p, undefined, "x");
  const f = r.funding;
  assert.equal(f.minimumCash, p.commercial.funding.minimumLiquidity);
  assert.equal(f.restoreMinimum, Math.max(0, p.commercial.funding.minimumLiquidity - f.troughCash));
  // A minimum above the trough leaves a gap, a warning and a liquidity shortfall, whatever the reserve.
  const high = structuredClone(p);
  high.commercial.funding.minimumLiquidity = Math.max(0, f.troughCash) + 1000;
  high.reserve = { kind: "fixed", amount: 0 };
  const h = calculatePlan(high, undefined, "x");
  assert.ok((h.funding.restoreMinimum ?? 0) > 0 && h.funding.restoreReserve === 0);
  assert.ok(h.warnings.some((w) => w.code === "funding.minimum-gap"));
  assert.equal(hasShortfall(h), true);
  // A scenario's minimum is the one checked.
  const s = calculatePlan(high, { id: "s", label: "S", kind: "custom", drivers: { minimumLiquidity: 0 } }, "x");
  assert.equal(s.funding.restoreMinimum, 0);
  // Legacy plans carry no minimum.
  assert.equal(calculatePlan(planFixture, undefined, "x").funding.minimumCash, undefined);
});

test("readiness and capacity: a shortfall blocks approval; older plans without the record still validate (task 092)", () => {
  const p = seeded();
  assert.deepEqual(p.commercial.assurance, { requiredCapacity: 0, providedCapacity: 0, projected: true, qualityBreach: false });
  const required = field(p, "commercial.assurance.requiredCapacity");
  const provided = field(p, "commercial.assurance.providedCapacity");
  const first = edit(p, required, 10);
  assert.ok(first.ok);
  const short = edit(first.inputs as PlanInputsV2, provided, 8);
  assert.ok(short.ok);
  const s = short.inputs as PlanInputsV2;
  const item = (x: PlanInputsV2) =>
    reviewChecklist({ record: { status: "under-review", locked: false }, inputs: x, result: calculatePlan(x, undefined, "x"), reference: { kind: "current", failingChecks: [] } }).find((c) => c.id === "commercial")!;
  assert.equal(item(s).state, "blocked", "a capacity shortfall blocks approval");
  assert.ok(item(s).blocking.some((r) => /Capacity for Delivery resources is below/.test(r)));
  assert.ok(item(p).reasons.some((r) => /Readiness is projected/.test(r)), "projected readiness needs attention");
  // A plan seeded before the record: validates, and an edit creates the record whole.
  const { assurance: _a, ...older } = p.commercial; // eslint-disable-line @typescript-eslint/no-unused-vars
  const old = { ...p, commercial: older } as PlanInputsV2;
  assert.deepStrictEqual(validatePlanInputs(old), old);
  const r = edit(old, provided, 5);
  assert.ok(r.ok);
  assert.deepEqual((r.inputs as PlanInputsV2).commercial.assurance, { requiredCapacity: 0, providedCapacity: 5, projected: true, qualityBreach: false });
  // The gates cost nothing new: the statements are those of the cost lines.
  assert.deepStrictEqual(calculatePlan(old, undefined, "x").statements, calculatePlan(p, undefined, "x").statements);
});

test("a quality or attorney-burden breach withholds claimed savings and blocks approval (task 093, fixture 7)", () => {
  const p = seeded();
  p.operating.drivers.realization = 50;
  const breach = field(p, "commercial.assurance.qualityBreach");
  const r = edit(p, breach, true);
  assert.ok(r.ok);
  const b = r.inputs as PlanInputsV2;
  const item = (x: PlanInputsV2) =>
    reviewChecklist({ record: { status: "under-review", locked: false }, inputs: x, result: calculatePlan(x, undefined, "x"), reference: { kind: "current", failingChecks: [] } }).find((c) => c.id === "commercial")!;
  assert.ok(workflowLedger(p.operating.drivers).cash.net > 0, "the synthetic plan projects savings");
  assert.ok(item(b).blocking.some((m) => /quality or attorney-burden threshold is breached/.test(m)), "the breach blocks approval");
  assert.ok(!item(p).blocking.some((m) => /breached/.test(m)), "no breach, no block");
  const a = planAssurance(b, calculatePlan(b, undefined, "x").operating);
  assert.equal(a.ledger.cash.net, 0, "the claim is withheld");
  assert.equal(a.ledger.cash.withheld, true);
  assert.ok(a.ledger.hours.released > 0, "the hours stay as analysis");
  // No savings claimed: a breach withholds nothing and blocks nothing.
  const none = structuredClone(b);
  none.operating.drivers.realization = 0;
  assert.ok(!item(none).blocking.some((m) => /breached/.test(m)));
});
