/**
 * The investor story exhibits (2026-12-16): one Firm-MSO by contract year,
 * seasoned against blended margin, and contribution to operating EBITDA.
 * Synthetic fixtures only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate } from "@/lib/scenario/investor-v5";
import { catalogEntry } from "@/lib/scenario/catalog";
import { syntheticV5, syntheticV5Mix } from "@/lib/scenario/commercial/fixtures";
import { exhibitById, reportById } from "./registry";
import { financeContributionBridge, msoContractYear, msoContractYearV2, scaleSeasonedMargin } from "./exhibits/story";
import { capitalFundingSummaryV2 } from "./exhibits/capital-funding-summary";
import { summaryKpis } from "./exhibits/summary-dashboard";

const close = (a: number | null, b: number | null, eps = 1e-6) => assert.ok(a !== null && b !== null && Math.abs(a - b) < eps, `${a} != ${b}`);
const STORY = [msoContractYearV2, scaleSeasonedMargin, financeContributionBridge];

test("registered, approved, in their reports, with real parameters and no figures that are not numbers", () => {
  for (const e of STORY) {
    assert.equal(exhibitById(e.exhibitId), e);
    assert.equal(e.status, "approved");
    for (const p of e.dependsOn.parameters) assert.ok(catalogEntry(p), `${e.exhibitId}: ${p}`);
  }
  // The pitch exhibits (2026-12-16) put the member payback first; the owner brief (2026-12-16) merges the contract year into the margin section.
  assert.equal(reportById("mso-profitability")?.exhibits[0], "mso.member-payback");
  assert.ok(reportById("mso-profitability")?.exhibits.includes("mso.contract-year"));
  assert.ok(reportById("enterprise-scale")?.exhibits.includes("scale.seasoned-margin"));
  // Financial Performance v3 (owner brief, 2026-12-16): the bridge is the report's second section, after growth and profitability.
  assert.equal(reportById("financial-performance")?.exhibits[1], "finance.contribution-bridge");
  assert.equal(exhibitById("capital.funding-summary"), capitalFundingSummaryV2);
  assert.equal(exhibitById("summary.kpis"), summaryKpis);
  assert.equal(exhibitById("summary.kpis", 1)?.version, 1);
  for (const inputs of [syntheticV5, syntheticV5Mix]) {
    const r = calculate(inputs);
    for (const e of [...STORY, capitalFundingSummaryV2, summaryKpis]) {
      const text = [e.conclusion(r), ...e.table.rows(r).map((x) => x.label)].join(" ");
      assert.doesNotMatch(text, /NaN|undefined|Infinity|—|\bpartners?\b|\boffer\b/, e.exhibitId);
    }
  }
});

test("the contract-year margins are the engine's, by size and for all firms", () => {
  const r = calculate(syntheticV5Mix);
  for (const size of ["small", "medium", "large"] as const) {
    const rows = r.metrics.bySize[size]?.byContractYear;
    const values = msoContractYear.series.find((s) => s.seriesId === size)!.values(r);
    if (!rows) assert.ok(values.every((v) => v === null));
    else assert.deepEqual(values, rows.map((y) => y.margin));
  }
  assert.deepEqual(msoContractYear.series.find((s) => s.seriesId === "all")!.values(r), r.metrics.marginByContractYear.rows.map((x) => x.total.margin));
  const m1 = msoContractYear.metrics.find((m) => m.metricId === "cyMargin1")!.read(r);
  close(m1, r.metrics.marginByContractYear.rows[0].total.margin);
});

test("seasoned margin is contract year 3 and later; the first-year share is first-year revenue over network revenue", () => {
  const r = calculate(syntheticV5Mix);
  const rows = r.metrics.marginByContractYear.rows;
  const seasoned = scaleSeasonedMargin.series.find((s) => s.seriesId === "seasoned")!.values(r);
  const share = scaleSeasonedMargin.series.find((s) => s.seriesId === "firstYearShare")!.values(r);
  for (let y = 0; y < 5; y++) {
    const old = rows.filter((x) => x.contractYear >= 3);
    const revenue = old.reduce((t, x) => t + x.revenue[y], 0);
    const delivery = old.reduce((t, x) => t + x.delivery[y], 0);
    if (revenue > 0) close(seasoned[y], ((revenue - delivery) / revenue) * 100);
    else assert.equal(seasoned[y], null);
    const total = r.network.annual[y].revenue;
    if (total > 0) close(share[y], (rows[0].revenue[y] / total) * 100);
  }
  // Revenue by contract year adds up to the network's revenue.
  for (let y = 0; y < 5; y++) close(rows.reduce((t, x) => t + x.revenue[y], 0), r.network.annual[y].revenue, 1e-3);
});

test("contribution less central SG&A and launch cost is operating EBITDA, every year", () => {
  for (const inputs of [syntheticV5, syntheticV5Mix, { ...syntheticV5, priceAdjustment: -40 }]) {
    const r = calculate(inputs);
    const s = (id: string) => financeContributionBridge.series.find((x) => x.seriesId === id)!.values(r);
    const [c, central, launch, ebitda] = ["contribution", "central", "launch", "ebitda"].map(s);
    for (let y = 0; y < 5; y++) close((c[y] ?? 0) + (central[y] ?? 0) + (launch[y] ?? 0), ebitda[y], 1e-6);
    assert.ok(central.every((v) => (v ?? 0) <= 0) && launch.every((v) => (v ?? 0) <= 0), "deductions drawn below zero");
  }
});

test("conclusions state unfavorable results plainly", () => {
  const weak = calculate({ ...syntheticV5, priceAdjustment: -40 });
  const a = weak.network.annual;
  if (a.every((y) => y.gross <= y.central + y.launchExpense)) assert.match(financeContributionBridge.conclusion(weak), /does not cover/);
  const cy1 = weak.metrics.marginByContractYear.rows[0].total.margin;
  if (cy1 !== null && cy1 < 0) assert.match(msoContractYear.conclusion(weak), /gross loss/);
  const short = calculate({ ...syntheticV5, seedAmount: 1000, fundingMode: 0 });
  const f = short.network.funding;
  if ((f.fundingToSustainability ?? 0) > f.seedAmount) assert.match(capitalFundingSummaryV2.conclusion(short), /more than the seed/);
});
