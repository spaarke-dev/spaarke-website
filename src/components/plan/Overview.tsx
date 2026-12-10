"use client";

import { overview, type PlanView } from "@/lib/plan/overview";
import type { PlanInputs } from "@/lib/plan/types";
import { Block, DataTable, LineChart, Metrics, Note } from "@/components/scenario/parts";
import { millions, money } from "@/components/scenario/format";

export const CHECK_LABELS: Record<string, string> = {
  "bs-balance": "Balance sheet balances",
  "cash-rollforward": "Cash rolls forward",
  "cfo-direct-indirect": "Direct and indirect operating cash agree",
  "ebitda-legacy": "EBITDA reconciles to the legacy contribution",
  "opening-balance": "Opening balances tie",
  "schedule-rollforward": "Receivables and debt roll forward",
  "no-subtotal-postings": "No postings to totals",
};

/** U1: the plan at a glance, with every chart's values in a table beside it. */
export function Overview({ inputs, result }: { inputs: PlanInputs; result: PlanView }) {
  const o = overview(inputs, result);
  const labels = o.annual.map((y) => y.label);
  const rows: [string, (y: (typeof o.annual)[number]) => number][] = [
    ["Revenue", (y) => y.revenue],
    ["Management planning EBITDA", (y) => y.ebitda],
    ["Net income", (y) => y.netIncome],
    ["Closing cash", (y) => y.closingCash],
  ];
  return (
    <div className="space-y-6">
      {o.shortfall ? (
        <div role="alert" className="rounded-2xl border border-[#e8c48a] bg-[#fff7e8] px-4 py-3 text-[15px] text-[#6b3d00]">
          <p className="font-medium">Funding shortfall</p>
          <p className="mt-1">
            Closing cash falls below zero in month {o.shortfall.firstMonth} ({labels[o.shortfall.year - 1]}). The funding schedule lacks{" "}
            {millions(o.shortfall.restoreZero)} to stay above zero and {millions(o.shortfall.restoreReserve)} to keep the reserve.
          </p>
        </div>
      ) : null}
      {o.failedChecks.length ? (
        <div role="alert" className="rounded-2xl border border-[#e5aaaa] bg-[#fff0ef] px-4 py-3 text-[15px] text-[#8b2525]">
          The statements fail {o.failedChecks.length === 1 ? "a check" : `${o.failedChecks.length} checks`}: {o.failedChecks.map((c) => CHECK_LABELS[c] ?? c).join("; ")}. Treat the figures as unreliable until they pass.
        </div>
      ) : null}

      <Metrics
        items={[
          [`${labels[4]} revenue`, millions(o.year5Revenue)],
          [`${labels[4]} management planning EBITDA`, millions(o.year5Ebitda)],
          ["24-month central budget", millions(o.central24)],
          [o.financing.proposed ? "Planned financing (proposed)" : "Planned financing", o.financing.events ? millions(o.financing.included) : "None scheduled"],
        ]}
      />

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <LineChart
          title="Revenue, EBITDA and closing cash by year"
          labels={labels}
          series={[
            { name: "Revenue", values: o.annual.map((y) => y.revenue) },
            { name: "Management planning EBITDA", values: o.annual.map((y) => y.ebitda) },
            { name: "Closing cash", values: o.annual.map((y) => y.closingCash) },
          ]}
        />
        <DataTable
          title="Five-year plan, USD K"
          headers={["", ...labels]}
          rows={rows.map(([name, f]) => [name, ...o.annual.map((y) => money(f(y)))])}
          raw={rows.map(([name, f]) => [name, ...o.annual.map((y) => Math.round(f(y) * 1000) / 1000)])}
          file="plan-five-year.csv"
        />
      </div>

      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <Block title="Statement checks">
          <ul className="space-y-1.5 text-[14px]">
            {result.checks.map((c) => (
              <li key={c.id} className="flex items-start justify-between gap-3">
                <span>{CHECK_LABELS[c.id] ?? c.id}</span>
                <span className={c.status === "fail" ? "font-medium text-[#8b2525]" : "text-fg-mid"}>{c.status === "pass" ? "Pass" : c.status === "fail" ? "Fails" : "Not run"}</span>
              </li>
            ))}
          </ul>
        </Block>
        <Block title="Notes on this plan">
          {result.warnings.length ? (
            <ul className="list-disc space-y-1.5 pl-5 text-[14px] text-fg">
              {[...new Map(result.warnings.map((w) => [w.code, w])).values()].map((w) => (
                <li key={w.code}>{w.message}</li>
              ))}
            </ul>
          ) : (
            <Note>Nothing to flag.</Note>
          )}
        </Block>
      </div>
    </div>
  );
}
