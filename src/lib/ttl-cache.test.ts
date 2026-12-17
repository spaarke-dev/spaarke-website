import { test } from "node:test";
import assert from "node:assert/strict";
import { cachedFor, dropCached } from "./ttl-cache";

test("a fresh entry is served without loading again; an old one is reloaded", async () => {
  let loads = 0;
  const load = async () => ++loads;
  assert.equal(await cachedFor("t:a", 1000, load, 0), 1);
  assert.equal(await cachedFor("t:a", 1000, load, 999), 1);
  assert.equal(await cachedFor("t:a", 1000, load, 1000), 2);
  dropCached("t:");
});

test("concurrent callers share one load", async () => {
  let loads = 0;
  const load = () => new Promise<number>((r) => setTimeout(() => r(++loads), 5));
  const [a, b] = await Promise.all([cachedFor("t:b", 1000, load, 0), cachedFor("t:b", 1000, load, 1)]);
  assert.deepEqual([a, b, loads], [1, 1, 1]);
  dropCached("t:");
});

test("a failed load is not kept", async () => {
  await assert.rejects(cachedFor("t:c", 1000, async () => Promise.reject(new Error("down")), 0));
  await new Promise((r) => setImmediate(r));
  assert.equal(await cachedFor("t:c", 1000, async () => "ok", 1), "ok");
  dropCached("t:");
});

test("dropCached drops only the keys under its prefix", async () => {
  let loads = 0;
  const load = async () => ++loads;
  await cachedFor("t:x:1", 1000, load, 0);
  await cachedFor("t:y:1", 1000, load, 0);
  dropCached("t:x:");
  assert.equal(await cachedFor("t:x:1", 1000, load, 1), 3);
  assert.equal(await cachedFor("t:y:1", 1000, load, 1), 2);
  dropCached("t:");
});
