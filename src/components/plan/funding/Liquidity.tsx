"use client";

import { useState } from "react";
import type { PlanView } from "@/lib/plan/overview";
import { periodLabels, type Period } from "@/lib/plan/periods";
import type { PlanInputs } from "@/lib/plan/types";
import { LineChart, Metrics } from "@/components/scenario/parts";
import { millions } from "@/components/scenario/format";
import { PeriodGrid, type GridRow } from "../operating/PeriodGrid";

/**
 * Liquidity (FR-57, FR-61 U5): what the plan raises against what it needs,
 * and the gap it leaves, shown rather than plugged. Every figure is the
 * engine's own measure. The reserve is a level held in cash, never spend.
 */

const PERIODS: [Period, string][] = [
  ["month", "Monthly"],
  ["quarter", "Quarterly"],
  ["year", "Annual"],
];

export function Liquidity({ inputs, result }: { inputs: PlanInputs; result: PlanView }) {
  const [period, setPeriod] = useState<Period>("quarter");
  const f = result.funding;
  const included = inputs.financing.events.filter((e) => e.included);
  const planned = included.reduce((s, e) => s + e.proceeds, 0);
  const proposed = included.some((e) => e.status === "proposed");
  const month = (m: number) => periodLabels("month", inputs.fiscalStart)[m - 1] ?? `M${m}`;
  const reserve = new Array<number>(60).fill(f.reserveTarget);
  const v = (id: "cf.equity" | "cf.debtDraw" | "cf.financing") => result.statements.months.map((m) => m.values[id]);
  const raised = v("cf.equity").map((x, i) => x + v("cf.debtDraw")[i]);

  const rows: GridRow[] = [
    { id: "pre", label: "Cumulative cash before funding", values: f.preFinancingCumulative, rule: "point" },
    { id: "raised", label: "Funding received (equity and debt)", values: raised, rule: "flow" },
    { id: "financing", label: "Cash from financing", values: v("cf.financing"), rule: "flow" },
    { id: "cash", label: "Closing cash", values: f.cashAfterFunding, rule: "point", total: true },
    { id: "reserve", label: "Reserve target (held, not spent)", values: reserve, rule: "point" },
    { id: "headroom", label: "Cash above the reserve", values: f.cashAfterFunding.map((c) => c - f.reserveTarget), rule: "point", total: true },
  ];

  return (
    <div className="space-y-5">
      {f.restoreReserve > 0 || (f.restoreMinimum ?? 0) > 0 ? (
        <div role="alert" className="rounded-lg border border-[#e6c891] bg-[#fdf7ec] px-4 py-3 text-[14px]">
          <p className="font-medium">The funding schedule leaves a gap</p>
          <p className="mt-1">
            {f.firstBreachMonth !== null ? `Cash falls below zero in ${month(f.firstBreachMonth)}. ` : `Cash falls below the ${f.restoreReserve > 0 ? "reserve target" : "minimum cash balance"}; its lowest point is ${month(f.troughMonth)}. `}
            It needs {millions(f.restoreZero)} more to stay above zero and {millions(f.restoreReserve)} to keep the reserve
            {f.restoreMinimum !== undefined ? `, and ${millions(f.restoreMinimum)} to keep the minimum cash balance` : ""}. The plan shows the gap; it does not fill it.
          </p>
        </div>
      ) : null}
      <Metrics
        items={[
          [proposed ? "Planned funding in cash (includes proposed)" : "Planned funding in cash", millions(planned)],
          ["24-month requirement, with reserve", millions(f.requirement24)],
          ["60-month requirement, with reserve", millions(f.requirement60)],
          ["Reserve target", millions(f.reserveTarget)],
          [`Lowest cash, ${month(f.troughMonth)}`, millions(f.troughCash)],
          ["Still to fund to keep the reserve", millions(f.restoreReserve)],
          ...(f.minimumCash !== undefined ? ([["Minimum cash balance", millions(f.minimumCash)], ["Still to fund to keep the minimum", millions(f.restoreMinimum ?? 0)]] as [string, string][]) : []),
          ["Peak deficit before funding", millions(f.peakDeficit)],
          ["Operating cash positive from", f.sustainedPositiveCfoMonth === null ? "Not within 60 months" : month(f.sustainedPositiveCfoMonth)],
        ]}
      />
      <p className="text-[13px] text-fg-mid">
        Requirements are the single initial raise that covers the deepest shortfall before funding, within 24 or 60 months, plus the reserve, less opening cash. The reserve is {inputs.reserve.kind === "fixed" ? "a fixed amount" : `${inputs.reserve.pct}% of the peak deficit`}.
        {f.legacyEstimate !== null ? ` The historical planning estimate, ${millions(f.legacyEstimate)}, is shown for comparison only; it is not an approved raise.` : ""}
      </p>
      <LineChart
        title="Cash by month"
        labels={periodLabels("month", inputs.fiscalStart)}
        series={[
          { name: "Closing cash", values: f.cashAfterFunding },
          { name: "Cumulative cash before funding", values: f.preFinancingCumulative },
          { name: "Reserve target", values: reserve },
        ]}
      />
      <div className="flex justify-end">
        <div role="radiogroup" aria-label="Show by" className="flex gap-1 rounded-full border border-line-strong p-0.5">
          {PERIODS.map(([p, label]) => (
            <button key={p} type="button" role="radio" aria-checked={period === p} className={`rounded-full px-3 py-1 text-[13px] ${period === p ? "bg-[#0a0a0a] text-white" : "text-fg hover:bg-[#f0f0ee]"}`} onClick={() => setPeriod(p)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <PeriodGrid caption="Liquidity" rows={rows} period={period} labels={periodLabels(period, inputs.fiscalStart)} />
    </div>
  );
}
