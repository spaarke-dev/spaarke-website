"use client";

import { planAssurance } from "@/lib/plan/assurance";
import { applyEdits } from "@/lib/plan/edit";
import { isCommercial } from "@/lib/plan/types";
import { launchCounts, launchMonths } from "@/lib/plan/periods";
import { pill, pillOff, pillOn } from "@/components/scenario/chrome";
import { PeriodGrid, type GridRow } from "./PeriodGrid";
import { add, lineOf, type PanelProps } from "./shared";

/**
 * Network (FR-52): launches, live and full-scope Firm-MSOs, fees and revenue
 * lines. Launches follow the annual counts in Assumptions, or explicit
 * launch months edited here in the monthly view.
 */
export function NetworkPanel({ inputs, run, period, labels, onChange, context }: PanelProps) {
  const launches = inputs.operating.launches;
  const monthly = launches.mode === "monthly";
  const op = run.operating;
  const s = (f: (m: (typeof op)[number]) => number) => op.map(f);

  const setMode = (mode: "annual" | "monthly") => {
    if (mode === launches.mode) return;
    if (mode === "monthly") {
      // Start from the launches the annual counts give now, so nothing moves.
      const result = applyEdits(inputs, [["operating.launches", { mode: "monthly", months: launchMonths(s((m) => m.launched)) }]]);
      if (result.ok) onChange(result.inputs);
      return;
    }
    if (!window.confirm("Return to the annual counts in Assumptions? The monthly launch months are dropped.")) return;
    const result = applyEdits(inputs, [["operating.launches", { mode: "annual" }]]);
    if (result.ok) onChange(result.inputs);
  };

  const editLaunches = (i: number, n: number): string | null => {
    if (!monthly) return "Switch to monthly launch months first";
    if (!Number.isInteger(n) || n < 0) return "Enter a whole number of launches, 0 or more";
    const counts = launchCounts(launches.months);
    counts[i] = n;
    const result = applyEdits(inputs, [["operating.launches", { mode: "monthly", months: launchMonths(counts, launches.months) }]]);
    if (!result.ok) return result.error;
    onChange(result.inputs);
    return null;
  };

  const assurance = isCommercial(inputs) ? planAssurance(inputs, op) : null;
  const revenue = lineOf(run, "operating", "revenue");
  const delivery = [lineOf(run, "operating", "delivery-personnel"), lineOf(run, "operating", "delivery-technology"), lineOf(run, "operating", "delivery-other")];
  const deliveryTotal = add(...delivery);
  const rows: GridRow[] = [
    { id: "launched", label: "Firm-MSOs launched", values: s((m) => m.launched), rule: "flow", format: "count", ...(monthly && !context.readOnly ? { editMonth: editLaunches } : {}) },
    { id: "active", label: "Live Firm-MSOs", values: s((m) => m.active), rule: "point", format: "count" },
    { id: "full", label: "At full scope", values: s((m) => m.fullScope), rule: "point", format: "count" },
    { id: "contracted", label: "Contracted fees, annualized", values: s((m) => m.contractedFees), rule: "point" },
    { id: "activated", label: "Activated fees, annualized", values: s((m) => m.activatedFees), rule: "point" },
    { id: "revenue", label: "External service revenue", values: revenue, rule: "flow", total: true },
    { id: "d-personnel", label: "Delivery: personnel", values: delivery[0], rule: "flow", indent: true },
    { id: "d-technology", label: "Delivery: technology", values: delivery[1], rule: "flow", indent: true },
    { id: "d-other", label: "Delivery: other", values: delivery[2], rule: "flow", indent: true },
    { id: "delivery", label: "Delivery cost", values: deliveryTotal, rule: "flow", total: true },
    { id: "gross", label: "Gross margin", values: revenue.map((v, i) => v - deliveryTotal[i]), rule: "flow", total: true },
    { id: "receipts", label: "Receipts from clients", values: lineOf(run, "operating", "receipts"), rule: "flow" },
    { id: "ar", label: "Accounts receivable (closing)", values: lineOf(run, "operating", "ar", "balances"), rule: "point" },
    ...(op.some((m) => m.signedValue !== undefined) ? [{ id: "signed", label: "Signed full-scope value (not ARR)", values: s((m) => m.signedValue ?? 0), rule: "point" as const }] : []),
    // Release 2 (task 092): readiness gates and the floor in delivery cost.
    ...(assurance
      ? ([
          { id: "r-not-ready", label: "Live Firm-MSOs before readiness acceptance", values: assurance.notReady, rule: "point", format: "count" },
          { id: "r-accepted", label: "Accepted, resource exit not yet reached", values: assurance.accepted, rule: "point", format: "count" },
          { id: "r-retired", label: "Past acceptance and the scheduled exit", values: assurance.retired, rule: "point", format: "count" },
          { id: "r-floor", label: "Floor top-up and assurance cost (in delivery cost)", values: assurance.floorAndAssurance, rule: "flow" },
        ] satisfies GridRow[])
      : []),
  ];
  const warnings = run.results.operating?.warnings ?? [];
  const overrides = inputs.operating.cohortOverrides;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-fg-mid" id="launch-mode">
          Launches
        </span>
        <div role="radiogroup" aria-labelledby="launch-mode" className="flex flex-wrap gap-2">
          {(
            [
              ["annual", "Annual counts (Assumptions)"],
              ["monthly", "Monthly launch months"],
            ] as const
          ).map(([mode, label]) => (
            <button key={mode} type="button" role="radio" aria-checked={launches.mode === mode} disabled={context.readOnly} className={`${pill} ${launches.mode === mode ? pillOn : pillOff} min-h-9 px-3.5 text-[13px]`} onClick={() => setMode(mode)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-[13px] text-fg-mid">
        {monthly
          ? period === "month"
            ? "Enter the number of launches in each month. Months after 60 are kept but do not affect this plan."
            : "Switch to Monthly to edit launches month by month."
          : "Counts by year are set in Assumptions; each year's launches follow the Scenario Lab's schedule, after any launch delay."}
      </p>
      <PeriodGrid caption="Network" rows={rows} period={period} labels={labels} />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="text-[13px]">
          <p className="font-medium">Cohort overrides</p>
          <p className="mt-1 text-fg-mid">
            {overrides.length === 0
              ? "None. Every cohort uses the plan's fee, margin, decline, ramp and collection assumptions."
              : `${overrides.length} ${overrides.length === 1 ? "cohort has" : "cohorts have"} its own assumptions: ${overrides.map((o) => `cohort ${o.cohort}`).join(", ")}.`}
          </p>
        </div>
        {warnings.length ? (
          <ul className="space-y-1 text-[13px] text-fg-mid">
            {warnings.map((w) => (
              <li key={w.code}>{w.message}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
