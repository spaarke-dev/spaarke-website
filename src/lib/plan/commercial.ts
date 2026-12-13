/**
 * BP-01 commercial mode (BP-02 FR-78, task 083; contract C7). A schema-2
 * plan holds its pricing, fee components, cost lines, floors and funding
 * choice in one commercial section, and its remaining v5 inputs as drivers.
 * Scenarios and sensitivities patch both through this module, so each term
 * has one place. Pure; no figures.
 */
import { feeBridge, validateFeeTerms } from "@/lib/scenario/commercial/fees";
import { validateCostTerms } from "@/lib/scenario/commercial/costs";
import { sectionFromInvestor, toTerms } from "@/lib/scenario/commercial/terms";
import { V5_0503_KEYS, V5_0504_KEYS, type CommercialSection, type CommercialTerms, type FeeComponent, type FeeComponentKind, type InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { AUTO_EVENT_ID, SEED_EVENT_ID, SECTION_KEYS, type DriverPatch, type FundingEvent, type PlanDriversV5, type PlanInputsV2, type PlanScenario, type SectionKey } from "./types";

const SECTION = new Set<string>(SECTION_KEYS);
export const isSectionKey = (k: string): k is SectionKey => SECTION.has(k);

const V50503 = new Set<string>([...V5_0503_KEYS, ...V5_0504_KEYS, "firmSizes"]);
/** Engine 05.03 and 05.04 investor-analysis keys (and the 05.04 firm terms), which plans do not carry (release 1). */
export const isV50503Key = (k: string): boolean => V50503.has(k);

/** A flat v5 input split into a commercial-mode plan's drivers and its section. */
export function splitV5Inputs(a: InvestorV5Inputs): { drivers: PlanDriversV5; commercial: CommercialSection } {
  const drivers = Object.fromEntries(Object.entries(a).filter(([k]) => !isSectionKey(k) && !isV50503Key(k))) as PlanDriversV5;
  return { drivers, commercial: sectionFromInvestor(a) };
}

/** A patch that cannot be applied to a commercial section names the key, never a value. */
export class CommercialPatchError extends Error {
  constructor(
    readonly key: string,
    message: string,
  ) {
    super(message);
    this.name = "CommercialPatchError";
  }
}

/** Component IDs and billing for a component a catalog patch adds, as the investor lab builds them. */
const ADDED: Partial<Record<FeeComponentKind, string>> = { option: "options", reimbursable: "reimbursables", credit: "credits", overage: "overage" };

function single(section: CommercialSection, kind: FeeComponentKind, key: string): FeeComponent | undefined {
  const list = section.components.filter((c) => c.kind === kind);
  if (list.length > 1) throw new CommercialPatchError(key, `The plan has more than one ${kind} component; change them in the commercial section`);
  return list[0];
}

function setComponent(section: CommercialSection, kind: FeeComponentKind, key: string, apply: (c: FeeComponent) => void, zero: boolean): void {
  let c = single(section, kind, key);
  if (!c) {
    if (zero) return;
    const base = section.components.find((x) => x.kind === "base");
    const billing = kind === "overage" || kind === "reimbursable" ? "arrears" : (base?.billing ?? "sameMonth");
    c = { id: ADDED[kind] ?? kind, kind, billing, ...(billing === "advance" && base?.advanceMonths ? { advanceMonths: base.advanceMonths } : {}) };
    // An overage component needs all three of its volume terms; one a patch does not set starts at zero, as the lab reads it.
    if (kind === "overage") Object.assign(c, { includedUnits: 0, expectedUnits: 0, unitRate: 0 });
    section.components.push(c);
  }
  apply(c);
}

/**
 * Applies flat v5 section keys to a copy of the section. Pricing, cost
 * lines, floors and funding map one to one. Catalog amounts set the single
 * component of their kind, and are ignored in the relative basis, as the
 * investor lab ignores them. A change of pricing basis, billing terms or
 * dedicated capacity is a structural edit of the section, not a patch.
 */
export function patchSection(section: CommercialSection, patch: Partial<Record<SectionKey, number>>): CommercialSection {
  const s = structuredClone(section);
  const catalog = s.pricing.basis === "catalogue";
  for (const [key, value] of Object.entries(patch) as [SectionKey, number][]) {
    if (typeof value !== "number" || !Number.isFinite(value)) throw new CommercialPatchError(key, `${key} must be a number`);
    switch (key) {
      case "comparableBaseline":
      case "priceAdjustment":
      case "feeEscalation":
        s.pricing[key] = value;
        break;
      case "avoidedInvestment":
        s.avoidedInvestment = value;
        break;
      case "baseFee":
        if (catalog) {
          const base = single(s, "base", key);
          if (!base) throw new CommercialPatchError(key, "The plan has no base fee component");
          base.annual = value;
        }
        break;
      case "optionFees":
        if (catalog) setComponent(s, "option", key, (c) => (c.annual = value), value === 0);
        break;
      case "reimbursables":
        if (catalog) setComponent(s, "reimbursable", key, (c) => (c.annual = value), value === 0);
        break;
      case "credits":
        if (catalog) setComponent(s, "credit", key, (c) => (c.annual = value), value === 0);
        break;
      case "includedUnits":
      case "expectedUnits":
        if (catalog) setComponent(s, "overage", key, (c) => (c[key] = value), false);
        break;
      case "overageRate":
        if (catalog) setComponent(s, "overage", key, (c) => (c.unitRate = value), value === 0);
        break;
      case "costPersonnel":
      case "costTechnology":
      case "costOther": {
        const id = key === "costPersonnel" ? "personnel" : key === "costTechnology" ? "technology" : "other";
        const line = s.costLines.find((l) => l.id === id);
        if (!line) throw new CommercialPatchError(key, `The plan has no ${id} cost line; change its cost lines in the commercial section`);
        line.annual = value;
        break;
      }
      case "costDecline":
        // The v5 cost decline is the negative annual change of every planned line (C4); dedicated capacity is not planned this way.
        for (const l of s.costLines) if (!l.dedicated) l.annualChange = -value;
        break;
      case "deliveryFloor":
      case "resourceFloor":
      case "assuranceCost":
      case "readinessLag":
      case "retirementLag":
        s.floors[key] = value;
        break;
      case "seedAmount":
      case "seedMonth":
      case "minimumLiquidity":
        s.funding[key] = value;
        break;
      default:
        throw new CommercialPatchError(key, `${key} changes the structure of the commercial section; edit the section instead`);
    }
  }
  return s;
}

/**
 * The shared seed (BP-02 task 085). With a fixed seed, the seed funding event
 * takes its amount and month from the commercial funding choice, so a
 * scenario that changes the seed moves cash too; the saved plan keeps the two
 * equal (validated). The funding mode is switched in the Funding view, never
 * by a scenario.
 */
export function boundEvents(events: readonly FundingEvent[], funding: CommercialSection["funding"]): FundingEvent[] {
  if (funding.mode !== "fixedSeed") return [...events];
  return events.map((e) => (e.id === SEED_EVENT_ID ? { ...e, proceeds: funding.seedAmount, month: funding.seedMonth } : e));
}

/** Why the funding events disagree with the funding choice, or null; [event index, field, rule]. */
export function seedMismatch(events: readonly FundingEvent[], funding: CommercialSection["funding"]): [number, string, string] | null {
  for (const [i, e] of events.entries()) {
    if (funding.mode === "fixedSeed" && e.id === SEED_EVENT_ID) {
      if (e.proceeds !== funding.seedAmount) return [i, "proceeds", "must equal the seed amount in the funding choice; the seed is entered once"];
      if (e.month !== funding.seedMonth) return [i, "month", "must equal the seed month in the funding choice; the seed is entered once"];
      if (!e.included) return [i, "included", "must be in cash while the plan uses a fixed seed"];
    }
    if (funding.mode === "fixedSeed" && e.id === AUTO_EVENT_ID && e.included) return [i, "included", "is the auto-sized raise; leave it out of cash while the plan uses a fixed seed"];
    if (funding.mode === "autoSized" && e.id === SEED_EVENT_ID && e.included) return [i, "included", "is the fixed seed; leave it out of cash while the plan uses the auto-sized raise"];
  }
  return null;
}

/**
 * The v5 aggregates a publication may carry in place of the v4 discount, fee
 * decline and margin (BP-02 task 086): ratios for one Firm-MSO at full scope
 * in its first contract year, never a price, a cost line or a member figure.
 * Null when undefined (a zero baseline or fee).
 */
export function commercialAggregates(inputs: PlanInputsV2): { feeVsBaseline: number | null; feeEscalation: number; fullScopeMargin: number | null; deliveryCostChange: number | null } {
  const bridge = feeBridge(commercialTerms(inputs.operating.drivers, inputs.commercial));
  const lines = inputs.commercial.costLines;
  const cost = lines.reduce((s, l) => s + l.annual, 0) + inputs.commercial.floors.assuranceCost;
  const planned = lines.filter((l) => !l.dedicated);
  const plannedCost = planned.reduce((s, l) => s + l.annual, 0);
  return {
    feeVsBaseline: bridge.vcpPercent,
    feeEscalation: inputs.commercial.pricing.feeEscalation,
    fullScopeMargin: bridge.total > 0 ? (100 * (bridge.total - cost)) / bridge.total : null,
    deliveryCostChange: plannedCost > 0 ? planned.reduce((s, l) => s + l.annual * l.annualChange, 0) / plannedCost : null,
  };
}

/** Splits a scenario's patch into driver keys and section keys. */
export function splitPatch(patch: DriverPatch): { drivers: Partial<PlanDriversV5>; section: Partial<Record<SectionKey, number>> } {
  const drivers: Record<string, number> = {};
  const section: Record<string, number> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    (isSectionKey(k) ? section : drivers)[k] = v;
  }
  return { drivers: drivers as Partial<PlanDriversV5>, section: section as Partial<Record<SectionKey, number>> };
}

/** The drivers and section a commercial-mode run uses: the plan's, patched by the scenario. */
export function effectiveCommercial(inputs: PlanInputsV2, scenario?: PlanScenario): { drivers: PlanDriversV5; commercial: CommercialSection } {
  const { drivers, section } = splitPatch(scenario?.drivers ?? {});
  return {
    drivers: { ...inputs.operating.drivers, ...drivers },
    commercial: Object.keys(section).length ? patchSection(inputs.commercial, section) : inputs.commercial,
  };
}

/** The terms the providers read for a commercial-mode run. */
export const commercialTerms = (drivers: Pick<PlanDriversV5, "collectionLag">, commercial: CommercialSection): CommercialTerms => toTerms(commercial, drivers.collectionLag);

/**
 * Checks a commercial section: the fee and cost validators (duplicate IDs
 * included), a positive contracted fee and the funding choice. Throws an
 * Error naming the first problem, never a value.
 */
export function validateCommercial(section: CommercialSection, collectionLag: number): void {
  const terms = toTerms(section, collectionLag);
  validateFeeTerms(terms);
  validateCostTerms(terms);
  if (feeBridge(terms).total <= 0) throw new Error("The contracted fee must be positive");
  if (terms.avoidedInvestment < 0 || !Number.isFinite(terms.avoidedInvestment)) throw new Error("Invalid avoided investment");
  const f = section.funding;
  if (f.mode !== "fixedSeed" && f.mode !== "autoSized") throw new Error("Funding mode must be fixed seed or auto-sized");
  if (!Number.isFinite(f.seedAmount) || f.seedAmount < 0) throw new Error("Invalid seed amount");
  if (!Number.isInteger(f.seedMonth) || f.seedMonth < 1 || f.seedMonth > 60) throw new Error("The seed month must be 1 to 60");
  if (!Number.isFinite(f.minimumLiquidity) || f.minimumLiquidity < 0) throw new Error("Invalid minimum liquidity");
}

/** One standard case (contract C6) as a change to a run's drivers and section; labels name the change, never a figure. */
export type CommercialCase = [label: string, apply: (run: { drivers: PlanDriversV5; commercial: CommercialSection }) => { drivers: PlanDriversV5; commercial: CommercialSection }];

const scaleLines = (s: CommercialSection, classes: string[], f: number): CommercialSection => ({
  ...s,
  costLines: s.costLines.map((l) => (classes.includes(l.classification) && !l.dedicated ? { ...l, annual: l.annual * f } : l)),
});

/**
 * The v5 cases for a plan, the same changes the investor lab runs
 * (sensitivityCases in investor-v5.ts) applied to the section's lines. A
 * catalog plan priced at the baseline becomes a single relative base fee.
 */
export function commercialCases(): CommercialCase[] {
  const d =
    (patch: (x: PlanDriversV5) => Partial<PlanDriversV5>): CommercialCase[1] =>
    (r) => ({ drivers: { ...r.drivers, ...patch(r.drivers) }, commercial: r.commercial });
  return [
    [
      "Price at the comparable baseline",
      (r) => {
        const p = r.commercial.pricing;
        if (p.basis === "relative") return { drivers: r.drivers, commercial: { ...r.commercial, pricing: { ...p, priceAdjustment: Math.min(0, p.priceAdjustment) } } };
        const base = r.commercial.components.find((c) => c.kind === "base");
        const component: FeeComponent = { id: base?.id ?? "base", kind: "base", billing: base?.billing ?? "sameMonth", ...(base?.advanceMonths ? { advanceMonths: base.advanceMonths } : {}) };
        return { drivers: r.drivers, commercial: { ...r.commercial, pricing: { ...p, basis: "relative", priceAdjustment: 0 }, components: [component] } };
      },
    ],
    ["Staffing and AI cost +15%", (r) => ({ drivers: r.drivers, commercial: scaleLines(r.commercial, ["personnel", "technology"], 1.15) })],
    ["Collection lag +1 month", d((x) => ({ collectionLag: x.collectionLag + 1 }))],
    ["Launch delay +3 months", d((x) => ({ launchDelay: Math.min(60, x.launchDelay + 3) }))],
    ["Activation ramp +3 months", d((x) => ({ activationRamp: Math.min(60, x.activationRamp + 3) }))],
    ["Central direct budget +15%", d((x) => ({ direct1: x.direct1 * 1.15, direct2: x.direct2 * 1.15 }))],
    ["Launch expense +$100K", d((x) => ({ launchExpense: x.launchExpense + 100 }))],
  ];
}
