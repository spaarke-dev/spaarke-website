import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate, type InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { syntheticV5, syntheticV5Catalogue, syntheticV5Mix } from "@/lib/scenario/commercial/fixtures";
import { catalogEntry } from "@/lib/scenario/catalog";
import { exhibitById, reportById } from "./registry";
import type { ExhibitDef } from "./types";
import { memberFeeBridge } from "./exhibits/member-fee-bridge";
import { memberValueCapture, memberValueCaptureV3 } from "./exhibits/member-value-capture";
import { alternativesAtDefaults, memberFiveYearAlternatives } from "./exhibits/member-alternatives";
import { msoUnitEconomics } from "./exhibits/mso-unit-economics";
import { msoMaturity } from "./exhibits/mso-maturity";
import { msoReleasedHours } from "./exhibits/mso-released-hours";

type R = InvestorV5Outputs;
const EXHIBITS: ExhibitDef<R>[] = [memberFeeBridge, memberValueCapture, memberFiveYearAlternatives, msoUnitEconomics, msoMaturity, msoReleasedHours];

const relative = calculate(syntheticV5);
const catalogue = calculate(syntheticV5Catalogue);
// Synthetic member alternatives entered, so the comparison has a result to state.
const entered = calculate({ ...syntheticV5, buildUpfront: 400, buildIncremental: 150, transitionCost: 120, newServiceRevenue: 600, newServiceMargin: 30, realizedMarginGain: 90, variableShareBaseline: 60, variableShareMlo: 20 });
const RESULTS: [string, R][] = [
  ["relative", relative],
  ["catalogue", catalogue],
  ["alternatives entered", entered],
  // Engine 05.04: a firm mix, so every exhibit also carries rows by size.
  ["firm mix", calculate({ ...syntheticV5Mix, buildUpfront: 400, buildIncremental: 150, transitionCost: 120, newServiceRevenue: 600, newServiceMargin: 30, realizedMarginGain: 90, variableShareBaseline: 60, variableShareMlo: 20 })],
];

/** Resolves an output path such as `maturity.costByClass.personnel`; arrays resolve through their first row. */
function resolves(r: R, path: string): boolean {
  let v: unknown = r;
  for (const seg of path.split(".")) {
    if (Array.isArray(v)) v = v[0];
    if (v === null || typeof v !== "object" || !(seg in (v as object))) return false;
    v = (v as Record<string, unknown>)[seg];
  }
  return true;
}

test("the six exhibits are registered at version 2 (engine 05.04 firm mix), version 1 still resolvable, and listed in their reports", () => {
  for (const e of EXHIBITS) {
    // The pitch exhibits (2026-12-16): the value capture states the premium as the capability fee (version 3); version 2 stays resolvable.
    assert.equal(exhibitById(e.exhibitId), e === memberValueCapture ? memberValueCaptureV3 : e, e.exhibitId);
    if (e === memberValueCapture) assert.equal(exhibitById(e.exhibitId, 2), e);
    assert.equal(e.version, 2);
    assert.equal(exhibitById(e.exhibitId, 1)?.version, 1, `${e.exhibitId} v1`);
    assert.equal(e.engine, "investor-v5");
    assert.equal(e.status, "approved");
    assert.deepEqual(e.audiences, ["investor", "investor-plan", "staff"]);
    assert.deepEqual(e.variants, ["card", "exhibit", "interactive", "detailed"]);
  }
  // The pitch exhibits (2026-12-16) lead R1 with the value waterfall and R2 with the member payback.
  // Member Value v4 (owner brief, 2026-12-16): proposition, membership (fee bridge and premium), investment decision, growth.
  assert.deepEqual(reportById("member-value")?.exhibits, ["member.value-waterfall", "member.fee-bridge", "member.value-capture", "member.alternatives", "member.scale-economics"]);
  // Firm-MSO Profitability v5 (owner brief, 2026-12-16): payback, one Firm-MSO's economics, margin (contract years merged in), productivity.
  assert.deepEqual(reportById("mso-profitability")?.exhibits, ["mso.member-payback", "mso.unit-economics", "mso.maturity", "mso.contract-year", "mso.released-hours"]);
});

test("dependencies name real output paths and catalog input keys", () => {
  for (const e of EXHIBITS) {
    for (const o of e.dependsOn.outputs) assert.ok(resolves(relative, o), `${e.exhibitId}: output ${o}`);
    assert.ok(e.dependsOn.parameters.length > 0, e.exhibitId);
    for (const p of e.dependsOn.parameters) assert.ok(catalogEntry(p), `${e.exhibitId}: parameter ${p}`);
  }
});

test("series lengths equal the periods, and table rows are uniform, on every fixture", () => {
  for (const [name, r] of RESULTS) {
    for (const e of EXHIBITS) {
      for (const s of e.series) assert.equal(s.values(r).length, e.periods.length, `${name} ${e.exhibitId} ${s.seriesId}`);
      const rows = e.table.rows(r);
      assert.ok(rows.length > 0);
      const width = rows[0].cells.length;
      for (const row of rows) assert.equal(row.cells.length, width, `${name} ${e.exhibitId} ${row.label}`);
      for (const m of e.metrics) {
        const v = m.read(r);
        assert.ok(v === null || Number.isFinite(v), `${name} ${e.exhibitId} ${m.metricId}`);
      }
      assert.ok(e.conclusion(r).length > 0);
    }
  }
});

test("member.fee-bridge reads the engine's bridge", () => {
  for (const [, r] of RESULTS) {
    const b = r.bridge;
    assert.deepEqual(memberFeeBridge.series[0].values(r), [b.base, b.options, b.overage, b.dedicated, b.reimbursables, b.credits, b.total]);
    assert.equal(memberFeeBridge.metrics[0].read(r), b.total);
    assert.equal(memberFeeBridge.metrics[1].read(r), b.comparableBaseline);
    const rows = memberFeeBridge.table.rows(r);
    assert.equal(rows[7].cells[0], b.total, "the contracted fee row (rows by size follow it with a firm mix)");
    assert.equal(rows[0].cells[0], b.comparableBaseline);
  }
  assert.equal(memberFeeBridge.table.rows(relative)[1].label, "Fee priced against the baseline");
  assert.equal(memberFeeBridge.table.rows(catalogue)[1].label, "Managed Operating Capacity base");
});

test("member.fee-bridge states a fee above, below or erased by credits plainly", () => {
  const b = relative.bridge;
  const above = { ...relative, bridge: { ...b, total: 120, comparableBaseline: 100 } };
  const below = { ...relative, bridge: { ...b, total: 80, comparableBaseline: 100 } };
  const none = { ...relative, bridge: { ...b, total: 0 } };
  assert.match(memberFeeBridge.conclusion(above), /above .* pays more than it spends today/);
  assert.match(memberFeeBridge.conclusion(below), /below/);
  assert.match(memberFeeBridge.conclusion(none), /no contracted fee/);
});

test("member.value-capture reads the engine's member rows", () => {
  for (const [, r] of RESULTS) {
    assert.deepEqual(memberValueCapture.series[0].values(r), r.member.map((y) => y.vcp));
    assert.deepEqual(memberValueCapture.series[1].values(r), r.member.map((y) => y.capabilityDividend));
    assert.equal(memberValueCapture.metrics[0].read(r), r.member[0].vcp);
    assert.equal(memberValueCapture.metrics[1].read(r), r.bridge.vcpPercent);
    assert.equal(memberValueCapture.metrics[2].read(r), r.member[0].capabilityDividend);
  }
});

test("VCP and the Capability Dividend are never labeled as revenue", () => {
  const ANALYTICAL = /Value Capture Premium|VCP|Capability Dividend|capability benefit/i;
  // "revenue" may appear only as "not revenue".
  const asRevenue = (label: string) => /revenue/i.test(label.replace(/not revenue/gi, ""));
  for (const e of EXHIBITS) {
    for (const m of e.metrics) {
      if (!ANALYTICAL.test(m.label)) continue;
      assert.equal(m.analysis, true, `${e.exhibitId} ${m.metricId} is flagged analysis`);
      assert.match(m.label, /analysis, not revenue/, `${e.exhibitId} ${m.metricId}`);
      assert.ok(!asRevenue(m.label), `${e.exhibitId} ${m.metricId}`);
    }
    for (const s of e.series) {
      if (!ANALYTICAL.test(s.label)) continue;
      assert.match(s.label, /analysis, not revenue/, `${e.exhibitId} ${s.seriesId}`);
      assert.ok(!asRevenue(s.label), `${e.exhibitId} ${s.seriesId}`);
    }
    for (const row of e.table.rows(relative)) {
      if (!ANALYTICAL.test(row.label)) continue;
      assert.match(row.label, /analysis/, `${e.exhibitId} row ${row.label}`);
      assert.ok(!asRevenue(row.label), `${e.exhibitId} row ${row.label}`);
    }
  }
  assert.match(memberValueCapture.title, /analysis, not revenue/);
  for (const m of memberValueCapture.metrics) assert.equal(m.analysis, true, m.metricId);
  // No series in any exhibit labeled as revenue carries the VCP or the Capability Dividend values.
  for (const e of EXHIBITS) {
    for (const s of e.series) {
      if (!/revenue/i.test(s.label.replace(/not revenue/gi, ""))) continue;
      const v = s.values(relative);
      assert.notDeepEqual(v, relative.member.map((y) => y.vcp));
      assert.notDeepEqual(v, relative.member.map((y) => y.capabilityDividend));
    }
  }
});

test("member.value-capture states a negative premium and a missing dividend plainly", () => {
  assert.match(memberValueCapture.conclusion(relative), /Value Capture Premium \(analysis, not revenue\)/);
  const negative = { ...relative, member: relative.member.map((y) => ({ ...y, vcp: -50, capabilityDividend: 0 })) };
  const text = memberValueCapture.conclusion(negative);
  assert.match(text, /below the member's comparable baseline/);
  assert.match(text, /negative/);
  assert.match(text, /No Capability Dividend is entered/);
  const falling = { ...relative, member: relative.member.map((y, i) => ({ ...y, vcp: 100 - 10 * i })) };
  assert.match(memberValueCapture.conclusion(falling), /falls to/);
});

test("member.alternatives reads the engine's alternatives", () => {
  for (const [, r] of RESULTS) {
    const x = r.alternatives;
    assert.deepEqual(memberFiveYearAlternatives.series.map((s) => s.values(r)), [x.years.map((y) => y.statusQuo), x.years.map((y) => y.internalBuild), x.years.map((y) => y.mlo)]);
    assert.deepEqual(
      memberFiveYearAlternatives.metrics.map((m) => m.read(r)),
      [x.totals.mlo, x.totals.statusQuo, x.totals.internalBuild, x.crossoverGrowth, x.netCapabilityBenefit[0].net],
    );
    assert.deepEqual(memberFiveYearAlternatives.table.rows(r)[7].cells, x.netCapabilityBenefit.map((y) => y.net));
  }
});

test("member.alternatives at defaults asks for the member's inputs instead of claiming a result", () => {
  assert.ok(alternativesAtDefaults(relative));
  const text = memberFiveYearAlternatives.conclusion(relative);
  assert.match(text, /needs the member's inputs/);
  assert.match(text, /not a result/);
  assert.doesNotMatch(text, /less than|more than/);
  assert.ok(!alternativesAtDefaults(entered));
  assert.doesNotMatch(memberFiveYearAlternatives.conclusion(entered), /needs the member's inputs/);
  const mixed = { ...entered, alternatives: { ...entered.alternatives, totals: { statusQuo: 100, internalBuild: 200, mlo: 150 } } };
  assert.match(memberFiveYearAlternatives.conclusion(mixed), /more than the status quo \(.*\) and less than an internal build/);
});

test("member.alternatives shows a null crossover as not meaningful and states an MLO that costs more", () => {
  const crossover = memberFiveYearAlternatives.metrics.find((m) => m.metricId === "crossoverGrowth");
  assert.equal(crossover?.empty, "Not meaningful");
  const x = entered.alternatives;
  const worse = {
    ...entered,
    alternatives: {
      ...x,
      crossoverGrowth: null,
      totals: { statusQuo: 100, internalBuild: 120, mlo: 150 },
      netCapabilityBenefit: x.netCapabilityBenefit.map((y) => ({ ...y, net: -25 })),
    },
  };
  const text = memberFiveYearAlternatives.conclusion(worse);
  assert.match(text, /more than the status quo .* and more than an internal build/);
  assert.match(text, /not meaningful/);
  assert.match(text, /negative in Year 1/);
  const better = { ...worse, alternatives: { ...worse.alternatives, crossoverGrowth: 12.5, totals: { statusQuo: 200, internalBuild: 220, mlo: 150 } } };
  assert.match(memberFiveYearAlternatives.conclusion(better), /less than .* 12\.5% a year/);
});

test("mso.unit-economics reads one Firm-MSO's first year", () => {
  for (const [, r] of RESULTS) {
    const y = r.maturity[0];
    const c = y.costByClass;
    assert.deepEqual(msoUnitEconomics.series[0].values(r), [y.revenue, c.personnel, c.technology, c.other, c.dedicated, c.assurance, y.gross]);
    assert.deepEqual(msoUnitEconomics.metrics.map((m) => m.read(r)), [y.revenue, y.cost, y.gross, y.margin]);
    const rows = msoUnitEconomics.table.rows(r);
    assert.equal(rows.find((row) => row.label === "Gross profit before central cost")?.cells[0], y.gross);
    assert.equal(rows.find((row) => row.label === "Delivery cost")?.cells[0], y.cost);
  }
});

test("mso.unit-economics states a gross loss plainly", () => {
  assert.match(msoUnitEconomics.conclusion(relative), /before central cost/);
  const loss = { ...relative, maturity: relative.maturity.map((y) => ({ ...y, revenue: 100, cost: 150, gross: -50, margin: -50 })) };
  assert.match(msoUnitEconomics.conclusion(loss), /does not cover its delivery cost .* gross loss/);
  const zero = { ...relative, maturity: relative.maturity.map((y) => ({ ...y, revenue: 0, margin: null })) };
  assert.match(msoUnitEconomics.conclusion(zero), /no fee/);
});

test("mso.maturity reads the margin path and labels expansion a target", () => {
  for (const [, r] of RESULTS) {
    assert.deepEqual(msoMaturity.series.map((s) => s.values(r)), [r.maturity.map((y) => y.revenue), r.maturity.map((y) => y.cost), r.maturity.map((y) => y.gross)]);
    assert.deepEqual(msoMaturity.metrics.map((m) => m.read(r)), [r.maturity[0].margin, r.maturity[4].margin, r.maturity[4].gross]);
  }
  assert.ok(msoMaturity.qualifications.some((q) => /Margin expansion is a target, not a result/.test(q)));
  assert.match(msoMaturity.metrics[1].label, /target/);
  const widening = { ...relative, maturity: relative.maturity.map((y, i) => ({ ...y, margin: 20 + 5 * i })) };
  assert.match(msoMaturity.conclusion(widening), /targeted to widen .* a target, not a result/);
});

test("mso.maturity states a narrowing margin and a gross loss plainly", () => {
  const narrowing = { ...relative, maturity: relative.maturity.map((y, i) => ({ ...y, margin: 30 - 10 * i, gross: i >= 3 ? -10 : 10 })) };
  const text = msoMaturity.conclusion(narrowing);
  assert.match(text, /narrows/);
  assert.match(text, /gross loss in Year 4/);
  assert.doesNotMatch(text, /target/);
  const flat = { ...relative, maturity: relative.maturity.map((y) => ({ ...y, margin: 25, gross: 10 })) };
  assert.match(msoMaturity.conclusion(flat), /no margin expansion/);
});

test("mso.released-hours reads the workflow outputs and keeps cash apart from hours", () => {
  for (const [, r] of RESULTS) {
    const w = r.workflow;
    assert.deepEqual(msoReleasedHours.series.map((s) => s.values(r)), [[w.beforeAnnual, w.afterLaborAnnual], [null, w.afterTechAnnual]]);
    assert.deepEqual(msoReleasedHours.metrics.map((m) => m.read(r)), [w.hours, w.saving, w.realized, w.reduction]);
    assert.equal(msoReleasedHours.table.rows(r).at(-1)?.cells[0], w.realized);
  }
  assert.match(msoReleasedHours.metrics[1].label, /not cash/);
});

test("mso.released-hours states savings that are not realized plainly", () => {
  const w = relative.workflow;
  const none = { ...relative, workflow: { ...w, hours: 1000, saving: 50, realized: -5 } };
  assert.match(msoReleasedHours.conclusion(none), /does not cover the full technology cost/);
  const partial = { ...relative, workflow: { ...w, hours: 1000, saving: 50, realized: 20 } };
  assert.match(msoReleasedHours.conclusion(partial), /only the labor spend actually removed counts/);
  const noHours = { ...relative, workflow: { ...w, hours: 0 } };
  assert.match(msoReleasedHours.conclusion(noHours), /releases no hours/);
});

test("user-facing text has no em dashes and never calls members partners", () => {
  for (const e of EXHIBITS) {
    const texts = [e.title, e.question, e.methodology, ...e.qualifications, ...e.periods, ...e.metrics.map((m) => m.label), ...e.series.map((s) => s.label)];
    for (const [, r] of RESULTS) texts.push(e.conclusion(r), ...e.table.rows(r).map((row) => row.label));
    for (const t of texts) {
      assert.doesNotMatch(t, /\u2014/, `${e.exhibitId}: ${t}`);
      assert.doesNotMatch(t, /member partner|network partner|partner firm/i, `${e.exhibitId}: ${t}`);
    }
  }
});
