import { test } from "node:test";
import assert from "node:assert/strict";
import { qualificationOf, reasonKey, MLO_REASON, PLATFORM_REASON, GENERAL_REASON } from "./contact";
import * as nodes from "./nodes";

type Call = { event: string; props: Record<string, unknown> };
const calls: Call[] = [];
const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
Object.assign(globalThis, {
  window: {
    plausible: (event: string, opts?: { props?: Record<string, unknown> }) => calls.push({ event, props: opts?.props ?? {} }),
    location: { pathname: "/services", href: "https://www.spaarke.com/services", origin: "https://www.spaarke.com" },
  },
  localStorage: store(),
  sessionStorage: store(),
});

// nodes.ts reads window only when called, so the stubs above are in place in time.

test("estimate events name the control, never a value", () => {
  nodes._resetNodesForTest();
  calls.length = 0;
  nodes.estimateChanged("firm", ["feeDiscount"]);
  nodes.estimateChanged("firm", ["feeDiscount"]);
  nodes.estimateChanged("firm", ["efficiency"]);
  const changed = calls.filter((c) => c.event === "Estimate Changed");
  assert.equal(changed.length, 2, "one event per control per page");
  for (const c of changed) {
    assert.deepEqual(Object.keys(c.props).sort(), ["audience", "control", "estimate", "path"]);
    assert.ok(Object.values(c.props).every((v) => typeof v === "string"), "no numbers in the props");
  }
});

test("the estimate completes once a change and the details are both seen", () => {
  nodes._resetNodesForTest();
  calls.length = 0;
  nodes.nodeView(nodes.ESTIMATE_DETAILS);
  assert.equal(calls.filter((c) => c.event === "Estimate Completed").length, 0);
  nodes.estimateChanged("department", ["lawyers"]);
  nodes.estimateChanged("department", ["staff"]);
  assert.equal(calls.filter((c) => c.event === "Estimate Completed").length, 1);
});

test("node views deduplicate and the last action is kept for the form", () => {
  nodes._resetNodesForTest();
  calls.length = 0;
  nodes.nodeView("model");
  nodes.nodeView("model");
  nodes.nodeAction("financial-opportunity", "/contact?reason=mlo");
  assert.equal(calls.filter((c) => c.event === "Node View").length, 1);
  assert.equal(nodes.lastNodeAction(), "/services#financial-opportunity");
});

test("qualifying reasons are marked requested", () => {
  assert.equal(reasonKey(MLO_REASON), "mlo");
  assert.equal(qualificationOf(MLO_REASON), "requested");
  assert.equal(qualificationOf(PLATFORM_REASON), "requested");
  assert.equal(qualificationOf(GENERAL_REASON), "");
  assert.equal(qualificationOf(undefined), "");
});
