/**
 * Investor scenario engine, investor-v5 (schema "commercial-v2"; BP-02 task 076).
 *
 * The revised commercial model: fees priced relative to the comparable
 * baseline or built from a catalogue, no automatic fee decline, delivery cost
 * planned independently of price, billing terms with contract balances, and a
 * choice of a fixed seed or the auto-sized raise. The contract is
 * projects/commercial-v2/notes/contracts.md. investor-v4 is unchanged beside it.
 *
 * Pure functions, no I/O and no default figures: approved sets come from
 * private storage. Units: USD thousands (K) unless a field says otherwise;
 * rates are percentage points. VCP and the Capability Dividend are analysis,
 * never revenue. Sustainability is never asserted beyond month 60.
 */
import { workflowLedger } from "./commercial/productivity";
import { central as v4Central, launchSchedule as v4LaunchSchedule, workflow as v4Workflow, type InvestorInputs } from "./investor";
import { billingSchedule } from "./commercial/billing";
import { COST_CLASSIFICATION_NOTE, costProvider, margin, validateCostTerms } from "./commercial/costs";
import { feeBridge, feeProvider, validateFeeTerms } from "./commercial/fees";
import { HORIZON, providerKernel, type KernelMonth, type ProviderCohort } from "./commercial/kernel";
import { investorMetrics, type MemberSeries } from "./investor-metrics";
import { billingTerm, fundingFromInvestor, toTermsFromInvestor } from "./commercial/terms";
import { axisOf } from "./catalog";
import {
  COMMERCIAL_SCHEMA,
  FIRM_SIZES,
  INVESTOR_V5_ENGINE_VERSION,
  INVESTOR_V5_KEYS,
  MIX_KEYS,
  V5_BILLING_KEYS,
  V5_FLAG_KEYS,
  V5_0503_DEFAULTS,
  V5_0503_KEYS,
  V5_0504_DEFAULTS,
  V5_0504_KEYS,
  V5_0505_DEFAULTS,
  V5_0505_KEYS,
  V5_0506_DEFAULTS,
  V5_0506_KEYS,
  V5_0507_DEFAULTS,
  V5_0507_KEYS,
  V5_0508_DEFAULTS,
  V5_0508_KEYS,
  V5_0509_DEFAULTS,
  V5_0509_KEYS,
  V5_0510_DEFAULTS,
  V5_0510_KEYS,
  V5_0511_DEFAULTS,
  V5_0511_KEYS,
  V5_0512_DEFAULTS,
  V5_0512_KEYS,
  V5_0513_DEFAULTS,
  V5_0513_KEYS,
  V5_0514_DEFAULTS,
  V5_0514_KEYS,
  V5_0515_DEFAULTS,
  V5_0515_KEYS,
  V5_0517_DEFAULTS,
  V5_0517_KEYS,
  V5_0518_DEFAULTS,
  V5_0518_KEYS,
  V5_0519_DEFAULTS,
  V5_0519_KEYS,
  V5_0521_DEFAULTS,
  V5_0521_KEYS,
  V5_0523_DEFAULTS,
  V5_0523_KEYS,
  V5_0524_DEFAULTS,
  V5_0524_KEYS,
  SELLER_KEYS,
  CAPEX_KEYS,
  ONBOARDING_CAPACITY_KEYS,
  GROWTH_KEYS,
  LAUNCH_SHARE_KEYS,
  LAUNCH_DRIVER,
  ONBOARD_KEYS,
  QUARTER_KEYS,
  RAMP_KEYS,
  SIGN_KEYS,
  V5_NEW_INTEGER_KEYS,
  V5_SIGNED_KEYS,
  type AcquisitionPaceV5,
  type FinancialTermsV5,
  type OnboardingLimitV5,
  type FeeBridge,
  type GrowthPointV5,
  type GrowthV5,
  type LeverPointV5,
  type LeversV5,
  type FirmSize,
  type FirmSizeTerms,
  type InvestorV5Numbers,
  type LaunchDriver,
  type LaunchPlanV5,
  type SizeOutputsV5,
  type SizesV5,
  type TopDownV5,
  type WorkflowV5,
  type CohortMonthContext,
  type CommercialTerms,
  type CostMonth,
  type FeeMonth,
  type FundingSummary,
  type InvestorV5Inputs,
  type InvestorV5Key,
  type MaturityYearV5,
  type MemberYearV5,
  type NetworkMonthV5,
  type SensitivityRowV5,
  type TornadoV5,
  type AlternativeYearV5,
  type MemberAlternativesV5,
} from "./commercial/types";
import { mergeNumbers, previewPatch, type EngineModule } from "./types";

export {
  COMMERCIAL_SCHEMA,
  INVESTOR_V5_ENGINE_VERSION,
  INVESTOR_V5_KEYS,
  V5_0503_DEFAULTS,
  V5_0503_KEYS,
  V5_0504_DEFAULTS,
  V5_0504_KEYS,
  V5_0505_DEFAULTS,
  V5_0505_KEYS,
  V5_0506_DEFAULTS,
  V5_0506_KEYS,
  V5_0507_DEFAULTS,
  V5_0507_KEYS,
  V5_0508_DEFAULTS,
  V5_0508_KEYS,
  V5_0509_DEFAULTS,
  V5_0509_KEYS,
  V5_0510_DEFAULTS,
  V5_0510_KEYS,
  V5_0511_DEFAULTS,
  V5_0511_KEYS,
  V5_0512_DEFAULTS,
  V5_0512_KEYS,
  V5_0513_DEFAULTS,
  V5_0513_KEYS,
  V5_0514_DEFAULTS,
  V5_0514_KEYS,
  V5_0515_DEFAULTS,
  V5_0515_KEYS,
  V5_0517_DEFAULTS,
  V5_0517_KEYS,
  V5_0518_DEFAULTS,
  V5_0518_KEYS,
  V5_0519_DEFAULTS,
  V5_0519_KEYS,
  type InvestorV5Inputs,
  type InvestorV5Key,
};

/** v4 integer keys kept in v5, plus the new ones. */
export const INVESTOR_V5_INTEGER_KEYS: readonly InvestorV5Key[] = [
  "partners",
  "small",
  "mid",
  "large",
  "scaleMembers",
  "launches1",
  "launches2",
  "launches3",
  "launches4",
  "launches5",
  "collectionLag",
  "qualified",
  "baseCapacity",
  "capacityIncrement",
  "capacityMode",
  "activationRamp",
  "launchDelay",
  ...V5_NEW_INTEGER_KEYS,
  "transformationMonths",
  // Release 05.19
  "depreciationLife",
  "payablesDays",
  "onboardingLimit",
  // Release 05.21
  ...SELLER_KEYS,
  "opportunitiesPerSeller",
  "securedPipeline",
  // Release 05.23
  "poolStart",
];

/** Percentages capped at 100. */
const RATE_KEYS: readonly InvestorV5Key[] = [
  "baselineGrowth",
  "realization",
  "reserve",
  "designRate",
  "signRate",
  "deliveryFloor",
  "newServiceMargin",
  "variableShareBaseline",
  "variableShareMlo",
  ...MIX_KEYS,
  ...QUARTER_KEYS,
  "directCostShare",
  "profitShare",
  "transferableShare",
  "capabilityPremium",
  "capabilityCostShare",
  "capacityStepDecline",
  "renewalRate",
  // Release 05.23
  "memberGrowth",
  "capabilityGrowth",
  "pooledShare",
  // Release 05.24
  "growthPassThrough",
];

const LAUNCH_KEYS = ["launches1", "launches2", "launches3", "launches4", "launches5"] as const;

/** The kept v4 helpers read only kept keys; this view of the inputs is for them alone. */
const kept = (a: InvestorV5Inputs) => a as unknown as InvestorInputs;

/**
 * Inputs as release 05.05 reads them (the 05.04 to 05.05 upgrade, upgradeTo0505, likewise): a 05.02 record (none of the 05.03 keys)
 * gets every 05.03 key at its declared default (upgradeTo0503), and a record
 * with none of the 05.04 keys gets every 05.04 key at its default
 * (upgradeTo0504); any other record is returned as it is, so a partial record
 * still fails validation. The engine entry points apply it, so callers holding
 * older inputs (BP-01 seeding, stored sets) keep their results.
 */
const beforePace = (a: InvestorV5Inputs): InvestorV5Inputs => withGrowthSignings(withDerivedProfile(upgradeToCurrent(a) as InvestorV5Inputs));
const asCurrent = (a: InvestorV5Inputs): InvestorV5Inputs => withAcquisitionPace(beforePace(a));

// ---------------------------------------------------------------------------
// Release 05.18: the acquisition pace
// ---------------------------------------------------------------------------

/**
 * One year-by-year series with `pace`% of each year's firms moved one year
 * earlier (pace > 0, Years 2 to 5) or later (pace < 0, Years 1 to 4; Year 5's
 * share drops out). Whole firms by largest remainder over the five years and
 * the dropped bucket (ties to the earlier year, the dropped bucket last), so
 * the kept and dropped firms add up to the series' total exactly.
 */
export function paceSeries(series: readonly number[], pace: number): { years: number[]; dropped: number } {
  const n = series.length;
  const p = Math.abs(pace) / 100;
  const exact = new Array<number>(n + 1).fill(0);
  series.forEach((x, y) => {
    if (pace > 0 && y > 0) {
      exact[y - 1] += x * p;
      exact[y] += x * (1 - p);
    } else if (pace < 0) {
      exact[y] += x * (1 - p);
      exact[y + 1] += x * p; // y + 1 === n is the dropped bucket
    } else exact[y] += x;
  });
  const total = series.reduce((t, x) => t + x, 0);
  const out = exact.map((x) => Math.floor(x + 1e-9));
  let left = total - out.reduce((t, x) => t + x, 0);
  const order = exact.map((x, i) => [x - out[i], i] as const).sort((u, v) => v[0] - u[0] || u[1] - v[1]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return { years: out.slice(0, n), dropped: out[n] };
}

/** Where the pace applies: signings by firm size under the tiers driver, the launch plan under the plan and target drivers, nothing under the funnel. */
const paceTarget = (a: InvestorV5Inputs): AcquisitionPaceV5["appliedTo"] =>
  a.acquisitionPace === 0 ? null : a.launchDriver === LAUNCH_DRIVER.tiers ? "signings" : a.launchDriver === LAUNCH_DRIVER.funnel ? null : "launches";

/**
 * The inputs with the acquisition pace applied and then set to 0, so applying
 * it again changes nothing. Under signings by size the moved signings are
 * entered as they stand (signingsMode 0), since growth rates would rebuild
 * Years 2 to 5 from Year 1.
 */
export function withAcquisitionPace(a: InvestorV5Inputs): InvestorV5Inputs {
  if (!isRecord(a) || !a.acquisitionPace) return a;
  if (!Number.isFinite(a.acquisitionPace) || Math.abs(a.acquisitionPace) > 100) throw new Error("The acquisition pace must be -100% to 100%");
  const to = paceTarget(a);
  const out: InvestorV5Inputs = { ...a, acquisitionPace: 0 };
  if (to === "signings") {
    for (const size of FIRM_SIZES) paceSeries(SIGN_KEYS[size].map((k) => a[k]), a.acquisitionPace).years.forEach((c, i) => (out[SIGN_KEYS[size][i]] = c));
    out.signingsMode = 0;
  } else if (to === "launches") {
    paceSeries(LAUNCH_KEYS.map((k) => a[k]), a.acquisitionPace).years.forEach((c, i) => (out[LAUNCH_KEYS[i]] = c));
  }
  return out;
}

/** What the pace did, from the inputs before it, the metrics' years telling which plan years go over onboarding capacity or the funnel. */
function paceSummary(pre: InvestorV5Inputs, years: readonly { onboardingGap: number | null; monthsOverOnboardingCapacity: number | null; funnelShortfall: number }[], funnelApplies: boolean): AcquisitionPaceV5 {
  const to = paceTarget(pre);
  const series = (b: InvestorV5Inputs): number[] =>
    to === "signings" || (to === null && pre.launchDriver === LAUNCH_DRIVER.tiers) ? signingsByYear(b) : LAUNCH_KEYS.map((k) => b[k]);
  const before = series(pre);
  const post = withAcquisitionPace(pre);
  const after = series(post);
  let dropped = 0;
  if (to === "signings") for (const size of FIRM_SIZES) dropped += paceSeries(SIGN_KEYS[size].map((k) => pre[k]), pre.acquisitionPace).dropped;
  else if (to === "launches") dropped = paceSeries(before, pre.acquisitionPace).dropped;
  // Firms moved: the cumulative shift between the series (each firm moves one year at most).
  let moved = dropped, cb = 0, ca = 0;
  for (let y = 0; y < before.length - 1; y++) {
    cb += before[y];
    ca += after[y];
    moved += Math.abs(ca - cb);
  }
  if (to === null) moved = 0;
  const overOnboardingCapacity = years.flatMap((y, i) => ((y.onboardingGap ?? 0) > 0 || (y.monthsOverOnboardingCapacity ?? 0) > 0 ? [i + 1] : []));
  const overFunnel = funnelApplies ? years.flatMap((y, i) => (y.funnelShortfall > 1e-9 ? [i + 1] : [])) : [];
  return {
    pace: pre.acquisitionPace,
    appliedTo: to,
    before,
    after,
    moved,
    dropped,
    totalKept: dropped === 0,
    overOnboardingCapacity,
    overFunnel,
    infeasible: overOnboardingCapacity.length > 0 || overFunnel.length > 0,
  };
}

// ---------------------------------------------------------------------------
// Release 05.09: signings from Year 1 and a growth rate for each later year
// ---------------------------------------------------------------------------

/**
 * One size's signings by year from its Year 1 signings and the growth rate of
 * each later year (percent over the year before). Each year's exact signings
 * are the year before's times one plus its rate; the counts round on the
 * cumulative total, so the five-year total is the rounded exact total and no
 * year's rounding is lost. Year 1 is returned as entered.
 */
export function growthSignings(year1: number, growth: readonly number[]): number[] {
  const out = [year1];
  let exact = year1;
  let cumulative = year1;
  let rounded = year1;
  for (const g of growth) {
    exact *= 1 + g / 100;
    cumulative += exact;
    // A small tolerance keeps 2.4999999 from rounding down when it is 2.5 exactly.
    const next = Math.round(cumulative + 1e-9);
    out.push(Math.max(0, next - rounded));
    rounded = next;
  }
  return out;
}

/**
 * With `signingsMode` 1, the inputs with each size's signings in Years 2 to 5
 * set from its Year 1 signings and growth rates (growthSignings). Idempotent;
 * with `signingsMode` 0 the inputs are returned as they are.
 */
export function withGrowthSignings(a: InvestorV5Inputs): InvestorV5Inputs {
  if (!isRecord(a) || a.signingsMode !== 1) return a;
  const out: InvestorV5Inputs = { ...a };
  for (const size of FIRM_SIZES) {
    const counts = growthSignings(a[SIGN_KEYS[size][0]], GROWTH_KEYS[size].map((k) => a[k]));
    SIGN_KEYS[size].forEach((k, i) => (out[k] = counts[i]));
  }
  return out;
}

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

// ---------------------------------------------------------------------------
// Release 05.07: operating spend derived from the firm's people and cost shares
// ---------------------------------------------------------------------------

export type DerivedProfile = Pick<InvestorV5Numbers, "firmRevenue" | "partnerProfit" | "comparableBaseline">;

/**
 * The dollar profile one firm's terms imply, or null while `attorneys` is 0
 * (the dollar inputs are then used as entered). Revenue is attorneys times
 * revenue per attorney; partner profit is the profit share of it; overhead is
 * the residual after direct costs and profit; the comparable baseline is the
 * transferable share of overhead.
 */
export function derivedProfile(x: Partial<InvestorV5Numbers>): DerivedProfile | null {
  if (!(typeof x.attorneys === "number" && x.attorneys > 0)) return null;
  const revenue = x.attorneys * (x.revenuePerAttorney ?? 0);
  const direct = x.directCostShare ?? 0;
  const profit = x.profitShare ?? 0;
  const overhead = (revenue * (100 - direct - profit)) / 100;
  return { firmRevenue: revenue, partnerProfit: (revenue * profit) / 100, comparableBaseline: (overhead * (x.transferableShare ?? 0)) / 100 };
}

const deriveOne = (a: InvestorV5Inputs): InvestorV5Inputs => {
  const d = derivedProfile(a);
  return d ? { ...a, ...d } : a;
};

/**
 * The inputs with each derived profile applied (release 05.07): the base
 * terms, and each firm size's terms over them, so a size that sets its own
 * attorneys or revenue per attorney gets its own revenue, profit and spend.
 * Where a size's terms resolve to attorneys 0, its dollar inputs stand.
 * Idempotent; inputs that derive nothing are returned as they are. Screens
 * that show firm revenue, partner profit or the comparable baseline read
 * them through this.
 */
export function withDerivedProfile(a: InvestorV5Inputs): InvestorV5Inputs {
  if (!isRecord(a)) return a;
  const base = deriveOne(a);
  const fs: unknown = a.firmSizes;
  if (!isRecord(fs)) return base;
  let changed = false;
  const sizes: FirmSizeTerms = {};
  for (const size of ["small", "large"] as const) {
    const patch = fs[size];
    if (patch === undefined) continue;
    const d = isRecord(patch) ? derivedProfile({ ...a, ...(patch as Partial<InvestorV5Numbers>) }) : null;
    sizes[size] = (d ? { ...(patch as Partial<InvestorV5Numbers>), ...d } : patch) as Partial<InvestorV5Numbers>;
    if (d) changed = true;
  }
  return changed ? { ...base, firmSizes: sizes } : base;
}

const SIZE_NAMES: Record<FirmSize, string> = { small: "Small", medium: "Medium", large: "Large" };
const MIX_OF: Record<FirmSize, (typeof MIX_KEYS)[number]> = { small: "mixSmall", medium: "mixMedium", large: "mixLarge" };

/** Throws an Error naming the first invalid assumption (contract C3). An older record is read through the declared upgrades. */
export function validate(input: InvestorV5Inputs): void {
  const a = asCurrent(input);
  validateNumbers(a);
  validateFirmSizes(a);
}

/**
 * Release 05.13: the transformation can start during onboarding, never before signing. Checked on the
 * scenario as entered (network runs it), because a size's merged inputs no longer say which size they are.
 */
export function validateTransformationLead(input: InvestorV5Inputs): void {
  const a = asCurrent(input);
  if (a.leverMode === 1)
    for (const size of FIRM_SIZES) {
      const lead = size === "medium" ? a.transformationLead : (a.firmSizes?.[size]?.transformationLead ?? a.transformationLead);
      const room = a.launchDriver === LAUNCH_DRIVER.tiers ? a[ONBOARD_KEYS[size]] + a.launchDelay : a.launchDelay;
      if (lead > room) throw new Error(`${SIZE_NAMES[size]} firms: the transformation can start at most ${room} months before go-live, the months from signing to go-live`);
    }
}

/**
 * Release 05.04: the per-size terms. Only Small and Large, each a patch of
 * firm profile inputs (never a mix key), each valid over the base inputs; a
 * size with a weight above zero needs its terms.
 */
function validateFirmSizes(a: InvestorV5Inputs): void {
  const fs: unknown = a.firmSizes;
  if (fs !== undefined) {
    if (!isRecord(fs)) throw new Error("firmSizes must be an object with small and large firm terms");
    for (const k of Object.keys(fs)) if (k !== "small" && k !== "large") throw new Error(`firmSizes.${k} is not a firm size: use small or large (medium is the base terms)`);
    for (const size of ["small", "large"] as const) {
      const patch = fs[size];
      if (patch === undefined) continue;
      if (!isRecord(patch)) throw new Error(`firmSizes.${size} must be an object of firm profile inputs`);
      for (const [k, v] of Object.entries(patch)) {
        if (axisOf(k) !== "profile" || (MIX_KEYS as readonly string[]).includes(k)) throw new Error(`firmSizes.${size}: ${k} is not a firm profile input`);
        if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`firmSizes.${size}.${k} must be a number`);
      }
      try {
        validateNumbers({ ...a, ...(patch as Partial<InvestorV5Numbers>) });
      } catch (err) {
        throw new Error(`${SIZE_NAMES[size]} firm terms: ${(err as Error).message}`);
      }
    }
  }
  for (const size of ["small", "large"] as const) {
    const w = a[MIX_OF[size]];
    const patch = (fs as FirmSizeTerms | undefined)?.[size];
    if (w > 0 && (!patch || Object.keys(patch).length === 0)) {
      throw new Error(`The firm mix gives ${SIZE_NAMES[size]} firms ${w}%, but there are no ${size} firm terms (firmSizes.${size})`);
    }
  }
}

function validateNumbers(a: InvestorV5Inputs): void {
  // Release 05.07, first: a cost structure that leaves no overhead would otherwise surface as a negative comparable baseline.
  if (a.attorneys > 0) {
    if (!(a.revenuePerAttorney > 0)) throw new Error("Revenue per attorney must be above zero when the firm's attorneys are set");
    if (a.directCostShare + a.profitShare >= 100) throw new Error("Direct costs plus partner profit must be below 100% of revenue, leaving overhead");
    if (!(a.transferableShare > 0)) throw new Error("The transferable share of overhead must be above zero when the firm's attorneys are set");
  }
  for (const key of INVESTOR_V5_KEYS) {
    const v = a[key];
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`Invalid input: ${key}`);
    if (v < 0 && !V5_SIGNED_KEYS.includes(key)) throw new Error(`Invalid input: ${key}`);
  }
  for (const key of INVESTOR_V5_INTEGER_KEYS) if (!Number.isInteger(a[key])) throw new Error(`${key} must be a whole number`);
  for (const key of RATE_KEYS) if (a[key] > 100) throw new Error(`${key} exceeds 100%`);
  for (const key of V5_FLAG_KEYS) if (a[key] !== 0 && a[key] !== 1) throw new Error(`${key} must be 0 or 1`);
  for (const key of V5_BILLING_KEYS) if (a[key] > 2) throw new Error(`${key} must be 0, 1 or 2`);
  if (LAUNCH_KEYS.some((k) => a[k] > 1000)) throw new Error("Launch count exceeds the reference model limit");
  if (a.priceAdjustment <= -100 || a.feeEscalation <= -100) throw new Error("Price adjustment and escalation must be above -100%");
  if (V5_0506_KEYS.some((k) => a[k] > 100)) throw new Error("A launch cost share exceeds 100% of the firm's operating spend");
  if (a.leverMode === 1) {
    if (a.operatingSavings >= 100) throw new Error("Operating savings must be below 100% of today's spend");
    if (a.transformationReduction >= 100) throw new Error("The transformation reduction must be below 100% of today's spend");
    if (a.ongoingEfficiency >= 100) throw new Error("Ongoing efficiency must be below 100% a year");
    if (a.transformationMonths > HORIZON) throw new Error("The transformation period must be 0 to 60 months");
    if (a.transformationLead > HORIZON) throw new Error("The transformation lead must be 0 to 60 months");
  if (a.salesCycle > HORIZON) throw new Error("The sales cycle must be 0 to 60 months");
  if (a.demandGrowth > 1000) throw new Error("Growth in operating demand must be 0 to 1,000%");
  // Release 05.23: pooled work is cheaper, never free; the cap is a share of today's spend.
  if (a.pooledEfficiency >= 100) throw new Error("The pooled efficiency must be below 100%");
  if (a.capabilityCap > 1000) throw new Error("The capability cap must be 0 to 1,000% of today's spend");
  if (a.poolStart > 120) throw new Error("The pool start must be 0 to 120 months after go-live");
  }
  if (a.costDecline >= 100) throw new Error("Cost decline must be below 100%");
  // Release 05.19
  if (a.depreciationLife > 30) throw new Error("The depreciation life must be 1 to 30 years");
  if (CAPEX_KEYS.some((k) => a[k] > 0) && a.depreciationLife < 1) throw new Error("Capital expenditure is entered, so the depreciation life must be 1 to 30 years");
  if (a.taxRate >= 100) throw new Error("The income tax rate must be below 100%");
  if (a.payablesDays > 365) throw new Error("Days payable outstanding must be 0 to 365 days");
  if (a.badDebtRate >= 100) throw new Error("Bad debt must be below 100% of billed revenue");
  if (a.onboardingLimit > 1000) throw new Error("The onboarding limit must be 0 (no limit) to 1,000 members a year");
  // Release 05.21: commercial capacity.
  for (const k of SELLER_KEYS) if (a[k] > 200) throw new Error("Sales headcount must be 0 (not entered) to 200 in a year");
  if (a.opportunitiesPerSeller > 1000) throw new Error("Opportunities per seller must be 0 (not entered) to 1,000 a year");
  if (a.securedPipeline > 100000) throw new Error("The secured pipeline must be 0 (none entered) to 100,000 opportunities");
  if (a.memberCapacityStep > 100) throw new Error("The member capacity step must be 0 (not entered) to 100% demand growth");
  if (a.memberCapacityStepCost > 100) throw new Error("Each member capacity tier must add 0 to 100% of comparable spend");
  if ((a.memberCapacityStep > 0) !== (a.memberCapacityStepCost > 0)) throw new Error("The member capacity schedule needs both the step and the cost of each tier, or neither");
  if (a.advanceMonths < 1 || a.advanceMonths > 12) throw new Error("Advance months must be 1 to 12");
  if (a.seedMonth < 1 || a.seedMonth > HORIZON) throw new Error("The seed month must be 1 to 60");
  if (a.readinessLag > HORIZON || a.retirementLag > HORIZON) throw new Error("Readiness and retirement lags must be 0 to 60 months");
  if (a.exitAfterMonths > HORIZON) throw new Error("Months before exit must be 0 (no exits) to 60");
  if (a.contractTerm > 120 || a.terminationNotice > 120 || a.terminationFee > 120) throw new Error("Contract term, termination notice and termination fee must be 0 to 120 months");
  if (a.targetVcp <= -100) throw new Error("The target VCP must be above -100%");
  if (
    a.activationRamp < 1 || a.activationRamp > 60 || a.launchDelay > 60 || a.baseCapacity < 1 || a.capacityIncrement < 1 || a.capacityMode > 3
  ) {
    throw new Error("Invalid capacity or activation schedule");
  }
  if (a.capacityMode === 3 && !(a.centralRevenueShare > 0 && a.centralRevenueShare <= 100)) throw new Error("Central cost as a share of revenue must be above 0% and at most 100%");
  if (a.centralShareDecline >= 50) throw new Error("The fall in the central share per doubling of revenue must be below 50%");
  // Release 05.09
  if (a.capacityStepDecline >= 100)
    throw new Error(
      "Each capacity step must cost less than 100% less than the one before",
    );
  if (a.signingsMode !== 0 && a.signingsMode !== 1)
    throw new Error(
      "signingsMode must be 0 (signings as entered) or 1 (Year 1 and growth rates)",
    );
  for (const size of FIRM_SIZES) {
    if (GROWTH_KEYS[size].some((k) => a[k] <= -100))
      throw new Error(`${SIZE_NAMES[size]} signings growth must be above -100% a year`);
  }
  if (
    a.indirectShare >= 100 || a.partners < 1 || a.targetFirms < 1 || a.firmRevenue <= 0 || a.comparableBaseline <= 0
  ) {
    throw new Error("Positive denominators and valid rates required");
  }
  if (a.partnerProfit + a.comparableBaseline > a.firmRevenue) {
    throw new Error("Partner profit plus the comparable baseline exceeds firm revenue");
  }
  if (a.launchDriver > 3) throw new Error("launchDriver must be 0 (the launch plan), 1 (the funnel), 2 (the revenue target) or 3 (signings by firm size)");
  for (const size of FIRM_SIZES) {
    if (SIGN_KEYS[size].some((k) => a[k] > 1000)) throw new Error("Signings exceed the reference model limit");
    if (a[ONBOARD_KEYS[size]] > HORIZON || a[RAMP_KEYS[size]] > HORIZON) throw new Error(`${SIZE_NAMES[size]} onboarding and ramp must be 0 to 60 months`);
  }
  const quarters = QUARTER_KEYS.reduce((t, k) => t + a[k], 0);
  if (Math.abs(quarters - 100) > 1e-9) throw new Error(`The signings by quarter must add up to 100%: they add up to ${Number(quarters.toFixed(4))}%`);
  if (a.launchDriver === 3 && FIRM_SIZES.some((size) => SIGN_KEYS[size].some((k) => a[k] > 0) && size !== "medium" && !a.firmSizes?.[size])) {
    throw new Error("Signings by firm size include Small or Large firms, but there are no terms for that size (firmSizes)");
  }
  const mix = a.mixSmall + a.mixMedium + a.mixLarge;
  if (Math.abs(mix - 100) > 1e-9) {
    throw new Error(`The firm mix must add up to 100%: Small, Medium and Large add up to ${Number(mix.toFixed(4))}%`);
  }
  const terms = toTermsFromInvestor(a);
  validateFeeTerms(terms);
  validateCostTerms(terms);
  if (feeBridge(terms).total <= 0) throw new Error("The contracted fee must be positive");
}

const full = (monthsLive: number): CohortMonthContext => ({ month: monthsLive + 1, launchMonth: 1, monthsLive, contractYear: Math.floor(monthsLive / 12), activation: 1 });

/** One Firm-MSO's fees and cost at full scope over contract year `year` (0-based), summed over its twelve months. */
function representativeYear(terms: CommercialTerms, year: number) {
  const fee = feeProvider(terms);
  const cost = costProvider(terms);
  const f = { base: 0, options: 0, overage: 0, dedicated: 0, reimbursables: 0, credits: 0, total: 0 };
  const k = { personnel: 0, technology: 0, other: 0, dedicated: 0, assurance: 0, total: 0 };
  for (let m = 12 * year; m < 12 * year + 12; m++) {
    const x = fee(full(m));
    const y = cost(full(m));
    for (const key of Object.keys(f) as (keyof typeof f)[]) f[key] += x[key];
    for (const key of Object.keys(k) as (keyof typeof k)[]) k[key] += y[key];
  }
  return { fee: f, cost: k };
}

/** The year-one contracted fee at full scope (the fee bridge total). */
export const contractedFee = (a: InvestorV5Inputs) => feeBridge(toTermsFromInvestor(a)).total;

/** The member firm over five years: the comparable baseline against the fee; VCP and the Capability Dividend as analysis. */
export function member(a: InvestorV5Inputs): MemberYearV5[] {
  const terms = toTermsFromInvestor(a);
  const retained = a.firmRevenue - a.partnerProfit - a.comparableBaseline;
  return Array.from({ length: 5 }, (_, i) => {
    // Release 05.24: the member's own (conventional) cost grows by memberGrowth x variableShareBaseline, the part of it that moves
    // with demand, while the fee passes on memberGrowth x growthPassThrough (release 05.23 grew this cost by the whole memberGrowth).
    const grown = a.leverMode === 1 && a.memberGrowth ? (1 + (a.memberGrowth * a.variableShareBaseline) / 10000) ** i : 1;
    const baseline = a.comparableBaseline * (1 + a.baselineGrowth / 100) ** i * grown;
    const fee = representativeYear(terms, i).fee.total;
    const profitBefore = a.firmRevenue - retained - baseline;
    const profitAfter = a.firmRevenue - retained - fee;
    return {
      year: i + 1,
      baseline,
      fee,
      retained,
      vcp: fee - baseline,
      capabilityDividend: a.avoidedInvestment,
      profitBefore,
      profitAfter,
      partnerBefore: profitBefore / a.partners,
      partnerAfter: profitAfter / a.partners,
      margin: (profitAfter / a.firmRevenue) * 100,
    };
  });
}

/** Task 024: the scale crossover, percent; null unless meaningful (denominator above zero, rate within 0 to 100%). */
export function crossoverGrowth(fee: number, baseline: number, variableShareBaseline: number, variableShareMlo: number): number | null {
  const denominator = baseline * (variableShareBaseline / 100) - fee * (variableShareMlo / 100);
  if (!(denominator > 0)) return null;
  const g = (fee - baseline) / denominator;
  return g >= 0 && g <= 1 ? g * 100 : null;
}

/** Release 05.21: capacity tiers a member's conventional operation has added at demand growth g (decimal). */
export const capacityTiers = (g: number, stepPercent: number) => (stepPercent > 0 ? Math.floor((g * 100 + 1e-9) / stepPercent) : 0);

/**
 * Release 05.21: the crossover with member capacity tiers. Today's cost B(1 + v g) + B c n(g) steps up at each tier,
 * so the first growth in 0 to 100% at which it reaches the MLO fee F(1 + w g) is found by scanning in 0.1% steps.
 */
export function steppedCrossover(fee: number, baseline: number, variableShareBaseline: number, variableShareMlo: number, stepPercent: number, stepCostPercent: number): number | null {
  for (let i = 0; i <= 1000; i++) {
    const g = i / 1000;
    const today = baseline * (1 + (variableShareBaseline / 100) * g) + baseline * (stepCostPercent / 100) * capacityTiers(g, stepPercent);
    if (today >= fee * (1 + (variableShareMlo / 100) * g) - 1e-9) return g * 100;
  }
  return null;
}

/**
 * Task 024 (decision M14): the member's alternatives, analysis only. Over five
 * years, the status quo (today's comparable spend), an internal build (that
 * spend plus the build's running cost, and its upfront cost in year 1) and the
 * MLO (the fee, and the transition cost in year 1). The scale crossover
 * (crossoverGrowth). The net capability benefit: new service contribution,
 * realized margin gain and avoided spend, less the incremental MLO cost.
 * Every optional input defaults to 0, "not entered", and then adds nothing;
 * avoided spend is the Capability Dividend as entered, so the internal build
 * never counts twice (no overlap).
 */
export function memberAlternatives(input: InvestorV5Inputs): MemberAlternativesV5 {
  const a = asCurrent(input);
  validate(a);
  const rows = member(a);
  const years: AlternativeYearV5[] = rows.map((m) => ({
    year: m.year,
    statusQuo: m.baseline,
    internalBuild: m.baseline + a.buildIncremental + (m.year === 1 ? a.buildUpfront : 0),
    mlo: m.fee + (m.year === 1 ? a.transitionCost : 0),
  }));
  const sum = (f: (y: AlternativeYearV5) => number) => years.reduce((t, y) => t + f(y), 0);
  const newContribution = (a.newServiceRevenue * a.newServiceMargin) / 100;
  return {
    entered: {
      internalBuild: a.buildUpfront > 0 || a.buildIncremental > 0,
      transition: a.transitionCost > 0,
      newService: a.newServiceRevenue > 0,
      marginGain: a.realizedMarginGain > 0,
      variableShares: a.variableShareBaseline > 0 || a.variableShareMlo > 0,
    },
    years,
    totals: { statusQuo: sum((y) => y.statusQuo), internalBuild: sum((y) => y.internalBuild), mlo: sum((y) => y.mlo) },
    crossoverGrowth:
      a.memberCapacityStep > 0
        ? steppedCrossover(contractedFee(a), a.comparableBaseline, a.variableShareBaseline, a.growthPassThrough, a.memberCapacityStep, a.memberCapacityStepCost)
        : crossoverGrowth(contractedFee(a), a.comparableBaseline, a.variableShareBaseline, a.growthPassThrough),
    variableShares: { baseline: a.variableShareBaseline, mlo: a.variableShareMlo },
    capacitySchedule: a.memberCapacityStep > 0 ? { stepPercent: a.memberCapacityStep, stepCostPercent: a.memberCapacityStepCost } : null,
    netCapabilityBenefit: rows.map((m) => {
      const avoidedSpend = m.capabilityDividend;
      const incrementalMloCost = m.fee - m.baseline;
      return {
        year: m.year,
        newContribution,
        realizedMarginGain: a.realizedMarginGain,
        avoidedSpend,
        incrementalMloCost,
        net: newContribution + a.realizedMarginGain + avoidedSpend - incrementalMloCost,
      };
    }),
  };
}

/** One Firm-MSO at constant volume: the contracted fee (flat unless escalated), cost by line, derived margin. */
export function maturity(a: InvestorV5Inputs): MaturityYearV5[] {
  const terms = toTermsFromInvestor(a);
  return Array.from({ length: 5 }, (_, i) => {
    const { fee, cost } = representativeYear(terms, i);
    const gross = fee.total - cost.total;
    return {
      year: i + 1,
      revenue: fee.total,
      cost: cost.total,
      costByClass: { personnel: cost.personnel, technology: cost.technology, other: cost.other, dedicated: cost.dedicated, assurance: cost.assurance },
      gross,
      margin: margin(fee.total, cost.total),
      contribution: gross - a.incrementalOverhead,
    };
  });
}

/** The contract year the steady-state views read (0-based): contract Year 5, after any transformation. */
export const STEADY_YEAR = 4;

/** One firm size's fee and delivery cost at full scope in contract Year 5: its steady state. */
export function steadySize(a: InvestorV5Inputs, size: FirmSize) {
  const { fee, cost } = representativeYear(toTermsFromInvestor(sizeInputs(a, size)), STEADY_YEAR);
  return { fee: fee.total, cost: cost.total };
}

/** The inputs whose firm mix weights the sizes as launched: under signings by size, each size's share of the signings. */
const mixed = (a: InvestorV5Inputs): InvestorV5Inputs => a.launchDriver === LAUNCH_DRIVER.tiers ? withTierPlan(asCurrent(a)) : asCurrent(a);

/**
 * The mix-weighted Firm-MSO at steady state (model review 2026-12-15): each
 * size's fee and delivery cost in contract Year 5, weighted by the firm mix.
 * The steady-state views read it in place of one Medium firm's year-one cost,
 * which fell inside the transformation.
 */
export function steadyFirm(input: InvestorV5Inputs) {
  const a = mixed(input);
  const w = weightsOf(a);
  let fee = 0;
  let cost = 0;
  for (const s of FIRM_SIZES) { if (!(w[s] > 0)) continue; const x = steadySize(a, s); fee += (x.fee * w[s]) / 100; cost += (x.cost * w[s]) / 100; }
  return { fee, cost };
}

/** Operating Firm-MSOs at the end of month 60 by firm size, as the network launches and sizes them. */
export function operatingBySize(input: InvestorV5Inputs): Record<FirmSize, number> {
  const a = resolveLaunches(asCurrent(input));
  const firms = a.launchDriver === LAUNCH_DRIVER.tiers ? signedFirms(a) : null;
  const schedule = firms ? firms.map((f) => f.goLiveMonth) : launchSchedule(a);
  const sizes = firms ? firms.map((f) => f.size) : assignSizes(schedule.length, weightsOf(a));
  const out: Record<FirmSize, number> = { small: 0, medium: 0, large: 0 };
  const bySize = Object.fromEntries(FIRM_SIZES.map((s) => [s, contractTermsOf(s === "medium" ? a : { ...a, ...a.firmSizes?.[s] })])) as Record<FirmSize, ContractTermsV5>;
  const stops = contractStops(a, schedule.map((m, i) => ({ launchMonth: m, contract: bySize[sizes[i]] })));
  schedule.forEach((m, i) => {
    const stop = stops[i].stopMonth;
    if (m <= HORIZON && (stop === null || stop >= HORIZON)) out[sizes[i]] += 1;
  });
  return out;
}

const SEGMENT: Record<FirmSize, string> = { small: "Small", medium: "Medium", large: "Large" };

/**
 * The portfolio at the end of Year 5 on steady-state economics (model review
 * 2026-12-15): the operating Firm-MSOs by size at month 60, each at its size's
 * fee and delivery cost in contract Year 5. A view of the network's run-rate,
 * not booked revenue. It reads the firm sizes; the older illustration inputs
 * (small, mid, large, smallFee, smallCost, largeFee, largeCost) are not read.
 */
export function portfolio(a: InvestorV5Inputs) {
  const counts = operatingBySize(a);
  const base = mixed(a);
  const rows = FIRM_SIZES.map((s) => {
    const { fee, cost } = steadySize(base, s);
    return { segment: SEGMENT[s], count: counts[s], fee, cost };
  }).map((r) => ({ ...r, revenue: r.count * r.fee, gross: r.count * (r.fee - r.cost), margin: margin(r.fee, r.cost) }));
  const count = rows.reduce((s, r) => s + r.count, 0);
  const revenue = rows.reduce((s, r) => s + r.revenue, 0);
  const gross = rows.reduce((s, r) => s + r.gross, 0);
  return { rows, count, revenue, gross, margin: margin(revenue, revenue - gross), penetration: targetShare(count, a.targetFirms) };
}

const targetShare = (n: number, d: number) => (d === 0 ? null : (n / d) * 100);

/** Lean operator: a fixed central budget spread across a network, on the mix-weighted firm at steady state. */
export function scale(a: InvestorV5Inputs, members = a.scaleMembers) {
  const firm = steadyFirm(a);
  const fee = firm.fee;
  const perMsoGross = fee - firm.cost;
  const revenue = members * fee;
  const gross = members * perMsoGross;
  return {
    members,
    revenue,
    gross,
    centralPerMso: members ? a.scaleBudget / members : null,
    centralShare: revenue ? (a.scaleBudget / revenue) * 100 : null,
    afterCentral: gross - a.scaleBudget,
    revenuePerCentralDollar: a.scaleBudget ? revenue / a.scaleBudget : null,
    breakEven: perMsoGross > 0 ? Math.ceil(a.scaleBudget / perMsoGross) : null,
  };
}

/**
 * The annual cost of the capacity steps n Firm-MSOs need: a step for each
 * `capacityIncrement` Firm-MSOs above `baseCapacity`, the first at
 * `capacityCost` and each later one `capacityStepDecline`% cheaper than the
 * one before (release 05.09; 0, the default, keeps every step at the same
 * cost, v4's rule).
 */
export function capacityStepsCost(a: Pick< InvestorV5Inputs, | "baseCapacity" | "capacityIncrement" | "capacityCost" | "capacityStepDecline" >, n: number) {
  const steps = Math.ceil(Math.max(0, n - a.baseCapacity) / a.capacityIncrement);
  const r = 1 - (a.capacityStepDecline ?? 0) / 100;
  const cost = r === 1 ? steps * a.capacityCost : (a.capacityCost * (1 - r ** steps)) / (1 - r);
  return { steps, cost };
}

/**
 * Release 05.12: the Firm-MSOs the central capacity supports in a month, with n live: the base capacity plus each capacity step's
 * increment, from month 25 with steps after Year 2 and from month 1 with steps from Year 1. Null without capacity steps, when central
 * cost follows the budget alone.
 */
export function centralSupported(a: InvestorV5Inputs, month: number, n: number): number | null {
  if (a.capacityMode !== 1 && a.capacityMode !== 2) return null;
  const steps = a.capacityMode === 1 && month <= 24 ? 0 : capacityStepsCost(a, n).steps;
  return a.baseCapacity + steps * a.capacityIncrement;
}

/**
 * Release 05.14: annual central SG&A that holds at `floor` until it is the central share of annualized revenue, then
 * follows that share, which falls by the decline each time revenue doubles beyond the crossover. Continuous at the crossover.
 */
export function centralShareCost(a: Pick<InvestorV5Inputs, "centralRevenueShare" | "centralShareDecline">, annualRevenue: number, floor: number): number {
  const share = a.centralRevenueShare / 100;
  if (share <= 0 || annualRevenue * share <= floor) return floor;
  const doublings = Math.log2((annualRevenue * share) / floor);
  return annualRevenue * share * (1 - a.centralShareDecline / 100) ** doublings;
}

/** Central capacity for n Firm-MSOs: a base budget plus the capacity steps above the base capacity. */
export function centralCapacity(a: InvestorV5Inputs, n: number, base = a.scaleBudget) { const { steps, cost } = capacityStepsCost(a, n); return { steps, cost: base + cost }; }

/** Stepped central capacity for n Firm-MSOs, on the mix-weighted firm at steady state. */
export function capacity(a: InvestorV5Inputs, n: number, base = a.scaleBudget) {
  const { steps, cost } = centralCapacity(a, n, base);
  const firm = steadyFirm(a);
  const revenue = n * firm.fee;
  const gross = n * (firm.fee - firm.cost);
  return {
    n,
    steps,
    cost,
    revenue,
    gross,
    contribution: gross - cost,
    share: revenue ? (cost / revenue) * 100 : null,
  };
}

/**
 * The expected acquisition funnel at the v5 contracted fee. Spend is an
 * allocation of central cost, not an added charge. `launchFeasibility`
 * (task 022) sets the planned launches in each year, after the launch delay,
 * against the members the funnel is expected to sign in a year (fractional);
 * a year with more launches than expected signings is a shortfall. It is a
 * check only and never changes the launches.
 */
export function acquisition(a: InvestorV5Inputs) {
  // Model review 2026-12-15 (F4): under signings by size the signings are the plan, so the funnel is what they need, not a fixed pipeline.
  if (a.launchDriver === LAUNCH_DRIVER.tiers) {
    const signings = signingsByYear(asCurrent(a));
    const signed = signings.reduce((t, x) => t + x, 0) / signings.length;
    const designed = a.signRate > 0 ? (signed * 100) / a.signRate : 0;
    return {
      designed,
      signed,
      cac: signed ? a.acquisitionSpend / signed : null,
      contractValue: signed * contractedFee(a),
      launchFeasibility: launchFeasibility(a),
    };
  }
  const designed = (a.qualified * a.designRate) / 100;
  const signed = (designed * a.signRate) / 100;
  return { designed, signed, cac: signed ? a.acquisitionSpend / signed : null, contractValue: signed * contractedFee(a), launchFeasibility: launchFeasibility(a, signed) };
}

export type LaunchFeasibilityYear = {
  year: number;
  /** Launches in the year after the delay; under signings by size, the firms signed in the year. */
  planned: number;
  expectedSigned: number;
  shortfall: boolean;
  /** Model review 2026-12-15: the business cases and qualified opportunities the year's launches or signings need at the funnel's rates (null at a rate of 0). */
  casesNeeded: number | null;
  qualifiedNeeded: number | null;
  /** The allocated acquisition spend per firm launched or signed in the year (null with none). */
  cacInYear: number | null;
};

/**
 * Planned launches by year (launch month after the delay; later than month 60
 * is outside the horizon) against expected signings, with the pipeline each
 * year needs. Under signings by size (model review 2026-12-15, F4 and F5) a
 * year's figure is the firms signed in it, there is no shortfall because the
 * signings are the plan, and the firms beyond the horizon are those whose
 * go-live, after onboarding, falls after month 60.
 */
export function launchFeasibility(a: InvestorV5Inputs, expectedSigned = expectedSignings(a)) {
  const tiers = a.launchDriver === LAUNCH_DRIVER.tiers;
  const current = tiers ? asCurrent(a) : a;
  const months = tiers ? [] : launchSchedule(a);
  const byYear = tiers ? signingsByYear(current) : Array.from(
        { length: 5 },
        (_, i) => months.filter((m) => m > 12 * i && m <= 12 * i + 12).length,
      );
  const years: LaunchFeasibilityYear[] = byYear.map((planned, i) => {
    const casesNeeded = a.signRate > 0 ? (planned * 100) / a.signRate : null;
    return {
      year: i + 1,
      planned,
      expectedSigned,
      shortfall: !tiers && planned > expectedSigned,
      casesNeeded,
      qualifiedNeeded: casesNeeded !== null && a.designRate > 0 ? (casesNeeded * 100) / a.designRate : null,
      cacInYear: planned > 0 ? a.acquisitionSpend / planned : null,
    };
  });
  const beyondHorizon = tiers ? signedFirms(current).filter((f) => f.goLiveMonth > HORIZON).length : months.filter((m) => m > HORIZON).length;
  return { years, beyondHorizon, anyShortfall: years.some((y) => y.shortfall) };
}

export const central = (a: InvestorV5Inputs) => v4Central(kept(a));
export const workflow = (a: InvestorV5Inputs) => v4Workflow(kept(a));
export const launchSchedule = (a: InvestorV5Inputs) => v4LaunchSchedule(kept(a));

/**
 * First month from which operating cash flow stays at or above zero through month 60; null if none. Engine 05.16: with
 * invoices covering `period` months, cash flow is judged over each billing period (a rolling sum of `period` months), so the
 * months between invoices do not read as losses; the month given ends the first such period. A period of 1 is month by month.
 */
export function firstSustainedPositive(flows: readonly number[], period = 1): number | null {
  const w = Math.max(1, Math.floor(period));
  let from: number | null = null;
  for (let i = flows.length - 1; i >= w - 1; i--) {
    let sum = 0;
    for (let j = i - w + 1; j <= i; j++) sum += flows[j];
    if (sum < 0) break;
    from = i + 1;
  }
  return from;
}

export const HORIZON_NOTE = "Through month 60 only";

/**
 * The 60-month network on the provider kernel. External revenue only; the
 * central budget is deducted once. Cash follows the funding mode: a fixed
 * seed in its month, or the auto-sized raise in month 1. Negative cash is a
 * shortfall and is never filled.
 */
export type NetworkOptions = {
  /**
   * Task 020: the firm profile a cohort runs on, as a patch of profile-owned
   * inputs over the scenario (fee and cost terms only). Without a hook, release
   * 05.04 derives one from the firm mix (assignSizes): Medium cohorts run on
   * the scenario's terms, Small and Large cohorts on their `firmSizes` patch.
   * With the default mix (all Medium) there is no hook and the result is
   * exactly the 05.03 result. A hook passed here replaces the mix.
   */
  cohortProfiles?: (cohort: number, launchMonth: number) => Partial<InvestorV5Inputs> | undefined;
  /**
   * Also return recognized revenue by firm size and plan year (`revenueBySize`),
   * summed over each size's cohorts (owner request 2026-12-14, the Builder's
   * revenue by firm size). Left out when a `cohortProfiles` hook replaces the mix.
   */
  bySize?: boolean;
  /** Release 05.10: also return each cohort's series and each size's standalone firm, for the investor metrics. */
  metrics?: boolean;
};

/** The fee and cost terms for one cohort's profile patch; only profile-owned keys may change. */
function cohortTerms(a: InvestorV5Inputs, patch: Partial<InvestorV5Inputs>, cohort: number): CommercialTerms {
  for (const k of Object.keys(patch)) {
    if (axisOf(k) !== "profile") throw new Error(`Cohort ${cohort}: ${k} is not a profile input`);
  }
  const x = deriveOne({ ...a, ...patch });
  validate(x);
  return toTermsFromInvestor(x);
}

/**
 * Task 022: attrition as a per-cohort exit month on the kernel's stop month,
 * the simplest form the kernel supports. Each cohort stays live for
 * `exitAfterMonths` months from its launch month, then exits; its fees and
 * delivery cost stop, and earned revenue already billed is still collected.
 * 0 (the default) means no exits, as in 05.02. An annual attrition rate
 * would need fractional cohorts, which the kernel does not run.
 */
export const stopMonthFor = (a: Pick<InvestorV5Inputs, "exitAfterMonths">, launchMonth: number): number | null =>
  a.exitAfterMonths > 0 ? launchMonth + a.exitAfterMonths - 1 : null;

/** One cohort's contract terms (release 05.11), from its size's inputs. */
export type ContractTermsV5 = { term: number; renewalRate: number; notice: number; fee: number };
export const contractTermsOf = (a: Pick<InvestorV5Inputs, "contractTerm" | "renewalRate" | "terminationNotice" | "terminationFee">): ContractTermsV5 => ({ term: a.contractTerm, renewalRate: a.renewalRate, notice: a.terminationNotice, fee: a.terminationFee });

export type ContractStop = { stopMonth: number | null; reason: "exit" | "nonRenewal" | null; termEnds: { month: number; renewed: boolean }[] };

/**
 * Release 05.11: each cohort's stop month under its contract term and renewal
 * rate, with the exit input as before. A firm with a fixed term reaches a term
 * end every `term` months from go-live; at each, it renews or exits. Firms on
 * the same term and rate are decided together, in month then launch order: a
 * firm does not renew when the cumulative non-renewals would otherwise fall
 * half a firm or more below the rate's share of the decisions so far. No
 * randomness; 100% renewal or no fixed term leaves every firm to the exit input.
 */
export function contractStops(a: Pick<InvestorV5Inputs, "exitAfterMonths">, cohorts: readonly { launchMonth: number; contract: ContractTermsV5 }[]): ContractStop[] {
  const out: ContractStop[] = cohorts.map((c) => {
    const stop = stopMonthFor(a, c.launchMonth);
    return { stopMonth: stop, reason: stop === null ? null : "exit", termEnds: [] };
  });
  const tally = new Map<string, { decisions: number; lapsed: number }>();
  for (let m = 1; m <= HORIZON; m++) {
    cohorts.forEach((c, i) => {
      const t = c.contract.term;
      if (t <= 0 || m < c.launchMonth || (m - c.launchMonth + 1) % t !== 0) return;
      const o = out[i];
      if (o.stopMonth !== null && o.stopMonth < m) return;
      if (o.reason === "nonRenewal") return;
      // A firm whose exit falls on the term end leaves anyway; it is not a renewal decision.
      if (o.stopMonth === m) return;
      const key = `${t}|${c.contract.renewalRate}`;
      const g = tally.get(key) ?? { decisions: 0, lapsed: 0 };
      g.decisions += 1;
      const lapses = ((100 - c.contract.renewalRate) / 100) * g.decisions - g.lapsed >= 0.5 - 1e-9;
      if (lapses) {
        g.lapsed += 1;
        o.stopMonth = m;
        o.reason = "nonRenewal";
      }
      o.termEnds.push({ month: m, renewed: !lapses });
      tally.set(key, g);
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Release 05.04: the firm mix
// ---------------------------------------------------------------------------

const weightsOf = (a: InvestorV5Inputs): Record<FirmSize, number> => ({ small: a.mixSmall, medium: a.mixMedium, large: a.mixLarge });

/** True when every cohort is Medium: the 05.03 case, every cohort on the base terms. */
export const isAllMedium = (a: InvestorV5Inputs): boolean => a.mixSmall === 0 && a.mixLarge === 0;

/** The inputs one firm size runs on: the base inputs for Medium, the base patched with that size's terms otherwise. */
export function sizeInputs(a: InvestorV5Inputs, size: FirmSize): InvestorV5Inputs {
  if (size === "medium") return deriveOne(a);
  const patch = a.firmSizes?.[size];
  return deriveOne(patch ? { ...a, ...patch } : a);
}

/** Tie order of the assignment: medium, small, large. */
const TIE_ORDER: readonly FirmSize[] = ["medium", "small", "large"];

/**
 * The size of each of `count` cohorts in launch order, deterministically: a
 * largest-remainder method over cumulative launches. Each cohort goes to the
 * size furthest below its share (weight times cumulative launches), so after
 * every cohort the cumulative count of each size is as close as possible to
 * its share; ties go to medium, then small, then large. Sizes with weight 0
 * never get a cohort. No randomness.
 */
export function assignSizes(count: number, weights: Record<FirmSize, number>): FirmSize[] {
  const counts: Record<FirmSize, number> = { small: 0, medium: 0, large: 0 };
  const out: FirmSize[] = [];
  for (let n = 1; n <= count; n++) {
    let best: FirmSize | null = null;
    let deficit = -Infinity;
    for (const s of TIE_ORDER) {
      if (!(weights[s] > 0)) continue;
      const d = (weights[s] * n) / 100 - counts[s];
      if (d > deficit + 1e-9) {
        best = s;
        deficit = d;
      }
    }
    if (best === null) throw new Error("The firm mix has no size with a weight above zero");
    counts[best] += 1;
    out.push(best);
  }
  return out;
}

/** The cohort hook the firm mix implies; none when every cohort is Medium (the 05.03 run, exactly). */
function mixProfiles(a: InvestorV5Inputs, cohorts: number): NetworkOptions["cohortProfiles"] {
  if (isAllMedium(a)) return undefined;
  const sizes = assignSizes(cohorts, weightsOf(a));
  return (cohort) => {
    const s = sizes[cohort - 1];
    return s === "medium" ? undefined : a.firmSizes?.[s];
  };
}

// ---------------------------------------------------------------------------
// Release 05.04: the launch driver
// ---------------------------------------------------------------------------

const DRIVERS: readonly LaunchDriver[] = ["plan", "funnel", "target", "tiers"];

// ---------------------------------------------------------------------------
// Release 05.05: signings by firm size, with onboarding and ramp by size
// ---------------------------------------------------------------------------

/** One signed firm: its size, when it signs, goes live and reaches full run-rate (months 1-based; later than 60 is outside the horizon). */
export type SignedFirmV5 = { firm: number; size: FirmSize; year: number; signMonth: number; goLiveMonth: number; ramp: number; fullRunRateMonth: number };

/**
 * Each of `n` signings in a year, spread over its quarters by the quarter
 * shares (largest remainder, ties to the earlier quarter), then evenly within
 * each quarter's three months. Returns the month in the year, 1 to 12.
 */
export function signingMonths(n: number, quarters: readonly number[]): number[] {
  const total = quarters.reduce((t, q) => t + q, 0);
  const exact = quarters.map((q) => (total > 0 ? (n * q) / total : n / 4));
  const counts = exact.map(Math.floor);
  let left = n - counts.reduce((t, c) => t + c, 0);
  const order = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((p, q) => q[0] - p[0] || p[1] - q[1]);
  for (const [, i] of order) {
    if (left <= 0) break;
    counts[i] += 1;
    left -= 1;
  }
  return counts.flatMap((c, q) => Array.from({ length: c }, (_, i) => 3 * q + Math.ceil(((i + 1) * 3) / c)));
}

/**
 * The firms the signings by size imply, in go-live order (ties: earlier
 * signing, then Small, Medium, Large). A firm signed in month M goes live in
 * month M + its size's onboarding + the launch delay; revenue starts at
 * go-live and ramps linearly to full run-rate over its size's ramp (or the
 * scenario's activation ramp when the size has none).
 */
export function signedFirms(input: InvestorV5Inputs): SignedFirmV5[] {
  const a = asCurrent(input);
  const quarters = QUARTER_KEYS.map((k) => a[k]);
  const out: Omit<SignedFirmV5, "firm">[] = [];
  for (const size of FIRM_SIZES) {
    const ramp = a[RAMP_KEYS[size]] > 0 ? a[RAMP_KEYS[size]] : a.activationRamp;
    SIGN_KEYS[size].forEach((k, y) => {
      for (const m of signingMonths(a[k], quarters)) {
        const signMonth = 12 * y + m;
        const goLiveMonth = signMonth + a[ONBOARD_KEYS[size]] + a.launchDelay;
        out.push({ size, year: y + 1, signMonth, goLiveMonth, ramp, fullRunRateMonth: goLiveMonth + ramp - 1 });
      }
    });
  }
  const rank: Record<FirmSize, number> = { small: 0, medium: 1, large: 2 };
  out.sort((p, q) => p.goLiveMonth - q.goLiveMonth || p.signMonth - q.signMonth || rank[p.size] - rank[q.size]);
  return out.map((f, i) => ({ firm: i + 1, ...f }));
}

/** Signings by year, all sizes. */
const signingsByYear = (a: InvestorV5Inputs): number[] => [0, 1, 2, 3, 4].map((y) => FIRM_SIZES.reduce((t, s) => t + a[SIGN_KEYS[s][y]], 0));

/**
 * The inputs as the rest of the engine reads them under driver "tiers": the
 * launch plan holds the signings by year (so the funnel check compares
 * signings with expected signings) and the firm mix holds each size's share
 * of all signings (so the single-firm and member views weight the sizes as
 * signed). The network itself runs on signedFirms. The driver stays "tiers".
 */
function withTierPlan(a: InvestorV5Inputs): InvestorV5Inputs {
  const l = signingsByYear(a);
  const n = l.reduce((t, x) => t + x, 0);
  const count = (s: FirmSize) => SIGN_KEYS[s].reduce((t, k) => t + a[k], 0);
  const mix = n > 0 ? { mixSmall: (100 * count("small")) / n, mixLarge: (100 * count("large")) / n } : { mixSmall: 0, mixLarge: 0 };
  return { ...a, launches1: l[0], launches2: l[1], launches3: l[2], launches4: l[3], launches5: l[4], ...mix, mixMedium: 100 - mix.mixSmall - mix.mixLarge };
}
const launchesOf = (a: InvestorV5Inputs): number[] => LAUNCH_KEYS.map((k) => a[k]);

/** The inputs with these launches by plan year, driven by the plan (so they are never re-derived). */
function withLaunches(a: InvestorV5Inputs, l: readonly number[]): InvestorV5Inputs {
  return { ...a, launches1: l[0], launches2: l[1], launches3: l[2], launches4: l[3], launches5: l[4], launchDriver: 0 };
}

/** The members the funnel is expected to sign in a year (fractional): the figure launchFeasibility checks against. */
export const expectedSignings = (a: Pick<InvestorV5Inputs, "qualified" | "designRate" | "signRate">) => (((a.qualified * a.designRate) / 100) * a.signRate) / 100;

/**
 * The plan scaled to `total` Firm-MSOs, keeping its year-by-year shape: each
 * year gets its share of the total rounded down, and the firms left over go to
 * the years with the largest remainders (ties to the earlier year).
 */
export function scalePlan(plan: readonly number[], total: number): number[] {
  const sum = plan.reduce((s, x) => s + x, 0);
  if (sum <= 0) return plan.map(() => 0);
  const exact = plan.map((p) => (p * total) / sum);
  const out = exact.map((x) => Math.floor(x));
  let left = total - out.reduce((s, x) => s + x, 0);
  const order = exact.map((x, i) => ({ i, r: x - out[i] })).sort((x, y) => y.r - x.r || x.i - y.i);
  for (const { i } of order) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}

export type RevenueTargetSolution =
  | { reachable: true; launches: number[]; total: number; factor: number; revenue5: number }
  | { reachable: false; cap: number; capRevenue5: number };

/** The most Firm-MSOs the solver tries: ten times the plan, and never more than 1,000. */
export const targetCap = (planTotal: number) => Math.min(1000, 10 * planTotal);

/**
 * The smallest scaling of the launch plan whose Year 5 recognized revenue is
 * at or above `target`. The plan keeps its shape (scalePlan); the search runs
 * over the total number of Firm-MSOs, from zero to the cap: a bisection, since
 * revenue grows with launches, then an integer check that one firm fewer falls
 * below the target. Deterministic and bounded; out of reach beyond the cap.
 */
export function solveRevenueTarget(input: InvestorV5Inputs, target: number): RevenueTargetSolution {
  const a: InvestorV5Inputs = { ...asCurrent(input), launchDriver: 0 };
  const plan = launchesOf(a);
  const planTotal = plan.reduce((s, x) => s + x, 0);
  const cap = targetCap(planTotal);
  if (cap <= 0) return { reachable: false, cap: 0, capRevenue5: 0 };
  const memo = new Map<number, number>();
  const revenue = (n: number) => {
    let v = memo.get(n);
    if (v === undefined) {
      v = n === 0 ? 0 : network(withLaunches(a, scalePlan(plan, n))).annual[4].revenue;
      memo.set(n, v);
    }
    return v;
  };
  const capRevenue5 = revenue(cap);
  if (capRevenue5 < target) return { reachable: false, cap, capRevenue5 };
  let lo = 0;
  let hi = cap;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (revenue(mid) >= target) hi = mid;
    else lo = mid;
  }
  let n = hi;
  while (n > 1 && revenue(n - 1) >= target) n -= 1;
  return { reachable: true, launches: scalePlan(plan, n), total: n, factor: n / planTotal, revenue5: revenue(n) };
}

/** The launches and where they come from, with the solution when the revenue target drives them. */
function resolveLaunchPlan(a: InvestorV5Inputs): { plan: LaunchPlanV5; solved: RevenueTargetSolution | null } {
  const driver = DRIVERS[a.launchDriver];
  if (driver === "tiers") {
    const l = signingsByYear(a);
    return { plan: { driver, plan: l, launches: l, factor: null }, solved: null };
  }
  const plan = launchesOf(a);
  if (driver === "funnel") {
    // The whole number of expected signings (a small tolerance keeps 2.9999999 from rounding down to 2).
    const n = Math.floor(expectedSignings(a) + 1e-9);
    return { plan: { driver, plan, launches: plan.map(() => n), factor: null }, solved: null };
  }
  if (driver === "target") {
    if (!(a.revenueTarget5 > 0)) throw new Error("The revenue target sets the launches, but no Year 5 revenue target is entered");
    if (plan.every((x) => x === 0)) throw new Error("The revenue target scales the launch plan, so the plan needs at least one launch to give its shape by year");
    const solved = solveRevenueTarget(a, a.revenueTarget5);
    if (!solved.reachable) {
      throw new Error(`The Year 5 revenue target is out of reach: ${solved.cap} Firm-MSOs (ten times the launch plan, at most 1,000) still fall short of it`);
    }
    return { plan: { driver, plan, launches: solved.launches, factor: solved.factor }, solved };
  }
  return { plan: { driver: "plan", plan, launches: plan, factor: null }, solved: null };
}

/** The launches the network runs and where they come from (release 05.04). */
export const launchPlan = (input: InvestorV5Inputs): LaunchPlanV5 => resolveLaunchPlan(asCurrent(input)).plan;

/** The inputs with the driver's launches in place; the same object when the plan drives them. */
function resolveLaunches(a: InvestorV5Inputs): InvestorV5Inputs {
  if (a.launchDriver === LAUNCH_DRIVER.tiers) return withTierPlan(a);
  return a.launchDriver === 0 ? a : withLaunches(a, resolveLaunchPlan(a).plan.launches);
}

// ---------------------------------------------------------------------------
// Release 05.19: the onboarding limit
// ---------------------------------------------------------------------------

/**
 * Go-live months with at most `limit` members starting in each model year.
 * Members are taken in go-live order (ties: the earlier cohort); one over its
 * year's limit goes live in the first month of the next year, ahead of that
 * year's own members, and so on until a year has room. Past month 60 it stays
 * outside the horizon. The order of the months is kept, so cohort numbers
 * still follow go-live. A limit of 0 (or below) changes nothing.
 */
export function limitOnboardings(goLive: readonly number[], limit: number): number[] {
  if (!(limit > 0)) return [...goLive];
  const order = goLive.map((m, i) => [m, i] as const).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const used = new Array<number>(Math.ceil(HORIZON / 12)).fill(0);
  const out = new Array<number>(goLive.length);
  for (const [m, i] of order) {
    let month = m;
    while (month >= 1 && month <= HORIZON) {
      const y = Math.floor((month - 1) / 12);
      if (used[y] < limit) {
        used[y] += 1;
        break;
      }
      month = 12 * (y + 1) + 1;
    }
    out[i] = month;
  }
  return out;
}

/** What the onboarding limit did: members due and started by model year, still waiting at each year end, and pushed past month 60. */
export function onboardingSummary(planned: readonly number[], started: readonly number[], limit: number): OnboardingLimitV5 {
  const byYear = (months: readonly number[]) => [0, 1, 2, 3, 4].map((y) => months.filter((m) => m > 12 * y && m <= 12 * y + 12).length);
  const plannedByYear = byYear(planned);
  const startedByYear = byYear(started);
  let p = 0;
  let s = 0;
  const carriedByYear = plannedByYear.map((x, y) => ((p += x), (s += startedByYear[y]), p - s));
  const beyondHorizon = planned.filter((m, i) => m <= HORIZON && started[i] > HORIZON).length;
  return { limit, plannedByYear, startedByYear, carriedByYear, beyondHorizon, binding: started.some((m, i) => m !== planned[i]) };
}

export function network(input: InvestorV5Inputs, options: NetworkOptions = {}) {
  const base = asCurrent(input);
  validate(base);
  validateTransformationLead(base);
  const a = resolveLaunches(base);
  if (a !== base) validate(a);
  const terms = toTermsFromInvestor(a);
  const funding = fundingFromInvestor(a);
  const fee = feeProvider(terms);
  const cost = costProvider(terms);
  const termsBy = new Map<number, CommercialTerms>();
  // Release 05.05: under driver "tiers" each signed firm is a cohort on its size's terms, live from its go-live month on its size's ramp.
  const firms = a.launchDriver === LAUNCH_DRIVER.tiers ? signedFirms(a) : null;
  const planned = firms ? firms.map((f) => f.goLiveMonth) : launchSchedule(a);
  // Release 05.19: at most onboardingLimit members go live in a model year; the rest go live at the start of the next.
  const schedule = a.onboardingLimit > 0 ? limitOnboardings(planned, a.onboardingLimit) : planned;
  const profiles: NetworkOptions["cohortProfiles"] =
    options.cohortProfiles ?? (firms ? (cohort) => (firms[cohort - 1].size === "medium" ? undefined : a.firmSizes?.[firms[cohort - 1].size as "small" | "large"]) : mixProfiles(a, schedule.length));
  // One set of terms per distinct patch: the firm mix hands each size's patch to many cohorts.
  const termsOfPatch = new Map<object, CommercialTerms>();
  // Release 05.11: each cohort's contract term, renewal rate and termination terms, from its size's inputs.
  const contracts: ContractTermsV5[] = [];
  const list: ProviderCohort[] = schedule.map((launchMonth, i) => {
    const cohort = i + 1;
    const patch = profiles?.(cohort, launchMonth);
    contracts.push(contractTermsOf(patch ? { ...a, ...patch } : a));
    let own: CommercialTerms | null = null;
    if (patch && Object.keys(patch).length) {
      own = termsOfPatch.get(patch) ?? cohortTerms(a, patch, cohort);
      termsOfPatch.set(patch, own);
    }
    if (own) termsBy.set(cohort, own);
    return {
      cohort,
      launchMonth,
      stopMonth: stopMonthFor(a, launchMonth),
      activationRamp: firms ? firms[i].ramp : a.activationRamp,
      collectionLag: a.collectionLag,
      fee: own ? feeProvider(own) : fee,
      cost: own ? costProvider(own) : cost,
    };
  });
  // Release 05.11: firms that do not renew at a term end stop there; with no fixed term or full renewal, the exit input alone.
  const stops = contractStops(a, list.map((c, i) => ({ launchMonth: c.launchMonth, contract: contracts[i] })));
  list.forEach((c, i) => (c.stopMonth = stops[i].stopMonth));
  const months = providerKernel(list, { detail: true });
  // Release 05.06: each launch also costs a share of its firm's comparable spend today, by size.
  // Model review 2026-12-15 (F8): under signings by size the launch cost (flat and share) is spent evenly over the onboarding
  // months, from the signing month to the month before go-live; otherwise, and with no onboarding, in the launch month.
  const sizeOfCohort = firms ? firms.map((f) => f.size) : assignSizes(schedule.length, weightsOf(a));
  const launchCostByMonth = new Array<number>(months.length + 1).fill(0);
  const launchTotal = (size: FirmSize) => {
    const share = a[LAUNCH_SHARE_KEYS[size]];
    return a.launchExpense + (share > 0 ? (share / 100) * sizeInputs(a, size).comparableBaseline : 0);
  };
  const spreadLaunch = (into: number[], total: number, signMonth: number, goLive: number, offset: number) => {
    if (total === 0) return;
    const from = signMonth < goLive ? signMonth : goLive;
    const spread = goLive - from || 1;
    for (let t = from; t < from + spread; t++)
      if (t >= 1 && t <= months.length) into[t - offset] += total / spread;
  };
  schedule.forEach((m, i) => spreadLaunch(launchCostByMonth, launchTotal(sizeOfCohort[i]), firms ? firms[i].signMonth : m, m, 0));
  // Engine 05.16: a firm still under contract after month 60 keeps its advance invoices going past the horizon.
  const continues = (stop: number | null) => stop === null || stop > HORIZON;
  const billed = billingSchedule(months, (cohort) => ({ components: (termsBy.get(cohort) ?? terms).components, collectionLag: a.collectionLag, continues: continues(list[cohort - 1].stopMonth) }));
  const bill = billed.months;
  const billByCohort = billed.byCohort;
  const bud = central(a);

  // Release 05.19: capital expenditure, spent evenly over each model year's months and depreciated straight line from the
  // month spent; income tax per model year on positive EBIT after losses carried forward; payables days on operating cost;
  // bad debt on billed revenue. Each is 0 at its default, and every expression below then reduces to the 05.18 arithmetic.
  const capexByMonth = months.map((k) => a[CAPEX_KEYS[Math.floor((k.month - 1) / 12)]] / 12);
  const life = a.depreciationLife * 12;
  const depreciationByMonth = capexByMonth.map((_, i) => {
    let d = 0;
    if (life > 0) for (let j = Math.max(0, i - life + 1); j <= i; j++) d += capexByMonth[j] / life;
    return d;
  });
  const bad = a.badDebtRate / 100;
  const lag = a.payablesDays / (365 / 12);
  const lagWhole = Math.floor(lag);
  const lagPart = lag - lagWhole;

  const pnl = months.map((k, i) => {
    const b = bill[i];
    const year = Math.floor((k.month - 1) / 12);
    const centralCost = (a.capacityMode === 1 && k.month > 24 ? Math.max(
            bud[1].total,
            centralCapacity(a, k.live, bud[1].total).cost,
          ) : a.capacityMode === 2 ? // Release 05.09: the core budget of the year plus capacity steps from month 1, each step cheaper than the last.
            bud[year].total + capacityStepsCost(a, k.live).cost : a.capacityMode === 3 ? // Release 05.14: the Year 1 budget, then a share of revenue.
            centralShareCost(a, k.revenue * 12, bud[0].total) : bud[year].total) / 12;
    const launchExpense = launchCostByMonth[k.month];
    const gross = k.revenue - k.delivery;
    const badDebt = bad > 0 ? b.billed * bad : 0;
    const ebitda = bad > 0 ? gross - centralCost - launchExpense - badDebt : gross - centralCost - launchExpense;
    const depreciation = depreciationByMonth[i];
    const ebit = depreciation > 0 ? ebitda - depreciation : ebitda;
    return { k, b, centralCost, launchExpense, gross, badDebt, ebitda, depreciation, ebit };
  });

  // Income tax by model year: the year's EBIT less the losses carried into it, never below zero; a loss adds to the carryforward.
  const taxByYear: number[] = [];
  const lossCarryforward: number[] = [];
  let losses = 0;
  for (let y = 0; y < 5; y++) {
    const ebt = pnl.slice(y * 12, y * 12 + 12).reduce((t, p) => t + p.ebit, 0);
    let taxable = 0;
    if (ebt < 0) losses += -ebt;
    else {
      const used = Math.min(losses, ebt);
      losses -= used;
      taxable = ebt - used;
    }
    taxByYear.push(a.taxRate > 0 ? (taxable * a.taxRate) / 100 : 0);
    lossCarryforward.push(losses);
  }

  const costsAt = (i: number) => (i >= 0 ? pnl[i].k.delivery + pnl[i].centralCost + pnl[i].launchExpense : 0);
  let otherWC = 0;
  let cumulative = 0;
  let incurred = 0;
  let paidToDate = 0;
  const operating: Omit<NetworkMonthV5, "financing" | "cash">[] = pnl.map(
    ({ k, b, centralCost, launchExpense, gross, badDebt, ebitda, depreciation, ebit }, i) => {
      const wc = k.launches * a.otherWorkingCapital;
      otherWC += wc;
      const collected = bad > 0 ? b.collected * (1 - bad) : b.collected;
      const costsPaid = lag > 0 ? (1 - lagPart) * costsAt(i - lagWhole) + lagPart * costsAt(i - lagWhole - 1) : costsAt(i);
      incurred += costsAt(i);
      paidToDate += costsPaid;
      const operatingCashFlow = lag > 0 ? collected - costsPaid - wc : collected - k.delivery - centralCost - launchExpense - wc;
      const tax = k.month % 12 === 0 ? taxByYear[k.month / 12 - 1] : 0;
      const capex = capexByMonth[i];
      const freeCashFlow = capex > 0 || tax > 0 ? operatingCashFlow - capex - tax : operatingCashFlow;
      cumulative += freeCashFlow;
      const { byComponent: _omit, ...fees } = k.fees as FeeMonth;
      void _omit;
      return {
        month: k.month,
        launches: k.launches,
        live: k.live,
        fullScope: k.fullScope,
        fees,
        revenue: k.revenue,
        costs: k.costs as CostMonth,
        delivery: k.delivery,
        gross,
        central: centralCost,
        launchExpense,
        ebitda,
        ebita: ebit,
        billed: b.billed,
        collected,
        receivables: b.receivables,
        contractAssets: b.contractAssets,
        contractLiabilities: b.contractLiabilities,
        otherWC,
        operatingCashFlow,
        freeCashFlow,
        cumulative,
        exitFees: k.exitFees,
        contractedFees: k.contractedFees,
        badDebt,
        depreciation,
        ebit,
        tax,
        netIncome: tax > 0 ? ebit - tax : ebit,
        capex,
        taxPaid: tax,
        costsPaid,
        payables: incurred - paidToDate,
      };
    },
  );

  const peakOver = (n: number) => Math.max(0, ...operating.slice(0, n).map((r) => -r.cumulative));
  const peak24 = peakOver(24);
  const peak60 = peakOver(HORIZON);
  // 05.20 (owner, 2026-12-16): the requirement holds the minimum cash balance too. The reserve is a share of the peak
  // need; the minimum balance is added on top, so cash at the trough sits at the floor plus the reserve. 05.22 (owner):
  // the Plan Case sets the reserve to 0, so its requirement is the operating need plus the minimum cash balance.
  const floor = Math.max(0, funding.minimumLiquidity);
  const autoRaise24 = Math.max(0, peak24 + (peak24 * a.reserve) / 100 + floor - a.openingCash);
  const autoRaise60 = Math.max(0, peak60 * (1 + a.reserve / 100) + floor - a.openingCash);

  const rows: NetworkMonthV5[] = operating.map((r) => {
    const financing =
      funding.mode === "fixedSeed" ? (r.month === funding.seedMonth ? funding.seedAmount : 0) : r.month === 1 ? autoRaise24 : 0;
    return { ...r, financing, cash: 0 };
  });
  let raised = 0;
  for (const r of rows) {
    raised += r.financing;
    r.cash = a.openingCash + raised + r.cumulative;
  }

  const trough = rows.reduce((x, y) => (y.cash < x.cash ? y : x));
  const breach = rows.find((r) => r.cash < 0);
  const summary: FundingSummary = {
    mode: funding.mode,
    seedAmount: funding.seedAmount,
    seedMonth: funding.seedMonth,
    autoRaise24,
    autoRaise60,
    peak24,
    peak60,
    troughMonth: trough.month,
    troughCash: trough.cash,
    firstBreachMonth: breach ? breach.month : null,
    gapToZero: Math.max(0, -trough.cash),
    gapToMinimum: Math.max(0, funding.minimumLiquidity - trough.cash),
    minimumBreaches: rows.filter((r) => r.cash < funding.minimumLiquidity).length,
    firstSustainedPositiveMonth: firstSustainedPositive(rows.map((r) => r.operatingCashFlow), billingTerm(a.baseBilling) === "advance" ? a.advanceMonths : 1),
    cash24: rows[23].cash,
    horizonNote: HORIZON_NOTE,
    // Executive summary (2026-12-13): the capital assessment's inputs and totals, additive outputs.
    capitalSelected: funding.mode === "fixedSeed" ? funding.seedAmount : autoRaise24,
    openingCash: a.openingCash,
    minimumLiquidity: funding.minimumLiquidity,
    reservePercent: a.reserve,
    fundingToSustainability: Math.max(0, peak60 - a.openingCash),
    // 05.22 (owner): the components of capitalization. Required operating capital is the peak cumulative operating funding
    // need before reserves; the liquidity reserve is the minimum cash balance; the contingency reserve is the percentage on
    // the need (0 in the Plan Case); strategic headroom is the external capital raised above the minimum capitalization,
    // available for contingencies or approved growth and otherwise unallocated.
    requiredOperatingCapital: Math.max(0, peak60 - a.openingCash),
    liquidityReserve: floor,
    contingencyReserve: (peak60 * a.reserve) / 100,
    // Opening cash beyond the operating need, applied against the reserves, so that required operating capital plus the
    // reserves less this credit always equals the minimum capitalization. 0 whenever opening cash is within the need.
    openingCashCredit: Math.max(0, Math.max(0, peak60 - a.openingCash) + (peak60 * a.reserve) / 100 + floor - autoRaise60),
    minimumCapitalization: autoRaise60,
    externalCapitalRaised: raised,
    strategicHeadroom: Math.max(0, raised - autoRaise60),
  };

  const annual = Array.from({ length: 5 }, (_, i) => {
    const ms = rows.slice(i * 12, i * 12 + 12);
    const last = ms[11];
    const sum = (f: (r: NetworkMonthV5) => number) => ms.reduce((s, r) => s + f(r), 0);
    const revenue = sum((r) => r.revenue);
    const delivery = sum((r) => r.delivery);
    const launched = sum((r) => r.launches);
    const liveBefore = i === 0 ? 0 : rows[i * 12 - 1].live;
    return {
      year: i + 1,
      launches: launched,
      live: last.live,
      // Fully activated at year end, and exits in the year (launched less the change in operating).
      fullScope: last.fullScope,
      exits: Math.max(0, launched - (last.live - liveBefore)),
      revenue,
      fees: {
        base: sum((r) => r.fees.base),
        options: sum((r) => r.fees.options),
        overage: sum((r) => r.fees.overage),
        dedicated: sum((r) => r.fees.dedicated),
        reimbursables: sum((r) => r.fees.reimbursables),
        credits: sum((r) => r.fees.credits),
      },
      delivery,
      costs: {
        personnel: sum((r) => r.costs.personnel),
        technology: sum((r) => r.costs.technology),
        other: sum((r) => r.costs.other),
        dedicated: sum((r) => r.costs.dedicated),
        assurance: sum((r) => r.costs.assurance),
        // Release 05.23: the pooled delivery center's cost, carried only when the plan pools.
        ...(rows.some((r) => r.costs.pooled !== undefined) ? { pooled: sum((r) => r.costs.pooled ?? 0) } : {}),
      },
      gross: revenue - delivery,
      margin: margin(revenue, delivery),
      central: sum((r) => r.central),
      launchExpense: sum((r) => r.launchExpense),
      ebitda: sum((r) => r.ebitda),
      ebita: sum((r) => r.ebita),
      billed: sum((r) => r.billed),
      collected: sum((r) => r.collected),
      operatingCashFlow: sum((r) => r.operatingCashFlow),
      freeCashFlow: sum((r) => r.freeCashFlow),
      financing: sum((r) => r.financing),
      cashEnd: last.cash,
      receivables: last.receivables,
      contractAssets: last.contractAssets,
      contractLiabilities: last.contractLiabilities,
      otherWC: last.otherWC,
      exitFees: last.exitFees,
      contractedFees: last.contractedFees,
      // Release 05.19: below EBITDA, capex, tax and payables. Bad debt is inside EBITDA; payables and the loss carryforward are year-end balances.
      badDebt: sum((r) => r.badDebt),
      depreciation: sum((r) => r.depreciation),
      ebit: sum((r) => r.ebit),
      tax: sum((r) => r.tax),
      netIncome: sum((r) => r.netIncome),
      capex: sum((r) => r.capex),
      taxPaid: sum((r) => r.taxPaid),
      costsPaid: sum((r) => r.costsPaid),
      payables: last.payables,
      lossCarryforward: lossCarryforward[i],
    };
  }).map((y, i, all) => {
    // Release 05.19: margins and the Rule of 40, in percent; null where revenue (or the prior year's) is not above zero.
    const ebitdaMargin = pct(y.ebitda, y.revenue);
    const fcfMargin = pct(y.freeCashFlow, y.revenue);
    const prior = i > 0 ? all[i - 1].revenue : 0;
    const revenueGrowth = i > 0 && prior > 0 ? ((y.revenue - prior) / prior) * 100 : null;
    return {
      ...y,
      ebitdaMargin,
      fcfMargin,
      revenueGrowth,
      ruleOf40: revenueGrowth !== null && ebitdaMargin !== null ? revenueGrowth + ebitdaMargin : null,
      ruleOf40Fcf: revenueGrowth !== null && fcfMargin !== null ? revenueGrowth + fcfMargin : null,
    };
  });

  const entered = {
    capex: CAPEX_KEYS.some((k) => a[k] > 0),
    tax: a.taxRate > 0,
    payables: a.payablesDays > 0,
    badDebt: a.badDebtRate > 0,
    onboardingLimit: a.onboardingLimit > 0,
  };
  const financials: FinancialTermsV5 = {
    capexByYear: CAPEX_KEYS.map((k) => a[k]),
    depreciationLife: a.depreciationLife,
    taxRate: a.taxRate,
    payablesDays: a.payablesDays,
    badDebtRate: a.badDebtRate,
    entered,
    onboarding: onboardingSummary(planned, schedule, a.onboardingLimit),
    lossCarryforward,
  };

  // Recognized revenue by firm size and plan year, from each cohort's own fees (asked for by calculate).
  let revenueBySize: Record<FirmSize, number[]> | undefined;
  if (options.bySize && !options.cohortProfiles) {
    const sizeOf = firms ? firms.map((f) => f.size) : assignSizes(schedule.length, weightsOf(a));
    revenueBySize = { small: [0, 0, 0, 0, 0], medium: [0, 0, 0, 0, 0], large: [0, 0, 0, 0, 0] };
    for (const k of months) {
      const y = Math.floor((k.month - 1) / 12);
      for (const d of k.detail ?? []) revenueBySize[sizeOf[d.cohort - 1]][y] += d.fees.total;
    }
  }

  // Release 05.10: the series behind the investor metrics, from the same providers, months and billing as the network.
  let metricsBasis: { cohorts: MemberSeries[]; standalone: Partial<Record<FirmSize, MemberSeries>> } | undefined;
  if (options.metrics && !options.cohortProfiles) {
    // Release 05.12: each size's staffing basis. With the levers on, delivery personnel cost is the existing operations' cost times the
    // firm's personnel share today; under the planned cost lines it is the personnel line. Its baseline is the firm's own personnel cost.
    const staffBySize = new Map<FirmSize, { share: number | null; fteCost: number; team: number; baseline: number; salesCycle: number; escalation: number | null }>();
    const staffOf = (size: FirmSize) => {
      let x = staffBySize.get(size);
      if (!x) {
        const si = sizeInputs(a, size);
        const share = si.leverMode === 1 ? (si.comparableBaseline > 0 ? Math.min(1, si.costPersonnel / si.comparableBaseline) : 0) : null;
        // Release 05.23: with the member's growth on, the escalation separates price from scope in the retention bridge.
        const grows = si.leverMode === 1 && (si.memberGrowth > 0 || si.capabilityGrowth > 0 || si.capabilityCap > 0);
        x = { share, fteCost: si.deliveryFteCost, team: si.onboardingTeam, baseline: si.costPersonnel, salesCycle: si.salesCycle, escalation: grows ? si.feeEscalation : null };
        staffBySize.set(size, x);
      }
      return x;
    };
    const seriesOf = (runs: KernelMonth[], billing: ReturnType<typeof billingSchedule>, c: ProviderCohort, size: FirmSize, signMonth: number, contract: ContractTermsV5, stop: ContractStop): MemberSeries => {
      const z = () => new Array<number>(HORIZON).fill(0);
      const s: MemberSeries = { cohort: c.cohort, size, signMonth, goLiveMonth: c.launchMonth, launchCost: z(), workingCapital: z(), revenue: z(), delivery: z(), collected: z(), crr: z(), arr: z(), contractYear: new Array<number>(HORIZON).fill(-1) };
      spreadLaunch(s.launchCost, launchTotal(size), signMonth, c.launchMonth, 1);
      if (c.launchMonth <= HORIZON) s.workingCapital[c.launchMonth - 1] = a.otherWorkingCapital;
      // Full contracted scope, every component started, at the contract year of the month (0 before go-live).
      const full = (month: number, contractYear: number) => c.fee({ month, launchMonth: c.launchMonth, monthsLive: Number.MAX_SAFE_INTEGER, contractYear, activation: 1 }).contractedAnnual;
      const staff = staffOf(size);
      const personnel = z();
      const activation = z();
      // Release 05.23: the personnel cost of the member's work in the pooled delivery center, at the same personnel share.
      let pooled: number[] | undefined;
      runs.forEach((k, i) => {
        const d = k.detail?.find((x) => x.cohort === c.cohort);
        const month = i + 1;
        if (d) {
          personnel[i] = staff.share === null ? d.costs.personnel : d.costs.other * staff.share;
          if (d.costs.pooled !== undefined) (pooled ??= z())[i] = d.costs.pooled * (staff.share ?? 1);
          activation[i] = d.ctx.activation;
          s.revenue[i] = d.fees.total;
          s.delivery[i] = d.costs.total;
          s.contractYear[i] = d.ctx.contractYear;
          s.arr[i] = d.fees.contractedAnnual * d.ctx.activation;
          s.crr[i] = full(month, d.ctx.contractYear);
        } else if (month >= signMonth && month < c.launchMonth) s.crr[i] = full(month, 0);
      });
      const b = billing.byCohort.get(c.cohort);
      // Release 05.19: the bad debt share of each collection is lost, as in the network.
      if (b) b.forEach((x, i) => (s.collected[i] = bad > 0 ? x.collected * (1 - bad) : x.collected));
      // Release 05.11: the contract's value and what remains of it. The monthly fee of contract month k (0 at go-live), at full scope.
      const t = contract.term;
      const fees = Array.from({ length: HORIZON + t + 1 }, (_, k) => full(c.launchMonth + k, Math.floor(k / 12)) / 12);
      const after = (k: number, end: number) => { let x = 0; for (let j = k + 1; j <= end; j++) x += fees[j]; return x; };
      const tcv = t > 0 ? after(-1, t - 1) : 0;
      const remaining = z();
      const remainingMonths = z();
      const secured = z();
      const protectedMonths = contract.notice + contract.fee;
      for (let i = 0; i < HORIZON; i++) {
        if (!(s.crr[i] > 0)) continue;
        const month = i + 1;
        const monthly = s.crr[i] / 12;
        if (t > 0) {
          if (month < c.launchMonth) {
            remaining[i] = tcv;
            remainingMonths[i] = t;
          } else {
            const k = month - c.launchMonth;
            const end = (Math.floor(k / t) + 1) * t - 1;
            remaining[i] = after(k, end);
            remainingMonths[i] = end - k;
          }
          secured[i] = Math.min(remaining[i], protectedMonths * monthly);
        } else secured[i] = protectedMonths * monthly;
      }
      s.staffing = { personnel, activation, fteCost: staff.fteCost, onboardingTeam: staff.team, baselinePersonnel: staff.baseline, ...(pooled ? { pooled } : {}) };
      s.salesCycle = staff.salesCycle;
      if (staff.escalation !== null) s.escalation = staff.escalation;
      s.durability = { term: t, notice: contract.notice, terminationFee: contract.fee, stopMonth: stop.stopMonth, stopReason: stop.reason, termEnds: stop.termEnds, tcv, remaining, remainingMonths, secured };
      return s;
    };
    const billingFor = (cohort: number) => ({ components: (termsBy.get(cohort) ?? terms).components, collectionLag: a.collectionLag });
    const cohorts = list.map((c, i) => seriesOf(months, { months: bill, byCohort: billByCohort }, c, sizeOfCohort[i], firms ? firms[i].signMonth : c.launchMonth, contracts[i], stops[i]));
    const standalone: Partial<Record<FirmSize, MemberSeries>> = {};
    for (const size of FIRM_SIZES) {
      const i = sizeOfCohort.indexOf(size);
      if (i < 0) continue;
      const onboard = firms ? a[ONBOARD_KEYS[size]] + a.launchDelay : 0;
      // The standalone firm renews at every term end: it shows one firm's economics, not the renewal rate.
      const stop = stopMonthFor(a, 1 + onboard);
      const c: ProviderCohort = { ...list[i], launchMonth: 1 + onboard, stopMonth: stop };
      const runs = providerKernel([c], { detail: true });
      standalone[size] = seriesOf(runs, billingSchedule(runs, (cohort) => ({ ...billingFor(cohort), continues: continues(stop) })), c, size, 1, contracts[i], { stopMonth: stop, reason: stop === null ? null : "exit", termEnds: [] });
    }
    metricsBasis = { cohorts, standalone };
  }

  return {
    rows,
    annual,
    funding: summary,
    central24: annual[0].central + annual[1].central,
    launch24: annual[0].launchExpense + annual[1].launchExpense,
    // Release 05.19: the capex, tax, payables, bad debt and onboarding limit terms, and what the limit did.
    financials,
    ...(revenueBySize ? { revenueBySize } : {}),
    ...(metricsBasis ? { metricsBasis } : {}),
  };
}

export type SensitivityCase = [label: string, patch: Partial<InvestorV5Inputs>];

/** One standard case: its label and the change it makes to one firm's numeric inputs (the base terms, or a size's terms over them). */
type CaseRule = [label: string, change: (x: InvestorV5Inputs) => Partial<InvestorV5Numbers>];

/**
 * The standard v5 cases (contract C6), in a fixed order. Model review
 * 2026-12-15 (F1): under the three levers the price, delivery cost and
 * readiness cases move the inputs the levers read (the price position, the
 * planned cost lines and the readiness lag are not read there), so no case is
 * a no-op.
 */
function caseRules(a: InvestorV5Inputs): CaseRule[] {
  const levers = a.leverMode === 1;
  return [
    levers ? [
          "Operating savings +5 points",
          (x) => ({ operatingSavings: Math.min(99, x.operatingSavings + 5) }),
        ] : ["Price at the comparable baseline", (x) => x.pricingBasis === 0 ? { priceAdjustment: Math.min(0, x.priceAdjustment) } : { pricingBasis: 0, priceAdjustment: 0 }],
    levers ? [
          "Process efficiency gain 10 points lower",
          (x) => ({ transformationReduction: Math.max(0, x.transformationReduction - 10) }),
        ] : ["Staffing and AI cost +15%", (x) => ({ costPersonnel: x.costPersonnel * 1.15, costTechnology: x.costTechnology * 1.15 })],
    [
      "Collection lag +1 month",
      (x) => ({ collectionLag: x.collectionLag + 1 }),
    ],
    [
      "Launch delay +3 months",
      (x) => ({ launchDelay: Math.min(60, x.launchDelay + 3) }),
    ],
    [
      "Activation ramp +3 months",
      (x) => ({
        activationRamp: Math.min(60, x.activationRamp + 3),
        // Release 05.05: sizes with their own ramp move with it.
        ...Object.fromEntries(Object.values(RAMP_KEYS) .filter((k) => x[k] > 0) .map((k) => [k, Math.min(60, x[k] + 3)])),
      }),
    ],
    [
      "Central direct budget +15%",
      (x) => ({ direct1: x.direct1 * 1.15, direct2: x.direct2 * 1.15 }),
    ],
    [
      "Launch expense +$100K",
      (x) => ({ launchExpense: x.launchExpense + 100 }),
    ],
    levers ? [
          "Transformation 6 months longer",
          (x) => ({ transformationMonths: Math.min(60, x.transformationMonths + 6) }),
        ] : // Release 2 (task 092): readiness accepted six months later; cost retirement waits for it.
        ["Readiness delayed 6 months", (x) => ({ readinessLag: Math.min(60, x.readinessLag + 6) })],
  ];
}

/**
 * The size terms after a set of case changes: each case changes the profile
 * inputs a size sets for itself, on that size's own values (model review
 * 2026-12-15, F1). An input a size does not set follows the base change.
 */
function sizesAfter(a: InvestorV5Inputs, changes: CaseRule[1][]): FirmSizeTerms | undefined {
  const fs = a.firmSizes;
  if (!fs) return undefined;
  const out: FirmSizeTerms = {};
  for (const size of ["small", "large"] as const) {
    const patch = fs[size];
    if (!patch) continue;
    let next: Partial<InvestorV5Numbers> = { ...patch };
    for (const change of changes) {
      const own = change({ ...a, ...next } as InvestorV5Inputs);
      for (const [k, v] of Object.entries(own))
        if (k in next && axisOf(k) === "profile") next = { ...next, [k]: v };
    }
    out[size] = next;
  }
  return out;
}

/** A patch from case changes: the base changes in turn, then each size's own changes. */
function patchOf(a: InvestorV5Inputs, changes: CaseRule[1][]): Partial<InvestorV5Inputs> {
  let base: Partial<InvestorV5Numbers> = {};
  for (const change of changes)
    base = { ...base, ...change({ ...a, ...base } as InvestorV5Inputs) };
  const sizes = sizesAfter(a, changes);
  return sizes ? { ...base, firmSizes: sizes } : base;
}

/** The standard v5 cases (contract C6): a label naming the change and a patch, applied to the base terms and every firm size's own terms. */
export function sensitivityCases(a: InvestorV5Inputs): SensitivityCase[] {
  return caseRules(a).map(([label, change]) => [label, patchOf(a, [change])]);
}

/** Runs each case against the baseline. In fixed-seed mode every case keeps the same seed. */
export function sensitivityRows(a: InvestorV5Inputs, cases: readonly SensitivityCase[]): SensitivityRowV5[] {
  const baseline = network(a).funding;
  return cases.map(([label, patch]) => {
    const f = network({ ...a, ...patch, fundingMode: a.fundingMode, seedAmount: a.seedAmount, seedMonth: a.seedMonth }).funding;
    return {
      label,
      troughCash: f.troughCash,
      firstBreachMonth: f.firstBreachMonth,
      gapToZero: f.gapToZero,
      autoRaise24: f.autoRaise24,
      autoRaiseDelta: f.autoRaise24 - baseline.autoRaise24,
      firstSustainedPositiveMonth: f.firstSustainedPositiveMonth,
      fundingNeed60: Math.max(0, f.peak60 - a.openingCash),
      needDelta: Math.max(0, f.peak60 - a.openingCash) -
        Math.max(0, baseline.peak60 - a.openingCash),
      troughMonth: f.troughMonth,
      autoRaise60: f.autoRaise60,
    };
  });
}

export const sensitivities = (a: InvestorV5Inputs) => sensitivityRows(a, sensitivityCases(a));

export const COMBINED_DOWNSIDE_LABEL = "Combined downside: every case together";

/** Every standard case applied together, in order, on the base terms and every firm size's own terms. */
export const combinedDownsidePatch = (a: InvestorV5Inputs): Partial<InvestorV5Inputs> => patchOf(a, caseRules(a).map(([, change]) => change));

/**
 * Task 023: the tornado. The standard cases ranked by the absolute change in
 * required capital, measured as the 60-month funding need (peak cash need
 * less opening cash) against the baseline (`needDelta`, the same in both
 * funding modes; model review 2026-12-15, F2: the 24-month raise missed cash
 * lows after month 24); ties keep the case order, so the ranking is stable.
 * Plus one combined downside that applies every adverse case at once on the
 * same funding events. The case order is unchanged.
 */
export function tornado(a: InvestorV5Inputs, rows: readonly SensitivityRowV5[] = sensitivities(a)): TornadoV5 {
  const ranked = rows
    .map((row, index) => ({ row, index }))
    .sort((x, y) => Math.abs(y.row.needDelta) - Math.abs(x.row.needDelta) || x.index - y.index)
    .map(({ row, index }, i) => ({ ...row, rank: i + 1, caseIndex: index }));
  const combined = sensitivityRows(a, [[COMBINED_DOWNSIDE_LABEL, combinedDownsidePatch(a)]])[0];
  return { measure: "fundingNeed60", ranked, combined };
}

/** One firm's single-firm outputs on these inputs. */
function singleFirm(a: InvestorV5Inputs): SizeOutputsV5 {
  return { bridge: feeBridge(toTermsFromInvestor(a)), member: member(a), maturity: maturity(a), workflow: workflow(a), alternatives: memberAlternatives(a), levers: levers(a) };
}

// ---------------------------------------------------------------------------
// Release 05.08: the three levers
// ---------------------------------------------------------------------------

const pct = (n: number, d: number) => (d > 0 ? (n / d) * 100 : null);

/** A lever point's ratios from its amounts. */
function leverPoint(x: Omit<LeverPointV5, "fee" | "cost" | "grossProfit" | "margin" | "marginExisting" | "marginCapability">): LeverPointV5 {
  const fee = x.feeExisting + x.feeCapability;
  const cost = x.costExisting + x.costCapability + x.costOther;
  return {
    ...x,
    fee,
    cost,
    grossProfit: fee - cost,
    margin: margin(fee, cost),
    marginExisting: margin(x.feeExisting, x.costExisting),
    marginCapability: margin(x.feeCapability, x.costCapability),
  };
}

/** One Firm-MSO at full scope over the months given, summed and scaled by `scale` (12 for one month annualized, 1 for a year). */
function leverAt(terms: CommercialTerms, months: number[], scale: number): LeverPointV5 {
  const fee = feeProvider(terms);
  const cost = costProvider(terms);
  const sum = { feeExisting: 0, feeCapability: 0, costExisting: 0, costCapability: 0, costOther: 0 };
  for (const m of months) {
    const f = fee(full(m));
    const c = cost(full(m));
    sum.feeExisting += f.base;
    sum.feeCapability += f.options;
    sum.costExisting += c.other;
    sum.costCapability += c.technology;
    sum.costOther += c.total - c.other - c.technology;
  }
  return leverPoint({
    feeExisting: sum.feeExisting * scale,
    feeCapability: sum.feeCapability * scale,
    costExisting: sum.costExisting * scale,
    costCapability: sum.costCapability * scale,
    costOther: sum.costOther * scale,
  });
}

/** Release 05.17: the curve's growth levels, percent. */
export const GROWTH_CURVE = [0, 25, 50, 75, 100] as const;

/** One growth point: conventional = B x (1 + v x g), MLO = F x (1 + p x g), at full precision; p is the growth pass-through (05.24). */
export function growthPoint(baseline: number, fee: number, variableShareBaseline: number, growthPassThrough: number, growth: number): GrowthPointV5 {
  const g = growth / 100;
  const conventional = baseline * (1 + (variableShareBaseline / 100) * g);
  const mlo = fee * (1 + (growthPassThrough / 100) * g);
  return { growth, conventional, mlo, gap: conventional - mlo };
}

/** Release 05.17: growth in operating demand for one firm, from B and the Year 1 fee F. Member side only. */
function growthView(a: InvestorV5Inputs, baseline: number, fee: number): GrowthV5 {
  // Release 05.24: the fee line grows by the growth pass-through, the contract term; variableShareMlo is Spaarke's cost share.
  const at = (g: number) => growthPoint(baseline, fee, a.variableShareBaseline, a.growthPassThrough, g);
  return {
    demandGrowth: a.demandGrowth,
    variableShareBaseline: a.variableShareBaseline,
    variableShareMlo: a.variableShareMlo,
    growthPassThrough: a.growthPassThrough,
    baseline,
    fee,
    atGrowth: at(a.demandGrowth),
    curve: GROWTH_CURVE.map(at),
  };
}

/**
 * The three levers for one firm, at full scope (release 05.08): the fee split
 * against today's spend, and the Firm-MSO's fee, cost and gross margin at
 * launch, when the transformation completes, and over contract Year 5. Null
 * unless leverMode is 1.
 */
export function levers(input: InvestorV5Inputs): LeversV5 | null {
  const a = asCurrent(input);
  if (a.leverMode !== 1) return null;
  const terms = toTermsFromInvestor(a);
  const b = a.comparableBaseline;
  const bridge = feeBridge(terms);
  const operatingSavings = (b * a.operatingSavings) / 100;
  const capabilityPremium = (b * a.capabilityPremium) / 100;
  const T = a.transformationMonths;
  const inception = leverAt(terms, [0], 12);
  return {
    baseline: b,
    operatingSavings,
    operatingSavingsPercent: a.operatingSavings,
    capabilityPremium,
    capabilityPremiumPercent: a.capabilityPremium,
    netChange: bridge.total - b,
    netChangePercent: pct(bridge.total - b, b),
    transformationMonths: T,
    inception,
    // Release 05.13: the transformation completes T months after it starts, transformationLead months before go-live.
    afterTransformation: leverAt(terms, [Math.min(Math.max(0, T - a.transformationLead), HORIZON - 1)], 12),
    year5: leverAt(terms, Array.from({ length: 12 }, (_, i) => 48 + i), 1),
    // Release 05.17: B and F are the Year 1 values `inception` uses.
    growth: growthView(a, b, inception.fee),
  };
}

/** The mix-weighted levers, with each ratio taken from its weighted parts. */
function weightedLevers(w: LeversV5 | null): LeversV5 | null {
  if (!w) return null;
  const again = (p: LeverPointV5) => leverPoint({ feeExisting: p.feeExisting, feeCapability: p.feeCapability, costExisting: p.costExisting, costCapability: p.costCapability, costOther: p.costOther });
  return {
    ...w,
    operatingSavingsPercent: pct(w.operatingSavings, w.baseline) ?? 0,
    capabilityPremiumPercent: pct(w.capabilityPremium, w.baseline) ?? 0,
    netChangePercent: pct(w.netChange, w.baseline),
    inception: again(w.inception),
    afterTransformation: again(w.afterTransformation),
    year5: again(w.year5),
    // Release 05.17: each point is linear in B and F, so the weighted point is the weighted firm's; the gap is set again from its parts.
    growth: {
      ...w.growth,
      atGrowth: { ...w.growth.atGrowth, gap: w.growth.atGrowth.conventional - w.growth.atGrowth.mlo },
      curve: w.growth.curve.map((p) => ({ ...p, gap: p.conventional - p.mlo })),
    },
  };
}

/**
 * The mix-weighted average of the sizes' values: numbers weighted (a row's
 * year excepted), arrays and objects field by field, booleans true when any size's is, null when any
 * size's is, anything else from the first size. Ratios are set again by the
 * caller from the weighted parts.
 */
function blend(values: unknown[], weights: number[]): unknown {
  const first = values[0];
  if (typeof first === "number") return values.reduce((s: number, v, i) => s + ((v as number) * weights[i]) / 100, 0);
  if (typeof first === "boolean") return values.some(Boolean);
  if (values.some((v) => v === null)) return null;
  if (Array.isArray(first)) return first.map((_, j) => blend(values.map((v) => (v as unknown[])[j]), weights));
  // A row's year is a label, not an amount: it is the same for every size.
  if (isRecord(first)) return Object.fromEntries(Object.keys(first).map((k) => [k, k === "year" ? first[k] : blend(values.map((v) => (v as Record<string, unknown>)[k]), weights)]));
  return first;
}

/** The weighted firm of the mix: the sizes' outputs blended by weight, with each ratio taken from its weighted parts. */
function weightedFirm(parts: SizeOutputsV5[], weights: number[]): SizeOutputsV5 {
  if (parts.length === 1) return parts[0];
  const w = blend(parts, weights) as SizeOutputsV5;
  const bridge: FeeBridge = { ...w.bridge, vcpPercent: w.bridge.comparableBaseline > 0 ? (w.bridge.vcp / w.bridge.comparableBaseline) * 100 : null };
  const maturityRows = w.maturity.map((y) => ({ ...y, margin: margin(y.revenue, y.cost) }));
  const flow: WorkflowV5 = { ...w.workflow, reduction: w.workflow.before ? ((w.workflow.before - w.workflow.after) / w.workflow.before) * 100 : null };
  // The scale crossover belongs to one firm's fee and spend; across sizes it is not meaningful.
  const alternatives = { ...w.alternatives, crossoverGrowth: null };
  return { bridge, member: w.member, maturity: maturityRows, workflow: flow, alternatives, levers: weightedLevers(w.levers) };
}

/** The firm mix in the result: weights, launches by size and year, and each present size's single-firm outputs. */
function sizesOf(a: InvestorV5Inputs): SizesV5 {
  const weights = weightsOf(a);
  const present = FIRM_SIZES.filter((s) => weights[s] > 0);
  const firms = a.launchDriver === LAUNCH_DRIVER.tiers ? signedFirms(a) : null;
  const months = firms ? firms.map((f) => f.goLiveMonth) : launchSchedule(a);
  const assigned = firms ? firms.map((f) => f.size) : assignSizes(months.length, weights);
  const launchesByYear = Object.fromEntries(
    FIRM_SIZES.map((s) => [s, Array.from({ length: 5 }, (_, i) => months.filter((m, c) => assigned[c] === s && m > 12 * i && m <= 12 * i + 12).length)]),
  ) as Record<FirmSize, number[]>;
  const bySize: SizesV5["bySize"] = {};
  for (const s of present) bySize[s] = singleFirm(sizeInputs(a, s));
  return { weights, present, allMedium: isAllMedium(a), launchesByYear, bySize };
}

/**
 * The top-down check (release 05.04): the launches the Year 5 revenue target
 * needs, scaled from the plan, against the plan and the funnel. Not set (all
 * null) while the target is 0. `solved` reuses the driver's solution.
 */
export function topDown(input: InvestorV5Inputs, known: { planRevenue5?: number; solved?: RevenueTargetSolution | null } = {}): TopDownV5 {
  const a = asCurrent(input);
  const driver = DRIVERS[a.launchDriver];
  const launches = launchesOf(a);
  const total = launches.reduce((s, x) => s + x, 0);
  const revenue5 = known.planRevenue5 ?? network(withLaunches(a, launches)).annual[4].revenue;
  const plan = { launches, total, revenue5 };
  if (!(a.revenueTarget5 > 0)) {
    return { set: false, target: 0, driver, plan, needed: null, planReachesTarget: null, revenueGap: null, firmGap: null, funnel: [], anyShortfall: false };
  }
  const target = a.revenueTarget5;
  const common = { set: true, target, driver, plan, planReachesTarget: revenue5 >= target, revenueGap: target - revenue5 };
  // Release 05.05: signings by size are not a single plan to scale, so the target is a check only.
  if (driver === "tiers") return { ...common, needed: null, firmGap: null, funnel: [], anyShortfall: false };
  const s = known.solved ?? solveRevenueTarget(a, target);
  if (!s.reachable) return { ...common, needed: s, firmGap: null, funnel: [], anyShortfall: false };
  const feasibility = launchFeasibility(withLaunches(a, s.launches), expectedSignings(a));
  const funnel = feasibility.years.map((y) => ({ year: y.year, needed: y.planned, expectedSigned: y.expectedSigned, shortfall: y.shortfall }));
  return {
    ...common,
    needed: { ...s, launchesAfterDelay: funnel.map((y) => y.needed) },
    firmGap: s.total - total,
    funnel,
    anyShortfall: funnel.some((y) => y.shortfall),
  };
}

export function calculate(input: InvestorV5Inputs) {
  const base = asCurrent(input);
  validate(base);
  // Release 05.04: the launch driver sets the launches once; everything below, sensitivities included, runs on them.
  const resolved = resolveLaunchPlan(base);
  const tiers = base.launchDriver === LAUNCH_DRIVER.tiers;
  const a = tiers ? withTierPlan(base) : base.launchDriver === 0 ? base : withLaunches(base, resolved.plan.launches);
  if (a !== base) validate(a);
  const sens = sensitivities(a);
  // Revenue by firm size rides with the sizes (owner request 2026-12-14); the network output is unchanged.
  const { revenueBySize, metricsBasis, ...net } = network(a, { bySize: true, metrics: true });
  const sizes: SizesV5 = { ...sizesOf(a), revenueByYear: revenueBySize ?? { small: [0, 0, 0, 0, 0], medium: [0, 0, 0, 0, 0], large: [0, 0, 0, 0, 0] } };
  // The single-firm outputs: the base terms when every cohort is Medium (05.03 exactly), the mix-weighted firm otherwise.
  const firm = sizes.allMedium
    ? singleFirm(a)
    : weightedFirm(
        sizes.present.map((s) => sizes.bySize[s]!),
        sizes.present.map((s) => sizes.weights[s]),
      );
  const result = {
    engineVersion: INVESTOR_V5_ENGINE_VERSION,
    schema: COMMERCIAL_SCHEMA,
    bridge: firm.bridge,
    member: firm.member,
    workflow: firm.workflow,
    maturity: firm.maturity,
    portfolio: portfolio(a),
    scale: scale(a),
    central: central(a),
    // Release 05.22: which rule sets the central cost the network charges. Under "revenueShare" only the Year 1 budget (the
    // floor) is read, so the budget schedule in `central` is not the cost applied; readers show network.annual.central.
    centralRule: (a.capacityMode === 3 ? "revenueShare" : a.capacityMode === 2 ? "steps" : a.capacityMode === 1 ? "capacity" : "budget") as "budget" | "capacity" | "steps" | "revenueShare",
    network: net,
    acquisition: acquisition(a),
    capacity: capacity(a, a.scaleMembers),
    sensitivities: sens,
    tornado: tornado(a, sens),
    alternatives: firm.alternatives,
    // Release 05.08: the three levers (null unless leverMode is 1); per size in sizes.bySize.
    levers: firm.levers,
    costNote: COST_CLASSIFICATION_NOTE,
    // Release 05.04
    launchPlan: resolved.plan,
    sizes,
    topDown: topDown(tiers ? a : base, { planRevenue5: base.launchDriver === 0 || tiers ? net.annual[4].revenue : undefined, solved: resolved.solved }),
    // Release 05.05: the firm roster under signings by size (empty otherwise).
    signedFirms: tiers ? signedFirms(a) : [],
    // The productivity ledger (Medium terms, as the sensitivities), for R2's data view.
    ledger: workflowLedger(a),
    // Release 05.10 (financial spec Phase B): CRR, ARR, member investment and payback, margin by contract year, burn multiple.
    metrics: investorMetrics(
      metricsBasis!.cohorts,
      {
        revenue: net.rows.map((r) => r.revenue),
        gross: net.rows.map((r) => r.gross),
        ebitda: net.rows.map((r) => r.ebitda),
        operatingCashFlow: net.rows.map((r) => r.operatingCashFlow),
        freeCashFlow: net.rows.map((r) => r.freeCashFlow),
        // Release 05.12: central cost, the Firm-MSOs its capacity supports (with capacity steps only) and the cost per central FTE.
        central: net.rows.map((r) => r.central),
        centralSupported: net.rows.map((r) => centralSupported(a, r.month, r.live)),
        centralFteCost: a.centralFteCost,
        // Phase B gaps: launch cost, cash, funding, the minimum cash balance, opening cash and the annual acquisition spend.
        launchExpense: net.rows.map((r) => r.launchExpense),
        cash: net.rows.map((r) => r.cash),
        financing: net.rows.map((r) => r.financing),
        minimumLiquidity: net.funding.minimumLiquidity,
        openingCash: a.openingCash,
        acquisitionSpend: a.acquisitionSpend,
        // Release 05.15: the funnel and the onboarding FTEs available by year.
        qualified: a.qualified,
        conversion: (a.designRate / 100) * (a.signRate / 100),
        onboardingCapacity: ONBOARDING_CAPACITY_KEYS.map((k) => a[k]),
        // Release 05.21: sales capacity by year (null when not entered) and the secured pipeline.
        salesCapacity: a.opportunitiesPerSeller > 0 && SELLER_KEYS.some((k) => a[k] > 0) ? SELLER_KEYS.map((k) => a[k] * a.opportunitiesPerSeller) : undefined,
        securedPipeline: a.securedPipeline,
      },
      metricsBasis!.standalone,
      sizes.weights,
    ),
  };
  // Release 05.18: what the acquisition pace did, and the years it leaves over onboarding capacity or the funnel.
  const pre = beforePace(input);
  const funnelApplies = pre.qualified > 0 && pre.designRate > 0 && pre.signRate > 0;
  return { ...result, acquisitionPace: paceSummary(pre, result.metrics.years, funnelApplies) };
}

export type InvestorV5Outputs = ReturnType<typeof calculate>;

/**
 * Merges a stored v5 scenario over the current v5 baseline. A v4 scenario is
 * never merged silently: it converts by the explicit mapping (task 081).
 */
export function migrate(fromVersion: string, inputs: unknown, baseline: InvestorV5Inputs): InvestorV5Inputs {
  if (fromVersion !== INVESTOR_V5_ENGINE_VERSION) {
    throw new Error(
      fromVersion.startsWith("investor-") ? `A ${fromVersion} scenario converts to investor-v5 explicitly` : `Unknown investor engine version: ${fromVersion}`,
    );
  }
  const { firmSizes: baseSizes, ...numbers } = baseline;
  const merged: InvestorV5Inputs = mergeNumbers(upgradeToCurrent(inputs), numbers as InvestorV5Numbers);
  // Release 05.04: the per-size terms travel with the stored inputs; a record without them keeps the baseline's.
  const stored = isRecord(inputs) && "firmSizes" in inputs ? (inputs.firmSizes as FirmSizeTerms | undefined) : baseSizes;
  const next: InvestorV5Inputs = stored === undefined ? merged : { ...merged, firmSizes: stored };
  validate(next);
  return next;
}

/**
 * The declared schema upgrade from release 05.04 to 05.05, as upgradeTo0504
 * below: a record with none of the 05.05 keys gets each at its default, which
 * reproduces 05.04 (no signings by size). A record with any 05.05 key is
 * returned as it is.
 */
export function upgradeTo0505(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0505_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0505_DEFAULTS, ...inputs };
}

/** The declared schema upgrade from release 05.05 to 05.06: a record with none of the 05.06 keys gets each at 0, which reproduces 05.05. */
export function upgradeTo0506(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0506_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0506_DEFAULTS, ...inputs };
}

/** The declared schema upgrade from release 05.06 to 05.07: a record with none of the 05.07 keys gets each at 0 (attorneys 0: the dollar inputs stand), which reproduces 05.06. */
export function upgradeTo0507(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0507_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0507_DEFAULTS, ...inputs };
}

/** The declared schema upgrade from release 05.07 to 05.08: a record with none of the 05.08 keys gets each at 0 (leverMode 0: the price position and planned cost lines stand), which reproduces 05.07. */
export function upgradeTo0508(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0508_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0508_DEFAULTS, ...inputs };
}

/** The declared schema upgrade from release 05.08 to 05.09: a record with none of the 05.09 keys gets each at 0 (signings as entered, every capacity step at the same cost), which reproduces 05.08. */
export function upgradeTo0509(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0509_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0509_DEFAULTS, ...inputs };
}

/** The declared schema upgrade from release 05.09 to 05.10: a record without capabilityCost gets 0 (the capability cost stays a share of its fee), which reproduces 05.09. */
export function upgradeTo0510(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0510_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0510_DEFAULTS, ...inputs };
}

/**
 * The declared schema upgrade from release 05.10 to 05.11: a record without the contract inputs gets no fixed term,
 * full renewal and no notice or termination fee, which reproduces 05.10.
 */
export function upgradeTo0511(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0511_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0511_DEFAULTS, ...inputs };
}

/** The declared schema upgrade from release 05.11 to 05.12: a record without the staffing inputs gets 0 (not entered), which reproduces 05.11. */
export function upgradeTo0512(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0512_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0512_DEFAULTS, ...inputs };
}

/** The declared schema upgrade from release 05.12 to 05.13: a record without transformationLead gets 0 (the transformation starts at go-live), which reproduces 05.12. */
export function upgradeTo0513(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0513_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0513_DEFAULTS, ...inputs };
}

/** The declared schema upgrade from release 05.13 to 05.14: a record without the central share inputs gets 0, which reproduces 05.13. */
export function upgradeTo0514(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0514_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0514_DEFAULTS, ...inputs };
}

/** The declared schema upgrade from release 05.14 to 05.15: a record without the sales cycle and onboarding capacity gets 0 (not entered, no limit), which reproduces 05.14. */
export function upgradeTo0515(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0515_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0515_DEFAULTS, ...inputs };
}

/** The declared schema upgrade from release 05.16 to 05.17: a record without demandGrowth gets 0, which reproduces 05.16. */
export function upgradeTo0517(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0517_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0517_DEFAULTS, ...inputs };
}

/** The declared schema upgrade from release 05.17 to 05.18: a record without acquisitionPace gets 0, which reproduces 05.17. */
export function upgradeTo0518(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0518_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0518_DEFAULTS, ...inputs };
}

/**
 * The declared schema upgrade from release 05.18 to 05.19: a record without the capex, depreciation, tax, payables, bad debt
 * and onboarding limit inputs gets 0 for each (none entered, no limit), which reproduces 05.18.
 */
export function upgradeTo0519(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0519_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0519_DEFAULTS, ...inputs };
}

/** The declared schema upgrade from release 05.20 to 05.21: a record with none of the 05.21 keys gets each at 0 (not entered), which reproduces 05.20. */
export function upgradeTo0521(inputs: unknown): unknown {
  if (!inputs || typeof inputs !== "object") return inputs;
  if (V5_0521_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0521_DEFAULTS, ...inputs };
}

/** The declared schema upgrade from release 05.22 to 05.23: a record with none of the 05.23 keys gets each at 0 (no growth, no pooling), which reproduces 05.22. */
export function upgradeTo0523(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0523_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0523_DEFAULTS, ...inputs };
}

/**
 * The declared schema upgrade from release 05.23 to 05.24: a record without growthPassThrough gets 100 when it grows its members
 * (memberGrowth above 0, a 05.23 record), so the fees pass on all of it as in 05.23. Any other record gets its variableShareMlo,
 * which is the rate its member growth view already used for the fee, so slide 8 and the crossover keep their values; with no
 * member growth the pass-through has nothing to pass on, so the network results are unchanged either way.
 */
export function upgradeTo0524(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0524_KEYS.some((k) => k in inputs)) return inputs;
  const grows = typeof inputs.memberGrowth === "number" && inputs.memberGrowth > 0;
  const share = typeof inputs.variableShareMlo === "number" ? inputs.variableShareMlo : 0;
  return { ...V5_0524_DEFAULTS, ...inputs, growthPassThrough: grows ? V5_0524_DEFAULTS.growthPassThrough : share };
}

/** Every declared upgrade in order, 05.02 to 05.24. */
export const upgradeToCurrent = (inputs: unknown): unknown =>
  upgradeTo0524(upgradeTo0523(upgradeTo0521(upgradeTo0519(upgradeTo0518(upgradeTo0517(upgradeTo0515(upgradeTo0514(upgradeTo0513(upgradeTo0512(upgradeTo0511(upgradeTo0510(upgradeTo0509(upgradeTo0508(upgradeTo0507(upgradeTo0506(upgradeTo0505(upgradeTo0504(upgradeTo0503(inputs)))))))))))))))))));

/**
 * The declared schema upgrade from release 05.03 to 05.04, as upgradeTo0503:
 * a record that holds none of the 05.04 keys gets each at its default, which
 * reproduces 05.03 (every cohort Medium, launches from the plan, no target).
 * A record with any 05.04 key is returned as it is.
 */
export function upgradeTo0504(inputs: unknown): unknown {
  if (!isRecord(inputs)) return inputs;
  if (V5_0504_KEYS.some((k) => k in inputs)) return inputs;
  return { ...V5_0504_DEFAULTS, ...inputs };
}

/**
 * The declared schema upgrade from release 05.02 to 05.03. A record that holds
 * none of the 05.03 keys was written for 05.02: each of those keys is set
 * explicitly to its default, which reproduces 05.02, so a saved scenario never
 * picks up a 05.03 value from the current set. A record with any 05.03 key is
 * a 05.03 record and is returned as it is. Anything else is returned unchanged.
 */
export function upgradeTo0503(inputs: unknown): unknown {
  if (!inputs || typeof inputs !== "object" || Array.isArray(inputs)) return inputs;
  const r = inputs as Record<string, unknown>;
  if (V5_0503_KEYS.some((k) => k in r)) return inputs;
  return { ...V5_0503_DEFAULTS, ...r };
}

/** A validated preview of a proposed change; applied only after the user confirms. */
export const previewInvestorV5Patch = (current: InvestorV5Inputs, patch: unknown): InvestorV5Inputs =>
  previewPatch(current as InvestorV5Numbers, patch, validate as (a: InvestorV5Numbers) => void);

export const investorV5Engine: EngineModule<InvestorV5Inputs, InvestorV5Outputs> = {
  ENGINE_VERSION: INVESTOR_V5_ENGINE_VERSION,
  validate,
  calculate,
  migrate,
};
