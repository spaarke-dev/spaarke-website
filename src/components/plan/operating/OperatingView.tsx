"use client";

import { useMemo, useState } from "react";
import { periodLabels, type Period } from "@/lib/plan/periods";
import { runSchedules } from "@/lib/plan/statements";
import type { PlanInputs, PlanScenario } from "@/lib/plan/types";
import { ErrorAlert, pill, pillOff, pillOn } from "@/components/scenario/chrome";
import type { AssumptionsContext } from "../assumptions/AssumptionsView";
import { CentralBudgetPanel } from "./CentralBudgetPanel";
import { LaunchWcPanel } from "./LaunchWcPanel";
import { NetworkPanel } from "./NetworkPanel";
import { WorkforcePanel } from "./WorkforcePanel";

/**
 * The Operating plan view (BP-01 FR-61, U3; FR-52 to FR-54): Network,
 * Workforce, Central budget and Launch & WC. The schedules run in the
 * browser on the plan's own engine for the chosen scenario; the period
 * toggle changes the display only.
 */

const SUBVIEWS = [
  { id: "network", title: "Network" },
  { id: "workforce", title: "Workforce" },
  { id: "central", title: "Central budget" },
  { id: "launch", title: "Launch & WC" },
] as const;
type SubviewId = (typeof SUBVIEWS)[number]["id"];

const PERIODS: [Period, string][] = [
  ["month", "Monthly"],
  ["quarter", "Quarterly"],
  ["year", "Annual"],
];

export function OperatingView({ inputs, scenario, context, onChange }: { inputs: PlanInputs; scenario: PlanScenario | undefined; context: AssumptionsContext; onChange: (next: PlanInputs) => void }) {
  const [sub, setSub] = useState<SubviewId>("network");
  const [period, setPeriod] = useState<Period>("year");
  const run = useMemo(() => {
    try {
      return { ok: true as const, run: runSchedules(inputs, scenario) };
    } catch (err) {
      return { ok: false as const, error: (err as Error).message };
    }
  }, [inputs, scenario]);
  const labels = periodLabels(period, inputs.fiscalStart);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Operating plan" className="flex flex-wrap gap-2">
          {SUBVIEWS.map((v) => (
            <button key={v.id} type="button" role="tab" id={`op-tab-${v.id}`} aria-selected={sub === v.id} aria-controls={`op-panel-${v.id}`} className={`${pill} ${sub === v.id ? pillOn : pillOff} min-h-9 px-3.5 text-[13px]`} onClick={() => setSub(v.id)}>
              {v.title}
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Show by" className="flex gap-1 rounded-full border border-line-strong p-0.5">
          {PERIODS.map(([p, label]) => (
            <button key={p} type="button" role="radio" aria-checked={period === p} className={`rounded-full px-3 py-1 text-[13px] ${period === p ? "bg-[#0a0a0a] text-white" : "text-fg hover:bg-[#f0f0ee]"}`} onClick={() => setPeriod(p)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <section role="tabpanel" id={`op-panel-${sub}`} aria-labelledby={`op-tab-${sub}`} className="min-w-0">
        {!run.ok ? (
          <ErrorAlert message="The operating schedules cannot be calculated" hint={run.error} />
        ) : sub === "network" ? (
          <NetworkPanel inputs={inputs} run={run.run} period={period} labels={labels} context={context} onChange={onChange} />
        ) : sub === "workforce" ? (
          <WorkforcePanel inputs={inputs} run={run.run} period={period} labels={labels} context={context} onChange={onChange} />
        ) : sub === "central" ? (
          <CentralBudgetPanel inputs={inputs} run={run.run} period={period} labels={labels} context={context} onChange={onChange} />
        ) : (
          <LaunchWcPanel inputs={inputs} run={run.run} period={period} labels={labels} context={context} onChange={onChange} />
        )}
      </section>
    </div>
  );
}
