/**
 * Adapters to the normalized CommercialTerms the providers read (contract C2.1, C7).
 * Pure; no figures. The investor adapter assumes inputs already validated by the
 * v5 engine; validateTerms checks the terms object itself.
 */
import { targetBaseFee } from "./fees";
import type { BillingTerm, CommercialSection, CommercialTerms, CostLine, FeeComponent, FundingMode, FundingTerms, InvestorV5Inputs, PricingBasis } from "./types";

const BILLING: readonly BillingTerm[] = ["sameMonth", "advance", "arrears"];

export const billingTerm = (code: number): BillingTerm => {
  const t = BILLING[code];
  if (!t || !Number.isInteger(code)) throw new Error("Billing term must be 0 (same month), 1 (advance) or 2 (arrears)");
  return t;
};

export const pricingBasis = (code: number): PricingBasis => {
  if (code === 0) return "relative";
  if (code === 1) return "catalogue";
  throw new Error("Pricing basis must be 0 (relative) or 1 (catalogue)");
};

export const fundingMode = (code: number): FundingMode => {
  if (code === 0) return "fixedSeed";
  if (code === 1) return "autoSized";
  throw new Error("Funding mode must be 0 (fixed seed) or 1 (auto-sized)");
};

/** The relative basis: a single base component at the baseline times one plus the adjustment. */
export const relativeFee = (comparableBaseline: number, priceAdjustment: number) => comparableBaseline * (1 + priceAdjustment / 100);

/**
 * Fee components from flat investor inputs. In the relative basis only the
 * base carries the fee (C2.2) and the target VCP does not apply: the price
 * adjustment is the price position there. In the catalog basis the base fee
 * is `baseFee` (a direct quote) or, with `targetVcpMode` 1, the base that
 * meets `targetVcp` (C2.2 amendment, BP-03 task 021).
 */
export function investorComponents(a: InvestorV5Inputs): FeeComponent[] {
  const baseTerm = billingTerm(a.baseBilling);
  const advance = { advanceMonths: a.advanceMonths };
  if (a.leverMode === 1) {
    // Release 05.08: existing operations at the operating savings, new capabilities at the premium; one rule for every size.
    // Release 05.23: the member's growth steps both fees up each anniversary; capability growth and its cap act on the capability fee.
    const list: FeeComponent[] = [{ id: "base", kind: "base", annual: existingFee(a), billing: baseTerm, ...advance, ...memberGrowthOf(a) }];
    if (a.capabilityPremium > 0) list.push({ id: "capability", kind: "option", annual: openingCapabilityFee(a), billing: baseTerm, ...advance, ...capabilityGrowthOf(a) });
    return list;
  }
  if (pricingBasis(a.pricingBasis) === "relative") {
    return [{ id: "base", kind: "base", annual: relativeFee(a.comparableBaseline, a.priceAdjustment), billing: baseTerm, ...advance }];
  }
  const list: FeeComponent[] = [];
  if (a.optionFees > 0) list.push({ id: "options", kind: "option", annual: a.optionFees, billing: billingTerm(a.optionBilling), ...advance });
  if (a.overageRate > 0 && a.expectedUnits > 0) {
    list.push({ id: "overage", kind: "overage", includedUnits: a.includedUnits, expectedUnits: a.expectedUnits, unitRate: a.overageRate, billing: "arrears" });
  }
  if (a.dedicatedLoadedCost > 0) {
    list.push({ id: "dedicated", kind: "dedicated", loadedCost: a.dedicatedLoadedCost, markup: a.dedicatedMarkup, billing: baseTerm, ...advance });
  }
  if (a.reimbursables > 0) list.push({ id: "reimbursables", kind: "reimbursable", annual: a.reimbursables, billing: "arrears" });
  if (a.credits > 0) list.push({ id: "credits", kind: "credit", annual: a.credits, billing: baseTerm, ...advance });
  // The base fee is the direct quote, or (task 021) initialized from the target VCP over the other components.
  const base = a.targetVcpMode === 1 ? targetBaseFee(a.comparableBaseline, a.targetVcp, list) : a.baseFee;
  return [{ id: "base", kind: "base", annual: base, billing: baseTerm, ...advance }, ...list];
}

/** Release 05.08: the existing-operations fee, today's spend less the operating savings. */
export const existingFee = (a: Pick<InvestorV5Inputs, "comparableBaseline" | "operatingSavings">) => a.comparableBaseline * (1 - a.operatingSavings / 100);
/** Release 05.08: the capability fee, the Value Capture Premium on today's spend. */
export const capabilityFee = (a: Pick<InvestorV5Inputs, "comparableBaseline" | "capabilityPremium">) => (a.comparableBaseline * a.capabilityPremium) / 100;

/** Release 05.23: compounding two annual rates, in percent. */
const compound = (p: number, q: number) => ((1 + p / 100) * (1 + q / 100) - 1) * 100;

type PassThrough = Pick<InvestorV5Inputs, "memberGrowth" | "growthPassThrough">;

/** Release 05.24: the part of the member's growth the fees pass on each year, percent: memberGrowth x growthPassThrough. */
export const passedGrowth = (a: PassThrough) => (a.memberGrowth * a.growthPassThrough) / 100;

/** Release 05.23: the base fee's growth, the member's growth as passed on (05.24); nothing when it is 0. */
const memberGrowthOf = (a: PassThrough): Pick<FeeComponent, "growth"> => (passedGrowth(a) ? { growth: passedGrowth(a) } : {});

/** Release 05.23: the capability fee's ceiling, capabilityCap% of the comparable spend growing with the fee's share of the member's growth; null without a cap. */
const capabilityCapOf = (a: Pick<InvestorV5Inputs, "comparableBaseline" | "capabilityCap"> & PassThrough) =>
  a.capabilityCap > 0 ? { annual: (a.comparableBaseline * a.capabilityCap) / 100, growth: passedGrowth(a) } : null;

/** Release 05.23: the capability fee's growth (the member's as passed on, and its own, compounded) and cap; nothing when neither is set. */
function capabilityGrowthOf(a: Pick<InvestorV5Inputs, "comparableBaseline" | "capabilityCap" | "capabilityGrowth"> & PassThrough): Pick<FeeComponent, "growth" | "cap"> {
  const passed = passedGrowth(a);
  const growth = passed || a.capabilityGrowth ? compound(passed, a.capabilityGrowth) : 0;
  const cap = capabilityCapOf(a);
  return { ...(growth ? { growth } : {}), ...(cap ? { cap } : {}) };
}

/** Release 05.23: the capability fee in contract year 0, at most its cap. */
export const openingCapabilityFee = (a: Pick<InvestorV5Inputs, "comparableBaseline" | "capabilityPremium" | "capabilityCap"> & PassThrough) => {
  const cap = capabilityCapOf(a);
  return cap ? Math.min(capabilityFee(a), cap.annual) : capabilityFee(a);
};

/** Release 05.23: the month after go-live the pooled work moves; 0 is the end of the transformation period. */
export const poolStartOf = (a: Pick<InvestorV5Inputs, "poolStart" | "transformationMonths" | "transformationLead">) =>
  a.poolStart > 0 ? a.poolStart : Math.max(0, a.transformationMonths - a.transformationLead);

/**
 * Release 05.08 cost lines: existing operations from the firm's own spend on
 * the transformation path, and new capabilities at their share of the
 * capability fee, escalating with it. Existing operations are classed as
 * "other" (the firm's whole operating cost base), capabilities as
 * "technology".
 */
function leverCostLines(a: InvestorV5Inputs): CostLine[] {
  const lines: CostLine[] = [
    {
      id: "existing",
      label: "Existing operations",
      classification: "other",
      driver: "activation",
      annual: a.comparableBaseline,
      annualChange: 0,
      // Release 05.13: lead months of the path are done during onboarding, before go-live.
      path: { reduction: a.transformationReduction, months: a.transformationMonths, ongoing: a.ongoingEfficiency, lead: a.transformationLead },
      // Model review 2026-12-15 (F6): the firm's operations move over as scope activates, so their cost follows scope with no floor;
      // the delivery floor stays on Spaarke's own capability cost, staffed ahead of revenue.
      followsActivation: true,
      // Release 05.23: only the variable part of delivery grows with the member's demand.
      ...(a.memberGrowth && a.variableShareMlo ? { growth: (a.memberGrowth * a.variableShareMlo) / 100 } : {}),
      ...(a.pooledShare > 0 ? { pool: { share: a.pooledShare, efficiency: a.pooledEfficiency, start: poolStartOf(a) } } : {}),
    },
  ];
  // Release 05.10 (financial spec, cost separation): an own annual cost, when set, replaces the share of the fee,
  // so a change to the fee no longer moves the cost. It does not escalate with the fee.
  const own = a.capabilityCost > 0;
  if (a.capabilityPremium > 0 && (own || a.capabilityCostShare > 0)) {
    lines.push({
      id: "capability",
      label: "New capabilities",
      classification: "technology",
      driver: "activation",
      annual: own ? a.capabilityCost : (openingCapabilityFee(a) * a.capabilityCostShare) / 100,
      annualChange: own ? 0 : a.feeEscalation,
      // Release 05.23: the share of the fee follows the fee's growth and cap; an own annual cost does not.
      ...(own ? {} : shareOfGrowth(capabilityGrowthOf(a), a.capabilityCostShare)),
    });
  }
  return lines;
}

/** Release 05.23: a cost at a share of a fee follows the fee's growth, and its cap scaled by the share. */
const shareOfGrowth = (x: Pick<FeeComponent, "growth" | "cap">, share: number): Pick<CostLine, "growth" | "cap"> => ({
  ...(x.growth ? { growth: x.growth } : {}),
  ...(x.cap ? { cap: { annual: (x.cap.annual * share) / 100, growth: x.cap.growth } } : {}),
});

/** Cost lines from flat investor inputs: three planned lines, plus dedicated capacity when not already in personnel (C2.5, C2.6). */
export function investorCostLines(a: InvestorV5Inputs): CostLine[] {
  if (a.leverMode === 1) return leverCostLines(a);
  const change = -a.costDecline;
  const lines: CostLine[] = [
    { id: "personnel", label: "Personnel", classification: "personnel", driver: "activation", annual: a.costPersonnel, annualChange: change },
    { id: "technology", label: "Technology", classification: "technology", driver: "activation", annual: a.costTechnology, annualChange: change },
    { id: "other", label: "Other direct", classification: "other", driver: "activation", annual: a.costOther, annualChange: change },
  ];
  if (a.dedicatedInCost === 0 && a.dedicatedLoadedCost > 0 && pricingBasis(a.pricingBasis) === "catalogue") {
    lines.push({
      id: "dedicated",
      label: "Dedicated capacity",
      classification: "personnel",
      driver: "activation",
      annual: a.dedicatedLoadedCost,
      annualChange: 0,
      dedicated: true,
    });
  }
  return lines;
}

export function toTermsFromInvestor(a: InvestorV5Inputs): CommercialTerms {
  const levers = a.leverMode === 1;
  return {
    // Release 05.08: the levers build the fee from components, so they read as the catalog basis.
    basis: levers ? "catalogue" : pricingBasis(a.pricingBasis),
    comparableBaseline: a.comparableBaseline,
    priceAdjustment: levers ? 0 : a.priceAdjustment,
    feeEscalation: a.feeEscalation,
    components: investorComponents(a),
    costLines: investorCostLines(a),
    floors: {
      deliveryFloor: a.deliveryFloor,
      // One clock under the levers: no resource floor and no readiness or retirement lag.
      resourceFloor: levers ? 0 : a.resourceFloor,
      assuranceCost: a.assuranceCost,
      readinessLag: levers ? 0 : a.readinessLag,
      retirementLag: levers ? 0 : a.retirementLag,
    },
    collectionLag: a.collectionLag,
    avoidedInvestment: a.avoidedInvestment,
  };
}

export function fundingFromInvestor(a: InvestorV5Inputs): FundingTerms {
  return {
    mode: fundingMode(a.fundingMode),
    seedAmount: a.seedAmount,
    seedMonth: a.seedMonth,
    minimumLiquidity: a.minimumLiquidity,
    reserve: a.reserve,
    openingCash: a.openingCash,
  };
}

/**
 * The BP-01 commercial section seeded from flat investor inputs (C7): the same
 * components, cost lines, floors and funding choice the investor lab runs.
 */
export function sectionFromInvestor(a: InvestorV5Inputs): CommercialSection {
  const t = toTermsFromInvestor(a);
  const f = fundingFromInvestor(a);
  return {
    pricing: { basis: t.basis, comparableBaseline: t.comparableBaseline, priceAdjustment: t.priceAdjustment, feeEscalation: t.feeEscalation },
    components: t.components.map((c) => ({ ...c })),
    costLines: t.costLines.map((l) => ({ ...l })),
    floors: { ...t.floors },
    funding: { mode: f.mode, seedAmount: f.seedAmount, seedMonth: f.seedMonth, minimumLiquidity: f.minimumLiquidity },
    avoidedInvestment: t.avoidedInvestment,
  };
}

/**
 * A plan's commercial section as the terms the providers read (C7). In the
 * relative basis the base fee is always the baseline times one plus the
 * adjustment, so a change to either flows to the fee. The fee and cost
 * validators refuse duplicate IDs.
 */
export function toTerms(section: CommercialSection, collectionLag: number): CommercialTerms {
  const p = section.pricing;
  const components =
    p.basis === "relative"
      ? section.components.map((c) => (c.kind === "base" ? { ...c, annual: relativeFee(p.comparableBaseline, p.priceAdjustment) } : { ...c }))
      : section.components.map((c) => ({ ...c }));
  return {
    basis: p.basis,
    comparableBaseline: p.comparableBaseline,
    priceAdjustment: p.priceAdjustment,
    feeEscalation: p.feeEscalation,
    components,
    costLines: section.costLines.map((l) => ({ ...l })),
    floors: { ...section.floors },
    collectionLag,
    avoidedInvestment: section.avoidedInvestment,
  };
}

/**
 * Legacy-equivalent v5 terms for a v4 scenario, for parity checks only (FR-70):
 * the relative basis at the v4 discount, the v4 fee decline as a negative
 * explicit escalation, and one cost line at the v4 margin with the v4 cost
 * decline. Saved scenarios convert by contract C4 instead, which drops the decline.
 */
export function legacyEquivalentTerms(a: {
  // v4-only: the investor-v4 fields, named here only to map or drop them (contract C4).
  transferable: number;
  discount: number;
  feeDecline: number;
  initialMargin: number;
  costDecline: number;
  deliveryFloor: number;
  collectionLag: number;
}): CommercialTerms {
  const fee = relativeFee(a.transferable, -a.discount);
  return {
    basis: "relative",
    comparableBaseline: a.transferable,
    priceAdjustment: -a.discount,
    feeEscalation: -a.feeDecline,
    components: [{ id: "base", kind: "base", annual: fee, billing: "sameMonth" }],
    costLines: [
      { id: "delivery", label: "Delivery", classification: "personnel", driver: "activation", annual: fee * (1 - a.initialMargin / 100), annualChange: -a.costDecline },
    ],
    floors: { deliveryFloor: a.deliveryFloor, resourceFloor: 0, assuranceCost: 0, readinessLag: 0, retirementLag: 0 },
    collectionLag: a.collectionLag,
    avoidedInvestment: 0,
  };
}
