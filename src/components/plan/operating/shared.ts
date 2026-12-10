import type { ScheduleRun } from "@/lib/plan/statements";
import type { PlanInputs, ScheduleId, Series } from "@/lib/plan/types";
import type { Period } from "@/lib/plan/periods";
import type { AssumptionsContext } from "../assumptions/AssumptionsView";

/** What every Operating plan subview receives. */
export type PanelProps = {
  inputs: PlanInputs;
  run: ScheduleRun;
  period: Period;
  labels: string[];
  context: AssumptionsContext;
  onChange: (next: PlanInputs) => void;
};

const zeros = (): Series => new Array<number>(60).fill(0);

/** A schedule line's values, or zeros when the schedule has no such line. */
export function lineOf(run: ScheduleRun, schedule: ScheduleId, id: string, kind: "lines" | "balances" = "lines"): Series {
  return run.results[schedule]?.[kind].find((l) => l.id === id)?.values ?? zeros();
}

export const add = (...series: readonly (readonly number[])[]): Series => series.reduce<Series>((sum, s) => sum.map((v, i) => v + s[i]), zeros());

export const unique = (prefix: string, taken: readonly string[]): string => {
  for (let n = taken.length + 1; ; n++) if (!taken.includes(`${prefix}-${n}`)) return `${prefix}-${n}`;
};

export const tableClass = "w-full text-[13px]";
export const headClass = "border-b border-line px-2 py-2 text-left text-[12px] font-medium uppercase tracking-wide text-fg-mid whitespace-nowrap";
export const cellClass = "border-b border-line px-2 py-1.5 align-top";
