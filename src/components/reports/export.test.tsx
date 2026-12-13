import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate, INVESTOR_V5_ENGINE_VERSION } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { exhibitById } from "@/lib/reports/registry";
import { makeSnapshot, verifySnapshot } from "@/lib/reports/snapshot";
import type { ExhibitDef, ExhibitIdentity } from "@/lib/reports/types";
import { RENDERER_VERSION } from "./ExhibitView";
import { PREVIEW_EXHIBIT } from "./preview-exhibit";
import { buildExhibitExport, exhibitPng, EXPORT_VARIANTS, exhibitSidecar } from "./export";

// Task 014: the static export (SVG, PNG, JSON sidecar) on synthetic inputs only.

const result = calculate(syntheticV5);
const snap = makeSnapshot({ engine: "investor-v5", engineVersion: INVESTOR_V5_ENGINE_VERSION, inputs: syntheticV5, outputs: result }, { snapshotId: "0000000000001abcdef01" });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const revenue = exhibitById("network.annual-revenue") as ExhibitDef<any>;
const identity: ExhibitIdentity = {
  scenarioLabel: "Synthetic test scenario",
  snapshotId: snap.snapshotId,
  exhibitId: "ignored",
  exhibitVersion: 0,
  rendererVersion: "ignored",
  asOf: "2026-12-13",
  versionLine: "Engine v05.02 | Model v00.00",
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const build = (exhibit: ExhibitDef<any>, variant: (typeof EXPORT_VARIANTS)[number]) =>
  buildExhibitExport({ exhibit, result: snap.outputs, variant, identity, inputHash: snap.inputHash, outputHash: snap.outputHash });

// React escapes text; compare against the escaped form.
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Minimal XML well-formedness: one root, balanced tags, quoted attributes, no raw "<" or bare "&" in text. */
function assertWellFormed(xml: string): void {
  const body = xml.replace(/^<\?xml[^?]*\?>\s*/, "").trim();
  const stack: string[] = [];
  let roots = 0;
  let i = 0;
  while (i < body.length) {
    const lt = body.indexOf("<", i);
    const text = body.slice(i, lt === -1 ? body.length : lt);
    assert.doesNotMatch(text, /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i, `bare ampersand in text near ${i}`);
    if (stack.length === 0) assert.equal(text.trim(), "", `text outside the root near ${i}`);
    if (lt === -1) break;
    const gt = body.indexOf(">", lt);
    assert.ok(gt > lt, `unclosed tag at ${lt}`);
    const tag = body.slice(lt + 1, gt);
    const close = /^\/([A-Za-z][\w:.-]*)\s*$/.exec(tag);
    if (close) {
      assert.equal(stack.pop(), close[1], `mismatched </${close[1]}> at ${lt}`);
    } else {
      const open = /^([A-Za-z][\w:.-]*)((?:\s+[A-Za-z_:][\w:.-]*="[^"<]*")*)\s*(\/?)$/.exec(tag);
      assert.ok(open, `malformed tag <${tag.slice(0, 60)}> at ${lt}`);
      if (stack.length === 0) roots++;
      if (!open[3]) stack.push(open[1]);
    }
    i = gt + 1;
  }
  assert.equal(stack.length, 0, `unclosed: ${stack.join(" > ")}`);
  assert.equal(roots, 1, "exactly one root element");
}

test("the sidecar's values equal the exhibit's reads on the snapshot", async () => {
  assert.ok(verifySnapshot(snap, calculate), "the synthetic snapshot verifies");
  for (const exhibit of [revenue, PREVIEW_EXHIBIT]) {
    const { sidecar } = await build(exhibit, "exhibit");
    assert.equal(sidecar.inputHash, snap.inputHash);
    assert.equal(sidecar.outputHash, snap.outputHash);
    assert.deepEqual(
      sidecar.metrics.map((m) => [m.metricId, m.value, m.formatted, m.unit, m.period]),
      exhibit.metrics.map((m) => [m.metricId, m.read(result), m.format(m.read(result) as number), m.unit, m.period]),
    );
    assert.deepEqual(
      sidecar.series.map((s) => [s.seriesId, s.unit, s.values]),
      exhibit.series.map((s) => [s.seriesId, s.unit, s.values(result)]),
    );
    assert.deepEqual(sidecar.periods, exhibit.periods);
    assert.equal(sidecar.conclusion, exhibit.conclusion(result));
    assert.deepEqual(sidecar.qualifications, exhibit.qualifications);
    for (const m of sidecar.metrics) assert.notEqual(m.value, null, `${m.metricId} reads a value`);
  }
});

test("the sidecar names the snapshot, the exhibit version and the renderer", async () => {
  const { sidecar } = await build(revenue, "card");
  assert.deepEqual(sidecar.identity, {
    ...identity,
    exhibitId: "network.annual-revenue",
    exhibitVersion: revenue.version,
    rendererVersion: RENDERER_VERSION,
  });
  assert.equal(sidecar.variant, "card");
  // Round-trips as JSON with nothing lost.
  assert.deepEqual(JSON.parse(JSON.stringify(sidecar)), sidecar);
});

test("every export variant is a well-formed 1600 x 900 SVG with the conclusion, metrics and identity", async () => {
  for (const exhibit of [revenue, PREVIEW_EXHIBIT]) {
    for (const variant of EXPORT_VARIANTS) {
      const { svg, sidecar } = await build(exhibit, variant);
      const where = `${exhibit.exhibitId} ${variant}`;
      assertWellFormed(svg);
      assert.match(svg, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="1600" height="900" viewBox="0 0 1600 900"/, where);
      assert.doesNotMatch(svg, /foreignObject|<link|@import|url\(http|href="http/i, `${where}: no foreignObject, no network fetch`);
      assert.ok(svg.includes(esc(sidecar.conclusion)), `${where}: conclusion`);
      for (const m of sidecar.metrics) assert.ok(svg.includes(esc(m.formatted)), `${where}: ${m.metricId}`);
      for (const part of ["Scenario: Synthetic test scenario", `Snapshot ${snap.snapshotId}`, `Exhibit ${exhibit.exhibitId} v${exhibit.version}`, `Renderer v${RENDERER_VERSION}`, "As of 2026-12-13", "Engine v05.02 | Model v00.00"])
        assert.ok(svg.includes(esc(part)), `${where}: identity ${part}`);
      if (variant !== "detailed") assert.match(svg, /<svg[^>]*x="\d+"[^>]*role="img"/, `${where}: nested chart`);
    }
  }
});

test("the PNG is drawn by Sharp from the SVG at 1600 x 900", async (t) => {
  let sharp: typeof import("sharp") | null = null;
  try {
    sharp = (await import("sharp")).default;
  } catch (err) {
    t.skip(`sharp did not load in this environment: ${(err as Error).message}`);
    return;
  }
  const { svg } = await build(revenue, "exhibit");
  const png = await exhibitPng(svg);
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "PNG signature");
  const meta = await sharp(png).metadata();
  assert.equal(meta.width, 1600);
  assert.equal(meta.height, 900);
});

test("a sidecar from changed outputs differs: values are read, never cached", () => {
  const other = calculate({ ...syntheticV5, launches5: syntheticV5.launches5 + 2 });
  const a = exhibitSidecar({ exhibit: revenue, result, variant: "exhibit", identity, inputHash: "a", outputHash: "a" });
  const b = exhibitSidecar({ exhibit: revenue, result: other, variant: "exhibit", identity, inputHash: "b", outputHash: "b" });
  assert.notDeepEqual(a.series, b.series);
});
