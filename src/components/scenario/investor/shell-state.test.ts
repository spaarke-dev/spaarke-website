import { test } from "node:test";
import assert from "node:assert/strict";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { axisListsFor, sanitizeSelection, type AxisSet } from "@/lib/scenario/axis-options";
import { keysOfAxis } from "@/lib/scenario/catalog";
import { INVESTOR_REPORTS } from "@/lib/reports/reports";
import { INVESTOR_VIEW_IDS } from "./views";
import {
  DEFAULT_REPORT,
  NO_SELECTION,
  axisChoices,
  inferSelection,
  labLinkSearch,
  modelFor,
  parseLabLink,
  reportById,
  reportsFor,
  requestAxisChange,
  resolveAxisChange,
  stateOf,
} from "./shell-state";

// Synthetic fixture: invented values, one key the catalog gives each axis.
const pKey = keysOfAxis("profile")[0];
const sKey = keysOfAxis("scenario")[0];
const sKey2 = keysOfAxis("scenario")[1];
const base = syntheticV5 as unknown as Record<string, number>;
const set: AxisSet = {
  inputs: syntheticV5,
  profiles: [
    { id: "small", label: "Small", inputs: { [pKey]: base[pKey] + 1 }, investors: true },
    { id: "medium", label: "Medium", inputs: {}, investors: true },
    { id: "staff-profile", label: "Staff profile", inputs: { [pKey]: base[pKey] + 9 }, investors: false },
  ],
  scenarios: [
    { id: "conservative", label: "Conservative", inputs: { [sKey]: base[sKey] + 2, [sKey2]: base[sKey2] + 2 }, investors: true },
    { id: "standard", label: "Standard", inputs: {}, investors: true },
    { id: "hidden", label: "Hidden", inputs: { [sKey]: base[sKey] + 7 }, investors: false },
  ],
  investmentCases: [{ id: "staff-case", label: "Staff case", inputs: {}, investors: false }],
};
const params = (q: string) => new URLSearchParams(q);

// ----- Reports and access -----

test("investors see R0 to R5 in order and never R6; staff see R6 too", () => {
  assert.deepEqual(
    reportsFor("investor").map((r) => r.reportId),
    ["summary", "member-value", "mso-profitability", "enterprise-scale", "financial-performance", "capital-requirements"],
  );
  assert.deepEqual(reportsFor("staff").map((r) => r.reportId), INVESTOR_REPORTS.map((r) => r.reportId));
  assert.equal(reportById("investment-value", "investor"), null);
  assert.equal(reportById("investment-value", "staff")?.reportId, "investment-value");
});

test("a link to R6 does not open it for an investor", () => {
  assert.deepEqual(parseLabLink(params("report=investment-value"), "investor"), { report: DEFAULT_REPORT, model: null });
  assert.deepEqual(parseLabLink(params("report=investment-value"), "staff"), { report: "investment-value", model: null });
});

// ----- Links -----

test("?report= selects a report; the summary is the default", () => {
  assert.deepEqual(parseLabLink(params(""), "investor"), { report: "summary", model: null });
  assert.deepEqual(parseLabLink(params("report=capital-requirements"), "investor"), { report: "capital-requirements", model: null });
  assert.deepEqual(parseLabLink(params("report=nonsense"), "investor"), { report: "summary", model: null });
});

test("every one of the eleven legacy ?view= ids opens the report that owns it, with the model expanded", () => {
  assert.equal(INVESTOR_VIEW_IDS.length, 11);
  for (const id of INVESTOR_VIEW_IDS) {
    const link = parseLabLink(params(`view=${id}`), "investor");
    assert.equal(link.model, id, id);
    const report = reportById(link.report, "investor");
    assert.ok(report && report.evidence.includes(id), `${id} opens ${link.report}`);
    assert.equal(modelFor(report, link.model), id);
  }
  assert.deepEqual(parseLabLink(params("view=funding"), "investor"), { report: "capital-requirements", model: "funding" });
  assert.deepEqual(parseLabLink(params("view=dilution"), "investor"), { report: "summary", model: null }, "an unknown model id falls back");
});

test("?report= with a ?view= of its own evidence expands that model; another report's model is ignored", () => {
  assert.deepEqual(parseLabLink(params("report=enterprise-scale&view=capacity"), "investor"), { report: "enterprise-scale", model: "capacity" });
  assert.deepEqual(parseLabLink(params("report=enterprise-scale&view=funding"), "investor"), { report: "enterprise-scale", model: null });
});

test("?exhibit= opens the report that lists the exhibit", () => {
  assert.deepEqual(parseLabLink(params("exhibit=network.annual-revenue"), "investor"), { report: "enterprise-scale", model: null, exhibit: "network.annual-revenue" });
  assert.deepEqual(parseLabLink(params("exhibit=unknown.thing"), "investor"), { report: "summary", model: null });
});

test("choosing a report writes ?report= and drops the legacy view, keeping other parameters", () => {
  assert.equal(labLinkSearch("?view=funding&guide=1", "capital-requirements"), "?guide=1&report=capital-requirements");
  assert.equal(labLinkSearch("?report=member-value", "summary"), "");
  assert.equal(labLinkSearch("", "member-value"), "?report=member-value");
  assert.equal(labLinkSearch("", "enterprise-scale", "network"), "?report=enterprise-scale", "the first model is the default");
  assert.equal(labLinkSearch("?exhibit=x", "enterprise-scale", "capacity"), "?report=enterprise-scale&view=capacity");
  assert.equal(labLinkSearch("", "enterprise-scale", "funding"), "?report=enterprise-scale", "another report's model is not written");
});

test("a written link reads back as the same report and model", () => {
  for (const r of reportsFor("investor")) {
    for (const m of [null, ...r.evidence]) {
      const link = parseLabLink(params(labLinkSearch("", r.reportId, m).slice(1)), "investor");
      assert.equal(link.report, r.reportId);
      assert.equal(modelFor(r, link.model), modelFor(r, m), `${r.reportId}/${m}`);
    }
  }
});

// ----- Drill-down: views, exhibits and tables (executive summary design v02) -----

test("?tab= selects a view; Analysis is the default and is never written", () => {
  assert.deepEqual(parseLabLink(params("report=member-value"), "investor"), { report: "member-value", model: null });
  assert.deepEqual(parseLabLink(params("report=member-value&tab=data"), "investor"), { report: "member-value", model: null, tab: "data" });
  assert.deepEqual(parseLabLink(params("report=member-value&tab=assumptions"), "investor"), { report: "member-value", model: null, tab: "assumptions" });
  assert.deepEqual(parseLabLink(params("report=member-value&tab=analysis"), "investor"), { report: "member-value", model: null });
  assert.deepEqual(parseLabLink(params("report=member-value&tab=nonsense"), "investor"), { report: "member-value", model: null });
  assert.equal(labLinkSearch("", "member-value", null, { tab: "analysis" }), "?report=member-value");
  assert.equal(labLinkSearch("", "summary", null, { tab: "assumptions" }), "?tab=assumptions");
  assert.deepEqual(parseLabLink(params("tab=data"), "investor"), { report: "summary", model: null, tab: "data" });
});

test("an exhibit is kept only on its own report; a table opens Data when no view is named", () => {
  const scale = reportById("enterprise-scale", "investor")!;
  const ex = scale.exhibits[0];
  assert.deepEqual(parseLabLink(params(`report=enterprise-scale&exhibit=${ex}`), "investor"), { report: "enterprise-scale", model: null, exhibit: ex });
  assert.deepEqual(parseLabLink(params(`report=member-value&exhibit=${ex}`), "investor"), { report: "member-value", model: null });
  assert.deepEqual(parseLabLink(params("report=member-value&table=member.opex"), "investor"), { report: "member-value", model: null, tab: "data", table: "member.opex" });
  assert.deepEqual(parseLabLink(params("report=member-value&table=bad%20id"), "investor"), { report: "member-value", model: null });
  assert.equal(labLinkSearch("?tab=data&table=a.b&exhibit=c", "member-value"), "?report=member-value", "an earlier drill-down is dropped");
  assert.equal(labLinkSearch("", "member-value", null, { exhibit: ex }), "?report=member-value", "another report's exhibit is not written");
});

test("a written drill-down link reads back the same, with the legacy view kept", () => {
  for (const r of reportsFor("investor")) {
    const targets: { tab?: "data" | "assumptions"; exhibit?: string; table?: string }[] = [
      {},
      { tab: "data" as const },
      { tab: "assumptions" as const },
      { tab: "data" as const, table: `${r.reportId}.table-1` },
      ...r.exhibits.map((exhibit) => ({ exhibit })),
    ];
    for (const m of [null, ...r.evidence]) {
      for (const at of targets) {
        const link = parseLabLink(params(labLinkSearch("?guide=1", r.reportId, m, at).slice(1)), "investor");
        assert.equal(link.report, r.reportId);
        assert.equal(modelFor(r, link.model), modelFor(r, m), `${r.reportId}/${m}`);
        assert.equal(link.tab ?? "analysis", at.tab ?? "analysis");
        assert.equal(link.exhibit, at.exhibit);
        assert.equal(link.table, at.table);
      }
    }
  }
  // The legacy ?view= still opens its report, now with a view of its own.
  assert.deepEqual(parseLabLink(params("view=funding&tab=assumptions"), "investor"), { report: "capital-requirements", model: "funding", tab: "assumptions" });
  assert.equal(labLinkSearch("", "enterprise-scale", "capacity", { tab: "data" }), "?report=enterprise-scale&view=capacity&tab=data");
});

test("modelFor falls back to the report's first evidence model, or none for the summary", () => {
  const scale = reportById("enterprise-scale", "investor")!;
  assert.equal(modelFor(scale, null), "network");
  assert.equal(modelFor(scale, "funding"), "network");
  assert.equal(modelFor(reportById("summary", "investor")!, "network"), null);
});

// ----- The scenario bar: visibility -----

test("investors see only options not hidden from them; an axis with none is left out", () => {
  const investor = axisChoices(set, "investor");
  assert.deepEqual(investor.map((c) => c.axis), ["profile", "scenario"], "the investment axis has only a hidden option");
  assert.deepEqual(investor[0].options.map((o) => o.id), ["small", "medium"]);
  assert.deepEqual(investor[1].options.map((o) => o.id), ["conservative", "standard"]);
  assert.deepEqual(axisChoices(set, "staff").map((c) => c.options.length), [3, 3, 1]);
});

test("the served lists drop hidden options before they reach the browser", () => {
  const served = axisListsFor(set, "investor");
  assert.deepEqual(served.profiles.map((o) => o.id), ["small", "medium"]);
  assert.deepEqual(served.scenarios.map((o) => o.id), ["conservative", "standard"]);
  assert.deepEqual(served.investmentCases, []);
  assert.ok(!JSON.stringify(served).includes("Staff"), "no hidden label is served");
});

test("a set with presets only offers them as scenarios, hidden presets excluded", () => {
  const legacy: AxisSet = {
    inputs: syntheticV5,
    presets: [
      { id: "standard", label: "Standard", inputs: {}, investors: true },
      { id: "stress", label: "Stress", inputs: { [sKey]: base[sKey] + 1 }, investors: false },
    ],
  };
  assert.deepEqual(axisChoices(legacy, "investor").map((c) => [c.axis, c.options.map((o) => o.id)]), [["scenario", ["standard"]]]);
});

test("a stored or sent selection keeps only options the viewer may choose", () => {
  assert.deepEqual(sanitizeSelection({ profile: "small", scenario: "hidden", investment: "staff-case" }, set, "investor"), { profile: "small", scenario: null, investment: null });
  assert.deepEqual(sanitizeSelection({ scenario: "hidden" }, set, "staff"), { profile: null, scenario: "hidden", investment: null });
  assert.deepEqual(sanitizeSelection("junk", set, "investor"), NO_SELECTION);
  assert.deepEqual(sanitizeSelection(undefined, set, "investor"), NO_SELECTION);
});

// ----- The axis-change flow -----

test("an axis change without overrides on that axis applies at once", () => {
  const step = requestAxisChange(set, base, NO_SELECTION, "scenario", "conservative");
  assert.equal(step.kind, "apply");
  if (step.kind !== "apply") return;
  assert.equal(step.state.scenario, "conservative");
  assert.equal(step.inputs[sKey as keyof typeof step.inputs], base[sKey] + 2);
});

test("overrides on another axis do not block the change and survive it", () => {
  const inputs = { ...base, [pKey]: base[pKey] + 5 }; // a profile-axis override
  const step = requestAxisChange(set, inputs, NO_SELECTION, "scenario", "conservative");
  assert.equal(step.kind, "apply");
  if (step.kind !== "apply") return;
  assert.equal(step.inputs[pKey as keyof typeof step.inputs], base[pKey] + 5);
});

test("an axis change with overrides on that axis lists them and changes nothing until answered", () => {
  const inputs = { ...base, [sKey]: base[sKey] + 50 };
  const step = requestAxisChange(set, inputs, { ...NO_SELECTION, scenario: "standard" }, "scenario", "conservative");
  assert.equal(step.kind, "confirm");
  if (step.kind !== "confirm") return;
  assert.deepEqual(step.pending.keys, [sKey]);
  assert.equal(step.pending.names.length, 1);
  assert.ok(step.pending.names[0].length > 0 && step.pending.names[0] !== "");

  const kept = resolveAxisChange(set, inputs, { ...NO_SELECTION, scenario: "standard" }, step.pending, "keep");
  assert.equal(kept.state.scenario, "conservative");
  assert.equal(kept.inputs[sKey as keyof typeof kept.inputs], base[sKey] + 50, "kept: the override still wins");
  assert.equal(kept.inputs[sKey2 as keyof typeof kept.inputs], base[sKey2] + 2, "kept: the new option's other fields apply");

  const replaced = resolveAxisChange(set, inputs, { ...NO_SELECTION, scenario: "standard" }, step.pending, "replace");
  assert.equal(replaced.state.scenario, "conservative");
  assert.equal(replaced.inputs[sKey as keyof typeof replaced.inputs], base[sKey] + 2, "replaced: the option's value");
  assert.deepEqual(replaced.state.overrides, {});
});

test("clearing an axis (no selection) returns its fields to the set", () => {
  const start = requestAxisChange(set, base, NO_SELECTION, "scenario", "conservative");
  assert.equal(start.kind, "apply");
  if (start.kind !== "apply") return;
  const back = requestAxisChange(set, start.inputs, { ...NO_SELECTION, scenario: "conservative" }, "scenario", null);
  assert.equal(back.kind, "apply");
  if (back.kind === "apply") assert.deepEqual(back.inputs, syntheticV5);
});

test("stateOf reads overrides as what differs from the selections' defaults", () => {
  const inputs = { ...base, [sKey]: base[sKey] + 2, [sKey2]: base[sKey2] + 2 };
  assert.deepEqual(stateOf(set, inputs, { ...NO_SELECTION, scenario: "conservative" }).overrides, {});
  assert.deepEqual(Object.keys(stateOf(set, inputs, NO_SELECTION).overrides).sort(), [sKey, sKey2].sort());
});

test("inferSelection finds the option that explains opened inputs, keeps the current one on ties and never picks a hidden one", () => {
  const conservative = { ...base, [sKey]: base[sKey] + 2, [sKey2]: base[sKey2] + 2 };
  assert.deepEqual(inferSelection(set, conservative, NO_SELECTION, "investor"), { profile: null, scenario: "conservative", investment: null });
  // Equal inputs: "medium" (no patch) and no selection both explain them; the current choice stays.
  assert.equal(inferSelection(set, base, { ...NO_SELECTION, profile: "medium" }, "investor").profile, "medium");
  const hiddenInputs = { ...base, [sKey]: base[sKey] + 7 };
  assert.notEqual(inferSelection(set, hiddenInputs, NO_SELECTION, "investor").scenario, "hidden");
  assert.equal(inferSelection(set, base, { ...NO_SELECTION, scenario: "hidden" }, "investor").scenario, null, "a hidden current selection is dropped");
});
