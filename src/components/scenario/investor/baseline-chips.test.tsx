import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { BaselineChips, METHODS, methodLabel, type ChipSpec } from "@/components/engagement/BaselineChips";
import { segmentLaunches } from "@/lib/scenario/axis-options";
import { parseAssumptionSet } from "@/lib/scenario/assumption-sets";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";

// Synthetic values only: no set figures in git.
const chips: ChipSpec[] = [
  {
    name: "Segment",
    value: "Seg B",
    options: [
      { key: "a", label: "Seg A", on: false, figures: () => ({ revenue: "$1.00M", ebitda: "$0.10M" }), pick: () => {} },
      { key: "b", label: "Seg B", on: true, figures: () => null, pick: () => {} },
    ],
  },
  { name: "Method", value: methodLabel(2), options: [] },
];

test("baseline chips: Segment and Method, each naming its current value; lists open on click", () => {
  const html = renderToStaticMarkup(<BaselineChips chips={chips} locked={false} />);
  assert.match(html, /aria-label="Segment: Seg B"/);
  assert.match(html, /<span class="truncate">Seg B<\/span>/);
  assert.doesNotMatch(html, />Segment:</, "the button shows the value alone");
  assert.match(html, /aria-label="Method: Top-down"/);
  assert.doesNotMatch(html, /Year 5 revenue/);
  assert.equal((html.match(/aria-expanded="false"/g) ?? []).length, 2);
});

test("method labels: three drivers; unknown values read as bottom-up", () => {
  assert.deepEqual(
    METHODS.map((m) => m.driver),
    [0, 1, 2],
  );
  assert.equal(methodLabel(0), "Bottom-up");
  assert.equal(methodLabel(7), "Bottom-up");
});

test("segment launches: the count spread over the ramp in whole firms, summing to the count", () => {
  const ramp = [10, 15, 20, 25, 30];
  assert.deepEqual(segmentLaunches(40, ramp), [4, 6, 8, 10, 12]);
  for (const n of [1, 7, 25, 33, 50, 101]) {
    const l = segmentLaunches(n, ramp);
    assert.equal(l.reduce((a, b) => a + b, 0), n, `${n}`);
    l.forEach((x, i) => assert.ok(Math.abs(x - (n * ramp[i]) / 100) < 1, `${n} year ${i + 1}`));
  }
  // 25 at 10/15/20/25/30 is 2.5, 3.75, 5, 6.25, 7.5: the largest remainders, earlier years on ties.
  assert.deepEqual(segmentLaunches(25, ramp), [3, 4, 5, 6, 7]);
});

test("a set's segments: parsed with the ramp, and refused when they do not fit", async () => {
  const raw = {
    engine: "investor-v5",
    engineVersion: "investor-v5",
    version: "2026-12-13",
    status: "unreconciled",
    inputs: { ...syntheticV5 },
    profiles: [{ id: "mix", label: "Mix", inputs: {} }],
    segments: { ramp: [10, 15, 20, 25, 30], options: [{ id: "mix", label: "Mix", profile: "mix", revenueTarget5: 1000, firms5: 10 }] },
  };
  const set = await parseAssumptionSet(raw, "investor-v5");
  assert.deepEqual(set.segments, raw.segments);
  const bad = (segments: unknown) => parseAssumptionSet({ ...raw, segments }, "investor-v5");
  await assert.rejects(bad({ ...raw.segments, ramp: [10, 10, 10, 10, 10] }), /sum to 100/);
  await assert.rejects(bad({ ...raw.segments, options: [{ ...raw.segments.options[0], profile: "nope" }] }), /profile must name/);
  await assert.rejects(bad({ ...raw.segments, options: [{ ...raw.segments.options[0], firms5: 2.5 }] }), /whole number/);
});
