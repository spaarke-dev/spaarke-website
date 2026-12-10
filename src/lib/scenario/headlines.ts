/**
 * The headline figures the Scenario Walkthrough (FR-44) and the assistant's
 * what-if answers (FR-40) show, read straight from the engine's outputs: the
 * same numbers the lab's views show, never recomputed elsewhere.
 */
import { annualFee, maturity, member, network, validate, type InvestorInputs } from "./investor";

export type Headlines = {
  /** Year-one MLO fee, $K. */
  fee: number;
  /** Annual member savings, Year 1, $K. */
  savings: number;
  /** Profit per partner with MLO, Year 1, $K. */
  partnerProfit: number;
  /** Five-year cumulative member savings, $K. */
  cumulative: number;
  /** One Firm-MSO's Year 1 gross profit, $K. */
  msoGross: number;
  /** Operating Firm-MSOs at the end of Year 5. */
  firms5: number;
  /** Year 5 recognized revenue, $K. */
  revenue5: number;
  /** 24-month financing (modeled new financing), $K. */
  financing: number;
};

export type HeadlineKey = keyof Headlines;

/** The headline figures, or the engine's message when the assumptions conflict. */
export function headlines(a: InvestorInputs): { ok: true; h: Headlines } | { ok: false; error: string } {
  try {
    validate(a);
    const m = member(a);
    const n = network(a);
    return {
      ok: true,
      h: {
        fee: annualFee(a),
        savings: m[0].saving,
        partnerProfit: m[0].partnerAfter,
        cumulative: m[4].cumulative,
        msoGross: maturity(a)[0].gross,
        firms5: n.annual[4].live,
        revenue5: n.annual[4].revenue,
        financing: n.raise,
      },
    };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}
