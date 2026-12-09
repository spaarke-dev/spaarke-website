"use client";

import { useState } from "react";
import type { MemberInputs, MemberMonth, MemberOutputs } from "@/lib/scenario/member";
import { money, round2 } from "../format";
import { DataTable, LineChart, Metrics, Note } from "../parts";
import type { MemberViewId } from "./views";

const breakEven = (m: number | null) => (m === null ? "Not within 60 months" : `Month ${m}`);
const scopePct = (n: number) => `${Math.round(n)}%`;
const monthLabels = (n: number) => Array.from({ length: n }, (_, i) => `M${i + 1}`);

/** The monthly table's columns, shared by the services view and the toolbar export. */
export const monthlyHeaders = [
  "Month",
  "Average active scope (%)",
  "Baseline cost",
  "Retained costs",
  "Residual in-scope costs",
  "MLO fee",
  "Transition",
  "Overlap",
  "Total cash cost",
  "Net cash savings",
  "Cumulative savings",
  "Self-directed cost",
  "Self-directed cumulative savings",
  "Selected full-scope annualized fee",
  "Activated annualized fee",
];
const monthlyKeys = [
  "baseline",
  "retained",
  "residual",
  "fee",
  "transition",
  "overlap",
  "cost",
  "saving",
  "cumulative",
  "selfCost",
  "selfCumulative",
  "contractedFees",
  "activatedFees",
] as const;
/** Unrounded enough that monthly rows still sum to the annual totals. */
export const monthlyRaw = (rows: MemberMonth[]) =>
  rows.map((r) => [r.month, Number((r.active * 100).toFixed(4)), ...monthlyKeys.map((k) => Number(r[k].toFixed(6)))]);

/** The outputs of the view in front, from the shared assumptions. */
export function MemberResults({
  view,
  a,
  r,
  service,
}: {
  view: MemberViewId;
  a: MemberInputs;
  r: MemberOutputs;
  /** The service selected on the services view. */
  service: number;
}) {
  const [allMonths, setAllMonths] = useState(false);
  const y1 = r.annual[0];
  const y5 = r.annual[4];
  const law = a.kind === "law";

  if (view === "summary") {
    return (
      <>
        <Metrics
          items={[
            ["Year-one net cash savings", money(y1.saving)],
            ["Five-year cumulative savings", money(y5.cumulative)],
            ["Peak cash need against today's costs", money(r.peak)],
            ["Sustained break-even", breakEven(r.breakEven)],
            ["Month 12 selected full-scope annualized fee", money(r.rows[11].contractedFees)],
            ["Month 12 activated annualized fee", money(r.rows[11].activatedFees)],
            ["Year-one transition and overlap cost", money(y1.transition + y1.overlap)],
            law && y1.partnerCashChange !== null
              ? ["Year-one change in cash per equity partner", money(y1.partnerCashChange)]
              : ["Five-year MLO fees", money(r.annual.reduce((n, y) => n + y.fee, 0))],
          ]}
        />
        <LineChart
          title="Annual cash cost: today, self-directed and with MLO ($K)"
          labels={r.annual.map((y) => `Y${y.year}`)}
          series={[
            { name: "Today's costs", values: r.annual.map((y) => y.baseline) },
            { name: "Self-directed", values: r.annual.map((y) => y.selfCost) },
            { name: "With MLO", values: r.annual.map((y) => y.cost) },
          ]}
        />
        <DataTable
          title="Five-year comparison ($K)"
          file="mlo-five-year-usd-k.csv"
          headers={[
            "Year",
            "Today's costs",
            "Retained costs",
            "Residual in-scope costs",
            "MLO fees",
            "Transition",
            "Overlap",
            "Total cash cost with MLO",
            "Net cash savings",
            "Cumulative savings",
            "Self-directed cost",
            "Self-directed cumulative savings",
            ...(law ? ["Change in cash per equity partner"] : []),
          ]}
          rows={r.annual.map((y) => [
            y.year,
            money(y.baseline),
            money(y.retained),
            money(y.residual),
            money(y.fee),
            money(y.transition),
            money(y.overlap),
            money(y.cost),
            money(y.saving),
            money(y.cumulative),
            money(y.selfCost),
            money(y.selfCumulative),
            ...(law ? [money(y.partnerCashChange ?? 0)] : []),
          ])}
          raw={r.annual.map((y) => [
            y.year,
            round2(y.baseline),
            round2(y.retained),
            round2(y.residual),
            round2(y.fee),
            round2(y.transition),
            round2(y.overlap),
            round2(y.cost),
            round2(y.saving),
            round2(y.cumulative),
            round2(y.selfCost),
            round2(y.selfCumulative),
            ...(law ? [round2(y.partnerCashChange ?? 0)] : []),
          ])}
        />
        <Note>
          Baseline costs grow on each anniversary of the model start, and each service&apos;s fee falls on its own go-live
          anniversary. Break-even is the first month, after every ramp, cost retirement and transition payment has run,
          from which cumulative savings stay at or above zero; it is not a discounted payback.
          {law && " The change in cash per equity partner assumes equal allocation and is not accounting profit."}
        </Note>
      </>
    );
  }

  if (view === "services") {
    const first24 = r.rows.slice(0, 24);
    const shown = allMonths ? r.rows : r.rows.slice(0, 12);
    const sv = a.services[service] ?? a.services[0];
    const fullScope = (x: MemberInputs["services"][number]) => (x.scope > 0 ? x.start + x.ramp - 1 : null);
    return (
      <>
        <Metrics
          items={[
            ["All schedules complete", `Month ${r.finish}`],
            ["Average active scope at month 12", scopePct(r.rows[11].active * 100)],
            ["Year-one transition and overlap cost", money(y1.transition + y1.overlap)],
          ]}
        />
        <LineChart
          title="Average active scope across services, first 24 months"
          labels={monthLabels(24)}
          series={[{ name: "Average active scope", values: first24.map((x) => x.active * 100) }]}
          format={scopePct}
          axis={scopePct}
        />
        <DataTable
          title="Service plan ($K)"
          headers={["Service", "Annual expense today", "In scope", "Go-live", "Full scope", "Transition cost", "Year-one fee at full scope"]}
          rows={a.services.map((x) => [
            x === sv ? `${x.name} (editing)` : x.name,
            money(x.annualCost),
            scopePct(x.scope),
            x.scope > 0 ? `Month ${x.start}` : "Not in scope",
            fullScope(x) === null ? "" : `Month ${fullScope(x)}`,
            money(x.scope > 0 ? x.transition : 0),
            money((x.annualCost * (1 - x.discount / 100) * x.scope) / 100),
          ])}
        />
        <LineChart
          title="Cumulative net cash savings by month ($K)"
          labels={monthLabels(60)}
          series={[{ name: "Cumulative savings", values: r.rows.map((x) => x.cumulative) }]}
        />
        <DataTable
          title={allMonths ? "Monthly detail, 60 months ($K)" : "Monthly detail, first 12 months ($K)"}
          file="mlo-monthly-usd-k.csv"
          headers={monthlyHeaders}
          rows={shown.map((x) => [x.month, scopePct(x.active * 100), ...monthlyKeys.map((k) => money(x[k]))])}
          raw={monthlyRaw(r.rows)}
          footer={
            <button
              type="button"
              aria-expanded={allMonths}
              onClick={() => setAllMonths((v) => !v)}
              className="text-fg-mid mt-3 text-[13px] font-medium underline-offset-4 hover:text-[#3F5FD9] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]"
            >
              {allMonths ? "Show the first 12 months" : "Show all 60 months"}
            </button>
          }
        />
        <Note>
          Each service goes live in its own month and ramps evenly to its scope. Today&apos;s cost for a service retires after
          the lag, and only to the share entered; the fee is prorated by active scope. Overlap is extra cost only, paid
          while a service ramps and until its cost retires. The transition cost is a total for the service, paid from
          go-live over the months entered, with no interest; zero scope turns the service off. Active scope is the
          average across services, not weighted by spend.
        </Note>
      </>
    );
  }

  // Self-directed alternative
  return (
    <>
      <Metrics
        items={[
          ["Five-year cumulative savings with MLO", money(y5.cumulative)],
          ["Five-year cumulative savings, self-directed", money(y5.selfCumulative)],
          ["Difference, MLO less self-directed", money(y5.cumulative - y5.selfCumulative)],
        ]}
      />
      <LineChart
        title="Cumulative net cash savings: MLO and self-directed ($K)"
        labels={monthLabels(60)}
        series={[
          { name: "With MLO", values: r.rows.map((x) => x.cumulative) },
          { name: "Self-directed", values: r.rows.map((x) => x.selfCumulative) },
        ]}
      />
      <DataTable
        title="Cumulative savings by year ($K)"
        headers={["Year", "With MLO", "Self-directed", "Difference"]}
        rows={r.annual.map((y) => [y.year, money(y.cumulative), money(y.selfCumulative), money(y.cumulative - y.selfCumulative)])}
        raw={r.annual.map((y) => [y.year, round2(y.cumulative), round2(y.selfCumulative), round2(y.cumulative - y.selfCumulative)])}
        file="mlo-self-directed-usd-k.csv"
      />
      <Note>
        The self-directed alternative is modeled on its own assumptions: the one-time investment is paid in month one, and
        the added running cost and expected savings start in the month entered. It shares nothing with the MLO
        assumptions except today&apos;s costs.
      </Note>
    </>
  );
}
