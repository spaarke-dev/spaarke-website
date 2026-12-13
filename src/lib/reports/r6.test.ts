/**
 * R6 Enterprise & Investment Value exhibits, staff-only (BP-03 task 071,
 * decision M6). Synthetic inputs only: the staff investment fixture and
 * invented EBITDA cases; nothing comes from a private set (contract C4).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { EBITDA_YEAR, investment, QUALIFICATIONS, readEngine, type EbitdaCase } from "@/lib/scenario/investment";
import { ExhibitView, exhibitIdentity, readExhibit } from "@/components/reports/ExhibitView";
import { AUDIENCES, visibleTo } from "./audience";
import { allExhibits, exhibitById, reportById } from "./registry";
import { R6_EXHIBIT_IDS, STAFF_EXHIBITS, investmentSource, staffExhibitById, staffReportExhibits } from "./staff-exhibits";
import { SYNTHETIC_STAFF_INVESTMENT, syntheticDownside } from "./r6/fixture";
import { investmentValuationMatrix } from "./r6/valuation-matrix";
import { investmentOwnershipProceeds } from "./r6/ownership-proceeds";
import type { Audience, Variant } from "./types";

const base = calculate(syntheticV5);
const down = calculate(syntheticDownside(syntheticV5));
const source = investmentSource(SYNTHETIC_STAFF_INVESTMENT, { outputs: base }, { outputs: down });
const R6 = [investmentValuationMatrix, investmentOwnershipProceeds];
const VARIANTS: Variant[] = ["card", "exhibit", "interactive", "detailed", "performance"];

const kase = (label: string, ebitda: number, cashEnd: number): EbitdaCase => ({
  analysis: true,
  label,
  year: EBITDA_YEAR,
  ebitda,
  cashEnd,
  funding: { mode: "fixedSeed", seedAmount: 5000, autoRaise24: 4000, troughCash: 100 },
});

const render = (e: (typeof R6)[number], result: typeof source, variant: Variant) =>
  renderToStaticMarkup(
    createElement(ExhibitView<typeof source>, {
      exhibit: e,
      result,
      variant,
      identity: exhibitIdentity(e, { scenarioLabel: "Synthetic", asOf: "2026-12-13", versionLine: "Engine v00.00 | Model v00.00" }),
    }),
  );

test("the R6 exhibits live in the staff registry only, and the investment-value report lists them", () => {
  assert.deepEqual(STAFF_EXHIBITS.map((e) => e.exhibitId), [...R6_EXHIBIT_IDS]);
  assert.deepEqual(reportById("investment-value")?.exhibits, [...R6_EXHIBIT_IDS]);
  for (const id of R6_EXHIBIT_IDS) {
    assert.equal(exhibitById(id), null, `${id} is not in the shared registry`);
    assert.ok(!allExhibits().some((e) => e.exhibitId === id), id);
    assert.equal(staffExhibitById(id)?.version, 1);
    assert.equal(staffExhibitById(id, 1)?.exhibitId, id);
  }
  assert.deepEqual(staffReportExhibits("investment-value").map((e) => e.exhibitId), [...R6_EXHIBIT_IDS]);
  // Staff hosts still resolve the shared exhibits.
  assert.equal(staffExhibitById("capital.funding-summary")?.exhibitId, "capital.funding-summary");
});

test("the source is investment() over the scenario's run and a weaker downside run", () => {
  const direct = investment(SYNTHETIC_STAFF_INVESTMENT, [readEngine(base, "Scenario"), readEngine(down, "Downside")]);
  assert.deepEqual(source, direct);
  assert.ok(source.cases[1].ebitda < source.cases[0].ebitda, "the downside is weaker");
  assert.equal(source.ownership.conversionBasis, "discountedRound", "the fixture exercises the discount");
});

test("each exhibit selects investment() outputs and computes nothing", () => {
  const m = source.matrix;
  const vm = investmentValuationMatrix;
  assert.equal(vm.metrics.find((x) => x.metricId === "evMid")!.read(source), m[0][1].enterpriseValue);
  assert.equal(vm.metrics.find((x) => x.metricId === "equityDownsideMid")!.read(source), m[1][1].equityValue);
  assert.deepEqual(vm.series[0].values(source), m[0].map((c) => c.enterpriseValue));
  assert.deepEqual(vm.series[1].values(source), m[1].map((c) => c.enterpriseValue));
  const rows = vm.table.rows(source);
  assert.deepEqual(rows.find((r) => r.label === "Scenario: equity value")!.cells, m[0].map((c) => c.equityValue));
  assert.deepEqual(rows.find((r) => r.label === "Downside: multiple")!.cells, [4, 7, 10]);

  const op = investmentOwnershipProceeds;
  assert.equal(op.metrics.find((x) => x.metricId === "ownershipAtExit")!.read(source), source.ownership.postDilution);
  assert.equal(op.metrics.find((x) => x.metricId === "moicMid")!.read(source), m[0][1].moic);
  assert.equal(op.metrics.find((x) => x.metricId === "irrMid")!.read(source), m[0][1].irr);
  assert.deepEqual(op.series[0].values(source), m[0].map((c) => c.proceeds));
  const orows = op.table.rows(source);
  assert.deepEqual(orows.find((r) => r.label === "Scenario: proceeds")!.cells, m[0].map((c) => c.proceeds));
  // One row per dilution step: the option pool, then the later round.
  assert.equal(orows.filter((r) => r.label.startsWith("After ")).length, source.ownership.steps.length);
  for (const e of R6) for (const s of e.series) assert.equal(s.values(source).length, e.periods.length, `${e.exhibitId} ${s.seriesId}`);
});

test("without a downside, the downside figures are empty, not zero", () => {
  const single = investmentSource(SYNTHETIC_STAFF_INVESTMENT, { outputs: base });
  assert.equal(investmentValuationMatrix.metrics.find((x) => x.metricId === "equityDownsideMid")!.read(single), null);
  assert.deepEqual(investmentValuationMatrix.series[1].values(single), [null, null, null]);
  assert.doesNotMatch(investmentOwnershipProceeds.conclusion(single), /Downside/);
});

test("zero proceeds are stated plainly as a total loss", () => {
  // EBITDA below zero and net debt at exit: enterprise value floors at zero and equity is zero.
  const loss = investment(SYNTHETIC_STAFF_INVESTMENT, [kase("Scenario", -500, -200)]);
  assert.ok(loss.matrix[0].every((c) => c.proceeds === 0));
  const own = investmentOwnershipProceeds.conclusion(loss);
  assert.match(own, /Scenario: total loss\./);
  assert.match(own, /proceeds are zero, MOIC is 0\.00x and IRR is -100\.0%/);
  assert.match(investmentValuationMatrix.conclusion(loss), /floored at zero at every multiple and equity value is zero/);
  // A total loss in the downside only.
  const mixed = investment(SYNTHETIC_STAFF_INVESTMENT, [kase("Scenario", 9000, 2000), kase("Downside", -800, -300)]);
  assert.match(investmentOwnershipProceeds.conclusion(mixed), /Downside: total loss\./);
  assert.doesNotMatch(investmentOwnershipProceeds.conclusion(mixed), /Scenario: total loss/);
  // Zero at the low multiple only: net debt above low EV but below mid EV.
  const partial = investment({ ...SYNTHETIC_STAFF_INVESTMENT, netDebt: "override", netDebtOverride: 5000 }, [kase("Scenario", 1000, 0)]);
  assert.equal(partial.matrix[0][0].proceeds, 0);
  assert.ok(partial.matrix[0][1].proceeds > 0);
  assert.match(investmentOwnershipProceeds.conclusion(partial), /At the low multiple proceeds are zero, a total loss\./);
  // The rendered table shows IRR as -100.0%.
  assert.ok(render(investmentOwnershipProceeds, loss, "detailed").includes("-100.0%"));
});

test("qualifications come from the investment module; no offer wording, em dashes or partners", () => {
  for (const e of R6) {
    assert.deepEqual(e.qualifications, [...QUALIFICATIONS], e.exhibitId);
    assert.ok(e.dependsOn.outputs.length > 0 && e.title && e.question && e.methodology, e.exhibitId);
    assert.ok(e.metrics.every((m) => m.analysis === true), `${e.exhibitId}: every figure is analysis`);
    const loss = investment(SYNTHETIC_STAFF_INVESTMENT, [kase("Scenario", -500, -200)]);
    const texts = [e.title, e.question, e.methodology, ...e.qualifications, e.conclusion(source), e.conclusion(loss), render(e, source, "exhibit"), render(e, source, "detailed")];
    for (const t of texts) {
      assert.doesNotMatch(t, /\boffer/i, `${e.exhibitId}: offer wording`);
      assert.doesNotMatch(t, /—/, `${e.exhibitId}: em dash`);
      assert.doesNotMatch(t, /\bpartners?\b/i, `${e.exhibitId}: partner`);
    }
  }
});

test("the exhibit and detailed variants render the same figures", () => {
  for (const e of R6) {
    const read = readExhibit(e, source);
    for (const v of ["exhibit", "detailed"] as const) {
      const html = render(e, source, v);
      assert.ok(html.includes(`data-exhibit="${e.exhibitId}" data-variant="${v}"`), `${e.exhibitId} ${v}`);
      const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
      for (const m of read.metrics) assert.ok(html.includes(esc(m.text)), `${e.exhibitId} ${v}: ${m.label}`);
    }
  }
});

test("investors never see an R6 exhibit, in any variant; staff see exhibit and detailed", () => {
  const nonStaff: Audience[][] = [["public"], ["public", "investor"], ["public", "investor", "investor-plan"], ["public", "member"], ["public", "corporate"], AUDIENCES.filter((a) => a !== "staff")];
  const staff = new Set<Audience>(AUDIENCES);
  for (const e of R6) {
    assert.deepEqual(e.audiences, ["staff"], e.exhibitId);
    assert.equal(e.status, "draft", `${e.exhibitId} stays draft until M6`);
    for (const held of nonStaff) {
      assert.equal(visibleTo(new Set(held), e), false, `${e.exhibitId} for ${held.join(",")}`);
      for (const v of VARIANTS) assert.equal(visibleTo(new Set(held), e, v), false, `${e.exhibitId} ${v} for ${held.join(",")}`);
      // Even once approved, the audience alone keeps investors out.
      for (const v of VARIANTS) assert.equal(visibleTo(new Set(held), { ...e, status: "approved" }, v), false);
    }
    assert.ok(visibleTo(staff, e, "exhibit") && visibleTo(staff, e, "detailed"), e.exhibitId);
  }
  const report = reportById("investment-value")!;
  for (const held of nonStaff) assert.equal(visibleTo(new Set(held), report), false);
});

test("only staff routes import the staff registry or the R6 exhibit modules", () => {
  const src = join(process.cwd(), "src");
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
    });
  const importsR6 = /["'](?:@\/lib\/reports|\.{1,2})\/(?:staff-exhibits|r6\/[a-z-]+)["']/;
  const importers = walk(src)
    .filter((f) => importsR6.test(readFileSync(f, "utf8")))
    .map((f) => relative(src, f).replace(/\\/g, "/"));
  const allowed = (f: string) => f.startsWith("app/admin/") || f.startsWith("app/api/admin/") || f === "lib/reports/staff-exhibits.ts" || f === "lib/reports/data-tables/staff.ts" || f.startsWith("lib/reports/r6/");
  assert.ok(importers.includes("app/admin/reports/preview/page.tsx"), importers.join("\n"));
  assert.deepEqual(importers.filter((f) => !allowed(f)), [], "non-staff importers of the R6 modules");
  // The guard would see an import.
  assert.match('import { staffExhibitById } from "@/lib/reports/staff-exhibits";', importsR6);
  assert.match('import { x } from "./r6/valuation-matrix";', importsR6);
});
