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
// Figures only (owner, 2026-12-16): conclusions now print money to one decimal, so the digest leaves out the wording; the
// rows, metrics and series it hashes are the raw figures, unchanged since the 05.03 engine (recomputed on main, fc736324).
// summary.headlines formats some cells as text, so its two hashes were reset after checking only the rounding changed.
// Pitch exhibits (2026-12-16): summary.headlines reads the premium from member.value-capture version 3; the values are equal
// with the levers off and only the row label changed, so its two hashes were reset again.
// Engine 05.20 (owner, 2026-12-16): the sized requirement holds the minimum cash balance, so capital.funding-summary
// reads differently by design; it is checked in investor-v5-0520.test.ts and no longer frozen here. summary.headlines' two hashes
// were reset after checking only its 24-month raise moved, by exactly the minimum cash balance, and again after the
// Capital report took its new name (owner, 2026-12-16), and again for the house money format ("$240K", "$1.1M"), text
// cells only: its metrics and series are numbers and did not move.
// Investor terms (owner, 2026-12-17): "Recognized revenue" became "Revenue" in row labels, so network.annual-revenue,
// scale.operating-leverage, finance.five-year-summary and summary.headlines were reset after checking that each digest,
// with the old label put back, still equals its previous hash.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rendered = (e: Any, r: any) => digest({ rows: e.table.rows(r), m: e.metrics.map((m) => m.read(r)), s: e.series.map((s) => s.values(r)) });

/**
 * Each exhibit's conclusion, rows, metrics and series on the 05.03 engine
 * (commit f2a71bd), for the two synthetic fixtures. With every firm Medium and
 * the plan driving the launches, the current version of each must read the same.
 */
const BEFORE_0504: Record<string, Record<string, string>> = {
  syntheticV5: {
    "network.annual-revenue": "8414eb520c7fbad4ed50723fae5160ed085e0d39feef4c29e5fecc50c83f19a9",
    "member.fee-bridge": "ee644cd7eeea64a26f6e13cf43e78bed8aa747c9825484636abb6469735a2bec",
    "member.value-capture": "5b8d776e288d32f1b8f2f6fcf6e32352d283a1086e6a55385b16fbdf04414030",
    "member.alternatives": "340266209beb5ecbab4ddeeb83f7171c3c770ff372ae05541661869064080294",
    "mso.unit-economics": "6e1008e16415816107882f1d5e650898b67a3f96747b64fdac00f7925505ef54",
    "mso.maturity": "61e13f3c276276b72049066d693ae3c0f7f88b597d4334e712166cdc7d60d9e5",
    "mso.released-hours": "244e16ecfd441b68b6541f6a2b6c682a7687fd9b45b0b9223928230474e14459",
    "scale.operating-leverage": "ed241d96ef47fb139433fdef6f8e830b07b2e15751081e93284ad8356c0dad46",
    "scale.launch-feasibility": "09d7f3da63c1d60dd0a1a198c3df67764ef852a38d77ea99b6012de19af21a62",
    "finance.five-year-summary": "dffb507cd7a2d576910e559decab5ab8c8651e12f0f5253b96591f9642eb1cb0",
    "finance.revenue-to-cash": "a9de99dd3a61c8b8294a7d5b47778e0be3e1c768e60440723e851c9aab9c1da5",
    "capital.monthly-cash": "a0580fe1dbf3076dea047e0f95617ac1aba09759dfa71643e0a432f7faed453e",
    "capital.tornado": "000917a176d7e3e08f4363949ff10ef6c4aa794f40976dc84a3d86cf356cdaf4",
    "summary.headlines": "c022111368ecd800bb7d7f9cac9e8d3e2b0b9e11fa9984811bd445c3814733bb",
  },
  syntheticV5Catalogue: {
    "network.annual-revenue": "998d76f871118f151f24eb631aa4bae850f0bd683abdba37b78ff0a7439a28e0",
    "member.fee-bridge": "1faab8c04dc242cb531b73af3fc7fbbecb591d1ff3fc7df8224c033c3022e82e",
    "member.value-capture": "b59abec9497d5ef68056803067dd39b0cfef45c1e7a20d3c79b86f3051dc1b23",
    "member.alternatives": "9da24ef87b41783902253ae185d4e8c1d08a771487e76d8ad3515825a83b92d8",
    "mso.unit-economics": "70270f3db92178a796dd4571cf121c885cea479b7e093c0e87dbc78f7e5080b7",
    "mso.maturity": "e94d580a2fb4f7fe3b3328752071acbefb8095265e0140f2408967c946533fef",
    "mso.released-hours": "244e16ecfd441b68b6541f6a2b6c682a7687fd9b45b0b9223928230474e14459",
    "scale.operating-leverage": "b0cf804f80ef0f7de4ed4b952031b32b9a364f55222bbc531d46ab94e820ece4",
    "scale.launch-feasibility": "09d7f3da63c1d60dd0a1a198c3df67764ef852a38d77ea99b6012de19af21a62",
    "finance.five-year-summary": "dc91d8025c1cd8585b3b037799ab58b791372c841fce7fb2660105f64c173c39",
    "finance.revenue-to-cash": "5891867129827e58b0917b0ce7a392cf5f037201eec79f2e6b46f4464eb3d22b",
    "capital.monthly-cash": "f06dce6538a3be7935ce8bec1e39851d2aef2da748dbaa232f15033e90c39a99",
    "capital.tornado": "e20779c421dc94ac73e9362f1d86c4c7e82b00a6ae5269ef7abd8d81684cc46a",
    "summary.headlines": "86cc6d17a4e0a264e1fbfa770761bcd20f6bc58b864f25ba301d4fcc666aca21",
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
      // The investor story (2026-12-16) adds capital.funding-summary version 2; version 1 is the comparison.
      // The pitch exhibits (2026-12-16) add member.value-capture version 3 (the premium as the capability fee); version 2 is the comparison.
      // Engine 05.19 adds finance.five-year-summary and finance.revenue-to-cash version 2; version 1 is the comparison.
      const v1 = id === "capital.funding-summary" || id === "finance.five-year-summary" || id === "finance.revenue-to-cash";
      const e = id === "scale.launch-feasibility" ? scaleLaunchFeasibilityV1 : v1 ? exhibitById(id, 1)! : id === "member.value-capture" ? exhibitById(id, 2)! : exhibitById(id)!;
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
    // member.value-capture version 3 (2026-12-16) is tested in story.test.ts; version 2 adds the rows by size.
    const e = id === "member.value-capture" ? exhibitById(id, 2)! : exhibitById(id)!;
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
