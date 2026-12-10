/** What-if levers (FR-40) on the synthetic fixture; no approved figures (contract C4). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { annualFee, type InvestorInputs } from "./investor";
import { approachCase, cardText, currentFigures, fundingRisks, LEVER_IDS, LEVERS, runWhatIf } from "./what-if";
import { fixture } from "./test-fixture";
import { firmsBy } from "./levers";

const plan: InvestorInputs = { ...fixture };

test("every catalog lever is defined, with figures and a lab view", () => {
  assert.equal(LEVER_IDS.length, 21);
  for (const id of LEVER_IDS) {
    const def = LEVERS[id];
    assert.ok(def.figures.length > 0 && def.view && def.describe.length > 10, id);
  }
});

test("network-size answers with the changed launches and engine figures", () => {
  const r = runWhatIf([{ lever: "network-size", value: 100 }], plan, plan);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(firmsBy({ ...plan, ...r.card.patch } as InvestorInputs), 100);
  assert.ok(r.card.changes.every((c) => /New Firm-MSOs in Year/.test(c.label)));
  const firms = r.card.figures.find((f) => f.label === "Year 5 operating Firm-MSOs");
  assert.equal(firms?.after, "100");
  assert.match(cardText(r.card), /Illustrative figures from the Spaarke model, not a forecast\./);
});

test("service-fee sets the transferable spend so the fee is the number asked", () => {
  const r = runWhatIf([{ lever: "service-fee", value: 1200 }], plan, plan);
  assert.ok(r.ok);
  if (!r.ok) return;
  const next = { ...plan, ...r.card.patch } as InvestorInputs;
  assert.ok(Math.abs(annualFee(next) - 1200) < 1, String(annualFee(next)));
  assert.deepEqual(Object.keys(r.card.patch ?? {}), ["transferable"]);
});

test("two levers combine; three are refused", () => {
  const two = runWhatIf([{ lever: "network-size", value: 60 }, { lever: "initial-discount", value: 20 }], plan, plan);
  assert.ok(two.ok);
  const three = runWhatIf(
    [
      { lever: "network-size", value: 60 },
      { lever: "initial-discount", value: 20 },
      { lever: "opening-cash", value: 500 },
    ],
    plan,
    plan,
  );
  assert.equal(three.ok, false);
});

test("out of range, unknown and no-op changes are refused with a reason", () => {
  for (const c of [
    { lever: "initial-discount" as const, value: 90 },
    { lever: "network-size" as const, value: 900 },
    { lever: "launch-pace" as const, value: 10 },
    { lever: "central-budget" as const, value: 80 },
    { lever: "firm-mix" as const, fields: {} },
    { lever: "launch-delay" as const, value: plan.launchDelay },
  ]) {
    const r = runWhatIf([c], plan, plan);
    assert.equal(r.ok, false, c.lever);
    if (!r.ok) assert.ok(r.reason.length > 10);
  }
  assert.equal(runWhatIf([{ lever: "valuation" as never, value: 1 }], plan, plan).ok, false);
});

test("the plan and the current scenario are never changed", () => {
  const current = { ...plan, discount: plan.discount + 1 };
  const snapshot = JSON.stringify(current);
  runWhatIf([{ lever: "central-budget", value: 20 }], current, plan);
  assert.equal(JSON.stringify(current), snapshot);
});

test("reading tools: current figures, funding risks ranked, approaches", () => {
  const cur = currentFigures(plan);
  assert.ok(cur.ok && cur.card.figures.length === 6);
  const risks = fundingRisks(plan);
  assert.ok(risks.ok && risks.card.figures.length === 7);
  assert.equal(approachCase("accelerated", plan, plan, []).ok, false);
  const agg = approachCase("accelerated", plan, plan, [{ id: "accelerated", inputs: { launches5: plan.launches5 + 4 } }]);
  assert.ok(agg.ok && agg.card.patch?.launches5 === plan.launches5 + 4);
});

test("the runner: two what-ifs a question, the hourly gate, holds only real changes", async () => {
  const { scenarioRunner, scenarioToolDefinitions, SCENARIO_TOOL_NAMES } = await import("@/lib/insights/scenario-tools");
  assert.deepEqual(
    scenarioToolDefinitions().map((t) => t.name),
    [...SCENARIO_TOOL_NAMES],
  );
  const held: Record<string, number>[] = [];
  const run = scenarioRunner({ current: plan, plan }, { allow: async () => true, hold: async (p) => (held.push(p), "0123456789abcdef") });
  const one = await run("what_if", { changes: [{ lever: "opening-cash", value: plan.openingCash + 100 }] });
  assert.equal(one.isError, false);
  assert.equal(one.holdId, "0123456789abcdef");
  assert.deepEqual(held, [{ openingCash: plan.openingCash + 100 }]);
  assert.ok(!(await run("what_if", { changes: [{ lever: "launch-delay", value: plan.launchDelay + 1 }] })).isError);
  const third = await run("what_if", { changes: [{ lever: "launch-delay", value: plan.launchDelay + 2 }] });
  assert.ok(third.isError && /two what-ifs/.test(third.content));
  // Reading tools are not counted and hold nothing.
  const cur = await run("current_figures", {});
  assert.ok(!cur.isError && cur.holdId === undefined);
  assert.ok((await run("delete_scenario", {})).isError);

  const limited = scenarioRunner({ current: plan, plan }, { allow: async () => false });
  const r = await limited("what_if", { changes: [{ lever: "opening-cash", value: plan.openingCash + 100 }] });
  assert.ok(r.isError && /in the last hour/.test(r.content));
});

test("a fee with a discount: the fee is the number asked at the new discount, in either order", () => {
  for (const changes of [
    [{ lever: "service-fee" as const, value: 2000 }, { lever: "initial-discount" as const, value: 20 }],
    [{ lever: "initial-discount" as const, value: 20 }, { lever: "service-fee" as const, value: 2000 }],
  ]) {
    const r = runWhatIf(changes, plan, plan);
    assert.ok(r.ok, r.ok ? "" : r.reason);
    if (!r.ok) return;
    const next = { ...plan, ...r.card.patch } as InvestorInputs;
    assert.equal(next.discount, 20);
    assert.ok(Math.abs(annualFee(next) - 2000) < 1, String(annualFee(next)));
  }
});
