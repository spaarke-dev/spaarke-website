/** Small helpers over schedule lines. Pure. */
import { ACCOUNTS, emptySeries, type AccountId, type ScheduleContext, type ScheduleLine, type ScheduleResult, type Series } from "./types";

const SIGN = new Map<string, 1 | -1>(ACCOUNTS.map((a) => [a.id, a.sign]));
export const signOf = (account: AccountId): 1 | -1 => SIGN.get(account) ?? 1;

/** Lines posted to an account across the results given. */
export function linesOf(results: (ScheduleResult | undefined)[], account: AccountId): ScheduleLine[] {
  return results.flatMap((r) => (r ? r.lines.filter((l) => l.account === account) : []));
}

/** The sum of an account's lines, as posted (positive in the account's direction). */
export function sumAccount(results: (ScheduleResult | undefined)[], account: AccountId): Series {
  const out = emptySeries();
  for (const l of linesOf(results, account)) l.values.forEach((v, i) => (out[i] += v));
  return out;
}

/** A series moved later by `lag` months; what falls past month 60 is dropped. */
export function shift(s: Series, lag: number): Series {
  const out = emptySeries();
  for (let i = 0; i + lag < s.length; i++) out[i + lag] = s[i];
  return out;
}

export const cumulative = (s: Series): Series => {
  let c = 0;
  return s.map((v) => (c += v));
};

export const constant = (v: number): Series => emptySeries().map(() => v);

/** Every earlier result, in run order. */
export const earlier = (ctx: Pick<ScheduleContext, "results">): ScheduleResult[] => Object.values(ctx.results).filter((r): r is ScheduleResult => Boolean(r));
