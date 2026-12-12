/**
 * Levers: named, tested rules that turn one plain input ("100 member firms by
 * Year 5", "a central budget 20% above plan") into assumption changes. One
 * library serves the Scenario Walkthrough (FR-44), Ask Spaarke and the
 * connector (FR-40); see projects/engagement-method/notes/what-if-catalog.md.
 *
 * Levers only set assumptions. Every figure still comes from the engine.
 */
import type { InvestorInputs } from "./investor";

/**
 * The inputs the shared levers read. Both engines (investor-v4 and
 * investor-v5) keep them under the same names, so one library serves both.
 */
const LAUNCH_KEYS = ["launches1", "launches2", "launches3", "launches4", "launches5"] as const;
export type LeverInputs = Record<(typeof LAUNCH_KEYS)[number] | "direct1" | "direct2", number>;

export type LeverResult<T extends object = InvestorInputs> = { ok: true; patch: Partial<T> } | { ok: false; reason: string };

/**
 * The most new Firm-MSOs the lab allows in each year (Ralph, 2026-12-09:
 * room for 500 member firms by Year 5). The lab's sliders use the same limits.
 */
export const LAUNCH_MAX = [25, 50, 100, 150, 250] as const;

/** The largest network size the `network-size` lever accepts by Year 5. */
export const NETWORK_MAX = 500;

/** Member firms (one member firm is one Firm-MSO) launched by the end of Year `year`. */
export function firmsBy(a: LeverInputs, year = 5): number {
  return LAUNCH_KEYS.slice(0, year).reduce((s, k) => s + a[k], 0);
}

/** Whole numbers in proportion to `weights` that add up to exactly `total` (largest remainder). */
function apportion(weights: number[], total: number): number[] {
  const sum = weights.reduce((s, w) => s + w, 0);
  const exact = weights.map((w) => (w / sum) * total);
  const out = exact.map(Math.floor);
  let left = total - out.reduce((s, n) => s + n, 0);
  const order = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((p, q) => q[0] - p[0] || p[1] - q[1]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}

/**
 * `network-size`: `firms` member firms by the end of Year `year`. The years up
 * to `year` are scaled from the current schedule so they add up exactly;
 * later years keep the same proportion. An empty schedule is spread evenly.
 */
export function setNetworkSize<T extends LeverInputs>(a: T, firms: number, year = 5): LeverResult<T> {
  if (!Number.isInteger(year) || year < 1 || year > 5) return { ok: false, reason: "The year must be between 1 and 5." };
  const limit = year === 5 ? NETWORK_MAX : LAUNCH_MAX.slice(0, year).reduce((s, n) => s + n, 0);
  if (!Number.isInteger(firms) || firms < 1 || firms > limit) {
    return { ok: false, reason: `The model runs from 1 to ${limit} member firms by Year ${year}.` };
  }
  const current = LAUNCH_KEYS.map((k) => a[k]);
  const before = current.slice(0, year);
  const weights = before.some((n) => n > 0) ? before : before.map(() => 1);
  const scaled = apportion(weights, firms);
  const k = firms / weights.reduce((s, w) => s + w, 0);
  const after = current.slice(year).map((n) => Math.round(n * k));
  const next = [...scaled, ...after];
  const over = next.findIndex((n, i) => n > LAUNCH_MAX[i]);
  if (over >= 0) {
    // The most this schedule's shape reaches within the yearly limits.
    const factor = Math.min(...weights.map((w, i) => (w > 0 ? LAUNCH_MAX[i] / w : Infinity)), ...current.slice(year).map((n, i) => (n > 0 ? LAUNCH_MAX[year + i] / n : Infinity)));
    const most = Math.min(limit, Math.floor(weights.reduce((s, w) => s + w, 0) * factor));
    return { ok: false, reason: `With this launch pattern the lab reaches at most ${most} member firms by Year ${year}; set the years one by one in the Scenario Lab to go further.` };
  }
  return { ok: true, patch: Object.fromEntries(LAUNCH_KEYS.map((key, i) => [key, next[i]])) as Partial<T> };
}

/** The central budget range, in percent against the plan. */
export const CENTRAL_BUDGET_RANGE = { min: -30, max: 50 } as const;

/** The central direct budget against the plan (the approved baseline), in whole percent. */
export function centralBudgetPct(a: LeverInputs, plan: LeverInputs): number {
  if (plan.direct1 <= 0) return 0;
  return Math.round((a.direct1 / plan.direct1 - 1) * 100);
}

/** `central-budget`: both years' direct budget at `pct` percent against the plan. */
export function setCentralBudget<T extends LeverInputs>(plan: T, pct: number): LeverResult<T> {
  if (!Number.isFinite(pct) || pct < CENTRAL_BUDGET_RANGE.min || pct > CENTRAL_BUDGET_RANGE.max) {
    return { ok: false, reason: `The model runs from ${CENTRAL_BUDGET_RANGE.min}% to +${CENTRAL_BUDGET_RANGE.max}% against the plan.` };
  }
  return { ok: true, patch: { direct1: Math.round(plan.direct1 * (1 + pct / 100)), direct2: Math.round(plan.direct2 * (1 + pct / 100)) } as Partial<T> };
}
