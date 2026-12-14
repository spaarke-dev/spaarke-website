import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import type { Variant } from "@/lib/reports/types";
import { SERIES } from "@/components/scenario/parts";
import { ExhibitView, exhibitIdentity, RENDERER_VERSION } from "./ExhibitView";
import { SERIES_COLORS } from "./format";
import { PREVIEW_EXHIBIT } from "./preview-exhibit";

const result = calculate(syntheticV5);
const identity = exhibitIdentity(PREVIEW_EXHIBIT, { scenarioLabel: "Synthetic test scenario", asOf: "2026-12-13", versionLine: "Engine v05.02 | Model v00.00" });
const VARIANTS: Variant[] = ["card", "exhibit", "interactive", "detailed"];
const render = (variant: Variant) =>
  renderToStaticMarkup(<ExhibitView exhibit={PREVIEW_EXHIBIT} result={result} variant={variant} identity={identity} />);

// React escapes text; compare against the escaped form.
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

test("every variant shows the same metric values and conclusion", () => {
  const values = PREVIEW_EXHIBIT.metrics.map((m) => {
    const v = m.read(result);
    assert.notEqual(v, null, `${m.metricId} reads a value`);
    return m.format(v as number);
  });
  const conclusion = PREVIEW_EXHIBIT.conclusion(result);
  for (const variant of VARIANTS) {
    const html = render(variant);
    for (const v of values) assert.ok(html.includes(esc(v)), `${variant} shows ${v}`);
    assert.ok(html.includes(esc(conclusion)), `${variant} shows the conclusion`);
  }
});

test("chart variants draw an SVG with an accessible name beside a data table", () => {
  for (const variant of ["card", "exhibit", "interactive"] as Variant[]) {
    const html = render(variant);
    assert.match(html, /<svg[^>]*role="img"[^>]*aria-label="[^"]+"/, `${variant} has a labeled svg`);
    assert.match(html, /<table/, `${variant} has a data table`);
  }
  assert.doesNotMatch(render("detailed"), /<svg/, "detailed is the schedule, no chart");
  assert.match(render("detailed"), /Methodology/);
});

test("table cells are the exhibit's rows, formatted", () => {
  const html = render("exhibit");
  for (const row of PREVIEW_EXHIBIT.table.rows(result)) assert.ok(html.includes(esc(row.label)), row.label);
});

test("the identity footer names scenario, exhibit, renderer, as-of and versions", () => {
  for (const variant of [...VARIANTS, "performance"] as Variant[]) {
    const html = render(variant);
    assert.ok(html.includes("Scenario: Synthetic test scenario"), variant);
    assert.ok(html.includes(`Exhibit ${PREVIEW_EXHIBIT.exhibitId} v${PREVIEW_EXHIBIT.version}`), variant);
    assert.ok(html.includes(`Renderer v${RENDERER_VERSION}`), variant);
    assert.ok(html.includes("As of 2026-12-13"), variant);
    assert.ok(html.includes("Engine v05.02 | Model v00.00"), variant);
  }
});

test("performance renders a placeholder, and the interactive variant has no assumptions pane", () => {
  const perf = render("performance");
  assert.match(perf, /not available yet/);
  assert.doesNotMatch(perf, /<svg/);
  assert.doesNotMatch(render("interactive"), /Assumptions for|role="group"/);
});

test("full-size exhibit charts carry data labels; the compact card chart does not", () => {
  for (const variant of ["exhibit", "interactive"] as Variant[]) assert.match(render(variant), /<g aria-hidden="true" data-labels=""/, variant);
  assert.doesNotMatch(render("card"), /data-labels/);
});

test("the renderer palette matches the lab's series colors", () => {
  assert.deepEqual([...SERIES_COLORS], [...SERIES]);
});
