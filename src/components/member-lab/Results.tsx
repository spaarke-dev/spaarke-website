"use client";

import { useState } from "react";
import { fullYear, initialFee, model, stressCases, workflow, type Audience, type Inputs, type MonthRow } from "./model";
import { dollars, money, num, round2 } from "../scenario-lab/format";
import { Block, DataTable, LineChart, Metrics, Note } from "../scenario-lab/parts";
import type { ViewId } from "./views";

const breakEven = (m: number | null) => (m === null ? "Not within 60 months" : `Month ${m}`);
const scopePct = (n: number) => `${Math.round(n)}%`;
const monthLabels = (n: number) => Array.from({ length: n }, (_, i) => `M${i + 1}`);

/** The monthly table's columns, shared by the transition view and the toolbar export. */
export const monthlyHeaders = [
  "Month",
  "Active scope (%)",
  "Baseline cost",
  "Retained costs",
  "Residual in-scope costs",
  "MLO fee",
  "Overlap",
  "Transition",
  "Total cash cost",
  "Net cash savings",
  "Cumulative savings",
];
const monthlyKeys = ["baseline", "retained", "residual", "fee", "overlap", "transition", "after", "saving", "cumulative"] as const;
/** Unrounded enough that monthly rows still sum to the annual totals. */
export const monthlyRaw = (rows: MonthRow[]) =>
  rows.map((r) => [r.month, Number((r.scope * 100).toFixed(4)), ...monthlyKeys.map((k) => Number(r[k].toFixed(6)))]);

/** The outputs of the view in front, from the shared assumptions. */
export function Results({ view, a, audience }: { view: ViewId; a: Inputs; audience: Audience }) {
  const [allMonths, setAllMonths] = useState(false);

  if (view === "workflow") {
    const w = workflow(a);
    return (
      <>
        <Metrics
          items={[
            ["Realized cash savings", money(w.realized)],
            ["Current modeled cost", money(w.current)],
            ["Modeled cost with MLO", money(w.after)],
            ["Labor hours released", Math.round(w.hours).toLocaleString("en-US")],
          ]}
        />
        <DataTable
          title="Basis of calculation ($K)"
          headers={["Measure", "Value"]}
          rows={[
            ["Current labor cost: transactions × current minutes ÷ 60 × hourly cost", money(w.current)],
            ["Labor cost with MLO, plus technology cost per transaction", money(w.after)],
            ["Labor cost saved", money(w.laborSaved)],
            [`Realized at ${num(a.realization)}% (a labor increase counts in full)`, money(w.realized + w.techCost)],
            ["Less incremental technology cost", money(-w.techCost)],
            ["Realized cash savings", money(w.realized)],
            ["Technology cost per transaction", dollars(a.tech)],
          ]}
        />
        <Note>
          This estimate is a separate sensitivity and is never added to the MLO savings in the other views, which already
          reflect the fee for the services in scope. Validate quality, exception handling and released capacity, and whether
          any cost can actually be removed, before counting released hours as cash.
        </Note>
      </>
    );
  }

  const r = model(a);
  const y1 = r.annual[0];
  const y5 = r.annual[4];

  if (view === "summary") {
    const fy = fullYear(a);
    return (
      <>
        <Metrics
          items={[
            ["Year-one net cash savings", money(y1.saving)],
            ["Five-year cumulative savings", money(y5.cumulative)],
            ["Annual savings at full scope", money(r.steady)],
            ["Sustained break-even", breakEven(r.breakEven)],
            ["Peak cash need against today's costs", money(r.peak)],
            audience === "law"
              ? ["Year-one change in cash per equity partner", money(y1.saving / a.partners)]
              : ["Initial annual MLO fee", money(initialFee(a))],
          ]}
        />
        <Note>
          Year-one and five-year figures come from the monthly model: scope phases in from the go-live month, and the
          transition and overlap costs are included. Annual savings at full scope use year-one pricing before transition and
          overlap. Break-even is the first month at full scope, after the last transition payment, from which cumulative
          savings stay at or above zero; it is not a discounted payback measure.
          {audience === "law" && " The change in cash per equity partner is not a profit accounting measure."}
        </Note>
        <DataTable
          title="Full-year illustration, all services at full scope ($K)"
          headers={["Line item", "Amount"]}
          rows={[
            ["Operating expenses within MLO scope", money(fy.eligible)],
            ["Initial annual MLO fee", money(fy.fee)],
            ["Recurring annual savings", money(fy.recurring)],
            ["One-time transition cost", money(-fy.transition)],
            ["Net first-year savings", money(fy.net)],
            ...(audience === "law" && fy.perPartnerBefore !== null && fy.perPartnerAfter !== null
              ? [
                  ["Partner profit per equity partner today", money(fy.perPartnerBefore)],
                  ["Partner profit per equity partner at full scope, before transition", money(fy.perPartnerAfter)],
                ]
              : []),
          ]}
        />
        <Note>
          The full-year illustration is the view used in the presentations: every service at full scope for the whole year,
          no ramp or overlap{audience === "law" ? ", and revenue unchanged" : ""}. The monthly model phases scope in, so its
          year-one figure is lower.
        </Note>
      </>
    );
  }

  if (view === "annual") {
    const keys = ["baseline", "retained", "residual", "fee", "overlap", "transition", "after", "saving", "cumulative"] as const;
    return (
      <>
        <Metrics
          items={[
            ["Five-year cumulative savings", money(y5.cumulative)],
            ["Year-one net cash savings", money(y1.saving)],
            ["Year-five net cash savings", money(y5.saving)],
          ]}
        />
        <LineChart
          title="Annual cash cost, today and with MLO ($K)"
          labels={r.annual.map((y) => `Y${y.year}`)}
          series={[
            { name: "Baseline cost", values: r.annual.map((y) => y.baseline) },
            { name: "Total cash cost with MLO", values: r.annual.map((y) => y.after) },
          ]}
        />
        <DataTable
          title="Five-year economics ($K)"
          file="member-five-year-economics.csv"
          headers={[
            "Year",
            "Baseline cost",
            "Retained costs",
            "Residual in-scope costs",
            "MLO fees",
            "Overlap",
            "Transition",
            "Total cash cost",
            "Net cash savings",
            "Cumulative savings",
          ]}
          rows={r.annual.map((y) => [y.year, ...keys.map((k) => money(y[k]))])}
          raw={r.annual.map((y) => [y.year, ...keys.map((k) => round2(y[k]))])}
        />
        <Note>
          Fees and baseline costs change on each anniversary of the model start, a simplifying assumption. No tax,
          discounting or revenue change is modeled. Transition cost is shown as cash paid, not as an accounting expense.
          Retained costs are operating expenses outside MLO scope; residual in-scope costs are those not yet retired.
        </Note>
      </>
    );
  }

  if (view === "transition") {
    const first24 = r.rows.slice(0, 24);
    const fullScope = r.rows.find((x) => x.scope === 1);
    const shown = allMonths ? r.rows : r.rows.slice(0, 12);
    return (
      <>
        <Metrics
          items={[
            ["Month at full scope", fullScope ? `Month ${fullScope.month}` : "Not within 60 months"],
            ["Peak cash need against today's costs", money(r.peak)],
            ["Sustained break-even", breakEven(r.breakEven)],
          ]}
        />
        <LineChart
          title="Active scope, first 24 months (% of agreed services)"
          labels={monthLabels(24)}
          series={[{ name: "Active scope", values: first24.map((m) => m.scope * 100) }]}
          format={scopePct}
          axis={scopePct}
        />
        <LineChart
          title="Cumulative net cash savings by month ($K)"
          labels={monthLabels(60)}
          series={[{ name: "Cumulative savings", values: r.rows.map((m) => m.cumulative) }]}
        />
        <DataTable
          title={allMonths ? "Monthly detail, 60 months ($K)" : "Monthly detail, first 12 months ($K)"}
          file="member-monthly-cash-model.csv"
          headers={monthlyHeaders}
          rows={shown.map((m) => [m.month, scopePct(m.scope * 100), ...monthlyKeys.map((k) => money(m[k]))])}
          raw={monthlyRaw(r.rows)}
          footer={
            <button
              type="button"
              aria-expanded={allMonths}
              onClick={() => setAllMonths((s) => !s)}
              className="text-fg-mid mt-3 text-[13px] font-medium underline-offset-4 hover:text-[#3F5FD9] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]"
            >
              {allMonths ? "Show the first 12 months" : "Show all 60 months"}
            </button>
          }
        />
        <Note>
          Implementation starts in month one. Agreed services begin in the go-live month and ramp evenly to full scope.
          Incumbent in-scope costs retire only as scope goes live, and only to the share entered; the fee is prorated by active
          scope. Overlap applies while scope is partial. The transition payment spread carries no interest and is not a
          financing offer. Savings depend on the incumbent costs actually retired; released capacity is not counted as cash.
        </Note>
      </>
    );
  }

  // Scenario comparison
  const cases = stressCases(a);
  return (
    <>
      <LineChart
        title="Cumulative net cash savings by scenario ($K)"
        labels={monthLabels(60)}
        series={cases.map((c) => ({ name: c.name, values: c.result.rows.map((m) => m.cumulative) }))}
      />
      <DataTable
        title="Scenario comparison ($K)"
        file="member-scenario-comparison.csv"
        headers={["Scenario", "Year-one savings", "Five-year savings", "Peak cash need", "Sustained break-even"]}
        rows={cases.map((c) => [
          c.name,
          money(c.result.annual[0].saving),
          money(c.result.annual[4].cumulative),
          money(c.result.peak),
          breakEven(c.result.breakEven),
        ])}
        raw={cases.map((c) => [
          c.name,
          round2(c.result.annual[0].saving),
          round2(c.result.annual[4].cumulative),
          round2(c.result.peak),
          c.result.breakEven ?? "",
        ])}
      />
      <Block title="What each scenario changes">
        <dl className="grid gap-3 text-[14px]">
          {cases.map((c) => (
            <div key={c.name}>
              <dt className="text-fg font-medium">{c.name}</dt>
              <dd className="text-fg-mid mt-0.5">{c.change}.</dd>
            </div>
          ))}
        </dl>
      </Block>
      <Note>
        These are illustrative stress tests, not probabilities or approved commercial terms. Each keeps go-live and full
        scope within 24 months and cost retirement between 0% and 100%.
      </Note>
    </>
  );
}
