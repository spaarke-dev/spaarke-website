import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { networkAnnualRevenue } from "@/lib/reports/exhibits/network-annual-revenue";
import { ExhibitView, exhibitIdentity, type ExhibitPresentation } from "./ExhibitView";
import { SvgPlot } from "./SvgChart";

// Synthetic figures only.
const r = calculate(syntheticV5);
const identity = exhibitIdentity(networkAnnualRevenue, { scenarioLabel: "Synthetic", asOf: "2026-12-14", versionLine: "test" });
const PITCH: ExhibitPresentation = { titleClassName: "pitch-title", metricLabels: { revenue5: "Revenue Y5", firms5: "Number of Firms" }, showTable: false, lineLabels: "below" };
const render = (presentation?: ExhibitPresentation) =>
  renderToStaticMarkup(<ExhibitView exhibit={networkAnnualRevenue} result={r} variant="exhibit" identity={identity} headingLevel={4} {...(presentation ? { presentation } : {})} />);

test("a host's presentation changes labels, title style and the table, never the figures", () => {
  const plain = render();
  const pitch = render(PITCH);
  assert.match(plain, /<table/);
  assert.doesNotMatch(pitch, /<table/);
  assert.match(plain, /Year 5 recognized revenue/);
  assert.match(pitch, /Revenue Y5/);
  assert.match(pitch, /Number of Firms/);
  assert.doesNotMatch(pitch, /Year 5 operating Firm-MSOs/);
  assert.match(pitch, /<h4 class="pitch-title">Network and revenue growth<\/h4>/);
  // The same figures appear either way.
  for (const m of networkAnnualRevenue.metrics) {
    const v = m.format(m.read(r)!);
    assert.ok(plain.includes(v) && pitch.includes(v), v);
  }
});

test("line labels can sit below their points, even over a bar", () => {
  const series = [
    { label: "Revenue", kind: "bar" as const, values: [100, 400, 900], unit: "usd" as const },
    { label: "Firms", kind: "line" as const, values: [2, 6, 14], unit: "count" as const },
  ];
  const ys = (svg: string) => [...svg.matchAll(/<text[^>]*y="([\d.]+)"[^>]*>(\d+)<\/text>/g)].map((m) => ({ y: Number(m[1]), text: m[2] }));
  const below = renderToStaticMarkup(<SvgPlot label="t" periods={["Y1", "Y2", "Y3"]} series={series} unit="usd" dataLabels lineLabels="below" />);
  const counts = ys(below).filter((l) => ["2", "6", "14"].includes(l.text));
  assert.equal(counts.length, 3, "every count is labeled");
  const points = [...below.matchAll(/<circle[^>]*cy="([\d.]+)"/g)].map((m) => Number(m[1]));
  counts.forEach((l, i) => assert.ok(l.y > points[i], `${l.text} sits below its point`));
});
