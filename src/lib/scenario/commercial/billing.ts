/**
 * Billing terms, receipts and contract balances (task 075, contract C2.9).
 *
 * Earned revenue comes from the kernel and never depends on billing. Each fee
 * component is invoiced on its own term:
 *   - same month and arrears: invoiced in the month it is earned (at monthly
 *     granularity the two coincide; arrears marks work billed after delivery);
 *   - advance: one invoice per block of `advanceMonths`, for what the plan
 *     earns in that block, issued the month before the block starts (month 1
 *     at the earliest). Blocks are cut at the horizon.
 * Receipts follow invoices by the cohort's collection lag. Per cohort (one
 * contract), billed less earned to date is a contract liability when positive
 * and a contract asset when negative; cohorts are never netted against each
 * other. Pure; no figures.
 */
import { HORIZON, type KernelMonth } from "./kernel";
import type { BillingMonth, BillingTerm, FeeComponent } from "./types";

export type CohortBilling = {
  /** The cohort's fee components, for their billing terms; legacy cohorts pass none (one same-month stream). */
  components: readonly Pick<FeeComponent, "id" | "billing" | "advanceMonths">[];
  collectionLag: number;
  /**
   * Engine 05.16: the cohort is still under contract after the horizon. Advance invoices issued within the horizon then bill the
   * months after it at the last month's amount, as the contract continues; otherwise the last advance invoice would be missing or
   * cut short only because the model stops. Omitted, nothing is billed past the horizon.
   */
  continues?: boolean;
};

export type BillingResult = {
  months: (BillingMonth & { month: number; earned: number })[];
  /** Per cohort, the same series, for statements and tests. */
  byCohort: Map<number, (BillingMonth & { month: number; earned: number })[]>;
};

const LEGACY_STREAM = "__total";

/**
 * Invoices for one stream of earned amounts (index 0 is month 1). `after` is the amount earned in each month past the end of
 * `earned` (0, the default, when nothing is earned after it); only advance invoices, which bill ahead, read it.
 */
export function invoices(earned: readonly number[], term: BillingTerm, advanceMonths = 1, after = 0): number[] {
  const billed = new Array<number>(earned.length).fill(0);
  if (term !== "advance") {
    earned.forEach((e, i) => (billed[i] = e));
    return billed;
  }
  if (!Number.isInteger(advanceMonths) || advanceMonths < 1 || advanceMonths > 12) throw new Error("Advance months must be 1 to 12");
  const first = earned.findIndex((e) => e !== 0);
  if (first < 0) return billed;
  // Each invoice is issued the month before the period it covers; the last one issued within the horizon may cover months past it.
  for (let start = first; start - 1 < earned.length && (start < earned.length || after !== 0); start += advanceMonths) {
    let amount = 0;
    for (let i = start; i < start + advanceMonths; i++) amount += i < earned.length ? earned[i] : after;
    billed[Math.max(0, start - 1)] += amount;
  }
  return billed;
}

/**
 * Billing for every cohort over the horizon. `rows` must come from
 * providerKernel(list, { detail: true }).
 */
export function billingSchedule(rows: readonly KernelMonth[], termsFor: (cohort: number) => CohortBilling): BillingResult {
  if (rows.some((r) => !r.detail)) throw new Error("Billing needs the kernel's per-cohort detail");
  const earnedBy = new Map<number, Map<string, number[]>>();
  const stream = (cohort: number, id: string) => {
    let c = earnedBy.get(cohort);
    if (!c) earnedBy.set(cohort, (c = new Map()));
    let s = c.get(id);
    if (!s) c.set(id, (s = new Array<number>(HORIZON).fill(0)));
    return s;
  };
  rows.forEach((r, i) => {
    for (const d of r.detail!) {
      const parts = d.fees.byComponent;
      if (parts && Object.keys(parts).length) for (const [id, v] of Object.entries(parts)) stream(d.cohort, id)[i] += v;
      else stream(d.cohort, LEGACY_STREAM)[i] += d.fees.total;
    }
  });

  const byCohort: BillingResult["byCohort"] = new Map();
  for (const [cohort, streams] of earnedBy) {
    const t = termsFor(cohort);
    if (!Number.isInteger(t.collectionLag) || t.collectionLag < 0) throw new Error(`Invalid collection lag for cohort ${cohort}`);
    const termOf = new Map(t.components.map((c) => [c.id, c]));
    const earned = new Array<number>(HORIZON).fill(0);
    const billed = new Array<number>(HORIZON).fill(0);
    for (const [id, e] of streams) {
      const c = termOf.get(id);
      if (!c && id !== LEGACY_STREAM) throw new Error(`No billing term for component ${id} of cohort ${cohort}`);
      const b = invoices(e, c?.billing ?? "sameMonth", c?.advanceMonths ?? 1, t.continues ? e[HORIZON - 1] : 0);
      for (let i = 0; i < HORIZON; i++) {
        earned[i] += e[i];
        billed[i] += b[i];
      }
    }
    let cumE = 0;
    let cumB = 0;
    let cumC = 0;
    const series = earned.map((e, i) => {
      const collected = i - t.collectionLag >= 0 ? billed[i - t.collectionLag] : 0;
      cumE += e;
      cumB += billed[i];
      cumC += collected;
      const position = cumB - cumE;
      return {
        month: i + 1,
        earned: e,
        billed: billed[i],
        collected,
        receivables: cumB - cumC,
        contractAssets: position < 0 ? -position : 0,
        contractLiabilities: position > 0 ? position : 0,
      };
    });
    byCohort.set(cohort, series);
  }

  const months = Array.from({ length: HORIZON }, (_, i) => {
    const m = { month: i + 1, earned: 0, billed: 0, collected: 0, receivables: 0, contractAssets: 0, contractLiabilities: 0 };
    for (const series of byCohort.values()) {
      const x = series[i];
      m.earned += x.earned;
      m.billed += x.billed;
      m.collected += x.collected;
      m.receivables += x.receivables;
      m.contractAssets += x.contractAssets;
      m.contractLiabilities += x.contractLiabilities;
    }
    return m;
  });
  return { months, byCohort };
}
