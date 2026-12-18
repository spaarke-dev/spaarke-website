/**
 * The fee provider (task 072, contract C2.2 to C2.4 and C5).
 *
 * Fees come from components with a signed price adjustment (relative basis) or
 * a catalogue build-up, change only through explicit escalation and credits,
 * and never decline on their own. VCP is analysis, never revenue. Pure; no
 * figures. Money in K; overage rates in dollars per weighted unit.
 */
import type { CohortMonthContext, CommercialTerms, FeeBridge, FeeComponent, FeeMonth, FeeProvider } from "./types";

const KINDS = new Set(["base", "option", "overage", "dedicated", "reimbursable", "credit"]);
const TERMS = new Set(["sameMonth", "advance", "arrears"]);

const finite = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const nonNegative = (x: unknown, what: string) => {
  if (!finite(x) || x < 0) throw new Error(`Invalid ${what}`);
};

/** VCP in K and percent of the baseline; the percentage is null when the baseline is zero (C2.3). */
export function vcp(total: number, comparableBaseline: number): { vcp: number; vcpPercent: number | null } {
  const diff = total - comparableBaseline;
  return { vcp: diff, vcpPercent: comparableBaseline > 0 ? (diff / comparableBaseline) * 100 : null };
}

/** Throws an Error naming the first invalid pricing field or component. */
export function validateFeeTerms(t: CommercialTerms): void {
  nonNegative(t.comparableBaseline, "comparable baseline");
  if (!finite(t.priceAdjustment) || t.priceAdjustment <= -100) throw new Error("Price adjustment must be above -100%");
  if (!finite(t.feeEscalation) || t.feeEscalation <= -100) throw new Error("Fee escalation must be above -100%");
  const ids = new Set<string>();
  let bases = 0;
  for (const c of t.components) {
    if (typeof c.id !== "string" || !c.id.trim()) throw new Error("A fee component needs an ID");
    if (ids.has(c.id)) throw new Error(`Duplicate fee component ID: ${c.id}`);
    ids.add(c.id);
    if (!KINDS.has(c.kind)) throw new Error(`Unknown fee component kind: ${c.id}`);
    if (!TERMS.has(c.billing)) throw new Error(`Unknown billing term: ${c.id}`);
    if (c.advanceMonths !== undefined && (!Number.isInteger(c.advanceMonths) || c.advanceMonths < 1 || c.advanceMonths > 12)) {
      throw new Error(`Advance months must be 1 to 12: ${c.id}`);
    }
    if (c.startOffset !== undefined && (!Number.isInteger(c.startOffset) || c.startOffset < 0 || c.startOffset > 59)) {
      throw new Error(`Start offset must be whole months from 0 to 59: ${c.id}`);
    }
    if (c.growth !== undefined && (!finite(c.growth) || c.growth <= -100)) throw new Error(`Growth must be above -100% a year: ${c.id}`);
    if (c.cap !== undefined && (!finite(c.cap.annual) || c.cap.annual < 0 || !finite(c.cap.growth) || c.cap.growth <= -100)) throw new Error(`Invalid cap: ${c.id}`);
    if (c.kind === "overage") {
      nonNegative(c.includedUnits, `included units: ${c.id}`);
      nonNegative(c.expectedUnits, `expected units: ${c.id}`);
      nonNegative(c.unitRate, `unit rate: ${c.id}`);
      if (c.billing !== "arrears") throw new Error(`Overage is billed in arrears: ${c.id}`);
    } else if (c.kind === "dedicated") {
      nonNegative(c.loadedCost, `loaded cost: ${c.id}`);
      nonNegative(c.markup, `markup: ${c.id}`);
    } else {
      nonNegative(c.annual, `annual amount: ${c.id}`);
    }
    if (c.kind === "base") bases++;
  }
  if (bases > 1) throw new Error("Only one base fee component is allowed");
  if (t.basis === "relative" && (bases !== 1 || t.components.length !== 1)) {
    throw new Error("The relative basis carries the fee in a single base component");
  }
  if (t.basis !== "relative" && t.basis !== "catalogue") throw new Error("Unknown pricing basis");
}

/** Overage in K per month at full activation: units above included capacity times the rate. */
export const overageMonthly = (c: Pick<FeeComponent, "includedUnits" | "expectedUnits" | "unitRate">) =>
  (Math.max(0, (c.expectedUnits ?? 0) - (c.includedUnits ?? 0)) * (c.unitRate ?? 0)) / 1000;

/** A component's annual amount at full scope, before escalation (credits positive). */
export function componentAnnual(c: FeeComponent): number {
  if (c.kind === "overage") return overageMonthly(c) * 12;
  if (c.kind === "dedicated") return (c.loadedCost ?? 0) * (1 + (c.markup ?? 0) / 100);
  return c.annual ?? 0;
}

/**
 * Catalog pricing with a target VCP (BP-03 task 021, decision M5). The base
 * fee that makes a catalog quote's year-one total equal the comparable
 * baseline times one plus the target VCP: the target total less every other
 * component of the fee bridge (options, expected overage, dedicated capacity
 * and reimbursables, with credits added back). With no reimbursables or
 * credits this is baseline × (1 + target/100) − options − overage − dedicated.
 * The quote's VCP then equals the target. Price only: no cost reads it.
 * Throws when the other components already exceed the target total, rather
 * than quoting a negative base fee.
 */
export function targetBaseFee(comparableBaseline: number, targetVcp: number, others: readonly FeeComponent[]): number {
  if (!finite(comparableBaseline) || comparableBaseline <= 0) throw new Error("A target VCP needs a positive comparable baseline");
  if (!finite(targetVcp) || targetVcp <= -100) throw new Error("The target VCP must be above -100%");
  if (others.some((c) => c.kind === "base")) throw new Error("The target VCP sets the base fee; pass the other components only");
  const rest = others.reduce((s, c) => s + (c.kind === "credit" ? -componentAnnual(c) : componentAnnual(c)), 0);
  const base = comparableBaseline * (1 + targetVcp / 100) - rest;
  if (base < 0) throw new Error("The target VCP is below the quote's other components; lower them or raise the target");
  return base;
}

/**
 * Release 05.23: an amount after its growth and cap at a contract year, before
 * escalation: annual x (1 + growth)^year, at most the cap grown by its own
 * rate. Without growth or a cap it is the annual amount as given.
 */
export function grownAnnual(annual: number, x: { growth?: number; cap?: { annual: number; growth: number } }, year: number): number {
  const grown = x.growth ? annual * (1 + x.growth / 100) ** year : annual;
  return x.cap ? Math.min(grown, x.cap.annual * (1 + x.cap.growth / 100) ** year) : grown;
}

/** Escalation applies to committed recurring fees: base, options and dedicated capacity. */
const ESCALATES = new Set(["base", "option", "dedicated"]);

/** Year-one contracted fee at full scope, by component, with VCP against the baseline. */
export function feeBridge(t: CommercialTerms): FeeBridge {
  validateFeeTerms(t);
  const sum = (kind: FeeComponent["kind"]) => t.components.filter((c) => c.kind === kind).reduce((s, c) => s + componentAnnual(c), 0);
  const parts = {
    base: sum("base"),
    options: sum("option"),
    overage: sum("overage"),
    dedicated: sum("dedicated"),
    reimbursables: sum("reimbursable"),
    credits: sum("credit"),
  };
  const total = parts.base + parts.options + parts.overage + parts.dedicated + parts.reimbursables - parts.credits;
  return { basis: t.basis, comparableBaseline: t.comparableBaseline, ...parts, total, ...vcp(total, t.comparableBaseline) };
}

/**
 * The v5 fee provider. Each month a live component earns its annual amount
 * over twelve, times the activation; committed fees escalate on each contract
 * anniversary by the explicit escalation only. Overage follows activated
 * demand above activated capacity. The contracted annual fee counts committed
 * fees less credits: expected variable fees are not contracted minimums.
 */
export function feeProvider(t: CommercialTerms): FeeProvider {
  validateFeeTerms(t);
  const components = t.components.map((c) => ({ c, annual: componentAnnual(c), escalates: ESCALATES.has(c.kind), offset: c.startOffset ?? 0 }));
  return (ctx: CohortMonthContext): FeeMonth => {
    const e = (1 + t.feeEscalation / 100) ** ctx.contractYear;
    const out: FeeMonth = { base: 0, options: 0, overage: 0, dedicated: 0, reimbursables: 0, credits: 0, total: 0, contractedAnnual: 0, byComponent: {} };
    for (const { c, annual, escalates, offset } of components) {
      if (ctx.monthsLive < offset) {
        out.byComponent![c.id] = 0;
        continue;
      }
      const amount = c.growth || c.cap ? grownAnnual(annual, c, ctx.contractYear) : annual;
      const full = escalates ? amount * e : amount;
      const earned = (full / 12) * ctx.activation;
      if (c.kind === "base") out.base += earned;
      else if (c.kind === "option") out.options += earned;
      else if (c.kind === "overage") out.overage += earned;
      else if (c.kind === "dedicated") out.dedicated += earned;
      else if (c.kind === "reimbursable") out.reimbursables += earned;
      else out.credits += earned;
      out.byComponent![c.id] = c.kind === "credit" ? -earned : earned;
      if (escalates) out.contractedAnnual += full;
      else if (c.kind === "credit") out.contractedAnnual -= full;
    }
    out.total = out.base + out.options + out.overage + out.dedicated + out.reimbursables - out.credits;
    return out;
  };
}

// v4-only: the legacy fee path with its fee decline, kept for the v4 parity checks (contract C4).
/** Legacy configuration (C5): the v4 fee with its anniversary decline, earned over the ramp. Exactly v4's arithmetic. */
export function legacyFeeProvider(terms: { fee: number; feeDecline: number }): FeeProvider {
  return (ctx: CohortMonthContext): FeeMonth => {
    const f = terms.fee * (1 - terms.feeDecline / 100) ** ctx.contractYear;
    const earned = (f / 12) * ctx.activation;
    return { base: earned, options: 0, overage: 0, dedicated: 0, reimbursables: 0, credits: 0, total: earned, contractedAnnual: f };
  };
}
