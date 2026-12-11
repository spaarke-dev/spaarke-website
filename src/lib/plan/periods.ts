/**
 * Display periods for the Operating plan grids (BP-01 FR-61, task 052). A
 * flow sums over its period; a point-in-time value (headcount, a balance,
 * annualized fees) takes the period's last month. Display only: the engine
 * always runs monthly.
 */

import { HORIZON_MONTHS, type Series } from "./types";
import { yearLabels } from "./overview";

export type Period = "month" | "quarter" | "year";
export type Rule = "flow" | "point";

const SIZE: Record<Period, number> = { month: 1, quarter: 3, year: 12 };

export function periodize(values: readonly number[], period: Period, rule: Rule): number[] {
  const size = SIZE[period];
  const out: number[] = [];
  for (let start = 0; start + size <= values.length; start += size) {
    const span = values.slice(start, start + size);
    out.push(rule === "point" ? span[span.length - 1] : span.reduce((s, v) => s + v, 0));
  }
  return out;
}

/** The horizon total of a row: flows sum, points take month 60. */
export const horizonTotal = (values: readonly number[], rule: Rule): number => (rule === "point" ? values[values.length - 1] : values.reduce((s, v) => s + v, 0));

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Column labels: calendar months once the fiscal start is set, else M1 to M60. */
export function periodLabels(period: Period, fiscalStart: string | null): string[] {
  const years = yearLabels(fiscalStart);
  if (period === "year") return years;
  if (period === "quarter") return Array.from({ length: 20 }, (_, i) => `Q${(i % 4) + 1} ${years[Math.floor(i / 4)]}`);
  if (!fiscalStart) return Array.from({ length: HORIZON_MONTHS }, (_, i) => `M${i + 1}`);
  const [y, m] = fiscalStart.split("-").map(Number);
  return Array.from({ length: HORIZON_MONTHS }, (_, i) => {
    const k = m - 1 + i;
    return `${MONTH_NAMES[k % 12]} ${y + Math.floor(k / 12)}`;
  });
}

/** Launch months as counts per month, and back: one entry per launch. */
export function launchCounts(months: readonly number[]): Series {
  const counts = new Array<number>(HORIZON_MONTHS).fill(0);
  for (const m of months) if (m >= 1 && m <= HORIZON_MONTHS) counts[m - 1] += 1;
  return counts;
}

export function launchMonths(counts: readonly number[], beyond: readonly number[] = []): number[] {
  return [...counts.flatMap((c, i) => new Array<number>(Math.max(0, Math.round(c))).fill(i + 1)), ...beyond.filter((m) => m > HORIZON_MONTHS)];
}
