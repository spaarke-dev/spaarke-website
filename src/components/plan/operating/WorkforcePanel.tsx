"use client";

import { applyEdits, parseNumber } from "@/lib/plan/edit";
import type { Role } from "@/lib/plan/types";
import { pill, pillOff } from "@/components/scenario/chrome";
import { AssumptionFields } from "../assumptions/AssumptionsView";
import { Inline } from "./Inline";
import { PeriodGrid, type GridRow } from "./PeriodGrid";
import { add, cellClass, headClass, lineOf, tableClass, unique, type PanelProps } from "./shared";

/**
 * Workforce (FR-53): positions, never named people. Base salary and payroll
 * burden are separate columns, so each can change on its own (Ralph,
 * 2026-12-10); a blank burden uses the plan's rate. Headcount and FTE are
 * shown separately. Positions drive the budget in the detailed mode only.
 */
export function WorkforcePanel({ inputs, run, period, labels, context, onChange }: PanelProps) {
  const roles = inputs.centralBudget.roles;
  const detailed = inputs.centralBudget.mode === "detailed";
  const ro = context.readOnly;

  const commit = (edits: [string, unknown][]): string | null => {
    const result = applyEdits(inputs, edits);
    if (!result.ok) return result.error;
    onChange(result.inputs);
    return null;
  };
  const numberAt = (i: number, key: keyof Role, blank?: null | "omit") => (text: string) => {
    if (text.trim() === "" && blank !== undefined) return commit([[`centralBudget.roles.${i}.${key}`, blank === null ? null : undefined]]);
    const n = parseNumber(text);
    return n === null ? "Enter a number" : commit([[`centralBudget.roles.${i}.${key}`, n]]);
  };
  const textAt = (i: number, key: "title" | "function") => (text: string) => commit([[`centralBudget.roles.${i}.${key}`, text]]);

  const addRole = () => {
    const role: Role = { id: unique("position", roles.map((r) => r.id)), title: "New position", function: "Operations", startMonth: 1, endMonth: null, fte: 1, baseSalary: 0, annualIncrease: 0 };
    commit([["centralBudget.roles", [...roles, role]]]);
  };
  const removeRole = (i: number) => {
    if (!window.confirm(`Remove ${roles[i].title}? Its payroll leaves the plan.`)) return;
    commit([["centralBudget.roles", roles.filter((_, k) => k !== i)]]);
  };

  const salaries = roles.map((r) => lineOf(run, "workforce", `salary-${r.id}`));
  const burden = add(...roles.map((r) => lineOf(run, "workforce", `burden-${r.id}`)));
  const salaryTotal = add(...salaries);
  const metrics = run.results.workforce?.metrics;
  const zeros = new Array<number>(60).fill(0);
  const rows: GridRow[] = [
    ...roles.map((r, i): GridRow => ({ id: r.id, label: r.title, values: salaries[i], rule: "flow", indent: true })),
    { id: "salary", label: "Base salaries", values: salaryTotal, rule: "flow", total: true },
    { id: "burden", label: "Payroll taxes and benefits", values: burden, rule: "flow" },
    { id: "payroll", label: "Payroll cost", values: add(salaryTotal, burden), rule: "flow", total: true },
    { id: "headcount", label: "Headcount", values: metrics?.headcount ?? zeros, rule: "point", format: "count" },
    { id: "fte", label: "FTE", values: metrics?.fte ?? zeros, rule: "point", format: "count" },
  ];

  return (
    <div className="space-y-4">
      {!detailed ? (
        <p role="status" className="rounded-lg border border-[#e6c891] bg-[#fdf7ec] px-4 py-3 text-[13px]">
          This plan uses the {inputs.centralBudget.mode === "stepped-capacity" ? "stepped capacity" : "aggregate"} central budget, so positions do not change the statements yet. Switch to the detailed mode in Central budget to plan by position.
        </p>
      ) : null}
      <AssumptionFields groupId="central" paths={["centralBudget.burdenPct"]} inputs={inputs} context={context} onChange={onChange} />
      <div role="region" aria-label="Positions, scrolls sideways" tabIndex={0} className="-mx-1 overflow-x-auto px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">
        <table className={`${tableClass} min-w-[900px]`}>
          <caption className="sr-only">Positions</caption>
          <thead>
            <tr>
              {["Position", "Function", "Start month", "End month", "FTE", "Base salary, $K a year", "Annual increase, %", "Burden, %", ""].map((h, i) => (
                <th key={i} scope="col" className={h ? headClass : `${headClass} relative`}>
                  {h || <span className="sr-only">Remove</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {roles.map((r, i) => (
              <tr key={r.id}>
                <td className={cellClass}>
                  <Inline value={r.title} label={`Position ${i + 1} title`} width="w-44" disabled={ro} onCommit={textAt(i, "title")} />
                </td>
                <td className={cellClass}>
                  <Inline value={r.function} label={`${r.title}: function`} width="w-32" disabled={ro} onCommit={textAt(i, "function")} />
                </td>
                <td className={cellClass}>
                  <Inline value={String(r.startMonth)} label={`${r.title}: start month`} width="w-16" numeric disabled={ro} onCommit={numberAt(i, "startMonth")} />
                </td>
                <td className={cellClass}>
                  <Inline value={r.endMonth === null ? "" : String(r.endMonth)} label={`${r.title}: end month, blank to run to month 60`} placeholder="M60" width="w-16" numeric disabled={ro} onCommit={numberAt(i, "endMonth", null)} />
                </td>
                <td className={cellClass}>
                  <Inline value={String(r.fte)} label={`${r.title}: FTE`} width="w-14" numeric disabled={ro} onCommit={numberAt(i, "fte")} />
                </td>
                <td className={cellClass}>
                  <Inline value={String(r.baseSalary)} label={`${r.title}: base salary`} width="w-24" numeric disabled={ro} onCommit={numberAt(i, "baseSalary")} />
                </td>
                <td className={cellClass}>
                  <Inline value={String(r.annualIncrease)} label={`${r.title}: annual increase`} width="w-16" numeric disabled={ro} onCommit={numberAt(i, "annualIncrease")} />
                </td>
                <td className={cellClass}>
                  <Inline value={r.burdenPct === undefined ? "" : String(r.burdenPct)} label={`${r.title}: burden, blank for the plan rate`} placeholder={`${inputs.centralBudget.burdenPct}`} width="w-16" numeric disabled={ro} onCommit={numberAt(i, "burdenPct", "omit")} />
                </td>
                <td className={cellClass}>
                  {!ro ? (
                    <button type="button" className="text-[13px] underline" onClick={() => removeRole(i)} aria-label={`Remove ${r.title}`}>
                      Remove
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {roles.length === 0 ? <p className="text-[13px] text-fg-mid">No positions yet.</p> : null}
      {!ro ? (
        <button type="button" className={`${pill} ${pillOff} min-h-9 px-3.5 text-[13px]`} onClick={addRole}>
          Add position
        </button>
      ) : null}
      <p className="text-[13px] text-fg-mid">A blank end month runs to month 60; enter one to end a position. Salaries rise on each anniversary of the start month.</p>
      <PeriodGrid caption="Workforce" rows={rows} period={period} labels={labels} />
    </div>
  );
}

