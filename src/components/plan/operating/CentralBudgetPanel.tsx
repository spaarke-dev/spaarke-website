"use client";

import { applyEdits, parseNumber } from "@/lib/plan/edit";
import type { ExpenseLine } from "@/lib/plan/types";
import { pill, pillOff } from "@/components/scenario/chrome";
import { AssumptionFields } from "../assumptions/AssumptionsView";
import { Inline } from "./Inline";
import { PeriodGrid, type GridRow } from "./PeriodGrid";
import { add, cellClass, headClass, lineOf, tableClass, unique, type PanelProps } from "./shared";

/**
 * Central budget (FR-53): the budget mode, nonpayroll lines, the unallocated
 * growth line and the reconciliation to the reference, each its own row so
 * nothing is hidden in a total. Payroll comes from Workforce.
 */
export function CentralBudgetPanel({ inputs, run, period, labels, context, onChange }: PanelProps) {
  const budget = inputs.centralBudget;
  const expenses = budget.expenses;
  const detailed = budget.mode === "detailed";
  const ro = context.readOnly;

  const commit = (edits: [string, unknown][]): string | null => {
    const result = applyEdits(inputs, edits);
    if (!result.ok) return result.error;
    onChange(result.inputs);
    return null;
  };
  const at = (i: number, key: string) => `centralBudget.expenses.${i}.${key}`;
  const numberAt = (i: number, key: string, blankNull = false) => (text: string) => {
    if (blankNull && text.trim() === "") return commit([[at(i, key), null]]);
    const n = parseNumber(text);
    return n === null ? "Enter a number" : commit([[at(i, key), n]]);
  };
  const yearAt = (i: number, y: number) => (text: string) => {
    const n = parseNumber(text);
    const e = expenses[i];
    if (n === null || e.amounts.kind !== "annual") return "Enter a number";
    const byYear = [...e.amounts.byYear];
    while (byYear.length <= y) byYear.push(byYear[byYear.length - 1] ?? 0);
    byYear[y] = n;
    return commit([[at(i, "amounts"), { kind: "annual", byYear }]]);
  };
  const addLine = () => {
    const line: ExpenseLine = { id: unique("expense", expenses.map((e) => e.id)), label: "New expense", function: "Operations", category: "Other", startMonth: 1, endMonth: null, amounts: { kind: "annual", byYear: [0, 0, 0, 0, 0] }, growth: 0, paymentLag: 0 };
    commit([["centralBudget.expenses", [...expenses, line]]]);
  };
  const removeLine = (i: number) => {
    if (!window.confirm(`Remove ${expenses[i].label}?`)) return;
    commit([["centralBudget.expenses", expenses.filter((_, k) => k !== i)]]);
  };

  let rows: GridRow[];
  if (!detailed) {
    const id = budget.mode === "stepped-capacity" ? "central-capacity" : "central-aggregate";
    rows = [{ id, label: run.results.expenses?.lines[0]?.label ?? "Central budget", values: lineOf(run, "expenses", id), rule: "flow", total: true }];
  } else {
    const payroll = add(...budget.roles.map((r) => lineOf(run, "workforce", `salary-${r.id}`)));
    const burden = add(...budget.roles.map((r) => lineOf(run, "workforce", `burden-${r.id}`)));
    const lines = expenses.map((e) => ({ e, values: lineOf(run, "expenses", `expense-${e.id}`) }));
    const adjustment = lineOf(run, "expenses", "reference-adjustment");
    const growth = lineOf(run, "expenses", "unallocated-growth");
    rows = [
      { id: "payroll", label: "Base salaries (Workforce)", values: payroll, rule: "flow" },
      { id: "burden", label: "Payroll taxes and benefits", values: burden, rule: "flow" },
      ...lines.map(({ e, values }): GridRow => ({ id: e.id, label: e.label, values, rule: "flow", indent: true })),
      { id: "nonpayroll", label: "Nonpayroll expenses", values: add(...lines.map((l) => l.values)), rule: "flow" },
      { id: "adjustment", label: "Reconciliation to the reference budget", values: adjustment, rule: "flow" },
      { id: "growth", label: "Unallocated growth budget", values: growth, rule: "flow" },
      { id: "total", label: "Central budget", values: add(payroll, burden, ...lines.map((l) => l.values), adjustment, growth), rule: "flow", total: true },
    ];
  }

  return (
    <div className="space-y-4">
      <AssumptionFields
        groupId="central"
        paths={["centralBudget.mode", "centralBudget.unallocatedGrowth", ...[0, 1, 2, 3, 4].map((i) => `centralBudget.referenceAdjustment.${i}`)]}
        inputs={inputs}
        context={context}
        onChange={onChange}
      />
      {!detailed ? (
        <p className="text-[13px] text-fg-mid">
          The {budget.mode === "stepped-capacity" ? "stepped capacity" : "aggregate"} mode takes the central budget from the Scenario Lab drivers in Assumptions. Expense lines below count once the mode is detailed.
        </p>
      ) : null}
      <div role="region" aria-label="Nonpayroll expense lines, scrolls sideways" tabIndex={0} className="-mx-1 overflow-x-auto px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">
        <table className={`${tableClass} min-w-[1080px]`}>
          <caption className="sr-only">Nonpayroll expense lines</caption>
          <thead>
            <tr>
              {["Expense", "Function", "Category", "Start", "End", "Y1, $K", "Y2", "Y3", "Y4", "Y5", "Growth after, %", "Paid after, months", ""].map((h, i) => (
                <th key={i} scope="col" className={h ? headClass : `${headClass} relative`}>
                  {h || <span className="sr-only">Remove</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {expenses.map((e, i) => (
              <tr key={e.id}>
                <td className={cellClass}>
                  <Inline value={e.label} label={`Expense ${i + 1} name`} width="w-40" disabled={ro} onCommit={(t) => commit([[at(i, "label"), t]])} />
                </td>
                <td className={cellClass}>
                  <Inline value={e.function} label={`${e.label}: function`} width="w-28" disabled={ro} onCommit={(t) => commit([[at(i, "function"), t]])} />
                </td>
                <td className={cellClass}>
                  <Inline value={e.category} label={`${e.label}: category`} width="w-28" disabled={ro} onCommit={(t) => commit([[at(i, "category"), t]])} />
                </td>
                <td className={cellClass}>
                  <Inline value={String(e.startMonth)} label={`${e.label}: start month`} width="w-14" numeric disabled={ro} onCommit={numberAt(i, "startMonth")} />
                </td>
                <td className={cellClass}>
                  <Inline value={e.endMonth === null ? "" : String(e.endMonth)} label={`${e.label}: end month, blank to run to month 60`} placeholder="M60" width="w-14" numeric disabled={ro} onCommit={numberAt(i, "endMonth", true)} />
                </td>
                {e.amounts.kind === "annual"
                  ? [0, 1, 2, 3, 4].map((y) => {
                      const byYear = e.amounts.kind === "annual" ? e.amounts.byYear : [];
                      return (
                        <td key={y} className={cellClass}>
                          <Inline value={y < byYear.length ? String(byYear[y]) : ""} placeholder="grows" label={`${e.label}: Year ${y + 1}`} width="w-20" numeric disabled={ro} onCommit={yearAt(i, y)} />
                        </td>
                      );
                    })
                  : (
                      <td colSpan={5} className={`${cellClass} text-fg-mid`}>
                        Monthly amounts
                      </td>
                    )}
                <td className={cellClass}>
                  <Inline value={String(e.growth)} label={`${e.label}: growth after the last year`} width="w-14" numeric disabled={ro || e.amounts.kind !== "annual"} onCommit={numberAt(i, "growth")} />
                </td>
                <td className={cellClass}>
                  <Inline value={String(e.paymentLag)} label={`${e.label}: months until paid`} width="w-14" numeric disabled={ro} onCommit={numberAt(i, "paymentLag")} />
                </td>
                <td className={cellClass}>
                  {!ro ? (
                    <button type="button" className="text-[13px] underline" onClick={() => removeLine(i)} aria-label={`Remove ${e.label}`}>
                      Remove
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {expenses.length === 0 ? <p className="text-[13px] text-fg-mid">No expense lines yet.</p> : null}
      {!ro ? (
        <button type="button" className={`${pill} ${pillOff} min-h-9 px-3.5 text-[13px]`} onClick={addLine}>
          Add expense line
        </button>
      ) : null}
      <PeriodGrid caption="Central budget" rows={rows} period={period} labels={labels} />
    </div>
  );
}
