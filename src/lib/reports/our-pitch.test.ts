// BP-03 task 012: Our Pitch renders `network.annual-revenue`. Synthetic fixtures only; no figure here is real.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { AssumptionSet } from "@/lib/scenario/assumption-sets";
import { calculate as calculateV5, network as networkV5, type InvestorV5Inputs } from "@/lib/scenario/investor-v5";
import { network as networkV4, type InvestorInputs } from "@/lib/scenario/investor";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { fixture as syntheticV4 } from "@/lib/scenario/test-fixture";
import { opportunityErrors, parseExhibitRef, parseOpportunity, PLAN_ALIASES } from "@/lib/engagement/pitch";
import { planResult, NETWORK_ANNUAL_REVENUE } from "@/lib/engagement/plan-series";
import { ExhibitView, exhibitIdentity } from "@/components/reports/ExhibitView";
import { visibleTo } from "./audience";
import { exhibitById } from "./registry";
import { networkAnnualRevenue } from "./exhibits/network-annual-revenue";
import type { Audience } from "./types";

const v5Set = (inputs: InvestorV5Inputs): AssumptionSet<InvestorV5Inputs> => ({ engine: "investor-v5", engineVersion: "test", version: "test-1", status: "unreconciled", inputs });
const v4Set: AssumptionSet<InvestorInputs> = { engine: "investor", engineVersion: "test", version: "test-1", status: "reconciled", inputs: syntheticV4 };

/** What plan-series.ts produced before task 012, computed the same way here. */
function previousPlanSeries(annual: readonly { revenue: number; live: number }[]) {
  const five = annual.slice(0, 5);
  return { revenueK: five.map((y) => y.revenue), live: five.map((y) => y.live) };
}

test("parseExhibitRef: plan aliases, exhibit ids and variants", () => {
  assert.deepEqual(parseExhibitRef("plan:revenue"), { ref: { id: NETWORK_ANNUAL_REVENUE, variant: "card" }, plan: "revenue" });
  assert.deepEqual(parseExhibitRef(" PLAN: members "), { ref: { id: NETWORK_ANNUAL_REVENUE, variant: "exhibit" }, plan: "members" });
  assert.deepEqual(PLAN_ALIASES.revenue, { id: "network.annual-revenue", variant: "card" });
  assert.deepEqual(parseExhibitRef("exhibit:network.annual-revenue"), { ref: { id: NETWORK_ANNUAL_REVENUE, variant: "card" } });
  assert.deepEqual(parseExhibitRef("Exhibit: Network.Annual-Revenue @ Exhibit"), { ref: { id: NETWORK_ANNUAL_REVENUE, variant: "exhibit" } });
  assert.deepEqual(parseExhibitRef("exhibit:network.annual-revenue@detailed"), { ref: { id: NETWORK_ANNUAL_REVENUE, variant: "detailed" } });
  // Typed figures and other tokens are not references.
  for (const typed of ["$9M*", "pending", "plan:cash", "9 exhibits", "lab:network"]) assert.equal(parseExhibitRef(typed), null, typed);
});

test("parseExhibitRef: unknown ids and views are errors, never skipped", () => {
  const unknown = parseExhibitRef("exhibit:network.no-such-thing");
  assert.ok(unknown && "error" in unknown && /not a registered exhibit/.test(unknown.error));
  const empty = parseExhibitRef("exhibit:");
  assert.ok(empty && "error" in empty && /names no exhibit/.test(empty.error));
  for (const v of ["interactive", "performance", "poster", ""]) {
    const bad = parseExhibitRef(`exhibit:network.annual-revenue@${v}`);
    assert.ok(bad && "error" in bad && /view on Our Pitch/.test(bad.error), v || "empty variant");
  }
});

test("parseOpportunity: exhibit tiles beside typed figures; unresolved references collect as errors", () => {
  const o = parseOpportunity(
    [
      "metric: Growth | exhibit:network.annual-revenue@exhibit | A caption",
      "metric: Scale | plan:revenue",
      "metric: Typed | $1M* | A line | illustrative",
      "metric: Missing | exhibit:group.not-registered",
    ].join("\n"),
  );
  assert.deepEqual(
    o.metrics.map((m) => [m.label, m.exhibit ?? null, m.plan ?? null, m.value]),
    [
      ["Growth", { id: NETWORK_ANNUAL_REVENUE, variant: "exhibit" }, null, ""],
      ["Scale", { id: NETWORK_ANNUAL_REVENUE, variant: "card" }, "revenue", ""],
      ["Typed", null, null, "$1M*"],
    ],
  );
  assert.equal(o.errors.length, 1);
  assert.match(o.errors[0], /metric "Missing": "group\.not-registered" is not a registered exhibit/);
  assert.deepEqual(opportunityErrors("metric: Scale | plan:revenue\nraise: $1M"), []);
});

test("saving the opportunity material refuses an unknown exhibit", async () => {
  const { parseMaterialText, MaterialError } = await import("@/lib/market/investor-material");
  assert.throws(() => parseMaterialText("opportunity", { text: "metric: X | exhibit:network.nope" }), (e: unknown) => e instanceof MaterialError && /Unknown exhibit reference/.test(e.message));
  assert.equal(parseMaterialText("opportunity", { text: "metric: X | exhibit:network.annual-revenue" }), "metric: X | exhibit:network.annual-revenue");
  // Other texts are not parsed as the opportunity.
  assert.equal(parseMaterialText("overview", { text: "exhibit:network.nope" }), "exhibit:network.nope");
});

test("Our Pitch is investor material: the exhibit lists investor and shows to an investor participant", () => {
  const e = exhibitById(NETWORK_ANNUAL_REVENUE)!;
  assert.ok(e.audiences.includes("investor"));
  const investor: ReadonlySet<Audience> = new Set(["public", "investor"]);
  const signedOut: ReadonlySet<Audience> = new Set(["public"]);
  for (const v of ["card", "exhibit"] as const) {
    assert.ok(visibleTo(investor, e, v), `investor sees the ${v}`);
    assert.ok(!visibleTo(signedOut, e, v), `the public does not see the ${v}`);
  }
});

test("same figures as before: the exhibit's metrics and series equal what plan-series.ts produced (v5 and v4)", () => {
  const cases = [
    { name: "v5", plan: planResult(v5Set(syntheticV5)), before: previousPlanSeries(networkV5(syntheticV5).annual) },
    { name: "v4", plan: planResult(v4Set), before: previousPlanSeries(networkV4(syntheticV4).annual) },
  ];
  for (const { name, plan, before } of cases) {
    assert.ok(plan, `${name} builds a result`);
    const r = plan.resultFor(networkAnnualRevenue);
    assert.ok(r, `${name} supplies the revenue exhibit`);
    const series = Object.fromEntries(networkAnnualRevenue.series.map((s) => [s.seriesId, s.values(r)]));
    assert.deepEqual(series.revenue, before.revenueK, `${name} revenue series`);
    assert.deepEqual(series.live, before.live, `${name} live series`);
    assert.equal(networkAnnualRevenue.metrics.find((m) => m.metricId === "revenue5")!.read(r), before.revenueK[4], `${name} Year 5 revenue`);
    assert.equal(networkAnnualRevenue.metrics.find((m) => m.metricId === "firms5")!.read(r), before.live[4], `${name} Year 5 Firm-MSOs`);
  }
  assert.equal(planResult(null), null, "no set, no figures");
});

test("Our Pitch and the lab default show identical series", () => {
  const plan = planResult(v5Set(syntheticV5))!;
  const lab = calculateV5(syntheticV5);
  const pitch = plan.resultFor(networkAnnualRevenue)!;
  for (const s of networkAnnualRevenue.series) assert.deepEqual(s.values(pitch), s.values(lab), s.seriesId);
  // On a v5 set, an investor-v5 exhibit reads the full result; on a v4 set it has nothing to read.
  const other = { ...networkAnnualRevenue, exhibitId: "test.other" };
  assert.deepEqual(plan.resultFor(other)!.network.annual, lab.network.annual);
  assert.equal(planResult(v4Set)!.resultFor(other), null);
});

test("the card and exhibit views render the same figures with the set's identity", () => {
  const plan = planResult(v5Set(syntheticV5))!;
  const r = plan.resultFor(networkAnnualRevenue)!;
  const identity = exhibitIdentity(networkAnnualRevenue, { scenarioLabel: "Synthetic case", asOf: "2026-12-13", versionLine: "Engine vtest | Model vtest" });
  const year5 = networkAnnualRevenue.metrics[0].format(networkAnnualRevenue.metrics[0].read(r)!);
  for (const variant of ["card", "exhibit"] as const) {
    const html = renderToStaticMarkup(createElement(ExhibitView<typeof r>, { exhibit: networkAnnualRevenue, result: r, variant, identity, headingLevel: 4 }));
    assert.ok(html.includes(`data-variant="${variant}"`), variant);
    assert.ok(html.includes(year5), `${variant} shows Year 5 revenue`);
    assert.ok(html.includes("Scenario: Synthetic case") && html.includes("As of 2026-12-13") && html.includes("Engine vtest | Model vtest"), `${variant} identity`);
    assert.ok(html.includes("<h4"), `${variant} title sits under the tile heading`);
  }
});
