/**
 * The Scenario Builder's pure logic (BP-03 task 110; design.md, "Scenario
 * Builder (revision of 2026-12-13)"): the seven stages, the inputs a stage
 * shows for the current scenario, readiness by report, and plain-language
 * warnings about valid but unfavorable scenarios.
 *
 * The Builder is not a second form model: every input and its placement come
 * from the parameter catalog (`builder` on each entry). Nothing here changes
 * an input or calculates a figure: readiness reads the engine's validation,
 * and warnings read engine outputs and the report library's own conclusions.
 * No React, no storage, no figures.
 *
 * R6 (Enterprise & Investment Value) is staff-only until decision M6: its
 * exhibit ids are plain strings here, and this module never imports the
 * investment module or the staff exhibit registry, so it can ship to
 * investors.
 */
import { assessFunding } from "@/lib/reports/funding-assessment";
import { msoReleasedHours } from "@/lib/reports/exhibits/mso-released-hours";
import { scaleLaunchFeasibility } from "@/lib/reports/exhibits/scale-launch-feasibility";
import { scaleTopDown } from "@/lib/reports/exhibits/scale-top-down";
import { INVESTOR_REPORTS } from "@/lib/reports/reports";
import { CATALOG, REPORT_IDS, type BuilderStageNumber, type CatalogEntry, type CatalogReportId } from "./catalog";
import { INVESTOR_V5_KEYS, MIX_KEYS, type InvestorV5Inputs, type InvestorV5Key } from "./commercial/types";
import { launchPlan, upgradeToCurrent, validate, type InvestorV5Outputs } from "./investor-v5";

/** Who is using the Builder. Investors never see R6 until it is released. */
export type BuilderAudience = "investor" | "staff";

/** The inputs as the Builder holds them: possibly incomplete, possibly with the structured firm terms. */
export type BuilderInputs = Partial<Record<InvestorV5Key, number>> & { firmSizes?: InvestorV5Inputs["firmSizes"] };

// ----- Stages -----

export type BuilderStageId = "market" | "commercial" | "service" | "growth" | "capital" | "investment" | "analysis";

export type BuilderStage = {
  id: BuilderStageId;
  number: BuilderStageNumber | 7;
  title: string;
  /** The business question the stage answers. */
  question: string;
  /** Understand: a short explanation of the business concept, in plain language. */
  understand: string;
  /** The report the stage's impact comes from. */
  reportId: CatalogReportId;
  /** See the impact: the canonical exhibits shown live, by registry id. */
  impactExhibits: readonly string[];
  /** True when the stage's exhibits are staff-only (R6, decision M6). */
  staffOnly?: boolean;
};

export const BUILDER_STAGES: readonly BuilderStage[] = [
  {
    id: "market",
    number: 1,
    title: "Market & Member Profile",
    question: "Who are we selling to?",
    understand:
      "Spaarke serves law firms that move defined operating work into their own Firm-MSO. The firm profile describes one representative member firm: its revenue and what its equity partners share today. The firm mix says how the Firm-MSOs in the plan split across small, medium and large firms, each on its own terms.",
    reportId: "member-value",
    impactExhibits: ["member.value-capture"],
  },
  {
    id: "commercial",
    number: 2,
    title: "Commercial Model",
    question: "Why will firms buy, and what will they pay?",
    understand:
      "The fee is priced against what the work costs the firm today, its comparable baseline spend, either as a position against that spend or built from the service catalog. A firm joins when the fee compares well with the status quo and with building the capability itself; the Value Capture Premium and the Capability Dividend are analysis, never revenue.",
    reportId: "member-value",
    impactExhibits: ["member.fee-bridge", "member.alternatives"],
  },
  {
    id: "service",
    number: 3,
    title: "Service Economics",
    question: "How does Spaarke deliver services profitably?",
    understand:
      "Delivery cost is planned line by line and never follows the price. Productivity lowers it only after the service is ready and the firm's legacy cost retires, and released hours count as savings only when spend is actually removed.",
    reportId: "mso-profitability",
    impactExhibits: ["mso.unit-economics", "mso.maturity", "mso.released-hours"],
  },
  {
    id: "growth",
    number: 4,
    title: "Growth & Scale",
    question: "How does the business scale?",
    understand:
      "Launches come from one driver: the launch schedule, the acquisition funnel's expected signings, or a Year 5 revenue target. Each Firm-MSO ramps up to its full scope over time, and the central team's cost is spread across a growing network, which is where operating leverage comes from.",
    reportId: "enterprise-scale",
    impactExhibits: ["network.annual-revenue", "scale.launch-feasibility", "scale.operating-leverage", "scale.top-down"],
  },
  {
    id: "capital",
    number: 5,
    title: "Capital & Sustainability",
    question: "Can the seed fund the business through sustainability?",
    understand:
      "Cash follows the scenario's own funding: a fixed seed, or a raise sized to the early cash need. Billing terms and collection timing move cash, not revenue. A scenario is sustainable when monthly cash flow turns and stays positive, and funded when cash never falls below zero or the minimum balance.",
    reportId: "capital-requirements",
    impactExhibits: ["summary.capital", "capital.monthly-cash", "capital.funding-summary"],
  },
  {
    id: "investment",
    number: 6,
    title: "Investment Economics",
    question: "What value could the investment create?",
    understand:
      "Enterprise value applies an analytical multiple range to operating EBITDA, and an ownership and proceeds bridge illustrates what an investment could be worth. It is analysis, not a valuation opinion, and it is not yet available to investors.",
    reportId: "investment-value",
    impactExhibits: ["investment.valuation-matrix", "investment.ownership-proceeds"],
    staffOnly: true,
  },
  {
    id: "analysis",
    number: 7,
    title: "Your Investment Analysis",
    question: "What do the assumptions add up to?",
    understand:
      "Every stage feeds one calculation. This review brings together the headline outcomes, the risks the scenario carries and which reports are ready, with a link back to each assumption so you can revise it.",
    reportId: "summary",
    impactExhibits: ["summary.kpis", "summary.trajectory", "summary.network", "summary.capital"],
  },
];

const ENTRY = new Map<string, CatalogEntry>(CATALOG.map((e) => [e.id, e]));

/** The Builder stage that asks for an input, or undefined for an unknown key. */
export const stageOfKey = (key: string): BuilderStageNumber | undefined => ENTRY.get(key)?.builder.stage;

// ----- Fields -----

/**
 * Whether an input is shown for the current values. A condition on an input
 * that is itself hidden hides it too; a condition on a value that is not set
 * shows the input, so nothing is hidden for want of a value.
 */
export function isVisible(entry: CatalogEntry, inputs: BuilderInputs, seen: ReadonlySet<string> = new Set()): boolean {
  // A hidden input is never shown, but it still governs the inputs that depend on it (05.08: leverMode).
  if (entry.builder.hidden && seen.size === 0) return false;
  const w = entry.builder.visibleWhen;
  if (!w) return true;
  const parent = ENTRY.get(w.key);
  if (parent && !seen.has(parent.id) && !isVisible(parent, inputs, new Set([...seen, entry.id]))) return false;
  const v = inputs[w.key];
  return typeof v !== "number" || w.in.includes(v);
}

/**
 * Whether an input applies under these inputs: the Builder's visibleWhen
 * conditions, without its own `hidden` flag. The reports' Assumptions view
 * lists only the parameters that apply (Ralph, 2026-12-15): under signings by
 * firm size the mix and the launch plan do not, under the three levers the
 * cost lines they replace do not.
 */
export function appliesTo(entry: CatalogEntry, inputs: BuilderInputs): boolean {
  return isVisible(entry, inputs, new Set([entry.id]));
}

export type BuilderFieldGroup = { group: string; entries: CatalogEntry[] };

export type BuilderFields = {
  /** Strategic decisions, under Configure. */
  decision: CatalogEntry[];
  /** Material assumptions, under Configure. */
  material: CatalogEntry[];
  /** Detailed assumptions, under Explore further, by economic purpose in catalog order. */
  detailed: BuilderFieldGroup[];
};

/** The visible inputs of a stage, by tier, in catalog order. Investors see no investment-axis inputs (decision M6). */
export function builderFields(stage: number, inputs: BuilderInputs, audience: BuilderAudience): BuilderFields {
  const entries = CATALOG.filter((e) => e.builder.stage === stage && (audience === "staff" || e.axis !== "investment") && isVisible(e, inputs));
  const detailed: BuilderFieldGroup[] = [];
  for (const e of entries.filter((x) => x.builder.tier === "detailed")) {
    const name = e.builder.group ?? "Other assumptions";
    const g = detailed.find((x) => x.group === name);
    if (g) g.entries.push(e);
    else detailed.push({ group: name, entries: [e] });
  }
  return { decision: entries.filter((e) => e.builder.tier === "decision"), material: entries.filter((e) => e.builder.tier === "material"), detailed };
}

// ----- Readiness -----

export type ReadinessStatus = "ready" | "invalid" | "terms-required" | "unavailable";

export type ReportReadiness = {
  reportId: CatalogReportId;
  title: string;
  status: ReadinessStatus;
  /** Inputs the report needs that have no value. */
  missing: InvestorV5Key[];
  /** Inputs the engine rejects. Any invalid input blocks every report: they share one calculation. */
  invalid: InvestorV5Key[];
  /** The engine's message when it rejects the scenario. */
  message?: string;
};

/** Whether staff hold investment terms for R6: none, valid ones, or ones the investment module rejects. */
export type InvestmentTermsState = "absent" | "valid" | "invalid";

const LAUNCHES: InvestorV5Key[] = ["launches1", "launches2", "launches3", "launches4", "launches5"];
const SIZE_MIX: Record<string, InvestorV5Key> = { Small: "mixSmall", Medium: "mixMedium", Large: "mixLarge" };

/** Engine messages that name inputs in words, with the inputs they mean. */
const PHRASES: [RegExp, InvestorV5Key[]][] = [
  [/^Price adjustment and escalation/, ["priceAdjustment", "feeEscalation"]],
  [/^Price adjustment must/, ["priceAdjustment"]],
  [/^Fee escalation must/, ["feeEscalation"]],
  [/^Cost decline must/, ["costDecline"]],
  [/^Advance months must/, ["advanceMonths"]],
  [/^The seed month must/, ["seedMonth"]],
  [/^Readiness and retirement lags/, ["readinessLag", "retirementLag"]],
  [/^Months before exit/, ["exitAfterMonths"]],
  [/target VCP/i, ["targetVcp"]],
  [/^Invalid capacity or activation schedule/, ["activationRamp", "launchDelay", "baseCapacity", "capacityIncrement", "capacityMode"]],
  [/^Positive denominators/, ["indirectShare", "partners", "targetFirms", "firmRevenue", "comparableBaseline"]],
  [/^Partner profit plus the comparable baseline/, ["partnerProfit", "comparableBaseline", "firmRevenue"]],
  [/^Launch count exceeds/, LAUNCHES],
  [/^The firm mix must add up/, [...MIX_KEYS]],
  [/^The contracted fee must be positive/, ["pricingBasis", "priceAdjustment", "baseFee", "credits"]],
  [/^Delivery floor must/, ["deliveryFloor"]],
  [/^Invalid resource floor/, ["resourceFloor"]],
  [/^Invalid assurance cost/, ["assuranceCost"]],
  [/^Annual cost change must/, ["costDecline"]],
  [/^Invalid annual cost: (personnel|technology|other|dedicated)/, ["costPersonnel", "costTechnology", "costOther", "dedicatedLoadedCost"]],
  [/no Year 5 revenue target is entered/, ["revenueTarget5", "launchDriver"]],
  [/the plan needs at least one launch/, [...LAUNCHES, "launchDriver"]],
  [/revenue target is out of reach/, ["revenueTarget5", ...LAUNCHES]],
  // Engine 05.19: capital expenditure needs a depreciation life, so that message points at the life, not the capex.
  [/depreciation life must be/, ["depreciationLife"]],
  [/income tax rate must be/, ["taxRate"]],
  [/^Days payable outstanding must be/, ["payablesDays"]],
  [/^Bad debt must be/, ["badDebtRate"]],
  [/onboarding limit must be/, ["onboardingLimit"]],
];

/** Messages of the form "<key> must ...", "Invalid input: <key>" and the like. */
const KEYED = [/^Invalid input: (\w+)$/, /^(\w+) must be a whole number$/, /^(\w+) exceeds 100%$/, /^(\w+) must be 0 or 1$/, /^(\w+) must be 0, 1 or 2$/, /^(launchDriver) must be/];

const KNOWN = new Set<string>(INVESTOR_V5_KEYS);

/** The inputs an engine message points at; empty when it names none (the message is still shown). */
export function keysOfError(message: string): InvestorV5Key[] {
  const sized = /^(Small|Large) firm terms: ([\s\S]*)$/.exec(message);
  if (sized) return [...new Set([SIZE_MIX[sized[1]], ...keysOfError(sized[2])])];
  const mix = /^The firm mix gives (Small|Large) firms/.exec(message);
  if (mix) return [SIZE_MIX[mix[1]]];
  for (const re of KEYED) {
    const m = re.exec(message);
    if (m && KNOWN.has(m[1])) return [m[1] as InvestorV5Key];
  }
  return [...new Set(PHRASES.filter(([re]) => re.test(message)).flatMap(([, keys]) => keys))];
}

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isSet = (v: unknown) => v !== undefined && v !== null;

/** The engine's verdict on the whole scenario: null when it calculates, otherwise its message. */
function engineError(inputs: BuilderInputs): string | null {
  try {
    validate(inputs as InvestorV5Inputs);
    // The launch driver's own checks (no target, an empty plan, a target out of reach) also stop the calculation.
    launchPlan(inputs as InvestorV5Inputs);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "These assumptions cannot be calculated.";
  }
}

/**
 * Readiness of every report, in report order. A report is ready when every
 * input it needs (the catalog's `reports`) is present and the engine accepts
 * the scenario, values inherited from the preset included. Older records are
 * read through the engine's declared upgrades first, as the engine reads them.
 * R6 is "unavailable" to investors; for staff it needs investment terms.
 * Pure: the inputs are never changed.
 */
export function reportReadiness(
  inputs: BuilderInputs,
  audience: BuilderAudience,
  options: { investmentTerms?: InvestmentTermsState } = {},
): ReportReadiness[] {
  const current = upgradeToCurrent(inputs) as BuilderInputs;
  const error = engineError(inputs);
  const absent = new Set(CATALOG.filter((e) => !isSet(current[e.id])).map((e) => e.id));
  const invalid = error === null ? [] : keysOfError(error).filter((k) => !absent.has(k));
  // A value that is present but not a finite number is invalid, not missing.
  for (const e of CATALOG) if (isSet(current[e.id]) && !isNumber(current[e.id]) && !invalid.includes(e.id)) invalid.push(e.id);
  const terms = options.investmentTerms ?? "absent";
  return REPORT_IDS.map((reportId): ReportReadiness => {
    const title = INVESTOR_REPORTS.find((r) => r.reportId === reportId)?.title ?? reportId;
    if (reportId === "investment-value" && audience === "investor") return { reportId, title, status: "unavailable", missing: [], invalid: [] };
    const missing = CATALOG.filter((e) => absent.has(e.id) && e.reports.includes(reportId)).map((e) => e.id);
    if (error !== null || missing.length) return { reportId, title, status: "invalid", missing, invalid: [...invalid], ...(error !== null ? { message: error } : {}) };
    if (reportId === "investment-value") {
      if (terms === "absent") return { reportId, title, status: "terms-required", missing: [], invalid: [] };
      if (terms === "invalid") return { reportId, title, status: "invalid", missing: [], invalid: [], message: "The investment terms are not valid." };
    }
    return { reportId, title, status: "ready", missing: [], invalid: [] };
  });
}

// ----- Warnings -----

export type WarningSeverity = "warning" | "risk";

export type BuilderWarning = {
  id: "unsupported-savings" | "negative-unit-margin" | "launch-feasibility" | "target-gap" | "target-funnel" | "capacity" | "negative-ebitda" | "funding";
  severity: WarningSeverity;
  /** The stage to revise. */
  stage: BuilderStageNumber;
  /** The assumptions that drive it, to link to. */
  keys: InvestorV5Key[];
  title: string;
  message: string;
};

const FUNNEL: InvestorV5Key[] = ["qualified", "designRate", "signRate"];

/**
 * Plain-language warnings about a valid scenario that is unfavorable or
 * infeasible. They never block and never repair: the scenario stays as
 * entered. Supersedes the Wizard's step flags (wizard-model.ts `stepFlags`)
 * and uses the report library's own conclusions where one exists.
 */
export function builderWarnings(inputs: BuilderInputs, result: InvestorV5Outputs): BuilderWarning[] {
  const out: BuilderWarning[] = [];
  const r = result;

  // Delivery cost planned to fall while the productivity example realizes no cash savings.
  if ((inputs.costDecline ?? 0) > 0 && r.workflow.realized <= 0)
    out.push({
      id: "unsupported-savings",
      severity: "warning",
      stage: 3,
      keys: ["costDecline", "realization", "workflowVolume", "beforeMinutes", "afterMinutes"],
      title: "Savings not supported",
      message: `Delivery cost is planned to fall with productivity, but the productivity example realizes no cash savings. ${msoReleasedHours.conclusion(r)}`,
    });

  // A Firm-MSO that costs more to deliver than its fee.
  const loss = r.maturity.find((y) => y.gross < 0);
  if (loss)
    out.push({
      id: "negative-unit-margin",
      severity: "risk",
      stage: 3,
      keys: ["costPersonnel", "costTechnology", "costOther", "priceAdjustment", "baseFee"],
      title: "Negative Firm-MSO margin",
      message: `In contract year ${loss.year}, a Firm-MSO at full scope costs more to deliver than its fee. Revisit the price or the delivery cost lines.`,
    });

  // Planned launches above the members the funnel is expected to sign.
  if (r.acquisition.launchFeasibility.anyShortfall)
    out.push({
      id: "launch-feasibility",
      severity: "warning",
      stage: 4,
      keys: [...LAUNCHES, ...FUNNEL, "launchDelay"],
      title: "Launches above expected signings",
      message: scaleLaunchFeasibility.conclusion(r),
    });

  // The Year 5 revenue target against the plan and the funnel.
  const t = r.topDown;
  if (t.set && t.driver !== "target" && t.planReachesTarget === false)
    out.push({ id: "target-gap", severity: "warning", stage: 4, keys: ["revenueTarget5", ...LAUNCHES, "launchDriver"], title: "Plan below the revenue target", message: scaleTopDown.conclusion(r) });
  if (t.set && t.anyShortfall)
    out.push({
      id: "target-funnel",
      severity: "warning",
      stage: 4,
      keys: ["revenueTarget5", ...FUNNEL],
      title: "Funnel below the launches the target needs",
      message: "In at least one year, the launches the Year 5 revenue target needs exceed the members the funnel is expected to sign.",
    });

  // A network larger than the base central budget supports, with central cost on the budget alone.
  // No central capacity warning (Ralph's review, 2026-12-14): the central team has room in its first 24 months and then grows with the plan's central budget; delivery cost sits in each Firm-MSO.

  // Year 5 operating EBITDA below zero.
  const y5 = r.network.annual[4];
  if (y5 && y5.ebitda < 0)
    out.push({
      id: "negative-ebitda",
      severity: "warning",
      stage: 4,
      keys: [...LAUNCHES, "direct1", "direct2", "centralGrowth"],
      title: "Negative Year 5 EBITDA",
      message: "Operating EBITDA is still negative in Year 5: the network does not yet cover the central team and launch costs.",
    });

  // Cash below zero or below the minimum balance, and sustainability, from the capital assessment.
  const a = assessFunding(r.network.funding, y5?.ebitda ?? 0);
  if (a.status !== "funded")
    out.push({
      id: "funding",
      severity: !a.aboveZero || !a.sustainable ? "risk" : "warning",
      stage: 5,
      keys: ["fundingMode", "seedAmount", "seedMonth", "openingCash", "minimumLiquidity", "reserve"],
      title: a.headline,
      message: `${a.detail} You can still use this scenario; the reports show the shortfall.`,
    });

  return out;
}
