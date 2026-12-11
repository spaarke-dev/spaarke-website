import { test } from "node:test";
import assert from "node:assert/strict";
import { canonicalJson, inputHash, stamp } from "./stamp";
import { syntheticV5 } from "./fixtures";

test("the input hash is reproducible and independent of key order", () => {
  const shuffled = Object.fromEntries(Object.entries(syntheticV5).reverse());
  assert.equal(inputHash(shuffled), inputHash(syntheticV5));
  assert.notEqual(inputHash({ ...syntheticV5, seedAmount: syntheticV5.seedAmount + 1 }), inputHash(syntheticV5));
  assert.equal(canonicalJson({ b: 1, a: [2, { d: 1, c: 2 }] }), '{"a":[2,{"c":2,"d":1}],"b":1}');
});

test("a stamp names the engine, schema, set and approval", () => {
  const s = stamp(syntheticV5, { id: "set-1", approved: false }, "sc-1");
  assert.equal(s.engineVersion, "investor-v5");
  assert.equal(s.schema, "commercial-v2");
  assert.equal(s.approval, "illustrative");
  assert.equal(s.assumptionSetId, "set-1");
  assert.equal(s.scenarioId, "sc-1");
  assert.match(s.inputHash, /^[0-9a-f]{64}$/);
  assert.equal(stamp(syntheticV5, { id: null, approved: true }).approval, "approved");
});
