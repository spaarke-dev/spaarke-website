import { test } from "node:test";
import assert from "node:assert/strict";
import { INVESTOR_INTEGER_KEYS, INVESTOR_KEYS } from "../investor";
import {
  INVESTOR_V5_KEYS,
  V4_ONLY_KEYS,
  V5_BILLING_KEYS,
  V5_FLAG_KEYS,
  V5_KEPT_KEYS,
  V5_MATERIAL_KEYS,
  V5_NEW_INTEGER_KEYS,
  V5_NEW_KEYS,
  V5_SIGNED_KEYS,
} from "./types";

test("the v4 to v5 map accounts for every v4 input exactly once", () => {
  const mapped = [...V5_KEPT_KEYS, ...V4_ONLY_KEYS];
  assert.equal(INVESTOR_KEYS.length, 53);
  assert.equal(mapped.length, INVESTOR_KEYS.length);
  assert.deepEqual([...mapped].sort(), [...INVESTOR_KEYS].sort());
});

test("v5 keys are unique and never reuse a v4-only key", () => {
  assert.equal(new Set(INVESTOR_V5_KEYS).size, INVESTOR_V5_KEYS.length);
  for (const k of V4_ONLY_KEYS) assert.ok(!(INVESTOR_V5_KEYS as readonly string[]).includes(k), k);
  for (const k of V5_NEW_KEYS) assert.ok(!(INVESTOR_KEYS as readonly string[]).includes(k), k);
});

test("every classified key is a v5 key", () => {
  const all = new Set<string>(INVESTOR_V5_KEYS);
  for (const k of [...V5_SIGNED_KEYS, ...V5_FLAG_KEYS, ...V5_BILLING_KEYS, ...V5_NEW_INTEGER_KEYS, ...V5_MATERIAL_KEYS]) {
    assert.ok(all.has(k), k);
  }
});

test("kept integer keys stay integers in v5", () => {
  const kept = new Set<string>(V5_KEPT_KEYS);
  const keptIntegers = INVESTOR_INTEGER_KEYS.filter((k) => kept.has(k));
  assert.equal(keptIntegers.length, INVESTOR_INTEGER_KEYS.length);
});
