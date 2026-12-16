import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { syntheticV5, syntheticV5Mix } from "@/lib/scenario/commercial/fixtures";
import { FIRM_SIZES as FIRM_SIZE_LIST, INVESTOR_V5_KEYS, SIGN_KEYS, V5_0505_KEYS, type InvestorV5Inputs, type InvestorV5Numbers } from "@/lib/scenario/commercial/types";
import type { AxisSet } from "@/lib/scenario/axis-options";
import { catalogEntry, keysOfAxis } from "@/lib/scenario/catalog";
import { executionConditions, JOURNEY, LAUNCH_KEYS, LEVERS, leversOf, scaleSchedule, TIER_KEYS, TIMING_PACE } from "@/lib/scenario/builder-journey";
import { builderWarnings, keysOfError } from "@/lib/scenario/builder";
import { runReport } from "../investor/report-run";
import { axisChoices } from "../investor/shell-state";
import { generate } from "../investor/wizard-model";
import { InvestorLab } from "../investor/InvestorLab";
import { caseSummary, casesVaryFirms, ScenarioBuilder, type ScenarioBuilderProps } from "./ScenarioBuilder";
import { gapRegions, MarketProfiles, roughMoney } from "./StageExhibit";
import { clampLever, leverText } from "./LeverControl";
import { builderReducer, openBuilder, parseSaved, REVIEW_STAGE, stageKeys, toSaved } from "./builder-state";

const sKey = keysOfAxis("scenario")[0];
const set: AxisSet = {
  inputs: syntheticV5,
  profiles: [{ id: "medium", label: "Medium", inputs: {} }],
  scenarios: [
    { id: "standard", label: "Standard", inputs: {} },
    { id: "premium", label: "Premium", inputs: { [sKey]: syntheticV5[sKey] + 3 } },
  ],
};
const selection = { profile: "medium", scenario: "standard", investment: null };

/** Invented Small and Large terms and a schedule by size (not Spaarke's figures), as the 05.05 tests use. */
const zeroSign = Object.fromEntries(V5_0505_KEYS.filter((k) => k.startsWith("sign") && !k.startsWith("signQ")).map((k) => [k, 0]));
const SMALL: Partial<InvestorV5Numbers> = { comparableBaseline: 1800, costPersonnel: 900, costTechnology: 200, costOther: 150 };
const LARGE: Partial<InvestorV5Numbers> = { comparableBaseline: 4600, costPersonnel: 2400, costTechnology: 500, costOther: 380 };
const TIERS: InvestorV5Inputs = {
  ...syntheticV5,
  ...zeroSign,
  launchDriver: 3,
  launchDelay: 0,
  firmSizes: { small: SMALL, large: LARGE },
  signSmall1: 2,
  signMedium1: 1,
  signSmall2: 4,
  signMedium2: 3,
  signLarge2: 1,
  signSmall3: 5,
  signMedium3: 7,
  signLarge3: 3,
};

function render(stage: number, current: InvestorV5Inputs = syntheticV5, extra: Partial<ScenarioBuilderProps> = {}) {
  return renderToStaticMarkup(
    <ScenarioBuilder
      baseline={syntheticV5}
      current={current}
      axes={{ set, choices: axisChoices(set, "investor"), selection }}
      onUse={() => assert.fail("rendering never uses the draft")}
      onClose={() => undefined}
      initialStage={stage}
      {...extra}
    />,
  );
}

const continueButton = (html: string) => /<button[^>]*data-builder-continue=""[^>]*>/.exec(html)?.[0] ?? "";
const values = (x: InvestorV5Inputs) => x as unknown as Record<string, number>;

// ----- The journey and its levers -----

test("six stages, the investment economics stage out of the journey", () => {
  assert.deepEqual(
    JOURNEY.map((s) => s.title),
    ["The Market", "Member Value", "Firm-MSO Economics", "Enterprise Scale", "Capital Productivity", "Your Investment Case"],
  );
  assert.equal(REVIEW_STAGE, 6);
});

test("about ten value levers, at most two showing a stage, each writing real catalog inputs", () => {
  // Thirteen value levers, plus the ten detailed 05.19 settings and the funding and reserve policy (Round 2) in collapsed groups.
  assert.equal(LEVERS.filter((l) => !l.group).length, 13);
  assert.equal(LEVERS.filter((l) => l.group).length, 12);
  // Member savings has two forms, one figure when every size is priced alike, else a shift; only one applies.
  for (const x of [syntheticV5, { ...syntheticV5, targetVcp: syntheticV5.priceAdjustment }]) assert.equal(leversOf(2, values(x)).length, 1);
  const main = (s: number, x: InvestorV5Inputs) => leversOf(s, values(x)).filter((l) => !l.group);
  assert.equal(main(4, syntheticV5).length <= 2, true, "no central capacity choice");
  // At most two levers show on a stage, under either pricing model (engine 05.08 adds the three levers).
  for (const x of [syntheticV5, syntheticV5Mix, { ...syntheticV5, leverMode: 1 }]) for (let s = 1; s <= 5; s++) assert.ok(main(s, x as InvestorV5Inputs).length <= (s === 5 || s === 2 ? 3 : 2), `stage ${s}`);
  for (const l of LEVERS) for (const k of l.keys) assert.ok(catalogEntry(k), `${l.id}: ${k}`);
});

test("a lever written with its own value changes nothing: an untouched Builder is the starting case", () => {
  for (const x of [syntheticV5, syntheticV5Mix, TIERS]) {
    const v = values(x);
    for (const l of LEVERS.filter((y) => y.applies(v) && y.id !== "mix")) {
      const patch = l.write(l.read(v, v), v, v);
      for (const [k, n] of Object.entries(patch)) assert.equal(n, v[k], `${l.id}: ${k}`);
    }
  }
  // Opened and handed back unchanged, the draft is the lab's scenario exactly.
  const out = generate(openBuilder(TIERS, selection).draft);
  for (const k of INVESTOR_V5_KEYS) assert.equal(values(out.inputs as unknown as InvestorV5Inputs)[k], values(TIERS)[k], k);
});

test("scaleSchedule: whole Firm-MSOs, the target exactly, the starting shape kept, deterministic", () => {
  assert.deepEqual(scaleSchedule([1, 2, 3, 4, 5], 30), [2, 4, 6, 8, 10]);
  const out = scaleSchedule([1, 1, 1], 4);
  assert.deepEqual(out, [2, 1, 1], "the earliest cell takes a tie");
  assert.equal(scaleSchedule([3, 0, 7], 23).reduce((a, b) => a + b, 0), 23);
  assert.equal(scaleSchedule([3, 0, 7], 23)[1], 0, "an empty cell stays empty");
  assert.deepEqual(scaleSchedule([0, 0], 3), [2, 1], "no shape: spread evenly");
  assert.deepEqual(scaleSchedule([2, 5], 0), [0, 0]);
});

test("the network lever scales the signings by size under driver 3, and the launch plan otherwise", () => {
  const network = LEVERS.find((l) => l.id === "network")!;
  const v = values(TIERS);
  assert.equal(network.read(v, v), 26);
  const patch = network.write(52, v, v);
  assert.deepEqual(Object.keys(patch).sort(), [...TIER_KEYS].sort());
  for (const k of TIER_KEYS) assert.equal(patch[k as keyof typeof patch], 2 * v[k], k);
  const plan = values({ ...syntheticV5, launchDriver: 0 });
  const p2 = network.write(network.read(plan, plan) + 5, plan, plan);
  assert.deepEqual(Object.keys(p2), [...LAUNCH_KEYS]);
  assert.equal(Object.values(p2).reduce((a, b) => a + (b as number), 0), network.read(plan, plan) + 5);
  assert.equal(network.applies(values({ ...syntheticV5, launchDriver: 1 })), false, "the funnel sets its own launches");
});

test("member savings: one figure when every size is priced alike, else the same shift for every size", () => {
  const alike = values({ ...syntheticV5, targetVcp: syntheticV5.priceAdjustment });
  const savings = LEVERS.find((l) => l.id === "savings")!;
  assert.ok(savings.applies(alike));
  assert.equal(savings.read(alike, alike), -alike.priceAdjustment!);
  assert.deepEqual(savings.write(10, alike, alike), { priceAdjustment: -10, targetVcp: -10 });
  const premium = LEVERS.find((l) => l.id === "premium")!;
  const v = values(syntheticV5);
  assert.ok(premium.applies(v) && !savings.applies(v));
  const patch = premium.write(2, v, v);
  assert.equal(patch.priceAdjustment, v.priceAdjustment! - 2, "two points more savings is a lower price");
  assert.equal(patch.targetVcp, v.targetVcp! - 2);
  assert.equal(premium.read({ ...v, ...patch }, v), 2);
});

test("the portfolio mix is a lever except under signings by size, where it is their result", () => {
  assert.ok(leversOf(1, values(syntheticV5Mix)).some((l) => l.id === "mix"));
  assert.ok(!leversOf(1, values(TIERS)).some((l) => l.id === "mix"));
});

test("execution conditions leave out the inactive revenue target comparison", () => {
  const inputs = { ...syntheticV5, launchDriver: 0, revenueTarget5: 10_000_000 };
  const run = runReport(inputs);
  assert.ok(run.result);
  assert.ok(builderWarnings(inputs, run.result).some((w) => w.id === "target-gap"), "the comparison exists");
  assert.ok(!executionConditions(inputs, run.result).some((w) => w.id === "target-gap" || w.id === "target-funnel"));
});

// ----- The surface -----

test("the Builder Walkthrough menu replaces the step rail and says which step is open", () => {
  const html = render(3);
  // The menu's button is the fixed title; its list (opened on demand) holds the six steps.
  assert.match(html, /aria-haspopup="listbox"[\s\S]*?>Builder Walkthrough</);
  assert.match(html, /data-builder-step="">Step 3 of 6: <span[^>]*>Firm-MSO Economics</);
  assert.doesNotMatch(html, /aria-label="Scenario Builder stages"/);
  assert.doesNotMatch(html, /Save &amp; exit/);
});

test("each stage is one surface: its question, its levers and its exhibit, without the old pane, headings or metadata", () => {
  for (const s of JOURNEY.filter((x) => x.number <= 5)) {
    const html = render(s.number, syntheticV5Mix);
    assert.ok(html.includes(s.question.replace(/'/g, "&#x27;")), s.id);
    for (const l of leversOf(s.number, values(syntheticV5Mix))) assert.match(html, new RegExp(`data-lever="${l.id}"`), `${s.id}: ${l.id}`);
    for (const gone of [">See the impact<", ">Understand<", ">Configure<", ">Explore further<", "Scenario summary", "data-exhibit-identity", "Renderer v", "Skip this stage"])
      assert.ok(!html.includes(gone), `${s.id}: ${gone}`);
  }
});

test("stage 1 shows the profiles, the starting case and the mix that must add up to 100", () => {
  const html = render(1, syntheticV5Mix);
  assert.match(html, /Starting scenario/);
  assert.match(html, /data-plan-chooser=""/);
  assert.match(html, /data-profile="small"/);
  assert.match(html, /data-profile="large"/);
  assert.match(html, /Small, %/);
  const bad = render(1, { ...syntheticV5Mix, mixSmall: 60, mixMedium: 30, mixLarge: 5 });
  assert.match(bad, /The three shares must add up to 100%; they add up to 95%\./);
  assert.match(continueButton(bad), /disabled=""/);
  const tiers = render(1, TIERS);
  assert.doesNotMatch(tiers, /Small, %/);
  assert.match(tiers, /Planned signings by firm size\. The acquisition plan is set in Enterprise Scale/);
});

test("stage 1 explains the firms and counts members and fees by size", () => {
  const html = render(1, TIERS);
  const r = runReport(TIERS as InvestorV5Inputs).result!;
  // Each firm (Round 2 revision brief): revenue, then the in-scope spend its Firm-MSO takes over, the addressable unit.
  assert.match(html, /Small firm<\/h4>/);
  assert.match(html, /annual revenue/);
  assert.match(html, /data-spend-line="small"[^>]*>\$[\d.]+[MK] in-scope spend/);
  assert.match(html, /same in every starting scenario/);
  assert.match(html, /not external market evidence/);
  // The planned member mix: one strip of the planned signings by size, so its total is the signed members of Enterprise Scale.
  assert.match(html, /data-portfolio="strip"/);
  assert.doesNotMatch(html, /data-portfolio="members"|data-portfolio="revenue"/);
  const total = FIRM_SIZE_LIST.reduce((t, s) => t + SIGN_KEYS[s].reduce((u, k) => u + (values(TIERS)[k] ?? 0), 0), 0);
  assert.equal(total, LEVERS.find((l) => l.id === "network")!.read(values(TIERS), values(TIERS)));
  assert.match(html, new RegExp(`Planned member mix <span[^>]*>\\|</span> ${total} signed over five years`));
  const fees = FIRM_SIZE_LIST.reduce((t, s) => t + (r.sizes.revenueByYear?.[s]?.[4] ?? 0), 0);
  const smallFees = r.sizes.revenueByYear?.small?.[4] ?? 0;
  assert.match(html, new RegExp(`${Math.round((smallFees / fees) * 100)}% of Year 5 fees`));
  assert.match(html, /data-portfolio-table=""/);
  // Spend today against the fee, per size, with the premium named and explained.
  // The spend table left the market stage (Ralph's review, 2026-12-14).
  assert.doesNotMatch(html, /data-spend=/);
  assert.doesNotMatch(html, /Target member portfolio/);
});

test("money is rounded without false precision", () => {
  assert.equal(roughMoney(7200), "$7.2M");
  assert.equal(roughMoney(1728), "$1.7M");
  assert.equal(roughMoney(18000), "$18M");
  assert.equal(roughMoney(117400), "$117M");
  assert.equal(roughMoney(800), "$800K");
  assert.equal(roughMoney(173), "$170K");
  assert.equal(roughMoney(996), "$1M");
  assert.equal(roughMoney(80), "$80K");
});

test("the Builder takes the report's place in the lab, under the lab's own toolbar", () => {
  const html = renderToStaticMarkup(
    <InvestorLab edition="v5" value={TIERS as InvestorV5Inputs} baseline={TIERS as InvestorV5Inputs} onChange={() => {}} status="reconciled" startGuided menus={<span data-menus="" />} beforeViews={<p data-before="">reports</p>} />,
  );
  assert.match(html, /role="toolbar"/, "the toolbar stays");
  assert.match(html, /data-builder-page=""[\s\S]*>Builder Walkthrough</);
  assert.match(html, /data-scenario-builder=""/);
  assert.doesNotMatch(html, /data-before=""/, "the report is replaced while building");
});

test("the starting case is a short description, not a list of changed inputs", () => {
  assert.equal(caseSummary(undefined), "The published values, with no case applied.");
  assert.equal(caseSummary({ id: "x", label: "X", inputs: {} } as never), "The published case, as modeled.");
  assert.equal(caseSummary({ id: "x", label: "X", inputs: { a: 1, b: 2, c: 3, d: 4 } } as never), "A variation on the published plan (4 assumptions differ).");
  assert.equal(caseSummary({ id: "d", label: "Downside Case", inputs: { a: 1 } } as never), "The published plan under more conservative assumptions (1 assumption differs).");
  assert.match(caseSummary({ id: "u", label: "Upside Case", inputs: { a: 1, b: 2 } } as never), /^The published plan under more favorable assumptions/);
  // A case that repeats the published values (the Plan Case) changes nothing.
  assert.equal(caseSummary({ id: "plan", label: "Plan", inputs: { a: 1, b: 2 } } as never, { a: 1, b: 2 }), "The published case, as modeled.");
});

test("choices are buttons with labels, never numeric codes; the seed only with a fixed seed", () => {
  const html = render(5, { ...syntheticV5, fundingMode: 0 });
  assert.match(html, /aria-pressed="true"[^>]*>Fixed seed/);
  assert.match(html, /data-lever="seed"/);
  assert.doesNotMatch(render(5, { ...syntheticV5, fundingMode: 1 }), /data-lever="seed"/);
});

test("Continue is blocked by an invalid value, not by a cash breach, which the capital assessment explains", () => {
  const invalid = render(2, { ...syntheticV5, avoidedInvestment: NaN });
  assert.match(continueButton(invalid), /disabled=""/);
  assert.match(invalid, /role="alert"/);
  const breach = render(5, { ...syntheticV5, fundingMode: 0, seedAmount: 0 });
  assert.doesNotMatch(continueButton(breach), /disabled=""/);
  assert.match(breach, /data-assessment="(additional-funding|not-sustainable)"/);
  assert.doesNotMatch(breach, /data-warning="funding"/, "said once, not repeated as a condition");
});

test("stage 6 is the investment case: its actions are Report tools in the title row", () => {
  const html = render(6);
  assert.match(html, /data-builder-review=""/);
  assert.match(html, /data-report-tools=""/);
  for (const gone of ["Explore Full Financial Analysis", "Generate Financial Presentation", "data-review-actions", "data-compare", "Report readiness"]) assert.ok(!html.includes(gone), gone);
});

test("Your Investment Case shows six headline metrics and the Steps 2 to 5 charts", () => {
  const html = render(6, THREE_LEVERS);
  // Six metrics: the selected funding is left to the financial result (Ralph's Builder brief, 2026-12-16).
  assert.equal((html.match(/data-metric="/g) ?? []).length, 6);
  assert.doesNotMatch(html, /data-metric="fundingSelected"/);
  for (const id of ["member", "service", "scale", "cash"]) assert.match(html, new RegExp(`data-case-chart="${id}"`), id);
  assert.match(html, /data-member-panel="alternatives"[\s\S]*data-member-panel="service-margin"[\s\S]*data-member-panel="scale-network"/);
  assert.match(html, /Why this matters/);
});

test("Enterprise Scale offers acquisition timing presets (engine 05.18 pace) and says what they moved", () => {
  const v = values(TIERS);
  assert.ok(leversOf(4, v).some((l) => l.id === "acquisitionPace"));
  const timing = LEVERS.find((l) => l.id === "acquisitionPace")!;
  assert.deepEqual(timing.choices?.map((c) => c.label), ["Earlier", "Planned", "Later"]);
  assert.deepEqual(timing.choices?.map((c) => c.value), [TIMING_PACE, 0, -TIMING_PACE]);
  assert.equal(leverText(timing, 10), "Custom (+10)", "a value no preset gives is shown as it is");
  assert.equal(leversOf(4, values({ ...TIERS, launchDriver: 1 } as InvestorV5Inputs)).some((l) => l.id === "acquisitionPace"), false, "not under the funnel driver");
  const fast = { ...TIERS, acquisitionPace: 30 } as InvestorV5Inputs;
  const p = runReport(fast).result!.acquisitionPace!;
  const html = render(4, fast);
  assert.match(html, /data-pace=""/);
  assert.match(html, new RegExp(`Earlier timing moves [a-z]+ by year from ${p.before.join(", ")} to ${p.after.join(", ")}`));
  assert.doesNotMatch(render(4, TIERS), /data-pace=""/, "nothing said at pace 0");
  // Outrunning the funnel is flagged (synthetic: a funnel far below the signings).
  const thin = { ...fast, qualified: 1 } as InvestorV5Inputs;
  const over = runReport(thin).result!.acquisitionPace!.overFunnel;
  assert.ok(over.length > 0);
  assert.match(render(4, thin), new RegExp(`data-pace-infeasible="">[^<]*Not feasible at this timing: [a-z]+ exceed the funnel&#x27;s expected signings in Years? ${over.join(", ")}`));
});

test("lever cards show the default top right with a reset, and hold entries to their limits", () => {
  const html = render(2, THREE_LEVERS);
  // The starting case here is the published set (0%); the draft's 15% is a change, so its reset is live.
  assert.match(html, /data-lever-default=""><span[^>]*>Default 0%<\/span>/);
  assert.match(html, /<button type="button" aria-label="Reset Existing-scope savings to the default, 0%"/);
  assert.match(html, /<button type="button" disabled="" aria-label="Reset Demand growth to the default, 0%"/, "unchanged: nothing to reset");
  assert.doesNotMatch(html, /Starting case:/);
  const lever = (id: string) => LEVERS.find((l) => l.id === id)!;
  assert.equal(clampLever(lever("operatingSavings"), -5), 0);
  assert.equal(clampLever(lever("operatingSavings"), 140), 100);
  assert.equal(clampLever(lever("transformationMonths"), -3), 0);
  assert.ok(Number.isNaN(clampLever(lever("operatingSavings"), NaN)), "an empty field stays empty for validation");
});

test("Your Investment Case: report tools in the title row, assumptions collapsed and read-only, no revise links", () => {
  const html = render(6, THREE_LEVERS, { onPrint: () => assert.fail("rendering never prints"), onSave: async () => null });
  assert.match(html, /data-report-tools=""/);
  assert.ok(html.indexOf("data-report-tools") < html.indexOf("data-builder-review"), "in the title row, above the report");
  assert.match(html, /<details[^>]*data-assumptions-section=""/);
  assert.doesNotMatch(html, /<details[^>]*data-assumptions-section=""[^>]*open/);
  assert.doesNotMatch(html, /Revise in Step/);
  assert.doesNotMatch(html, /data-assumption="[^"]*"><button/);
  assert.match(html, /data-why=""/);
  const whys = [...html.matchAll(/data-why=""[\s\S]*?<p[^>]*>([^<]*)<\/p>/g)].map((m) => m[1]);
  assert.equal(whys.length, 4);
  for (const w of whys) assert.ok(w.split(/\. /).length >= 3, "three or more sentences");
});

test("the reducer navigates six stages, resets a stage's levers and resumes", () => {
  const start = openBuilder(syntheticV5, selection);
  let s = builderReducer(set, start, { type: "continue" });
  assert.deepEqual([s.stage, s.completed, s.visited], [2, [1], [1, 2]]);
  s = builderReducer(set, s, { type: "edit", patch: { costDecline: 1, costPersonnel: 1 } });
  s = builderReducer(set, builderReducer(set, s, { type: "go", stage: 3 }), { type: "resetStage" });
  assert.equal(s.draft.inputs.costDecline, syntheticV5.costDecline, "a stage reset returns its levers");
  assert.equal(s.draft.inputs.costPersonnel, 1, "and leaves other inputs alone");
  assert.deepEqual(stageKeys(3).sort(), ["costDecline", "readinessLag", "transformationMonths", "transformationReduction"]);
  assert.equal(stageKeys(6).length, 0);
  s = builderReducer(set, s, { type: "go", stage: 99 });
  assert.equal(s.stage, 6);
  const saved = parseSaved(JSON.stringify(toSaved(s)));
  assert.ok(saved);
  assert.equal(builderReducer(set, start, { type: "resume", saved: saved! }).stage, 6);
  assert.equal(parseSaved(JSON.stringify({ ...toSaved(s), v: 1 })), null, "a seven-stage draft is not resumed");
});

test("the v5 lab opens the Scenario Builder; the v4 lab keeps the walkthrough", () => {
  const v5 = renderToStaticMarkup(
    <InvestorLab edition="v5" value={syntheticV5} baseline={syntheticV5} onChange={() => assert.fail("the lab does not change on open")} status="reconciled" startGuided />,
  );
  assert.match(v5, /data-scenario-builder=""/);
  assert.match(v5, /A substantial market for technology-led legal operations\./);
  const v4 = renderToStaticMarkup(<InvestorLab value={syntheticV5 as never} baseline={syntheticV5 as never} onChange={() => undefined} status="reconciled" startGuided />);
  assert.match(v4, /Guided walkthrough · Getting started/);
});

test("Builder copy follows the voice rules", () => {
  const html = [1, 2, 3, 4, 5, 6].map((n) => render(n, syntheticV5Mix, { onSave: async () => null })).join("");
  assert.doesNotMatch(html, /—/);
  assert.doesNotMatch(html, /palantir/i);
  assert.doesNotMatch(html, /\boffer(s|ed)?\b/i);
  assert.doesNotMatch(html, /\bpartners? network\b|network partner/i);
  void SIGN_KEYS;
});

test("Member Value shows savings by firm size and the three ways to get the capabilities, without the old terms", () => {
  const html = render(2, syntheticV5Mix);
  assert.match(html, /data-member-savings=""/);
  assert.match(html, /Three ways to get the capabilities/);
  assert.match(html, /data-member-sentence="">Over five years, Managed Legal Operations costs \$/);
  for (const gone of ["Value Capture Premium", "Capability Dividend", "Equivalent internal investment", "price position", "comparable spend"]) assert.ok(!html.includes(gone), gone);
});

test("Enterprise Scale shows the operating network and revenue against central cost, with no central capacity choice", () => {
  const html = render(4, syntheticV5Mix);
  const r = runReport(syntheticV5Mix).result!;
  const annual = r.network.annual;
  // Ralph's Builder brief (2026-12-16): the network as a line, revenue and central cost indexed to the first year with both.
  assert.match(html, /data-member-panel="scale-network"/);
  assert.match(html, new RegExp(`${annual[4].live} operating`));
  assert.match(html, /Growth of the operating network/);
  const first = annual.findIndex((y) => y.revenue > 0 && y.central > 0);
  assert.match(html, /data-member-panel="scale-leverage"/);
  assert.match(html, new RegExp(`indexed to Year ${first + 1}`));
  assert.match(html, /Central operating leverage/);
  assert.match(html, new RegExp(`${Number(((annual[4].central / annual[4].revenue) * 100).toFixed(1))}% of Year 5 revenue`));
  // CRR and ARR for the same run, and feasibility stated as an assumption, never as validated.
  const y5 = r.metrics.years[4];
  assert.match(html, new RegExp(`${roughMoney(y5.crr).replace("$", "\\$")} contracted \\(CRR\\) and ${roughMoney(y5.arr).replace("$", "\\$")} in force \\(ARR\\)`));
  assert.match(html, /data-feasibility="">[\s\S]*?Execution feasibility is an assumption, not a model result/);
  assert.match(html, /Spaarke central cost/);
  assert.match(html, /data-scale-sentence=""/);
  assert.match(html, /Five-year signed members/);
  for (const gone of ["Grows in steps", "Base budget", "Fully activated", "Launched in the year"]) assert.ok(!html.includes(gone), gone);
});

/** Synthetic three levers (engine 05.08; not Spaarke's figures): 15% savings, 5% premium at 40% cost, 30% over 10 months, then 6% a year. */
const THREE_LEVERS = { ...syntheticV5Mix, leverMode: 1, operatingSavings: 15, capabilityPremium: 5, capabilityCostShare: 40, transformationReduction: 30, transformationMonths: 10, ongoingEfficiency: 6 } as InvestorV5Inputs;

test("under the three levers, Steps 2 and 3 ask for savings, premium, efficiency and the period, and nothing else", () => {
  const v = values(THREE_LEVERS);
  assert.deepEqual(leversOf(2, v).map((l) => l.id), ["operatingSavings", "capabilityPremium", "demandGrowth"]);
  assert.deepEqual(leversOf(3, v).map((l) => l.id), ["transformationReduction", "transformationMonths"]);
  const off = values(syntheticV5);
  assert.ok(!leversOf(2, off).some((l) => l.id === "operatingSavings"));
  assert.ok(leversOf(3, off).some((l) => l.id === "improvement"));
});

test("Member Value follows the Round 2 brief: three inputs, the three alternatives, the economics of growth and the statement", () => {
  // Synthetic: 15% savings, 5% premium, a build cost, 50% demand growth with 70% and 20% variable shares.
  const html = render(2, { ...THREE_LEVERS, demandGrowth: 50, variableShareBaseline: 70, variableShareMlo: 20, buildIncremental: 300 } as InvestorV5Inputs);
  assert.match(html, /Spend less\. Gain more\. Earn more\./);
  for (const label of ["Existing-scope savings", "New capabilities", "Demand growth"]) assert.ok(html.includes(label), label);
  assert.match(html, /data-member-panel="alternatives"/);
  assert.match(html, />Build</);
  assert.match(html, /net annual savings/);
  assert.match(html, /below today&#x27;s in-scope budget \(10%\)/, "15% savings less a 5% premium is 10% below today");
  assert.match(html, /counts no efficiency the firm might achieve on its own/, "the build comparison is qualified");
  assert.match(html, /data-member-panel="growth"/);
  assert.match(html, /advantage at \+50% demand/);
  assert.match(html, /does not change Spaarke&#x27;s capacity, pricing or costs/, "demand growth is a member-side sensitivity");
  assert.match(html, /Capability Dividend/);
  assert.ok(!html.includes("Member advantage"), "the generic strip is replaced");
  assert.ok(!html.includes("data-member-spend"), "the horizontal fee bars are replaced");
  // No growth figure (an older record): the growth chart still draws at 0%, a gap of today's saving.
  const none = render(2, { ...THREE_LEVERS, demandGrowth: 0 } as InvestorV5Inputs);
  assert.match(none, /at \+0% demand/);
  // Paying more than today, the member is not told it spends less.
  const dearer = render(2, { ...THREE_LEVERS, operatingSavings: 0, capabilityPremium: 20 } as InvestorV5Inputs);
  assert.doesNotMatch(dearer, /Spend less\./);
  assert.match(dearer, /net annual cost increase/);
});

test("Firm-MSO Economics under the three levers: one member's gross profit at three milestones and its cash recovery", () => {
  const html = render(3, THREE_LEVERS);
  const r = runReport(THREE_LEVERS).result!;
  // One profile across both charts: the Medium firm's own lever outputs (Round 2 revision brief).
  const l = r.sizes.bySize.medium!.levers!;
  assert.match(html, /data-service-table=""/);
  assert.match(html, /data-member-panel="service-margin"/);
  assert.match(html, /Expanding gross profit/);
  assert.match(html, /One medium firm: annual fee and delivery cost/);
  assert.match(html, /Month 10/);
  assert.match(html, /Milestones, not to scale/);
  // The margin path in the panel's foot, read from the engine.
  const m = (x: number | null) => `${Number(x!.toFixed(1))}%`;
  assert.ok(html.includes(`${m(l.inception.margin)} → ${m(l.afterTransformation.margin)} → ${m(l.year5.margin)} gross margin`));
  // The target is read against the firm's own cost today, so it matches the 30% entered (the brief's 35% against 15% question).
  assert.match(html, /by month 10 its delivery cost is 30% below the firm&#x27;s own cost today/);
  // One member's cumulative cash from signing: peak exposure and recovery, with launch cost and TMI told apart.
  const e = r.metrics.bySize.medium!;
  assert.match(html, /data-member-panel="service-payback"/);
  assert.match(html, /Early member cash recovery/);
  assert.match(html, e.paybackAge === null ? /Not recovered within 60 months/ : new RegExp(`Month ${e.paybackAge} recovery`));
  assert.match(html, /total member investment/);
  assert.match(html, /data-service-sentence="">[\s\S]*?Gross margin/);
  assert.ok(!html.includes("Months before savings start") && !html.includes("Annual realized cost improvement"));
});

test("the firm cards read a derived profile (engine 05.07), never the stale stored dollars", () => {
  // Synthetic: 20 attorneys at $500K, direct 35%, profit 35%, 60% of overhead transferable: $10M revenue, $1.8M spend.
  const derived = { ...syntheticV5, attorneys: 20, revenuePerAttorney: 500, directCostShare: 35, profitShare: 35, transferableShare: 60, firmRevenue: 99_999, comparableBaseline: 99_999 } as InvestorV5Inputs;
  const html = renderToStaticMarkup(<MarketProfiles inputs={derived} />);
  assert.match(html, /\$10M/);
  assert.match(html, /\$1\.80M/);
  assert.ok(!html.includes("$100M"), "the stored revenue is not shown");
});

test("the operations share in Step 1 follows the profile: revenue less direct costs and profit, to the whole percent", () => {
  // Synthetic: 20 attorneys at $500K, direct 35%, profit 35%: 30% of revenue on operations, 60% of it transferable.
  const derived = { ...syntheticV5, attorneys: 20, revenuePerAttorney: 500, directCostShare: 35, profitShare: 35, transferableShare: 60 } as InvestorV5Inputs;
  const html = renderToStaticMarkup(<MarketProfiles inputs={derived} />);
  assert.match(html, /\$10M annual revenue/);
  assert.match(html, /\$3\.00M operating spend/);
  assert.match(html, /\$1\.80M in-scope spend/);
  // The shares compound into a share of firm revenue: 30% of revenue on operations, 60% of it in scope.
  assert.match(html, /data-scope-formula="">30% operating spend × 60% in scope = 18% of firm revenue/);
  const leaner = renderToStaticMarkup(<MarketProfiles inputs={{ ...derived, directCostShare: 40 } as InvestorV5Inputs} />);
  assert.match(leaner, /25% operating spend × 60% in scope = 15% of firm revenue/, "it moves with the inputs");
});

test("open starts the draft again from a saved scenario and keeps the stage; Leave still compares with the lab's scenario", () => {
  const start = builderReducer(set, openBuilder(syntheticV5, selection), { type: "go", stage: 2 });
  const saved = { ...syntheticV5, operatingSavings: 12 } as unknown as Record<string, number>;
  const s = builderReducer(set, start, { type: "open", inputs: saved, selection: { profile: null, scenario: null, investment: null } });
  assert.equal(s.stage, 2);
  assert.equal(s.draft.inputs.operatingSavings, 12);
  assert.equal(s.draft.selection.scenario, null);
  assert.deepEqual(s.start, start.start, "the Builder's own start is unchanged");
  assert.notEqual(s.draft.inputs, saved, "a copy, so edits never reach the saved scenario");
});

test("a case with its own Small and Large firm terms says so, and the Builder applies them when it is picked", () => {
  // Synthetic (not Spaarke's figures): Downside's Small firm earns 1000 less than the Plan's.
  const plan = syntheticV5Mix as InvestorV5Inputs;
  const downSizes = { ...plan.firmSizes, small: { ...plan.firmSizes!.small, firmRevenue: plan.firmSizes!.small!.firmRevenue! - 1000 } };
  const cases = {
    inputs: plan,
    scenarios: [
      { id: "plan", label: "Plan Case", inputs: {} },
      { id: "downside", label: "Downside Case", inputs: { firmSizes: downSizes } },
    ],
  } as unknown as AxisSet;
  assert.equal(casesVaryFirms(cases), true);
  assert.equal(casesVaryFirms({ ...cases, scenarios: [{ id: "plan", label: "Plan Case", inputs: { firmSizes: plan.firmSizes } }] } as unknown as AxisSet), false, "an equal copy is no change");
  assert.equal(caseSummary({ id: "downside", label: "Downside", inputs: { firmSizes: downSizes } } as never, plan), "The published plan under more conservative assumptions (1 assumption differs). Its Small and Large firms differ too.");
  assert.equal(caseSummary({ id: "plan", label: "Plan", inputs: { firmSizes: plan.firmSizes } } as never, plan), "The published case, as modeled.");
  // Picking Downside swaps its terms in; back on Plan, the set's.
  let s = openBuilder(plan, { profile: null, scenario: "plan", investment: null });
  s = builderReducer(cases, s, { type: "axis", axis: "scenario", id: "downside" });
  assert.equal((s.draft.inputs as unknown as InvestorV5Inputs).firmSizes?.small?.firmRevenue, plan.firmSizes!.small!.firmRevenue! - 1000);
  s = builderReducer(cases, s, { type: "axis", axis: "scenario", id: "plan" });
  assert.equal((s.draft.inputs as unknown as InvestorV5Inputs).firmSizes?.small?.firmRevenue, plan.firmSizes!.small!.firmRevenue);
  const html = renderToStaticMarkup(<MarketProfiles inputs={plan} firmsVary />);
  assert.match(html, /follow the starting scenario/);
  assert.ok(!html.includes("same in every starting scenario"));
});

test("Step 5 tests the investor's capital across the set's cases: a cash chart and a table, Downside, Plan, Upside", () => {
  // Synthetic (not Spaarke's figures): Downside and Upside move one scenario input either way.
  const cases = {
    inputs: syntheticV5,
    scenarios: [
      { id: "upside", label: "Upside Case", inputs: { [sKey]: syntheticV5[sKey] + 3 } },
      { id: "plan", label: "Plan Case (Used in Pitch Deck)", inputs: {} },
      { id: "downside", label: "Downside Case", inputs: { [sKey]: Math.max(0, syntheticV5[sKey] - 3) } },
    ],
  } as unknown as AxisSet;
  const capital = { fundingMode: 0, seedAmount: syntheticV5.seedAmount + 500 } as Partial<InvestorV5Inputs>;
  const step5 = (current: InvestorV5Inputs) =>
    renderToStaticMarkup(
      <ScenarioBuilder baseline={syntheticV5} current={current} axes={{ set: cases, choices: axisChoices(cases, "investor"), selection: { profile: null, scenario: "plan", investment: null } }} onUse={() => undefined} initialStage={5} />,
    );
  // The investor's own change (beyond capital) makes a scenario of its own, listed first.
  const html = step5({ ...syntheticV5, ...capital, [sKey]: syntheticV5[sKey] + 1 } as InvestorV5Inputs);
  assert.ok(html.includes('data-funding-cases=""'));
  assert.deepEqual([...html.matchAll(/data-case="([^"]+)"/g)].map((m) => m[1]), ["own", "downside", "plan", "upside"]);
  assert.match(html, /Your scenario/);
  assert.match(html, />Plan Case</, "the case's note in brackets is left off");
  assert.match(html, /Minimum reserve/);
  // Each case runs on its own values with the investor's capital.
  const down = runReport({ ...syntheticV5, [sKey]: Math.max(0, syntheticV5[sKey] - 3), ...capital } as InvestorV5Inputs).result!;
  assert.match(html, new RegExp(`data-case="downside"[\\s\\S]*?${roughMoney(down.network.funding.troughCash).replace("$", "\\$")}, M${down.network.funding.troughMonth}`));
  // Only the capital changed: the investor's scenario is the Plan Case with that capital, one row, marked.
  const same = step5({ ...syntheticV5, ...capital } as InvestorV5Inputs);
  assert.deepEqual([...same.matchAll(/data-case="([^"]+)"/g)].map((m) => m[1]), ["downside", "plan", "upside"]);
  assert.match(same, /Plan Case \(your scenario\)/);
  // Other steps do not run the cases.
  assert.ok(!render(4).includes("data-funding-cases"));
});

test("engine 05.19 settings: collapsed groups on Steps 4 and 5, off at 0, errors on the right field, days and years", () => {
  const v = values(syntheticV5);
  const groups = (st: number) => [...new Set(leversOf(st, v).flatMap((l) => (l.group ? [l.group] : [])))];
  assert.deepEqual(groups(4), ["Onboarding capacity"]);
  assert.deepEqual(groups(5), ["Funding and reserve policy", "Capital expenditure and depreciation", "Income tax", "Payables and bad debt"]);
  // A set from before 05.19 has none of the inputs: each reads 0 and, left at 0, writes nothing.
  const old = Object.fromEntries(Object.entries(v).filter(([k]) => !/^(capex\d|depreciationLife|taxRate|payablesDays|badDebtRate|onboardingLimit)$/.test(k)));
  for (const l of LEVERS.filter((x) => x.group && x.zeroText)) {
    assert.equal(l.read(old, old), 0, l.id);
    assert.deepEqual(l.write(0, old, old), {}, l.id);
  }
  // Capex without a depreciation life: the engine refuses it, and the message points at the life.
  const capexOnly = { ...syntheticV5, capex1: 500, depreciationLife: 0 } as InvestorV5Inputs;
  const err = runReport(capexOnly).error!;
  assert.match(err, /depreciation life/);
  assert.deepEqual(keysOfError(err), ["depreciationLife"]);
  for (const [patch, key] of [[{ taxRate: 100 }, "taxRate"], [{ payablesDays: 400 }, "payablesDays"], [{ badDebtRate: 100 }, "badDebtRate"], [{ onboardingLimit: 2000 }, "onboardingLimit"]] as const)
    assert.deepEqual(keysOfError(runReport({ ...syntheticV5, ...patch } as InvestorV5Inputs).error!), [key]);
  const html = render(5, capexOnly);
  assert.match(html, /<details open=""[^>]*data-lever-group="Capital expenditure and depreciation"/, "the group with the error opens");
  assert.match(html, /data-lever="depreciationLife"[\s\S]*?role="alert"/);
  assert.match(html, /data-lever-group="Income tax"[^>]*>[\s\S]*?Off</);
  assert.match(html, />years</);
  assert.match(html, />days</);
  assert.match(render(4), /data-lever-group="Onboarding capacity"/);
  // Words for the values.
  const life = LEVERS.find((l) => l.id === "depreciationLife")!;
  assert.equal(leverText(life, 0), "Not entered");
  assert.equal(leverText(life, 7), "7 years");
  assert.equal(leverText(LEVERS.find((l) => l.id === "payablesDays")!, 30), "30 days");
  assert.equal(leverText(LEVERS.find((l) => l.id === "onboardingLimit")!, 0), "No limit");
});

test("Capital Productivity: need, selected funding and reserve, the headroom from the engine's lowest cash, the funding period", () => {
  for (const seed of [0, syntheticV5.seedAmount + 50_000]) {
    const x = { ...syntheticV5, fundingMode: 0, seedAmount: seed, minimumLiquidity: 500 } as InvestorV5Inputs;
    const f = runReport(x).result!.network.funding;
    const html = render(5, x);
    assert.match(html, /Modeled cash need/);
    assert.match(html, /Editable seed/);
    assert.match(html, /Selected cash floor/);
    assert.match(html, /data-funding-bridge=""/);
    // Headroom is the run's lowest cash less the reserve; below zero it is a shortfall, in amber.
    const headroom = f.troughCash - (f.minimumLiquidity ?? 0);
    assert.match(html, new RegExp(`data-headroom="${headroom >= 0 ? "headroom" : "shortfall"}">${roughMoney(Math.abs(headroom)).replace("$", "\\$")} ${headroom >= 0 ? "headroom" : "shortfall"}`));
    assert.match(html, /data-member-panel="funding-period"/);
    assert.match(html, new RegExp(`data-funding-milestones=""><span[^>]*>Lowest ${roughMoney(f.troughCash).replace("$", "\\$")}, month ${f.troughMonth}`));
    if (headroom < 0) assert.match(html, /data-part="shortfall"/);
  }
  // The reserve policy and the auto-size are advanced controls, collapsed by default.
  assert.match(render(5), /<details class="[^"]*" data-lever-group="Funding and reserve policy"/);
});

test("Your Investment Case groups its six headline metrics by scale, profitability and capital, each section with a takeaway", () => {
  const html = render(6, THREE_LEVERS);
  const r = runReport(THREE_LEVERS).result!;
  assert.deepEqual([...html.matchAll(/data-metric-group="([^"]+)"/g)].map((m) => m[1]), ["scale", "profitability", "capital"]);
  const y5 = r.metrics.years[4];
  assert.match(html, new RegExp(`data-metric="crrArr5"[\\s\\S]*?${roughMoney(y5.crr).replace("$", "\\$")} / ${roughMoney(y5.arr).replace("$", "\\$")}`));
  const signed = r.metrics.years.reduce((t, y) => t + y.signed, 0);
  assert.match(html, new RegExp(`${signed} signed`));
  assert.equal((html.match(/data-takeaway="/g) ?? []).length, 4);
  assert.match(html, /That is not validated feasibility|data-warning=/);
});

test("the gap between two lines is split where they cross: profit and loss never share a fill", () => {
  // Fee 10, 10, 10 against cost 14, 8, 6: a loss, a crossing at index 0.5, then profit.
  const g = gapRegions([10, 10, 10], [14, 8, 6]);
  assert.deepEqual(g.map((r) => r.ahead), [false, true, true]);
  assert.deepEqual(g[0].pts[1], [0 + 4 / 6, 10]);
  assert.equal(gapRegions([5, 6], [1, 2]).length, 1);
  assert.equal(gapRegions([5, null, 6], [1, 2, 3]).length, 0, "a missing point draws nothing");
  // Firm-MSO Economics labels a launch loss when the run has one.
  const loss = runReport({ ...THREE_LEVERS, operatingSavings: 40 } as InvestorV5Inputs).result!;
  const html = render(3, { ...THREE_LEVERS, operatingSavings: 40 } as InvestorV5Inputs);
  const l = loss.sizes.bySize.medium!.levers!;
  if (l.inception.fee < l.inception.cost) {
    assert.match(html, /data-gap="behind"/);
    assert.match(html, /Gross loss/);
  }
});
