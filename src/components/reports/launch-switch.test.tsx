import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { SIGN_KEYS, type InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { reportById } from "@/lib/reports/registry";
import { REPORT_INTEGER_KEYS, runReport } from "@/components/scenario/investor/report-run";
import { ReportView } from "./ReportView";

/** Invented signings and terms (not Spaarke's figures). */
const TERMS = { small: { comparableBaseline: 1000 }, large: { comparableBaseline: 5000 } };
const BOTTOM: InvestorV5Inputs = {
  ...syntheticV5,
  launchDriver: 3,
  firmSizes: TERMS,
  mixSmall: 0,
  mixMedium: 100,
  mixLarge: 0,
  ...Object.fromEntries([...SIGN_KEYS.small.map((k) => [k, 2]), ...SIGN_KEYS.medium.map((k) => [k, 3]), ...SIGN_KEYS.large.map((k) => [k, 1])]),
};

const view = (reportId: string, inputs: InvestorV5Inputs) =>
  renderToStaticMarkup(
    <ReportView report={reportById(reportId)!} inputs={inputs} run={runReport(inputs)} integerKeys={REPORT_INTEGER_KEYS} onChange={() => undefined} scenarioLabel="Plan" versionLine="Engine v00.00 | Model v00.00" tab="assumptions" />,
  );
const params = (html: string) => [...html.matchAll(/data-param="([^"]+)"/g)].map((m) => m[1]);

test("bottom up: the switch, the mix the signings make, the signings, and no stored mix or launch plan", () => {
  const html = view("summary", BOTTOM);
  assert.match(html, /data-launch-switch="bottom-up"/);
  assert.match(html, /aria-pressed="true"[^>]*>Bottom up</);
  assert.match(html, /Firm mix from the signings: Small 33%, Medium 50%, Large 17% \(30 firms signed over five years\)\./);
  const p = params(html);
  for (const k of ["mixSmall", "mixMedium", "mixLarge", "launches1", "launchDriver"]) assert.ok(!p.includes(k), `${k} hidden`);
  assert.ok(p.includes("signSmall1") && p.includes("signLarge5"), "the signings by size show");
});

test("top down: the mix and the launch plan show, the signings do not", () => {
  const html = view("summary", { ...BOTTOM, launchDriver: 0 });
  assert.match(html, /data-launch-switch="top-down"/);
  assert.doesNotMatch(html, /data-signed-mix/);
  const p = params(html);
  for (const k of ["mixSmall", "mixMedium", "mixLarge", "launches1", "launchDriver"]) assert.ok(p.includes(k), `${k} shown`);
  assert.ok(!p.some((k) => k.startsWith("signSmall") || k.startsWith("signLarge")), "no signings by size");
});

test("the three levers hide the cost lines they replace", () => {
  const off = params(view("summary", BOTTOM));
  const on = params(view("summary", { ...BOTTOM, leverMode: 1, operatingSavings: 20, capabilityPremium: 10, capabilityCostShare: 50, transformationMonths: 12 }));
  assert.ok(off.includes("costPersonnel") && !on.includes("costPersonnel"));
  assert.ok(!off.includes("operatingSavings") && on.includes("operatingSavings"));
});

test("every report reads the firm mix, so each shows the switch", () => {
  for (const id of ["summary", "member-value", "mso-profitability", "enterprise-scale", "financial-performance", "capital-requirements"]) {
    assert.match(view(id, BOTTOM), /data-launch-switch=/, id);
  }
});

test("the switch copy follows the voice rules", () => {
  const block = (h: string) => h.match(/<div[^>]*data-launch-switch=[\s\S]*?<section/)?.[0] ?? "";
  const html = block(view("summary", BOTTOM)) + block(view("summary", { ...BOTTOM, launchDriver: 0 }));
  assert.match(html, /How the launches are set/);
  assert.doesNotMatch(html, /—/);
  assert.doesNotMatch(html, /\boffer(s|ed)?\b/i);
});
