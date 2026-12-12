"use client";

import { commercialTerms } from "@/lib/plan/commercial";
import type { PlanInputsV2 } from "@/lib/plan/types";
import { feeBridge } from "@/lib/scenario/commercial/fees";

/**
 * The year-one fee bridge at full scope, with VCP against the comparable
 * baseline (BP-02 task 085). Analysis only: VCP is never revenue, and the
 * plan's revenue comes from the providers month by month.
 */

const k = (v: number) => `${v < 0 ? "-" : ""}$${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}K`;

export function FeeBridgePanel({ inputs }: { inputs: PlanInputsV2 }) {
  let bridge;
  try {
    bridge = feeBridge(commercialTerms(inputs.operating.drivers, inputs.commercial));
  } catch {
    return null;
  }
  const rows: [string, number][] = [
    ["Base fee", bridge.base],
    ["Option fees", bridge.options],
    ["Volume above the included units", bridge.overage],
    ["Dedicated capacity", bridge.dedicated],
    ["Reimbursables", bridge.reimbursables],
    ["Credits", -bridge.credits],
  ];
  return (
    <figure className="mb-4 rounded-lg border border-line bg-[#fafaf8] p-3">
      <figcaption className="mb-2 text-[13px] font-medium">Fee bridge, year one at full scope (USD, analysis)</figcaption>
      <table className="w-full max-w-[460px] text-[13px] tabular-nums">
        <tbody>
          {rows
            .filter(([, v]) => v !== 0)
            .map(([label, v]) => (
              <tr key={label} className="border-b border-line">
                <th scope="row" className="py-1 pr-3 text-left font-normal">
                  {label}
                </th>
                <td className="py-1 text-right">{k(v)}</td>
              </tr>
            ))}
          <tr className="border-b border-line font-medium">
            <th scope="row" className="py-1 pr-3 text-left">
              Contracted fee
            </th>
            <td className="py-1 text-right">{k(bridge.total)}</td>
          </tr>
          <tr className="border-b border-line">
            <th scope="row" className="py-1 pr-3 text-left font-normal">
              Comparable baseline
            </th>
            <td className="py-1 text-right">{k(bridge.comparableBaseline)}</td>
          </tr>
          <tr>
            <th scope="row" className="py-1 pr-3 text-left font-normal">
              VCP against the baseline
            </th>
            <td className="py-1 text-right">
              {k(bridge.vcp)}
              {bridge.vcpPercent === null ? "" : ` (${bridge.vcpPercent.toLocaleString("en-US", { maximumFractionDigits: 1 })}%)`}
            </td>
          </tr>
        </tbody>
      </table>
    </figure>
  );
}
