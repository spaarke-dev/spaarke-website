/**
 * Quarter and year roll-ups (BP-01 FR-56, task 048): flows sum over the
 * period, balances take its last month. Ratios are recomputed from the
 * aggregates, never summed or averaged.
 */
import { ACCOUNTS, rollupOf, type AccountId, type PeriodKind, type StatementPeriod } from "./types";

export function rollUp(months: StatementPeriod[], kind: Exclude<PeriodKind, "month">): StatementPeriod[] {
  const size = kind === "quarter" ? 3 : 12;
  const out: StatementPeriod[] = [];
  for (let start = 0; start + size <= months.length; start += size) {
    const span = months.slice(start, start + size);
    const last = span[span.length - 1];
    const values = Object.fromEntries(
      ACCOUNTS.map((a) => [a.id, rollupOf(a.id) === "balance" ? last.values[a.id] : span.reduce((s, m) => s + m.values[a.id], 0)]),
    ) as Record<AccountId, number>;
    out.push({ kind, index: out.length + 1, firstMonth: span[0].firstMonth, lastMonth: last.lastMonth, values });
  }
  return out;
}

/** A ratio from a period's aggregates, in percent; null when the base is zero. */
export const ratio = (p: StatementPeriod, numerator: AccountId, base: AccountId): number | null =>
  p.values[base] === 0 ? null : (p.values[numerator] / p.values[base]) * 100;

export const margins = (p: StatementPeriod) => ({
  gross: ratio(p, "pl.gross", "pl.revenue.external"),
  ebitda: ratio(p, "pl.ebitda", "pl.revenue.external"),
  net: ratio(p, "pl.netIncome", "pl.revenue.external"),
});
