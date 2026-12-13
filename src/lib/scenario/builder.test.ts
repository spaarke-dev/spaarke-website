import { test } from "node:test";
import assert from "node:assert/strict";
import { exhibitById } from "@/lib/reports/registry";
import { R6_EXHIBIT_IDS } from "@/lib/reports/staff-exhibits";
import { CATALOG, REPORT_IDS } from "./catalog";
import { INVESTOR_V5_KEYS, type InvestorV5Inputs } from "./commercial/types";
import { syntheticV5 } from "./commercial/fixtures";
import { calculate } from "./investor-v5";
import { BUILDER_STAGES, builderFields, builderWarnings, isVisible, keysOfError, reportReadiness, stageOfKey, type BuilderInputs } from "./builder";

const entry = (id: string) => CATALOG.find((e) => e.id === id)!;

test("there are seven stages, numbered in order, each with a question, an explanation and a report", () => {
  assert.deepEqual(
    BUILDER_STAGES.map((s) => s.number),
    [1, 2, 3, 4, 5, 6, 7],
  );
  const reports = new Set<string>(REPORT_IDS);
  for (const s of BUILDER_STAGES) {
    assert.ok(s.title && s.question && s.understand, s.id);
    assert.ok(reports.has(s.reportId), `${s.id}: ${s.reportId}`);
    assert.ok(s.impactExhibits.length > 0, `${s.id} shows its impact`);
  }
});

test("impact exhibits exist: in the shared registry, or (R6, staff only) among the staff exhibit ids", () => {
  const r6 = new Set<string>(R6_EXHIBIT_IDS);
  for (const s of BUILDER_STAGES)
    for (const id of s.impactExhibits) {
      if (s.staffOnly) assert.ok(r6.has(id), `${s.id}: ${id} is an R6 exhibit`);
      else assert.ok(exhibitById(id), `${s.id}: ${id} is registered`);
    }
  assert.deepEqual(
    BUILDER_STAGES.filter((s) => s.staffOnly).map((s) => s.number),
    [6],
  );
});

test("stage text follows the voice rules: no em dashes, no figures, members not partners, no offer", () => {
  for (const s of BUILDER_STAGES) {
    const text = `${s.title} ${s.question} ${s.understand}`;
    assert.ok(!/—/.test(text), `${s.id}: no em dashes`);
    assert.ok(!/\d/.test(s.understand.replace(/Year 5/g, "")), `${s.id}: no figures`);
    assert.ok(!/\boffer/i.test(text) && !/palantir/i.test(text), `${s.id}: word choice`);
    assert.ok(!/partners?\b/i.test(text.replace(/equity partners/g, "")), `${s.id}: partners only as a firm's equity partners`);
  }
});

test("every stage from 1 to 5 asks at least one decision or material input; 6 and 7 ask none", () => {
  for (const n of [1, 2, 3, 4, 5]) assert.ok(CATALOG.some((e) => e.builder.stage === n && e.builder.tier !== "detailed"), `stage ${n}`);
  for (const n of [6, 7]) assert.equal(CATALOG.filter((e) => e.builder.stage === n).length, 0, `stage ${n}`);
});

test("stageOfKey reads the catalog", () => {
  assert.equal(stageOfKey("mixSmall"), 1);
  assert.equal(stageOfKey("pricingBasis"), 2);
  assert.equal(stageOfKey("costPersonnel"), 3);
  assert.equal(stageOfKey("launchDriver"), 4);
  assert.equal(stageOfKey("fundingMode"), 5);
  assert.equal(stageOfKey("nope"), undefined);
  for (const k of INVESTOR_V5_KEYS) assert.equal(stageOfKey(k), entry(k).builder.stage);
});

test("visibility follows the selected strategy, and chains", () => {
  const plan = { ...syntheticV5, launchDriver: 0 };
  assert.equal(isVisible(entry("launches1"), plan), true);
  assert.equal(isVisible(entry("launches1"), { ...plan, launchDriver: 1 }), false);
  assert.equal(isVisible(entry("launches1"), { ...plan, launchDriver: 2 }), true, "the target scales the plan's shape");
  assert.equal(isVisible(entry("seedAmount"), { ...plan, fundingMode: 0 }), true);
  assert.equal(isVisible(entry("seedAmount"), { ...plan, fundingMode: 1 }), false);
  assert.equal(isVisible(entry("capacityCost"), { ...plan, capacityMode: 0 }), false);
  assert.equal(isVisible(entry("capacityCost"), { ...plan, capacityMode: 1 }), true);
  // targetVcp needs targetVcpMode 1, which is shown only for a catalog quote.
  assert.equal(isVisible(entry("targetVcp"), { ...plan, pricingBasis: 1, targetVcpMode: 1 }), true);
  assert.equal(isVisible(entry("targetVcp"), { ...plan, pricingBasis: 0, targetVcpMode: 1 }), false);
  assert.equal(isVisible(entry("baseFee"), { ...plan, pricingBasis: 1, targetVcpMode: 0 }), true);
  assert.equal(isVisible(entry("baseFee"), { ...plan, pricingBasis: 0, targetVcpMode: 0 }), false);
  assert.equal(isVisible(entry("launches1"), {}), true, "nothing is hidden for want of a value");
});

test("builderFields groups a stage's visible inputs by tier and economic purpose", () => {
  const f = builderFields(2, { ...syntheticV5, pricingBasis: 1, targetVcpMode: 0 }, "investor");
  assert.ok(f.decision.some((e) => e.id === "pricingBasis"));
  assert.ok(!f.decision.some((e) => e.id === "priceAdjustment"), "the price position is for the relative basis");
  assert.ok(f.material.some((e) => e.id === "baseFee"));
  const groups = f.detailed.map((g) => g.group);
  assert.ok(groups.includes("Quote components") && groups.includes("Alternatives to Spaarke"), groups.join(", "));
  const relative = builderFields(2, { ...syntheticV5, pricingBasis: 0 }, "investor");
  assert.ok(!relative.detailed.some((g) => g.group === "Quote components"), "no catalog components on the relative basis");
  const all = [...f.decision, ...f.material, ...f.detailed.flatMap((g) => g.entries)];
  assert.ok(all.every((e) => e.builder.stage === 2));
  assert.deepEqual(builderFields(6, syntheticV5, "staff"), { decision: [], material: [], detailed: [] });
});

// ----- Readiness -----

test("readiness: every investor report is ready for the valid synthetic scenario, and R6 unavailable", () => {
  const rows = reportReadiness(syntheticV5, "investor");
  assert.deepEqual(
    rows.map((r) => r.reportId),
    [...REPORT_IDS],
  );
  for (const r of rows) {
    if (r.reportId === "investment-value") assert.equal(r.status, "unavailable");
    else assert.equal(r.status, "ready", `${r.reportId}: ${r.message ?? ""}`);
    assert.ok(r.title);
  }
});

test("readiness for staff: R6 needs investment terms", () => {
  const r6 = (terms?: "absent" | "valid" | "invalid") => reportReadiness(syntheticV5, "staff", terms ? { investmentTerms: terms } : {}).find((r) => r.reportId === "investment-value")!;
  assert.equal(r6().status, "terms-required");
  assert.equal(r6("valid").status, "ready");
  assert.equal(r6("invalid").status, "invalid");
});

test("readiness: an out-of-range input makes the reports invalid and names it", () => {
  const rows = reportReadiness({ ...syntheticV5, designRate: 150 }, "investor");
  const r3 = rows.find((r) => r.reportId === "enterprise-scale")!;
  assert.equal(r3.status, "invalid");
  assert.deepEqual(r3.invalid, ["designRate"]);
  assert.match(r3.message!, /designRate/);
  assert.equal(rows.find((r) => r.reportId === "investment-value")!.status, "unavailable");
});

test("readiness: a missing input is listed for the reports that need it", () => {
  const partial: BuilderInputs = { ...syntheticV5 };
  delete partial.costPersonnel;
  const rows = reportReadiness(partial, "investor");
  const r2 = rows.find((r) => r.reportId === "mso-profitability")!;
  assert.equal(r2.status, "invalid");
  assert.ok(r2.missing.includes("costPersonnel"));
  assert.ok(!r2.invalid.includes("costPersonnel"), "missing, not invalid");
  assert.ok(!rows.find((r) => r.reportId === "member-value")!.missing.includes("costPersonnel"), "R1 does not read delivery cost");
});

test("keysOfError maps the engine's messages to inputs", () => {
  assert.deepEqual(keysOfError("Invalid input: seedAmount"), ["seedAmount"]);
  assert.deepEqual(keysOfError("partners must be a whole number"), ["partners"]);
  assert.deepEqual(keysOfError("fundingMode must be 0 or 1"), ["fundingMode"]);
  assert.deepEqual(keysOfError("The seed month must be 1 to 60"), ["seedMonth"]);
  assert.deepEqual(keysOfError("Partner profit plus the comparable baseline exceeds firm revenue"), ["partnerProfit", "comparableBaseline", "firmRevenue"]);
  assert.deepEqual(keysOfError("The firm mix gives Small firms 20%, but there are no small firm terms (firmSizes.small)"), ["mixSmall"]);
  assert.deepEqual(keysOfError("Large firm terms: Invalid input: costOther"), ["mixLarge", "costOther"]);
  assert.deepEqual(keysOfError("The revenue target sets the launches, but no Year 5 revenue target is entered"), ["revenueTarget5", "launchDriver"]);
  assert.deepEqual(keysOfError("Something else"), []);
});

// ----- Warnings -----

const run = (a: InvestorV5Inputs) => calculate(a);

test("no feasibility warning when the funnel covers the plan", () => {
  const a: InvestorV5Inputs = { ...syntheticV5, launches1: 1, launches2: 1, launches3: 1, launches4: 1, launches5: 1, qualified: 100, designRate: 50, signRate: 50 };
  const ids = builderWarnings(a, run(a)).map((w) => w.id);
  assert.ok(!ids.includes("launch-feasibility"), ids.join(", "));
});

test("a launch plan above expected signings and a cash breach are warned about, and the inputs are unchanged", () => {
  const a: InvestorV5Inputs = Object.freeze({
    ...syntheticV5,
    launchDriver: 0,
    launches1: 6,
    launches2: 8,
    launches3: 8,
    launches4: 8,
    launches5: 8,
    qualified: 4,
    designRate: 50,
    signRate: 50,
    fundingMode: 0,
    seedAmount: 0,
  });
  const before = JSON.stringify(a);
  const r = run(a);
  const ws = builderWarnings(a, r);
  const feasibility = ws.find((w) => w.id === "launch-feasibility");
  assert.ok(feasibility, ws.map((w) => w.id).join(", "));
  assert.equal(feasibility!.stage, 4);
  assert.ok(feasibility!.keys.includes("launches1") && feasibility!.keys.includes("qualified"));
  assert.match(feasibility!.message, /Shortfall/);
  const funding = ws.find((w) => w.id === "funding");
  assert.ok(funding, "cash breach");
  assert.equal(funding!.severity, "risk");
  assert.equal(funding!.stage, 5);
  assert.ok(funding!.keys.includes("seedAmount"));
  for (const w of ws) {
    assert.ok(w.keys.every((k) => (INVESTOR_V5_KEYS as readonly string[]).includes(k)), w.id);
    assert.ok(!/—/.test(w.message + w.title), `${w.id}: no em dashes`);
  }
  assert.equal(JSON.stringify(a), before, "inputs unchanged");
});

test("a central capacity shortfall is warned about only with central cost on the budget alone", () => {
  const a: InvestorV5Inputs = { ...syntheticV5, launches1: 2, launches2: 3, launches3: 3, launches4: 3, launches5: 3, capacityMode: 0, baseCapacity: 2 };
  assert.ok(builderWarnings(a, run(a)).some((w) => w.id === "capacity"));
  const stepped = { ...a, capacityMode: 1 };
  assert.ok(!builderWarnings(stepped, run(stepped)).some((w) => w.id === "capacity"));
});
