/**
 * The Scenario Builder as a guided pitch (design addendum v02, 2026-12-14,
 * "Make the Builder an interactive pitch"): six stages and about ten value
 * levers, each mapped to engine inputs by an explicit, deterministic rule.
 *
 * The Builder is a selective configuration surface over the one engine, not
 * a second model: a lever only writes catalog inputs, every input it does not
 * write keeps the value of the starting case, and every figure comes from the
 * engine run and the report library's exhibits. Where no defensible mapping
 * exists the lever is the engine input itself. The detailed assumptions stay
 * in the reports' Assumptions views and the Business Planning Lab.
 *
 * No React, no storage, no figures.
 */
import { builderWarnings, type BuilderInputs, type BuilderWarning } from "./builder";
import { MIX_KEYS, SIGN_KEYS, type InvestorV5Key } from "./commercial/types";
import type { InvestorV5Outputs } from "./investor-v5";

// ----- Stages -----

export type JourneyStageId = "market" | "member" | "service" | "scale" | "sustainability" | "case";

export type JourneyStage = {
  id: JourneyStageId;
  /** 1 to 6. Stages 1 to 5 keep the catalog's Builder stage numbers, so warnings and inputs map one to one. */
  number: number;
  title: string;
  /** The business question, as the stage's heading. */
  question: string;
  /** A short strategic explanation under the heading. */
  lead: string;
};

export const JOURNEY: readonly JourneyStage[] = [
  {
    id: "market",
    number: 1,
    title: "The Market",
    // Round 2 revision brief (2026-12-16): each step makes one economic proposition.
    question: "A substantial market for technology-led legal operations.",
    lead: "Legal organizations face increasing pressure to become technology-led. A meaningful share of their existing operating expenditure can be redirected into an integrated operating relationship that provides the capabilities needed to compete.",
  },
  {
    id: "member",
    number: 2,
    title: "Member Value",
    // Round 2 revision brief (2026-12-16): lead with the capability decision, not the discount.
    question: "Firms acquire the capabilities to compete without building them alone.",
    lead: "Managed Legal Operations provides enterprise technology, AI, legal engineering and professional operations management without each firm building those capabilities independently. Operating savings can help finance the transformation; the strategic return is greater capability and operating leverage.",
  },
  {
    id: "service",
    number: 3,
    // Ralph's Builder brief (2026-12-16).
    title: "Firm-MSO Economics",
    question: "Each Firm-MSO creates a valuable, recurring economic relationship.",
    lead: "Each Firm-MSO is established through an initial investment in activation and transformation. Technology-led delivery improvements expand recurring gross profit, while cash recovery enables capital to be redeployed into new member relationships.",
  },
  {
    id: "scale",
    number: 4,
    title: "Enterprise Scale",
    question: "A repeatable operating model creates a scalable enterprise.",
    lead: "Spaarke replicates a common technology and operating model across dedicated Firm-MSOs. Shared intellectual property, legal engineering and central infrastructure can support a growing network without proportional increases in central expenditure.",
  },
  {
    id: "sustainability",
    number: 5,
    title: "Capital Productivity",
    question: "Initial capital establishes the business. Recurring earnings fuel its growth.",
    lead: "The operating plan determines the capital required to establish the platform and member network. Additional capital should provide financial resilience or enable a credible accelerated operating plan, rather than simply increase the cash balance.",
  },
  {
    id: "case",
    number: 6,
    title: "Your Investment Case",
    question: "The Spaarke investment opportunity, through your assumptions.",
    lead: "Your selected assumptions establish a five-year view of the member proposition, repeatable Firm-MSO economics, enterprise growth and capital requirements. Explore the supporting financial analysis from Report tools.",
  },
];

export const JOURNEY_REVIEW = JOURNEY.length;

// ----- Levers -----

type Values = Partial<Record<InvestorV5Key, number>>;

export type LeverId =
  | "mix"
  | "operatingSavings"
  | "capabilityPremium"
  | "demandGrowth"
  | "acquisitionPace"
  | "savings"
  | "premium"
  | "transformationReduction"
  | "transformationMonths"
  | "improvement"
  | "readiness"
  | "network"
  | "funding"
  | "seed"
  | "liquidity"
  | "onboardingLimit"
  | "capex1"
  | "capex2"
  | "capex3"
  | "capex4"
  | "capex5"
  | "depreciationLife"
  | "taxRate"
  | "payablesDays"
  | "badDebtRate";

export type LeverChoice = { value: number; label: string };

/**
 * One value lever. `read` gives its value for the draft against the starting
 * case (`start`, the selections' values); `write` gives the inputs it sets.
 * Both are pure, and `write(read(x))` changes nothing.
 */
export type Lever = {
  id: LeverId;
  stage: number;
  label: string;
  /** One line under the control: what it means, in business terms. */
  help: string;
  control: "percent" | "points" | "currency" | "months" | "count" | "choice" | "days" | "years";
  /** Engine 05.19: a detailed setting, shown in a collapsed group of this name below the stage's levers. */
  group?: string;
  /** How a value of 0 reads ("No limit", "Not entered"), where 0 means the setting is off. */
  zeroText?: string;
  /** The entry limits (Ralph, 2026-12-16): 0 and, for a percent, 100 unless set here; a shift in points has no floor. */
  min?: number;
  max?: number;
  /** The engine inputs it writes. */
  keys: readonly InvestorV5Key[];
  choices?: LeverChoice[];
  /** Whether it applies to the draft (e.g. the seed only with a fixed seed). */
  applies: (inputs: Values) => boolean;
  read: (inputs: Values, start: Values) => number;
  write: (value: number, inputs: Values, start: Values) => Values;
};

const num = (v: number | undefined) => (typeof v === "number" ? v : NaN);
/** Engine 05.08: the fee and delivery cost follow the three levers. */
const leversOn = (inputs: Values) => inputs.leverMode === 1;
const sum = (inputs: Values, keys: readonly InvestorV5Key[]) => keys.reduce((t, k) => t + num(inputs[k]), 0);
/** A 05.19 setting: a set from before 05.19 has none, so it reads as 0 (off) and, left at 0, writes nothing. */
const optional = (key: InvestorV5Key) => ({
  keys: [key] as const,
  read: (inputs: Values) => (inputs[key] === undefined ? 0 : num(inputs[key])),
  write: (value: number, inputs: Values) => (value === 0 && inputs[key] === undefined ? {} : ({ [key]: value } as Values)),
});
export const G_CAPEX = "Capital expenditure and depreciation";
export const G_TAX = "Income tax";
export const G_CASH = "Payables and bad debt";
export const G_ONBOARDING = "Onboarding capacity";
export const G_FUNDING = "Funding and reserve policy";
const direct = (key: InvestorV5Key) => ({
  keys: [key] as const,
  read: (inputs: Values) => num(inputs[key]),
  write: (value: number) => ({ [key]: value }) as Values,
});

export const TIER_KEYS: readonly InvestorV5Key[] = [...SIGN_KEYS.small, ...SIGN_KEYS.medium, ...SIGN_KEYS.large];
export const LAUNCH_KEYS: readonly InvestorV5Key[] = ["launches1", "launches2", "launches3", "launches4", "launches5"];

/** The schedule the network lever scales: the signings by size under driver 3, else the launch plan (driver 0 or 2). */
export function networkKeys(inputs: Values): readonly InvestorV5Key[] | null {
  const d = inputs.launchDriver;
  if (d === 3) return TIER_KEYS;
  if (d === 0 || d === 2) return LAUNCH_KEYS;
  return null;
}

/**
 * The network lever's rule: whole Firm-MSOs, total `target`, in the shape of
 * `shape` (the starting case's schedule, so repeated changes never drift).
 * Each cell gets its exact share rounded down; the units left go to the cells
 * with the largest remainders, earlier cells first. A shape with no launches
 * spreads the target evenly the same way.
 */
export function scaleSchedule(shape: readonly number[], target: number): number[] {
  const n = Math.max(0, Math.round(target));
  const base = shape.map((x) => (Number.isFinite(x) && x > 0 ? x : 0));
  const total = base.reduce((a, b) => a + b, 0);
  const weights = total > 0 ? base : base.map(() => 1);
  const wTotal = weights.reduce((a, b) => a + b, 0);
  const exact = weights.map((w) => (wTotal > 0 ? (n * w) / wTotal : 0));
  const out = exact.map(Math.floor);
  let left = n - out.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}

/**
 * Acquisition timing (Round 2 revision brief, 2026-12-16): three presets in
 * place of the pace percentage, each an engine 05.18 pace. Earlier and Later
 * move signings by this share of the gap to the ends of the period; the
 * five-year total and the mix are kept. ±25, confirmed by Ralph (2026-12-16).
 */
export const TIMING_PACE = 25;
const TIMING_CHOICES: LeverChoice[] = [
  { value: TIMING_PACE, label: "Earlier" },
  { value: 0, label: "Planned" },
  { value: -TIMING_PACE, label: "Later" },
];

const FUNDING_CHOICES: LeverChoice[] = [
  { value: 0, label: "Fixed seed" },
  { value: 1, label: "Sized to the cash need" },
];

export const LEVERS: readonly Lever[] = [
  {
    id: "mix",
    stage: 1,
    label: "Target member portfolio",
    help: "The share of Firm-MSOs serving small, medium and large firms. Each size runs on its own terms.",
    control: "percent",
    keys: MIX_KEYS,
    // Under signings by size the mix is the result of the signings (set in Enterprise Scale), never an input.
    applies: (inputs) => inputs.launchDriver !== 3,
    read: (inputs) => num(inputs.mixMedium),
    write: () => ({}),
  },
  // Engine 05.08, the three levers (Ralph, 2026-12-14): operating savings make the proposition attractive; the Value Capture Premium prices the new capabilities.
  {
    id: "operatingSavings",
    stage: 2,
    label: "Existing-scope savings",
    help: "Fee reduction on the firm's existing, comparable operating scope.",
    control: "percent",
    applies: leversOn,
    ...direct("operatingSavings"),
  },
  {
    id: "capabilityPremium",
    stage: 2,
    label: "New capabilities",
    help: "The Value Capture Premium: the fee for enhanced capabilities, as a share of today's in-scope spend. A fee, not a measure of the benefit received.",
    control: "percent",
    applies: leversOn,
    ...direct("capabilityPremium"),
  },
  // Engine 05.17: growth in operating demand, member side only.
  {
    id: "demandGrowth",
    stage: 2,
    label: "Demand growth",
    help: "Growth in the member's operating workload, not its revenue. A sensitivity on the member's costs only: Spaarke's capacity, pricing and cost schedules do not change.",
    control: "percent",
    applies: leversOn,
    ...direct("demandGrowth"),
  },
  // Member savings (Ralph's review, 2026-12-14): the price against today's spend as the savings it gives, never a delta against a hidden reference.
  // When every size is priced alike (the Medium firm's price adjustment equals the catalog quotes' target), one absolute figure is true for all.
  {
    id: "savings",
    stage: 2,
    label: "Member savings against today's spend",
    help: "How much less a member firm pays each year than it spends today on the same operations, for every firm size. Below zero, the fee is higher.",
    control: "percent",
    keys: ["priceAdjustment", "targetVcp"],
    applies: (inputs) => !leversOn(inputs) && num(inputs.priceAdjustment) === num(inputs.targetVcp),
    read: (inputs) => -num(inputs.priceAdjustment),
    write: (value) => ({ priceAdjustment: -value, targetVcp: -value }),
  },
  // When the starting case prices the sizes differently, one figure would flatten them: the lever moves every size by the same points instead, and the results show each size.
  {
    id: "premium",
    stage: 2,
    label: "Change to member savings, every firm size",
    help: "Percentage points more savings than the starting case (below zero, a higher fee), for every firm size. The starting case prices each size differently; the results below show each one.",
    control: "points",
    keys: ["priceAdjustment", "targetVcp"],
    applies: (inputs) => !leversOn(inputs) && num(inputs.priceAdjustment) !== num(inputs.targetVcp),
    // Medium firms price against today's spend (priceAdjustment); catalog quotes (Small and Large) price from the target VCP. One shift moves both.
    read: (inputs, start) => num(start.priceAdjustment) - num(inputs.priceAdjustment),
    write: (value, _inputs, start) => ({ priceAdjustment: num(start.priceAdjustment) - value, targetVcp: num(start.targetVcp) - value }),
  },
  // Engine 05.08, the three levers (Ralph, 2026-12-14): delivery efficiency in Step 3. The cost of existing operations starts at the firm's own cost and falls to the target over the transformation period.
  {
    id: "transformationReduction",
    stage: 3,
    label: "Process efficiency target",
    help: "Target reduction in the cost of the firm's existing operating scope, against its cost today, by the end of the transformation. It applies to existing operations only, not to new capabilities.",
    control: "percent",
    applies: leversOn,
    ...direct("transformationReduction"),
  },
  {
    id: "transformationMonths",
    stage: 3,
    label: "Transformation period",
    help: "Months from launch to reach the efficiency target. Delivery keeps improving each year after that.",
    control: "months",
    applies: leversOn,
    ...direct("transformationMonths"),
  },
  {
    id: "improvement",
    stage: 3,
    label: "Annual realized cost improvement",
    help: "How much delivery cost falls each year once productivity savings are realized.",
    control: "percent",
    applies: (inputs) => !leversOn(inputs),
    ...direct("costDecline"),
  },
  {
    id: "readiness",
    stage: 3,
    label: "Months before savings start",
    help: "Savings count only after the service is ready; legacy cost retires on its own timing.",
    control: "months",
    applies: (inputs) => !leversOn(inputs),
    ...direct("readinessLag"),
  },
  {
    id: "network",
    stage: 4,
    label: "Five-year signed members",
    help: "Total new member commitments over five years. The starting case's pattern by year and by firm size is kept.",
    control: "count",
    keys: [...TIER_KEYS, ...LAUNCH_KEYS],
    applies: (inputs) => networkKeys(inputs) !== null,
    read: (inputs) => {
      const keys = networkKeys(inputs);
      return keys ? sum(inputs, keys) : NaN;
    },
    write: (value, inputs, start) => {
      const keys = networkKeys(inputs);
      if (!keys) return {};
      const shape = keys.map((k) => num(start[k]));
      const out = scaleSchedule(shape.some((x) => x > 0) ? shape : keys.map((k) => num(inputs[k])), value);
      return Object.fromEntries(keys.map((k, i) => [k, out[i]])) as Values;
    },
  },
  {
    // Engine 05.18 (Ralph, 2026-12-16): signings sooner or later, the five-year total kept. Not under the funnel driver.
    id: "acquisitionPace",
    stage: 4,
    label: "Acquisition timing",
    help: "Signings earlier or later than planned, with the five-year total and the mix kept. A timing profile, not a growth rate.",
    control: "choice",
    choices: TIMING_CHOICES,
    keys: ["acquisitionPace"],
    applies: (inputs) => [0, 2, 3].includes(inputs.launchDriver as number),
    // A set from before 05.18 has no pace: it reads as 0 and, left at 0, writes nothing.
    read: (inputs) => (inputs.acquisitionPace === undefined ? 0 : num(inputs.acquisitionPace)),
    write: (value, inputs) => (value === 0 && inputs.acquisitionPace === undefined ? {} : ({ acquisitionPace: value } as Values)),
  },
  {
    id: "onboardingLimit",
    stage: 4,
    group: G_ONBOARDING,
    label: "Most members onboarded in a year",
    help: "Caps the members brought live in any one year; the rest wait for the next year. 0 means no limit.",
    control: "count",
    max: 1000,
    zeroText: "No limit",
    applies: () => true,
    ...optional("onboardingLimit"),
  },
  {
    id: "funding",
    stage: 5,
    group: G_FUNDING,
    label: "Initial capitalization",
    help: "A fixed seed, or a raise sized to the early cash need.",
    control: "choice",
    choices: FUNDING_CHOICES,
    applies: () => true,
    ...direct("fundingMode"),
  },
  {
    id: "seed",
    stage: 5,
    label: "External capital raised",
    help: "The seed raised at the start of the plan.",
    control: "currency",
    applies: (inputs) => inputs.fundingMode === 0,
    ...direct("seedAmount"),
  },
  {
    id: "liquidity",
    stage: 5,
    group: G_FUNDING,
    label: "Minimum liquidity reserve",
    help: "The minimum cash balance the plan keeps at all times.",
    control: "currency",
    applies: () => true,
    ...direct("minimumLiquidity"),
  },
  {
    id: "capex1",
    stage: 5,
    group: G_CAPEX,
    label: "Capital expenditure, Year 1",
    help: "Spending on long-lived assets, depreciated over the life below. 0 means none.",
    control: "currency",
    zeroText: "None",
    applies: () => true,
    ...optional("capex1"),
  },
  {
    id: "capex2",
    stage: 5,
    group: G_CAPEX,
    label: "Capital expenditure, Year 2",
    help: "Spent in Year 2. 0 means none.",
    control: "currency",
    zeroText: "None",
    applies: () => true,
    ...optional("capex2"),
  },
  {
    id: "capex3",
    stage: 5,
    group: G_CAPEX,
    label: "Capital expenditure, Year 3",
    help: "Spent in Year 3. 0 means none.",
    control: "currency",
    zeroText: "None",
    applies: () => true,
    ...optional("capex3"),
  },
  {
    id: "capex4",
    stage: 5,
    group: G_CAPEX,
    label: "Capital expenditure, Year 4",
    help: "Spent in Year 4. 0 means none.",
    control: "currency",
    zeroText: "None",
    applies: () => true,
    ...optional("capex4"),
  },
  {
    id: "capex5",
    stage: 5,
    group: G_CAPEX,
    label: "Capital expenditure, Year 5",
    help: "Spent in Year 5. 0 means none.",
    control: "currency",
    zeroText: "None",
    applies: () => true,
    ...optional("capex5"),
  },
  {
    id: "depreciationLife",
    stage: 5,
    group: G_CAPEX,
    label: "Depreciation life",
    help: "Years over which capital expenditure is depreciated, straight line. Needed once any capital expenditure is entered.",
    control: "years",
    max: 30,
    zeroText: "Not entered",
    applies: () => true,
    ...optional("depreciationLife"),
  },
  {
    id: "taxRate",
    stage: 5,
    group: G_TAX,
    label: "Income tax rate",
    help: "Tax on profit after earlier losses are carried forward. 0 means no tax is modeled.",
    control: "percent",
    max: 99,
    zeroText: "Not modeled",
    applies: () => true,
    ...optional("taxRate"),
  },
  {
    id: "payablesDays",
    stage: 5,
    group: G_CASH,
    label: "Days payable outstanding",
    help: "Days between incurring an operating cost and paying it. Cash timing only; costs do not change.",
    control: "days",
    max: 365,
    zeroText: "Paid when incurred",
    applies: () => true,
    ...optional("payablesDays"),
  },
  {
    id: "badDebtRate",
    stage: 5,
    group: G_CASH,
    label: "Bad debt",
    help: "Share of billed revenue never collected. 0 means every invoice is collected.",
    control: "percent",
    max: 99,
    zeroText: "None",
    applies: () => true,
    ...optional("badDebtRate"),
  },
];

export const leversOf = (stage: number, inputs: Values): Lever[] => LEVERS.filter((l) => l.stage === stage && l.applies(inputs));

/** Every engine input a stage's levers write, applicable or not (Reset this stage). */
export const stageLeverKeys = (stage: number): InvestorV5Key[] => [...new Set(LEVERS.filter((l) => l.stage === stage).flatMap((l) => l.keys))];

// ----- Execution conditions -----

/**
 * The material execution conditions for the active method (addendum v02,
 * Feasibility): member acquisition, launch and activation, central capacity,
 * service delivery, and capital and liquidity. Warnings that only compare an
 * inactive method are left out: the Year 5 revenue target is a comparison
 * unless it drives the launches. Nothing is repaired: these never block.
 */
export function executionConditions(inputs: BuilderInputs, result: InvestorV5Outputs): BuilderWarning[] {
  const targetDrives = inputs.launchDriver === 2;
  return builderWarnings(inputs, result).filter((w) => (w.id === "target-gap" ? false : w.id === "target-funnel" ? targetDrives : true));
}
