/**
 * The six-step Scenario Lab Wizard on the commercial-v2 model (BP-03 task
 * 041, decision M10), the successor to walkthrough-steps-v5.ts. It reuses the
 * Walkthrough's approved wording for the member and scale questions. Each
 * step says what it decides in one or two sentences; its catalog inputs
 * (`wizardStep` in lib/scenario/catalog.ts) that are not shown open sit under
 * "More assumptions". No figures here: every value comes from the approved
 * set, the scenario bar's selections and the engine.
 */
import { INVESTOR_V5_INTEGER_KEYS } from "@/lib/scenario/investor-v5";
import { INVESTOR_V5_KEYS, type InvestorV5Key } from "@/lib/scenario/commercial/types";
import type { FieldSpec } from "../parts";
import { runReport } from "./report-run";
import { investorViewsV5 } from "./views-v5";
import type { WalkthroughContent, WalkthroughStep } from "./Walkthrough";
import { advancedKeys, outcomeStrip, stepFlags, type WizardStepDef } from "./wizard-model";

/** Member alternatives: catalog "advanced", asked in step 2 (parameter-catalog.md). */
const ALTERNATIVES: InvestorV5Key[] = [
  "avoidedInvestment",
  "buildUpfront",
  "buildIncremental",
  "transitionCost",
  "newServiceRevenue",
  "newServiceMargin",
  "realizedMarginGain",
  "variableShareBaseline",
  "variableShareMlo",
  // Engine 05.21: the member capacity schedule.
  "memberCapacityStep",
  "memberCapacityStepCost",
  // Engine 05.23: member revenue growth.
  "memberGrowth",
  "growthPassThrough",
  "capabilityGrowth",
  "capabilityCap",
];
/** Workflow and productivity: catalog "advanced", asked in step 3. */
const WORKFLOW: InvestorV5Key[] = ["workflowVolume", "beforeMinutes", "afterMinutes", "hourly", "techPerUnit", "realization"];

export const WIZARD_STEPS_V5: readonly WizardStepDef[] = [
  {
    id: "start",
    number: 1,
    title: "Starting point",
    explain:
      "Choose the firm mix (how the Firm-MSOs in the plan split across small, medium and large member firms) and the business scenario to start from. Every step that follows begins at their values, so you can keep them and move on; anything you do not change stays at this starting point.",
    primary: [{ kind: "axes" }, { kind: "mix" }],
  },
  {
    id: "member",
    number: 2,
    title: "Member economics",
    explain:
      "This step decides what one member firm pays and why it joins. The firm moves defined operating work to its own Firm-MSO; the fee is priced against what that work costs the firm today, its comparable baseline spend.",
    primary: [{ kind: "fields", keys: ["firmRevenue", "partners", "comparableBaseline", "baselineGrowth", "priceAdjustment", "feeEscalation"] }],
    advancedExtra: ALTERNATIVES,
  },
  {
    id: "delivery",
    number: 3,
    title: "Delivery economics",
    explain:
      "This step decides what it costs to deliver the service and when productivity savings arrive. Delivery cost is planned line by line and does not follow the price.",
    primary: [{ kind: "fields", keys: ["costPersonnel", "costTechnology", "costOther", "costDecline", "readinessLag", "retirementLag"] }],
    advancedExtra: WORKFLOW,
  },
  {
    id: "scale",
    number: 4,
    title: "Scale and execution",
    explain:
      "This step decides how fast the network grows and what the central team costs. Launches come from the launch plan, the acquisition funnel or a Year 5 revenue target; network size drives revenue, and the pace of launches drives how much cash the business needs.",
    primary: [
      { kind: "network" },
      { kind: "fields", keys: ["launchDriver", "revenueTarget5"] },
      {
        kind: "fields",
        keys: [
          "signSmall1",
          "signSmall2",
          "signSmall3",
          "signSmall4",
          "signSmall5",
          "signMedium1",
          "signMedium2",
          "signMedium3",
          "signMedium4",
          "signMedium5",
          "signLarge1",
          "signLarge2",
          "signLarge3",
          "signLarge4",
          "signLarge5",
          "onboardSmall",
          "onboardMedium",
          "onboardLarge",
          "rampSmall",
          "rampMedium",
          "rampLarge",
          "signQ1",
          "signQ2",
          "signQ3",
          "signQ4",
          "signingsMode",
          "growthSmall2",
          "growthSmall3",
          "growthSmall4",
          "growthSmall5",
          "growthMedium2",
          "growthMedium3",
          "growthMedium4",
          "growthMedium5",
          "growthLarge2",
          "growthLarge3",
          "growthLarge4",
          "growthLarge5",
        ],
      },
      { kind: "fields", keys: ["activationRamp", "launchDelay", "exitAfterMonths"] },
      { kind: "central" },
    ],
  },
  {
    id: "capital",
    number: 5,
    title: "Capital",
    explain:
      "This step decides how the business is funded and how much cash it keeps. Choose a fixed seed or a raise sized to the cash need, the minimum balance to hold, and when billed fees are collected.",
    primary: [{ kind: "fields", keys: ["fundingMode", "seedAmount", "openingCash", "minimumLiquidity", "reserve", "launchExpense", "collectionLag"] }],
  },
  {
    id: "review",
    number: 6,
    title: "Review and generate",
    explain:
      "Check every assumption you changed against where you started, then use the scenario. The lab's reports and summary all read it, and you can print it from there.",
    primary: [],
  },
];

const fields = new Map<string, FieldSpec>(investorViewsV5.flatMap((v) => v.fields.map((f) => [f.key, f] as const)));

/** A Wizard step as the Walkthrough renders it. */
function asStep(s: WizardStepDef): WalkthroughStep {
  return {
    id: s.id,
    part: s.number,
    title: s.title,
    explain: s.explain,
    why: "",
    input: s.primary.length === 1 ? s.primary[0] : { kind: "fields", keys: [] },
    inputs: s.primary,
    advanced: advancedKeys(s),
    effect: [],
  };
}

/**
 * The Wizard's content for the v5 lab. `showInvestment` shows the investment
 * case in step 1; it stays off for investors until R6 is released (M10).
 */
export function wizardV5({ showInvestment = false }: { showInvestment?: boolean } = {}): WalkthroughContent {
  const [start, ...rest] = WIZARD_STEPS_V5;
  const review = rest[rest.length - 1];
  return {
    kind: "wizard",
    showInvestment,
    approaches: [],
    intro: { title: start.title, explain: start.explain },
    review: { title: review.title, explain: review.explain },
    steps: rest.slice(0, -1).map(asStep),
    partResults: { 1: { title: "", explain: "", figures: [] }, 2: { title: "", explain: "", figures: [] } },
    labels: {},
    headlines: (a) => {
      const run = runReport(a as never);
      return run.error === null ? { ok: true, h: {} } : { ok: false, error: run.error };
    },
    run: (a) => runReport(a as never),
    strip: outcomeStrip,
    flags: (id, a, run) => stepFlags(id as WizardStepDef["id"], a, run),
    format: {},
    fields,
    integerKeys: INVESTOR_V5_INTEGER_KEYS,
    keys: INVESTOR_V5_KEYS,
  };
}
