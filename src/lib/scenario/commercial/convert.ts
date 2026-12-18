/**
 * Converting an investor-v4 scenario to investor-v5 (BP-02 task 081, FR-77),
 * by the explicit mapping of contract C4 (projects/commercial-v2/notes/contracts.md):
 *
 * - kept (46 keys): copied unchanged;
 * - `transferable` becomes `comparableBaseline`; `discount` becomes a negative
 *   `priceAdjustment` on the relative basis;
 * - `initialMargin`, `directLaborShare` and `techShare` become explicit cost
 *   lines: with year-one fee F = transferable × (1 − discount/100) and cost
 *   C = F × (1 − initialMargin/100), personnel = F × directLaborShare/100,
 *   technology = F × techShare/100, other = C − personnel − technology;
 * - `portfolioMargin` becomes `smallCost` and `largeCost` (fee × (1 − margin));
 * - `feeDecline` is dropped: v5 has no automatic decline. The dropped value is
 *   returned so the converted scenario can say so;
 * - every new key takes its C4 conversion value; funding is auto-sized, as the
 *   v4 scenario showed.
 *
 * With no fee decline, the converted scenario reproduces its v4 network and
 * funding within 1e-6 K. Pure; no I/O; never logs a value.
 *
 * v4-only: reads investor-v4 inputs to convert them (BP-02 task 081).
 */
import type { InvestorInputs } from "../investor";
import {
  INVESTOR_V5_KEYS,
  V5_0503_DEFAULTS,
  V5_0504_DEFAULTS,
  V5_0505_DEFAULTS,
  V5_0506_DEFAULTS,
  V5_0507_DEFAULTS,
  V5_0508_DEFAULTS,
  V5_0509_DEFAULTS,
  V5_0510_DEFAULTS,
  V5_0511_DEFAULTS,
  V5_0512_DEFAULTS,
  V5_0513_DEFAULTS,
  V5_0514_DEFAULTS,
  V5_0515_DEFAULTS,
  V5_0517_DEFAULTS,
  V5_0518_DEFAULTS,
  V5_0519_DEFAULTS,
  V5_0521_DEFAULTS,
  V5_0523_DEFAULTS,
  V5_0524_DEFAULTS,
  V5_KEPT_KEYS,
  type InvestorV5Inputs,
} from "./types";

export type Conversion = {
  inputs: InvestorV5Inputs;
  /** The v4 annual fee decline that v5 does not carry, in percentage points; 0 when there was none. */
  droppedFeeDecline: number;
};

export function convertV4Inputs(a: InvestorInputs): Conversion {
  const F = a.transferable * (1 - a.discount / 100);
  const C = F * (1 - a.initialMargin / 100);
  const personnel = (F * a.directLaborShare) / 100;
  const technology = (F * a.techShare) / 100;
  const kept = Object.fromEntries(V5_KEPT_KEYS.map((k) => [k, a[k]]));
  const inputs = {
    ...kept,
    comparableBaseline: a.transferable,
    pricingBasis: 0,
    priceAdjustment: -a.discount,
    baseFee: F,
    optionFees: 0,
    includedUnits: 0,
    expectedUnits: 0,
    overageRate: 0,
    dedicatedLoadedCost: 0,
    dedicatedMarkup: 0,
    dedicatedInCost: 1,
    reimbursables: 0,
    credits: 0,
    feeEscalation: 0,
    avoidedInvestment: 0,
    costPersonnel: personnel,
    costTechnology: technology,
    // v4 validation keeps the remainder at zero or more; rounding never takes it below zero.
    costOther: Math.max(0, C - personnel - technology),
    smallCost: a.smallFee * (1 - a.portfolioMargin / 100),
    largeCost: a.largeFee * (1 - a.portfolioMargin / 100),
    resourceFloor: 0,
    assuranceCost: 0,
    readinessLag: 0,
    retirementLag: 0,
    baseBilling: 0,
    optionBilling: 0,
    advanceMonths: 1,
    fundingMode: 1,
    seedAmount: 0,
    seedMonth: 1,
    minimumLiquidity: 0,
    // Release 05.03 keys: their defaults, which add nothing a v4 scenario did not have.
    ...V5_0503_DEFAULTS,
    // Release 05.04 keys: every cohort Medium, launches from the plan, no target.
    ...V5_0504_DEFAULTS,
    ...V5_0505_DEFAULTS,
    ...V5_0506_DEFAULTS,
    ...V5_0507_DEFAULTS,
    ...V5_0508_DEFAULTS,
    ...V5_0509_DEFAULTS,
    ...V5_0510_DEFAULTS,
    ...V5_0511_DEFAULTS,
    ...V5_0512_DEFAULTS,
    ...V5_0513_DEFAULTS,
    ...V5_0514_DEFAULTS,
    ...V5_0515_DEFAULTS,
    ...V5_0517_DEFAULTS,
    ...V5_0518_DEFAULTS,
    ...V5_0519_DEFAULTS,
    ...V5_0521_DEFAULTS,
    ...V5_0523_DEFAULTS,
    ...V5_0524_DEFAULTS,
  } as InvestorV5Inputs;
  for (const k of INVESTOR_V5_KEYS) if (typeof inputs[k] !== "number") throw new Error(`Conversion left ${k} unset`);
  return { inputs, droppedFeeDecline: a.feeDecline };
}

/**
 * The id a converted shared scenario is stored under: the same time prefix, so
 * it lists in the same order, and a suffix fixed by the original id, so a
 * rerun finds it instead of writing a second copy.
 */
export function convertedSnapId(v4Id: string): string {
  if (!/^[0-9]{13}[0-9a-f]{8}$/.test(v4Id)) throw new Error("Invalid shared scenario id");
  const suffix = (parseInt(v4Id.slice(13), 16) ^ 0x5f5f5f5f) >>> 0;
  return `${v4Id.slice(0, 13)}${suffix.toString(16).padStart(8, "0")}`;
}
