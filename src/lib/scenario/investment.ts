/**
 * Enterprise & Investment Value (R6), the investment module. Spaarke staff
 * only until decision M6 releases it: no investor route, client component or
 * investor bundle imports this file (guarded in
 * src/components/scenario/import-graph.test.ts). Pure: no React, no storage.
 *
 * It reads the engine's outputs (Year 5 operating EBITDA, closing cash and the
 * funding summary) and never feeds anything back into the engine.
 *
 * Every output is analysis: an illustrative valuation range and an ownership
 * and proceeds bridge, not a valuation opinion and not the terms of any
 * instrument. SAFE terms, multiples and the holding period are not approved.
 *
 * Formulas (design v02, R6):
 * - Enterprise value: EV = EBITDA x multiple, floored at zero. When EBITDA is
 *   zero or negative the multiple has no meaning, so EV is 0 (the floor rule)
 *   and the cell is flagged `evFloored`.
 * - Equity value: max(0, EV - net debt). Net debt follows the chosen
 *   treatment (see `NetDebtTreatment`). EV at or below net debt gives zero
 *   equity, zero proceeds, MOIC 0 and IRR -100%.
 * - SAFE ownership at the cap: post-money cap, amount / cap; pre-money cap,
 *   amount / (cap + amount). With a priced round and a SAFE discount, the
 *   conversion valuation is the lower of the cap and the round's valuation
 *   times (1 - SAFE discount), on the same basis.
 * - Post-dilution ownership: ownership x product(1 - issuance fraction), over
 *   the option pool increase and each later round, one issuance at a time
 *   (the staff dilution illustration's formula, reused). The SAFE's own
 *   dilution is not counted again.
 * - Proceeds = post-dilution ownership x equity value; MOIC = proceeds /
 *   amount; simple IRR = MOIC^(1 / years) - 1 for a single exit cash flow.
 */
import { dilution } from "./investor-dilution";
import type { InvestorV5Outputs } from "./investor-v5";

/** The engine year whose operating EBITDA the multiples apply to. */
export const EBITDA_YEAR = 5;

export const QUALIFICATIONS = [
  "Illustrative analysis, not a valuation opinion.",
  "Multiples are an analytical range, not market comparables.",
  "Ownership and proceeds are simplified: no preferences, transaction costs, follow-on rounds or dated waterfall. Actual results depend on the governing instrument and the full capitalization table.",
  "SAFE terms, multiples and the holding period are not approved.",
  "Total loss is possible.",
] as const;

export const EV_FLOOR_RULE = "Enterprise value is floored at zero: when operating EBITDA is zero or negative, an EBITDA multiple has no meaning and enterprise value is shown as 0.";

/**
 * How net debt at exit is set.
 * - `model`: net debt = -(Year 5 closing cash); the engine carries no debt, so
 *   positive closing cash is net cash and adds to equity value.
 * - `modelDebtOnly`: as `model`, but net cash is not credited (net debt never
 *   below zero).
 * - `override`: the stated `netDebtOverride` (negative for net cash).
 */
export type NetDebtTreatment = "model" | "modelDebtOnly" | "override";

export type InvestmentInputs = {
  /** EV / EBITDA multiples, an analytical range: low < mid < high, all above zero. */
  multiples: { low: number; mid: number; high: number };
  netDebt: NetDebtTreatment;
  /** Required with `override` only; same currency unit as the engine. */
  netDebtOverride?: number;
  /** SAFE amount, same currency unit as the engine. */
  safeAmount: number;
  /** Valuation cap, same unit. */
  valuationCap: number;
  /** Whether the cap is a post-money or a pre-money valuation (the ownership basis). */
  capBasis: "postMoney" | "preMoney";
  /** Optional SAFE discount, percent 0 to below 100. Applies only with `pricedRoundValuation`. */
  safeDiscount?: number;
  /** Optional valuation of the priced round the SAFE converts in, on the cap's basis. */
  pricedRoundValuation?: number;
  /** Optional fully diluted shares before conversion; adds share counts to the output. */
  preMoneyShares?: number;
  /** Option pool increase at or after conversion, percent of post-issuance equity (0 for none). */
  optionPoolIncrease: number;
  /** Later rounds before exit, each a percent of post-issuance equity ([] for none). */
  laterRoundDilution: number[];
  /** Years from the investment date to the exit, above 0 and at most 15. */
  exitYears: number;
};

/** One EBITDA case read from an engine run (the scenario, optionally a downside). */
export type EbitdaCase = {
  analysis: true;
  label: string;
  year: typeof EBITDA_YEAR;
  ebitda: number;
  /** Year 5 closing cash. */
  cashEnd: number;
  funding: { mode: string; seedAmount: number; autoRaise24: number; troughCash: number };
};

export class InvestmentInputError extends Error {}

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function need(ok: boolean, message: string): void {
  if (!ok) throw new InvestmentInputError(message);
}

/**
 * Validates investment inputs and returns them typed. Throws an
 * InvestmentInputError naming the field; nothing is defaulted except the
 * documented optional fields (no SAFE discount, no priced round, no share count).
 */
export function validateInvestmentInputs(raw: unknown): InvestmentInputs {
  need(typeof raw === "object" && raw !== null && !Array.isArray(raw), "Investment inputs must be an object");
  const r = raw as Record<string, unknown>;
  const m = r.multiples as Record<string, unknown> | undefined;
  need(typeof m === "object" && m !== null, "multiples must give low, mid and high");
  for (const k of ["low", "mid", "high"] as const) need(finite(m![k]) && (m![k] as number) > 0 && (m![k] as number) <= 100, `multiples.${k} must be above 0 and at most 100`);
  const multiples = { low: m!.low as number, mid: m!.mid as number, high: m!.high as number };
  need(multiples.low < multiples.mid && multiples.mid < multiples.high, "multiples must rise from low to mid to high");

  need(r.netDebt === "model" || r.netDebt === "modelDebtOnly" || r.netDebt === "override", "netDebt must be model, modelDebtOnly or override");
  const netDebt = r.netDebt as NetDebtTreatment;
  if (netDebt === "override") need(finite(r.netDebtOverride), "netDebtOverride must be a number with the override treatment");
  else need(r.netDebtOverride === undefined, "netDebtOverride is for the override treatment only");

  need(finite(r.safeAmount) && (r.safeAmount as number) > 0, "safeAmount must be above 0");
  need(finite(r.valuationCap) && (r.valuationCap as number) > 0, "valuationCap must be above 0");
  need(r.capBasis === "postMoney" || r.capBasis === "preMoney", "capBasis must be postMoney or preMoney");
  if (r.capBasis === "postMoney") need((r.safeAmount as number) < (r.valuationCap as number), "safeAmount must be below a post-money valuationCap");

  if (r.safeDiscount !== undefined) {
    need(finite(r.safeDiscount) && (r.safeDiscount as number) >= 0 && (r.safeDiscount as number) < 100, "safeDiscount must be 0 to below 100 percent");
    need(r.pricedRoundValuation !== undefined, "safeDiscount needs pricedRoundValuation");
  }
  if (r.pricedRoundValuation !== undefined) {
    need(finite(r.pricedRoundValuation) && (r.pricedRoundValuation as number) > 0, "pricedRoundValuation must be above 0");
    need(r.safeDiscount !== undefined, "pricedRoundValuation needs a safeDiscount (0 for none)");
  }
  if (r.preMoneyShares !== undefined) need(finite(r.preMoneyShares) && (r.preMoneyShares as number) > 0, "preMoneyShares must be above 0");

  need(finite(r.optionPoolIncrease) && (r.optionPoolIncrease as number) >= 0 && (r.optionPoolIncrease as number) < 100, "optionPoolIncrease must be 0 to below 100 percent");
  need(Array.isArray(r.laterRoundDilution) && (r.laterRoundDilution as unknown[]).length <= 10, "laterRoundDilution must be a list of at most 10 percents");
  (r.laterRoundDilution as unknown[]).forEach((d, i) => need(finite(d) && d >= 0 && d < 100, `laterRoundDilution ${i + 1} must be 0 to below 100 percent`));
  need(finite(r.exitYears) && (r.exitYears as number) > 0 && (r.exitYears as number) <= 15, "exitYears must be above 0 and at most 15");

  return {
    multiples,
    netDebt,
    ...(netDebt === "override" ? { netDebtOverride: r.netDebtOverride as number } : {}),
    safeAmount: r.safeAmount as number,
    valuationCap: r.valuationCap as number,
    capBasis: r.capBasis as InvestmentInputs["capBasis"],
    ...(r.safeDiscount !== undefined ? { safeDiscount: r.safeDiscount as number, pricedRoundValuation: r.pricedRoundValuation as number } : {}),
    ...(r.preMoneyShares !== undefined ? { preMoneyShares: r.preMoneyShares as number } : {}),
    optionPoolIncrease: r.optionPoolIncrease as number,
    laterRoundDilution: [...(r.laterRoundDilution as number[])],
    exitYears: r.exitYears as number,
  };
}

/** Reads one EBITDA case from an engine run: Year 5 operating EBITDA, closing cash and the funding summary. */
export function readEngine(outputs: Pick<InvestorV5Outputs, "network">, label: string): EbitdaCase {
  const y = outputs.network.annual[EBITDA_YEAR - 1];
  const f = outputs.network.funding;
  if (!y || !finite(y.ebitda) || !finite(y.cashEnd)) throw new InvestmentInputError(`The engine run has no Year ${EBITDA_YEAR} EBITDA`);
  return {
    analysis: true,
    label,
    year: EBITDA_YEAR,
    ebitda: y.ebitda,
    cashEnd: y.cashEnd,
    funding: { mode: f.mode, seedAmount: f.seedAmount, autoRaise24: f.autoRaise24, troughCash: f.troughCash },
  };
}

export type MultipleLevel = "low" | "mid" | "high";

export type ValuationCell = {
  analysis: true;
  caseLabel: string;
  level: MultipleLevel;
  multiple: number;
  ebitda: number;
  enterpriseValue: number;
  /** True when EBITDA was zero or negative and the floor rule set EV to 0. */
  evFloored: boolean;
  netDebt: number;
  equityValue: number;
  proceeds: number;
  moic: number;
  /** Simple annual IRR as a fraction (-1 is -100%). */
  irr: number;
};

export type OwnershipBridge = {
  analysis: true;
  capBasis: InvestmentInputs["capBasis"];
  /** Fractions of fully diluted equity. */
  atCap: number;
  /** Ownership at the discounted round price, when that is lower than the cap; otherwise null. */
  withDiscount: number | null;
  conversionBasis: "cap" | "discountedRound";
  atConversion: number;
  afterOptionPool: number;
  postDilution: number;
  /** One entry per dilution step, in order: the option pool, then each later round. */
  steps: { label: string; issuance: number; before: number; after: number }[];
  shares: { preMoney: number; conversion: number; postMoney: number } | null;
};

export type InvestmentOutputs = {
  analysis: true;
  ebitdaYear: typeof EBITDA_YEAR;
  inputs: InvestmentInputs;
  cases: EbitdaCase[];
  ownership: OwnershipBridge;
  /** matrix[case][level]: one row per EBITDA case, one cell per multiple. */
  matrix: ValuationCell[][];
  qualifications: readonly string[];
  evFloorRule: string;
};

const LEVELS: MultipleLevel[] = ["low", "mid", "high"];

/** Ownership on the cap's basis for an amount converting at a valuation. */
function ownershipAt(amount: number, valuation: number, basis: InvestmentInputs["capBasis"]): number {
  return basis === "postMoney" ? amount / valuation : amount / (valuation + amount);
}

export function ownershipBridge(i: InvestmentInputs): OwnershipBridge {
  const atCap = ownershipAt(i.safeAmount, i.valuationCap, i.capBasis);
  let withDiscount: number | null = null;
  if (i.pricedRoundValuation !== undefined && i.safeDiscount !== undefined) {
    const discounted = i.pricedRoundValuation * (1 - i.safeDiscount / 100);
    if (discounted < i.valuationCap) {
      need(i.capBasis === "preMoney" || discounted > i.safeAmount, "The discounted round valuation must exceed safeAmount on a post-money basis");
      withDiscount = ownershipAt(i.safeAmount, discounted, i.capBasis);
    }
  }
  const atConversion = withDiscount ?? atCap;
  const steps: OwnershipBridge["steps"] = [];
  let o = atConversion;
  const issue = (label: string, pct: number) => {
    // The staff dilution illustration: one issuance as a percent of post-issuance equity.
    const after = dilution({ investorOwnership: o * 100, memberEquityPool: pct }).after / 100;
    steps.push({ label, issuance: pct / 100, before: o, after });
    o = after;
  };
  issue("Option pool increase", i.optionPoolIncrease);
  const afterOptionPool = o;
  i.laterRoundDilution.forEach((pct, n) => issue(`Later round ${n + 1}`, pct));
  const shares =
    i.preMoneyShares === undefined
      ? null
      : {
          preMoney: i.preMoneyShares,
          conversion: (atConversion * i.preMoneyShares) / (1 - atConversion),
          postMoney: i.preMoneyShares / (1 - atConversion),
        };
  return {
    analysis: true,
    capBasis: i.capBasis,
    atCap,
    withDiscount,
    conversionBasis: withDiscount === null ? "cap" : "discountedRound",
    atConversion,
    afterOptionPool,
    postDilution: o,
    steps,
    shares,
  };
}

export function netDebtOf(i: InvestmentInputs, c: EbitdaCase): number {
  if (i.netDebt === "override") return i.netDebtOverride as number;
  const fromModel = -c.cashEnd;
  return i.netDebt === "modelDebtOnly" ? Math.max(0, fromModel) : fromModel;
}

/** Simple annual IRR for one cash flow out and one back: MOIC^(1/years) - 1 (-1 when MOIC is 0). */
export function simpleIrr(moic: number, years: number): number {
  if (moic <= 0) return -1;
  return Math.pow(moic, 1 / years) - 1;
}

/**
 * The R6 analysis: the valuation matrix (multiples x EBITDA cases) and the
 * ownership and proceeds bridge. `cases` holds the scenario's case first and,
 * optionally, a downside; each comes from `readEngine`.
 */
export function investment(raw: InvestmentInputs, cases: EbitdaCase[]): InvestmentOutputs {
  const inputs = validateInvestmentInputs(raw);
  need(cases.length >= 1 && cases.length <= 4, "Give one to four EBITDA cases");
  for (const c of cases) need(c.analysis === true && c.year === EBITDA_YEAR && finite(c.ebitda) && finite(c.cashEnd), `EBITDA case ${c.label} must come from readEngine`);
  const ownership = ownershipBridge(inputs);
  const matrix = cases.map((c) =>
    LEVELS.map((level): ValuationCell => {
      const multiple = inputs.multiples[level];
      const evFloored = c.ebitda <= 0;
      const enterpriseValue = evFloored ? 0 : c.ebitda * multiple;
      const netDebt = netDebtOf(inputs, c);
      const equityValue = Math.max(0, enterpriseValue - netDebt);
      const proceeds = ownership.postDilution * equityValue;
      const moic = proceeds / inputs.safeAmount;
      return {
        analysis: true,
        caseLabel: c.label,
        level,
        multiple,
        ebitda: c.ebitda,
        enterpriseValue,
        evFloored,
        netDebt,
        equityValue,
        proceeds,
        moic,
        irr: simpleIrr(moic, inputs.exitYears),
      };
    }),
  );
  return { analysis: true, ebitdaYear: EBITDA_YEAR, inputs, cases, ownership, matrix, qualifications: QUALIFICATIONS, evFloorRule: EV_FLOOR_RULE };
}
