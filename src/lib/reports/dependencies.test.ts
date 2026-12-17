import { test } from "node:test";
import assert from "node:assert/strict";
import { affectedBy, CONSUMERS, diffInputs } from "./dependencies";
import { exhibitById } from "./registry";

test("every consumer names a registered exhibit, variant and audience it declares", () => {
  const ids = new Set<string>();
  for (const c of CONSUMERS) {
    assert.ok(!ids.has(c.consumerId), `duplicate consumer ${c.consumerId}`);
    ids.add(c.consumerId);
    const e = exhibitById(c.exhibitId);
    assert.ok(e, `${c.consumerId}: unknown exhibit`);
    assert.ok(e.variants.includes(c.variant), `${c.consumerId}: variant ${c.variant} not declared`);
    assert.ok(e.audiences.includes(c.audience), `${c.consumerId}: audience ${c.audience} not declared`);
  }
});

test("a launch change lists every consumer of network.annual-revenue, on all five surfaces", () => {
  const a = affectedBy(["launches3"]);
  assert.ok(a.exhibits.includes("network.annual-revenue"));
  const slice = a.consumers.filter((c) => c.exhibitId === "network.annual-revenue");
  assert.deepEqual([...new Set(slice.map((c) => c.surface))].sort(), ["deck", "lab", "our-pitch", "plan", "print"]);
  assert.deepEqual(slice, CONSUMERS.filter((c) => c.exhibitId === "network.annual-revenue"));
});

test("an output id reaches the exhibit too", () => {
  assert.ok(affectedBy(["network.annual.revenue"]).exhibits.includes("network.annual-revenue"));
});

test("an unrelated id lists nothing", () => {
  assert.deepEqual(affectedBy(["notAParameter"]), { exhibits: [], consumers: [] });
  assert.deepEqual(affectedBy([]), { exhibits: [], consumers: [] });
});

test("diffInputs returns changed, added and removed keys, sorted", () => {
  assert.deepEqual(diffInputs({ a: 1, b: 2, c: [1, 2] }, { a: 1, b: 3, c: [1, 2] }), ["b"]);
  assert.deepEqual(diffInputs({ a: 1, gone: 1 }, { a: 1, added: 1 }), ["added", "gone"]);
  assert.deepEqual(diffInputs({ c: [1, 2] }, { c: [2, 1] }), ["c"]);
  assert.deepEqual(diffInputs({}, {}), []);
});

test("diffInputs feeds affectedBy", () => {
  const changed = diffInputs({ launches3: 1, unrelated: 1 }, { launches3: 2, unrelated: 1 });
  const a = affectedBy(changed);
  assert.ok(a.exhibits.includes("network.annual-revenue"));
  assert.deepEqual(a.consumers, CONSUMERS.filter((c) => a.exhibits.includes(c.exhibitId)));
});

test("Our Pitch pins what the Investment Proposition reads, so a release keeps the full section", () => {
  const pitch = CONSUMERS.filter((c) => c.surface === "our-pitch").map((c) => `${c.exhibitId}:${c.variant}`);
  // PropositionSection renders only when summary.kpis (card) is pinned; it also reads summary.trajectory.
  assert.ok(pitch.includes("summary.kpis:card"));
  assert.ok(pitch.includes("summary.trajectory:card"));
});
