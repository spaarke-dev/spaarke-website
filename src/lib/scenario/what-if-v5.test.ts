/** What-if levers on the commercial-v2 model (BP-02 FR-81), on a converted synthetic fixture; no package figures. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { convertV4Inputs } from "./commercial/convert";
import type { InvestorV5Inputs } from "./commercial/types";
import { contractedFee, validate } from "./investor-v5";
import { firmsBy } from "./levers";
import { fixture } from "./test-fixture";
import { cardText } from "./what-if";
import { approachCaseV5, currentFiguresV5, fundingRisksV5, headlineFiguresV5, LEVER_IDS_V5, LEVERS_V5, runWhatIfV5 } from "./what-if-v5";
import { investorViewsV5 } from "@/components/scenario/investor/views-v5";
import { STEPS_V5, walkthroughV5 } from "@/components/scenario/investor/walkthrough-steps-v5";

const plan: InvestorV5Inputs = convertV4Inputs(fixture).inputs;
const SEED_KEYS = ["fundingMode", "seedAmount", "seedMonth"];

test("the v5 catalog: every lever has figures and a v5 view; none of the v4 pricing levers remain", () => {
  const views = new Set(investorViewsV5.map((v) => v.id));
  for (const id of LEVER_IDS_V5) {
    const def = LEVERS_V5[id];
    assert.ok(def.figures.length > 0 && views.has(def.view as never) && def.describe.length > 10, id);
  }
  for (const gone of ["initial-discount", "fee-reduction", "transferable-spend", "starting-margin"]) assert.ok(!LEVER_IDS_V5.includes(gone as never), gone);
  for (const added of ["price-adjustment", "fee-escalation", "comparable-baseline", "delivery-cost"]) assert.ok(LEVER_IDS_V5.includes(added as never), added);
  assert.ok(LEVER_IDS_V5.every((id) => !/seed|decline/i.test(LEVERS_V5[id].describe)), "no seed lever and no fee decline");
});

test("network-size proposes a validated patch on the launches only", () => {
  const r = runWhatIfV5([{ lever: "network-size", value: 100 }], plan, plan);
  assert.ok(r.ok);
  if (!r.ok) return;
  const next = { ...plan, ...r.card.patch };
  validate(next);
  assert.equal(firmsBy(next), 100);
  assert.ok(Object.keys(r.card.patch ?? {}).every((k) => k.startsWith("launches")));
  assert.equal(r.card.figures.find((f) => f.label === "Year 5 operating Firm-MSOs")?.after, "100");
  assert.match(cardText(r.card), /Illustrative figures from the Spaarke model, not a forecast\./);
});

test("service-fee prices the base fee against the comparable baseline; on catalogue pricing it sets the base fee", () => {
  const r = runWhatIfV5([{ lever: "service-fee", value: plan.comparableBaseline * 1.1 }], plan, plan);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.deepEqual(Object.keys(r.card.patch ?? {}), ["priceAdjustment"]);
  assert.equal(r.card.patch?.priceAdjustment, 10);
  const catalogue = { ...plan, pricingBasis: 1, baseFee: 1000 };
  const c = runWhatIfV5([{ lever: "service-fee", value: 1500 }], catalogue, catalogue);
  assert.ok(c.ok);
  if (!c.ok) return;
  assert.deepEqual(c.card.patch, { baseFee: 1500 });
  assert.ok(Math.abs(contractedFee({ ...catalogue, ...c.card.patch }) - 1500) < 1e-6);
});

test("out-of-range values and conflicts are refused with the model's range, and nothing changes", () => {
  const far = runWhatIfV5([{ lever: "price-adjustment", value: 90 }], plan, plan);
  assert.equal(far.ok, false);
  if (!far.ok) assert.match(far.reason, /runs from -40 to 40/);
  const three = runWhatIfV5([{ lever: "launch-delay", value: 1 }, { lever: "launch-delay", value: 2 }, { lever: "launch-delay", value: 3 }], plan, plan);
  assert.equal(three.ok, false);
  const unknown = runWhatIfV5([{ lever: "initial-discount" as never, value: 10 }], plan, plan);
  assert.equal(unknown.ok, false, "a v4 lever is not a v5 lever");
});

test("no lever ever proposes the funding choice or the seed", () => {
  const samples: Parameters<typeof runWhatIfV5>[0][] = [
    [{ lever: "launch-pace", value: 2 }],
    [{ lever: "central-budget", value: 20 }],
    [{ lever: "fee-escalation", value: 3 }],
    [{ lever: "delivery-cost", fields: { costPersonnel: plan.costPersonnel * 0.9 } }],
    [{ lever: "opening-cash", value: 500 }],
    [{ lever: "comparable-baseline", value: plan.comparableBaseline + 100 }],
  ];
  for (const changes of samples) {
    const r = runWhatIfV5(changes, plan, plan);
    assert.ok(r.ok, changes[0].lever);
    if (r.ok) assert.ok(Object.keys(r.card.patch ?? {}).every((k) => !SEED_KEYS.includes(k)), changes[0].lever);
  }
});

test("reading cards: current figures, the cash sensitivities and the published cases", () => {
  const cur = currentFiguresV5(plan);
  assert.ok(cur.ok && cur.card.figures.length === headlineFiguresV5(plan)!.length);
  const risks = fundingRisksV5(plan);
  assert.ok(risks.ok && risks.card.figures.length >= 5);
  const preset = { id: "premium", label: "Premium", inputs: { priceAdjustment: 10 } };
  const c = approachCaseV5("premium", plan, plan, [preset]);
  assert.ok(c.ok);
  if (c.ok) assert.deepEqual(c.card.patch, { priceAdjustment: 10 });
  const missing = approachCaseV5("accelerated", plan, plan, [preset]);
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.match(missing.reason, /Standard, Premium/);
});

test("the v5 walkthrough asks only v5 assumptions and shows engine figures", () => {
  const keys = new Set(investorViewsV5.flatMap((v) => v.fields.map((f) => f.key as string)));
  for (const s of STEPS_V5) if (s.input.kind === "fields") for (const k of s.input.keys) assert.ok(keys.has(k), `${s.id}: ${k}`);
  assert.ok(!STEPS_V5.some((s) => /decline|discount|transferable/i.test(`${s.id} ${s.title} ${s.explain} ${s.why}`)), "no v4 wording");
  const content = walkthroughV5([{ id: "premium", label: "Premium" }]);
  assert.deepEqual(content.approaches.map((x) => x.id), ["base", "premium"]);
  const h = content.headlines(plan as unknown as Record<string, number>);
  assert.ok(h.ok);
  if (h.ok) for (const s of STEPS_V5) for (const k of s.effect) assert.ok(k in h.h && k in content.labels && k in content.format, `${s.id}: ${k}`);
});

test("the assistant's tools follow the edition: v5 levers, cases and rules", async () => {
  const { scenarioRunner, scenarioToolDefinitions, scenarioInstructions, approachChoices } = await import("@/lib/insights/scenario-tools");
  const defs = scenarioToolDefinitions("v5", [{ id: "premium", label: "Premium" }]);
  const lever = (defs[0].input_schema.properties as { changes: { items: { properties: { lever: { enum: string[] } } } } }).changes.items.properties.lever.enum;
  assert.deepEqual(lever, LEVER_IDS_V5);
  assert.deepEqual(approachChoices("v5", [{ id: "premium", label: "Premium" }]), ["base", "premium"]);
  assert.match(scenarioInstructions("v5"), /no automatic fee decline/);
  assert.doesNotMatch(scenarioInstructions("v5"), /after the discount/);
  assert.match(scenarioInstructions("v4"), /after the discount/, "v4 keeps its wording");
  const held: Record<string, number>[] = [];
  const run = scenarioRunner({ edition: "v5", current: plan, plan, presets: [{ id: "premium", label: "Premium", inputs: { priceAdjustment: 10 } }] }, { hold: async (p) => (held.push(p), "0123456789abcdef") });
  const r = await run("what_if", { changes: [{ lever: "fee-escalation", value: 2 }] });
  assert.equal(r.isError, false, r.content);
  assert.deepEqual(held, [{ feeEscalation: 2 }], "the change is held as a patch, never saved");
  const old = await run("what_if", { changes: [{ lever: "fee-reduction", value: 2 }] });
  assert.equal(old.isError, true, "a v4 lever is refused on v5");
  const c = await run("approach_case", { approach: "premium" });
  assert.equal(c.isError, false, c.content);
});
