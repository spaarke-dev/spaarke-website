"use client";

import { useMemo } from "react";
import type { PlanView } from "@/lib/plan/overview";
import { planSensitivities } from "@/lib/plan/sensitivities";
import type { PlanInputs, PlanScenario } from "@/lib/plan/types";
import { millions } from "@/components/scenario/format";
import { ErrorAlert } from "@/components/scenario/chrome";
import { cellClass, headClass, tableClass } from "../operating/shared";

/**
 * Sensitivities (FR-57, FR-61 U5): one lever at a time moved against the
 * plan, each a full recalculation of this plan and scenario on the same
 * engine, shown as the change from the plan. The levers are the Scenario
 * Lab's own downside cases.
 */

const delta = (d: number) => (Math.abs(d) < 0.5 ? "No change" : `${d > 0 ? "+" : "-"}${millions(Math.abs(d))}`);

export function Sensitivities({ inputs, result, scenario }: { inputs: PlanInputs; result: PlanView; scenario: PlanScenario | undefined }) {
  const cases = useMemo(() => {
    try {
      return { ok: true as const, rows: planSensitivities(inputs, scenario, result) };
    } catch (err) {
      return { ok: false as const, error: (err as Error).message };
    }
  }, [inputs, scenario, result]);
  if (!cases.ok) return <ErrorAlert message="Sensitivities cannot be calculated" hint={cases.error} />;
  const f = result.funding;
  const notes = [...new Set(cases.rows.map((r) => r.note).filter(Boolean))] as string[];

  return (
    <div className="space-y-3">
      <p className="text-[13px] text-fg-mid">Each line moves one lever against the plan and recalculates it in full. The figures are changes from the plan above them.</p>
      <div role="region" aria-label="Sensitivities, scrolls sideways" tabIndex={0} className="-mx-1 overflow-x-auto px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">
        <table className={`${tableClass} min-w-[760px]`}>
          <caption className="sr-only">Sensitivities, changes from the plan</caption>
          <thead>
            <tr>
              {["Lever", "24-month requirement", "60-month requirement", "Lowest cash", "Still to fund for the reserve"].map((h) => (
                <th key={h} scope="col" className={headClass}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="font-semibold">
              <th scope="row" className={`${cellClass} text-left`}>
                The plan
              </th>
              <td className={`${cellClass} tabular-nums`}>{millions(f.requirement24)}</td>
              <td className={`${cellClass} tabular-nums`}>{millions(f.requirement60)}</td>
              <td className={`${cellClass} tabular-nums`}>{millions(f.troughCash)}</td>
              <td className={`${cellClass} tabular-nums`}>{millions(f.restoreReserve)}</td>
            </tr>
            {cases.rows.map((r) => (
              <tr key={r.label}>
                <th scope="row" className={`${cellClass} text-left font-normal`}>
                  {r.label}
                </th>
                {r.result ? (
                  <>
                    <td className={`${cellClass} tabular-nums`}>{delta(r.result.delta24)}</td>
                    <td className={`${cellClass} tabular-nums`}>{delta(r.result.delta60)}</td>
                    <td className={`${cellClass} tabular-nums`}>{delta(r.result.deltaTrough)}</td>
                    <td className={`${cellClass} tabular-nums`}>{delta(r.result.deltaRestore)}</td>
                  </>
                ) : (
                  <td colSpan={4} className={`${cellClass} text-fg-mid`}>
                    {r.note}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {notes.map((n) => (
        <p key={n} className="text-[13px] text-fg-mid">
          {n}
        </p>
      ))}
    </div>
  );
}
