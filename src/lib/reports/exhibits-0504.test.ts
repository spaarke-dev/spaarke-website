/**
 * Engine release 05.04 in the report library: the firm mix in the member-level
 * exhibits (version 2), the launch driver in the launch feasibility (version 2)
 * and the new top-down check `scale.top-down`. Synthetic fixtures only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5, syntheticV5Catalogue, syntheticV5Mix } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { readExhibit } from "@/components/reports/ExhibitView";
import { CONSUMERS } from "./dependencies";
import { exhibitById, reportById } from "./registry";
import type { ExhibitDef } from "./types";
import { scaleTopDown, TARGET_NOT_SET } from "./exhibits/scale-top-down";
import { scaleLaunchFeasibility, scaleLaunchFeasibilityV1 } from "./exhibits/scale-launch-feasibility";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = ExhibitDef<any>;
const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rendered = (e: Any, r: any) => digest({ c: e.conclusion(r), rows: e.table.rows(r), m: e.metrics.map((m) => m.read(r)), s: e.series.map((s) => s.values(r)) });

/**
 * Each exhibit's conclusion, rows, metrics and series on the 05.03 engine
 * (commit f2a71bd), for the two synthetic fixtures. With every firm Medium and
 * the plan driving the launches, the current version of each must read the same.
 */
const BEFORE_0504: Record<string, Record<string, string>> = {
  syntheticV5: {
    "network.annual-revenue": "e375545152d62a65e880f504bf034c03262941691375e9578ad97e5dee0df0b0",
    "member.fee-bridge": "9e850217ef29744075206b93fc3d84699905ab5765a6c052a1c8da9aa3289006",
    "member.value-capture": "a47a6c4aa3ad1ff8c392a8d05e33a081109dddc065c26a53810dd7d6d83ba0b0",
    "member.alternatives": "6f6dd9c6883585998e3fb6dc793a62e763db20fbbd0f79ab6616e4314f8a0a79",
    "mso.unit-economics": "287a54f91d7a1f819f8ecaf4417684150247bf5143b8ec0d2cec919455714480",
    "mso.maturity": "93d23230fd8a51f0bcd95062c9c6ba5db22ddfeb8431c28b7a49d033cc6480cf",
    "mso.released-hours": "b8c7a1b69b1fdccc76c6d66e8ac2486dfde528889beff99a7decca89b7a14799",
    "scale.operating-leverage": "15f5edc2b05ead21060df3a64372c7408f962f60bd6698652031db314e81abf7",
    "scale.launch-feasibility": "893dfed7102ec160d6c235e9ed986093cedb401e0ab07ff21e9174fb1f565301",
    "finance.five-year-summary": "330951ef75e35666b0fee9be88c19530580890eef2582f5cd9988d3cdff5bd85",
    "finance.revenue-to-cash": "9a34594c60c11d67137d44c7ada03b794716665c1c7107f75aa51deb979af2a6",
    "capital.monthly-cash": "241be6eb0dee0fb26cbf35b57ac1aeb70e6ff0e2333299f5417d054110d93351",
    "capital.funding-summary": "cd81c3bcfef67d65f8d3f1beb84cf5bea989bc109fb0c65a66744e67930edce9",
    "capital.tornado": "75af852c4bbcc676491997c3dfb77493dc9d1cde64f736116f25c99cafa01e71",
    "summary.headlines": "2c9d24c5cb5a857d45ed5ca5c637fff40a81d26330caafc90e4d1645b6f102e5",
  },
  syntheticV5Catalogue: {
    "network.annual-revenue": "b3c2908147306c7c8775e9de31a8c3ad87d07e5beb2e9ce33589d141e2b59024",
    "member.fee-bridge": "8fe1b9bec5c66e07ace48f403e80d7aa583e2bf222e4b53f8b79d254d5b5a561",
    "member.value-capture": "bb66820d464962a997cfb4cbe0e8f825cf38cbfb2f93269b8dede14c993256cc",
    "member.alternatives": "99222650683ce4fd11473f6a8c6cc0ffcfa68d1ffb963623768bda2be9564abf",
    "mso.unit-economics": "d7b6915c65d25c70225a07cc9fff1c2214f75a461668d8f4947e396c7d164885",
    "mso.maturity": "518be6e81c0876e81e36e4291b08f1d42209b2fcdb6c7670c0f902c1d43b00f7",
    "mso.released-hours": "b8c7a1b69b1fdccc76c6d66e8ac2486dfde528889beff99a7decca89b7a14799",
    "scale.operating-leverage": "d29b87b36267882b88f10310de72236e0a67c59b831f2194668b13745f0f6944",
    "scale.launch-feasibility": "893dfed7102ec160d6c235e9ed986093cedb401e0ab07ff21e9174fb1f565301",
    "finance.five-year-summary": "bd4aa07990830abecfaea3a2d44d6a893f5a1f8148f0afec59392aba9ae7e3a1",
    "finance.revenue-to-cash": "13f6fa5098589fa725ba4c15cc9a2e17c77d5a6fbbae9b10684b1689cbcc063b",
    "capital.monthly-cash": "9fad705936960253bf798d5a094a4d0b274d4ae6e892b038fe4488a88f6f4029",
    "capital.funding-summary": "3b42976c22cc04b485de449442f98b3aeaea3bf45cb843d3f4e778865ca5e379",
    "capital.tornado": "d64c7abcfc39d8452a56bf902a80639bfe1cce7a3475536a74a8daa98b0ccccd",
    "summary.headlines": "4cfbe8a870d2d3777ed27b1224966bd05e260d5c6452f765df15c2a036f81368",
  },
};

// Model review 2026-12-15: scale.operating-leverage (steady-state firm in contract Year 5) and capital.tornado (version 2,
// the 60-month funding need) were reset; an old-versus-new comparison showed no other exhibit moved.
const MEMBER_LEVEL = ["member.fee-bridge", "member.value-capture", "member.alternatives", "mso.unit-economics", "mso.maturity", "mso.released-hours"];

for (const [name, inputs] of Object.entries({ syntheticV5, syntheticV5Catalogue })) {
  test(`${name}: with every firm Medium, every exhibit reads exactly as on the 05.03 engine`, () => {
    const r = calculate(inputs);
    for (const [id, before] of Object.entries(BEFORE_0504[name])) {
      // The launch feasibility adds one row naming the driver; version 1 is the comparison.
      const e = id === "scale.launch-feasibility" ? scaleLaunchFeasibilityV1 : exhibitById(id)!;
      assert.equal(rendered(e, r), before, id);
    }
    // Version 2 of the launch feasibility: the same conclusion, metrics and series, plus the driver row.
    const v1 = scaleLaunchFeasibilityV1.table.rows(r);
    const v2 = scaleLaunchFeasibility.table.rows(r);
    assert.deepEqual(v2.slice(0, v1.length), v1);
    // Model review 2026-12-15: version 3 adds the pipeline the launches need before the driver row.
    assert.deepEqual(
      v2.slice(v1.length).map((x) => x.label),
      ["Business cases needed", "Qualified opportunities needed", "Allocated acquisition cost per firm launched or signed", "Launches by plan year, set by the launch plan"],
    );
    assert.equal(scaleLaunchFeasibility.conclusion(r), scaleLaunchFeasibilityV1.conclusion(r));
  });
}

test("with a firm mix, the member-level exhibits add one row per size and state the size differences", () => {
  const r = calculate(syntheticV5Mix);
  for (const id of MEMBER_LEVEL) {
    const e = exhibitById(id)!;
    assert.equal(e.version, 2, id);
    const v1 = exhibitById(id, 1)!;
    const rows = e.table.rows(r);
    const base = v1.table.rows(r);
    assert.deepEqual(rows.slice(0, base.length), base, `${id}: the weighted rows first`);
    const extra = rows.slice(base.length);
    assert.ok(extra.length >= 3 && extra.length % 3 === 0, `${id}: rows by size`);
    for (const size of ["Small", "Medium", "Large"]) assert.ok(extra.some((x) => x.label.includes(`${size} firms`)), `${id}: ${size}`);
    const width = rows[0].cells.length;
    for (const row of rows) assert.equal(row.cells.length, width, `${id}: ${row.label}`);
    for (const row of rows) assert.equal(row.cells.length + 1, readExhibit(e, r).headers.length);
    const c = e.conclusion(r);
    assert.match(c, /70% Small, 25% Medium and 5% Large/, id);
    assert.doesNotMatch(c, /—/, id);
    // The metrics are the weighted firm, the engine's top-level single-firm outputs.
    assert.deepEqual(e.metrics.map((m) => m.read(r)), v1.metrics.map((m) => m.read(r)));
  }
  assert.match(exhibitById("mso.unit-economics")!.conclusion(r), /Small Firm-MSOs do not cover their delivery cost in Year 1/);
  assert.match(exhibitById("mso.maturity")!.conclusion(r), /Small Firm-MSOs run a gross loss/);
  assert.equal(exhibitById("mso.unit-economics")!.metrics.find((m) => m.metricId === "msoGross")!.read(r), r.maturity[0].gross);
  const fee = exhibitById("member.fee-bridge")!.table.rows(r).find((x) => x.label.startsWith("Contracted fee: Small firms"));
  assert.deepEqual(fee?.cells, [r.sizes.bySize.small!.bridge.total]);
});

test("the launch feasibility names the driver when the funnel or the target sets the launches", () => {
  const funnel = calculate({ ...syntheticV5, launchDriver: 1 });
  assert.match(scaleLaunchFeasibility.conclusion(funnel), /^Launches in this scenario are set by the acquisition funnel/);
  assert.equal(scaleLaunchFeasibility.table.rows(funnel).at(-1)?.label, "Launches by plan year, set by the acquisition funnel's expected signings");
  const plan5 = calculate(syntheticV5).network.annual[4].revenue;
  const target = calculate({ ...syntheticV5, launchDriver: 2, revenueTarget5: plan5 * 0.8 });
  assert.match(scaleLaunchFeasibility.conclusion(target), /set by the Year 5 revenue target/);
});

test("scale.top-down is registered in R3, version 1, approved, for investors, the plan and staff, with a lab consumer", () => {
  assert.equal(exhibitById("scale.top-down"), scaleTopDown);
  assert.equal(scaleTopDown.title, "Top-down check: the revenue target");
  assert.equal(scaleTopDown.status, "approved");
  assert.deepEqual(scaleTopDown.audiences, ["investor", "investor-plan", "staff"]);
  assert.ok(reportById("enterprise-scale")?.exhibits.includes("scale.top-down"));
  assert.ok(CONSUMERS.some((c) => c.consumerId === "lab.scale.top-down" && c.surface === "lab"));
});

const plan5 = calculate(syntheticV5).network.annual[4].revenue;
const withTarget = (t: number, extra: Partial<InvestorV5Inputs> = {}) => calculate({ ...syntheticV5, revenueTarget5: t, ...extra });

test("top-down: not set at 0, with no ratios", () => {
  const r = calculate(syntheticV5);
  assert.equal(scaleTopDown.conclusion(r), TARGET_NOT_SET);
  assert.equal(TARGET_NOT_SET, "Revenue target not set: enter a Year 5 revenue target.");
  const read = readExhibit(scaleTopDown, r);
  assert.deepEqual(scaleTopDown.metrics.map((m) => m.read(r)), [null, plan5, null, null, null]);
  assert.ok(read.rows.slice(1).every((row) => row.cells.every((c) => c === "Not set")), "no comparison while the target is not set");
});

test("top-down: the plan short of the target, the gap in revenue and Firm-MSOs, and the funnel shortfall", () => {
  const r = withTarget(plan5 * 1.5);
  const c = scaleTopDown.conclusion(r);
  assert.match(c, /^The launch plan falls short of the Year 5 revenue target of/);
  assert.match(c, /a gap of/);
  assert.match(c, /The target needs \d+ Firm-MSOs launched over five years, \d+ more than the plan's 31\./);
  assert.match(c, /Shortfall: the funnel is not expected to sign the launches the target needs in Year/);
  assert.match(c, /the target is a cross-check/);
  assert.equal(scaleTopDown.metrics[2].read(r), r.topDown.revenueGap);
  assert.equal(scaleTopDown.metrics[4].read(r), r.topDown.firmGap);
  const rows = scaleTopDown.table.rows(r);
  assert.ok(r.topDown.needed?.reachable);
  if (r.topDown.needed?.reachable) assert.deepEqual(rows[1].cells, r.topDown.needed.launches);
  assert.deepEqual(rows[4].cells, r.topDown.funnel.map((y) => (y.shortfall ? "Shortfall" : "None")));
  for (const s of scaleTopDown.series) assert.equal(s.values(r).length, 5);
});

test("top-down: the plan reaching the target, the funnel covering it, the target driving, and out of reach", () => {
  const met = scaleTopDown.conclusion(withTarget(plan5 * 0.3, { qualified: 400 }));
  assert.match(met, /^The launch plan reaches the Year 5 revenue target/);
  assert.match(met, /fewer than the plan's/);
  assert.match(met, /The funnel is expected to sign the launches the target needs in every year\./);
  assert.match(scaleTopDown.conclusion(withTarget(plan5 * 1.2, { launchDriver: 2 })), /The revenue target sets the launches in this scenario\./);
  const out = withTarget(plan5 * 100);
  assert.match(scaleTopDown.conclusion(out), /The target is out of reach: 310 Firm-MSOs/);
  assert.ok(scaleTopDown.table.rows(out).slice(1).every((row) => row.cells.every((c) => c === "Out of reach")));
});

test("under signings by firm size (05.05) the feasibility exhibit names the signings, not the revenue target", () => {
  const r = calculate({ ...syntheticV5, launchDriver: 3, signMedium1: 1, signMedium2: 2, signMedium3: 3, signMedium4: 4, signMedium5: 5, onboardMedium: 5, rampMedium: 3 });
  const text = scaleLaunchFeasibility.conclusion(r);
  // Model review 2026-12-15 (F4): the signings are the plan, so the conclusion gives them and the pipeline they need.
  assert.match(
    text,
    /^Launches in this scenario are set by the signings by firm size: 15 firms sign over five years, from 1 in Year 1 to 5 in Year 5, and each goes live after its size's onboarding time\./,
  );
  assert.match(text, /qualified opportunities/);
  assert.doesNotMatch(text, /[Ss]hortfall/);
  assert.doesNotMatch(text, /revenue target/);
  assert.ok(scaleLaunchFeasibility.table.rows(r).some((row) => row.label === "Launches by plan year, set by the signings by firm size"));
});
