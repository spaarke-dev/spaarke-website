"use client";

import { AssumptionFields } from "../assumptions/AssumptionsView";
import { PeriodGrid, type GridRow } from "./PeriodGrid";
import { add, lineOf, type PanelProps } from "./shared";

/**
 * Launch & WC (FR-54): launch expense by category, other working capital,
 * and receivables and payables rolling forward with their lags. The inputs
 * are the Assumptions view's own rows. Payroll is paid in the month.
 */
export function LaunchWcPanel({ inputs, run, period, labels, context, onChange }: PanelProps) {
  const launch = ["launch-setup", "launch-transition", "launch-migration"].map((id) => lineOf(run, "operating", id));
  const released = lineOf(run, "workingCapital", "other-wc-released");
  const rows: GridRow[] = [
    { id: "setup", label: "Launch: setup", values: launch[0], rule: "flow", indent: true },
    { id: "transition", label: "Launch: transition", values: launch[1], rule: "flow", indent: true },
    { id: "migration", label: "Launch: migration", values: launch[2], rule: "flow", indent: true },
    { id: "launch", label: "Launch expense", values: add(...launch), rule: "flow", total: true },
    { id: "wc-added", label: "Other working capital funded", values: lineOf(run, "workingCapital", "other-wc-added"), rule: "flow" },
    ...(released.some((v) => v !== 0) ? [{ id: "wc-released", label: "Other working capital released", values: released.map((v) => -v), rule: "flow" as const }] : []),
    { id: "other-wc", label: "Other working capital (closing)", values: lineOf(run, "workingCapital", "other-wc", "balances"), rule: "point" },
    { id: "receipts", label: "Receipts from clients", values: lineOf(run, "operating", "receipts"), rule: "flow" },
    { id: "ar", label: "Accounts receivable (closing)", values: lineOf(run, "operating", "ar", "balances"), rule: "point" },
    { id: "payroll-paid", label: "Payroll and burden paid", values: lineOf(run, "workingCapital", "payroll-paid"), rule: "flow" },
    { id: "suppliers-paid", label: "Delivery and central costs paid", values: lineOf(run, "workingCapital", "suppliers-paid"), rule: "flow" },
    { id: "launch-paid", label: "Launch costs paid", values: lineOf(run, "workingCapital", "launch-paid"), rule: "flow" },
    { id: "ap", label: "Accounts payable (closing)", values: lineOf(run, "workingCapital", "ap", "balances"), rule: "point" },
  ];
  return (
    <div className="space-y-4">
      <AssumptionFields groupId="launch" inputs={inputs} context={context} onChange={onChange} />
      <p className="text-[13px] text-fg-mid">
        Other working capital is {inputs.workingCapital.otherWCRelease.mode === "permanent" ? "kept for the life of the plan" : "released on the plan's schedule"}. Billed equals earned in this release.
      </p>
      <PeriodGrid caption="Launch and working capital" rows={rows} period={period} labels={labels} />
    </div>
  );
}
