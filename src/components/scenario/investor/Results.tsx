"use client";

// v4-only: the investor-v4 lab, served to programs until their v5 set is approved (BP-02 FR-80, FR-81).

import {
  acquisition,
  annualFee,
  capacity,
  central,
  maturity,
  member,
  network,
  portfolio,
  scale,
  sensitivities,
  workflow,
  type InvestorInputs,
} from "@/lib/scenario/investor";
import { dollars, millions, money, num, pct, round2 } from "../format";
import { BarList, DataTable, LineChart, Metrics, Note } from "../parts";
import type { InvestorViewId } from "./views";

/** The reference staffing plan and indirect breakdown: fixed lines from the private assumption set, never in code. */
export type InvestorReference = {
  roles: [role: string, team: string, year1: number, year2: number][];
  indirect: [expense: string, year1: number, year2: number][];
};

/** The outputs of the view in front, from the shared assumptions. */
export function InvestorResults({ view, a, reference }: { view: InvestorViewId; a: InvestorInputs; reference?: InvestorReference }) {
  const fee = annualFee(a);

  if (view === "member") {
    const m = member(a);
    return (
      <>
        <Metrics
          items={[
            ["Year-one MLO fee", millions(fee)],
            ["Annual member savings", money(m[0].saving)],
            ["Profit per partner, Year 1", money(m[0].partnerAfter)],
            ["Five-year cumulative savings", millions(m[4].cumulative)],
          ]}
        />
        <LineChart
          title="Baseline spend and the MLO fee ($K)"
          labels={m.map((r) => `Y${r.year}`)}
          series={[
            { name: "Baseline transferable spend", values: m.map((r) => r.baseline) },
            { name: "MLO fee", values: m.map((r) => r.fee) },
          ]}
        />
        <DataTable
          title="Member P&L bridge, Year 1 ($K)"
          headers={["Line item", "Before", "With MLO"]}
          rows={[
            ["Firm revenue", money(a.firmRevenue), money(a.firmRevenue)],
            ["Retained costs", money(m[0].retained), money(m[0].retained)],
            ["Transferable spend or MLO fee", money(a.transferable), money(fee)],
            ["Partner profit", money(a.partnerProfit), money(m[0].profitAfter)],
            ["Profit per partner", money(a.partnerProfit / a.partners), money(m[0].partnerAfter)],
            ["Profit margin", pct((a.partnerProfit / a.firmRevenue) * 100), pct(m[0].margin)],
          ]}
        />
        <DataTable
          title="Five-year member economics ($K)"
          headers={["Year", "Baseline spend", "Fee", "Annual savings", "Cumulative savings", "Profit per partner"]}
          rows={m.map((r) => [r.year, money(r.baseline), money(r.fee), money(r.saving), money(r.cumulative), money(r.partnerAfter)])}
          raw={m.map((r) => [r.year, round2(r.baseline), round2(r.fee), round2(r.saving), round2(r.cumulative), round2(r.partnerAfter)])}
          file="member-economics-usd-k.csv"
        />
        <Note>
          Revenue and retained costs are held constant; baseline growth applies only to transferable spend. The savings are
          hypothetical.
        </Note>
      </>
    );
  }

  if (view === "workflow") {
    const w = workflow(a);
    return (
      <>
        <Metrics
          items={[
            ["Current annual cost", money(w.beforeAnnual)],
            ["Annual cost with MLO", money(w.afterAnnual)],
            ["Potential cost reduction", pct(w.reduction)],
            ["Illustrative realized savings", money(w.realized)],
          ]}
        />
        <BarList
          title="Annual delivery costs ($K)"
          items={[
            { label: "Current labor", value: w.beforeAnnual },
            { label: "Labor with MLO", value: w.afterLaborAnnual },
            { label: "Incremental MLO technology", value: w.afterTechAnnual },
          ]}
        />
        <DataTable
          title="Unit economics"
          headers={["Metric", "Current", "With MLO"]}
          rows={[
            ["Minutes per transaction", a.beforeMinutes, a.afterMinutes],
            ["Labor cost per transaction", dollars(w.before), dollars((a.afterMinutes / 60) * a.hourly)],
            ["Incremental technology per transaction", dollars(0), dollars(a.techPerUnit)],
            ["Total modeled cost per transaction", dollars(w.before), dollars(w.after)],
            ["Annual hours", num((a.workflowVolume * a.beforeMinutes) / 60), num((a.workflowVolume * a.afterMinutes) / 60)],
            ["Annual cost ($K)", money(w.beforeAnnual), money(w.afterAnnual)],
          ]}
        />
        <DataTable
          title="Realization bridge ($K)"
          headers={["Metric", "Value"]}
          rows={[
            ["Released labor hours", num(w.hours)],
            ["Potential savings, before realization", money(w.saving)],
            ["Realized savings, after the full technology cost", money(w.realized)],
          ]}
        />
        <Note>
          A separate workflow sensitivity: it is not deducted from network costs, which would count the savings twice.
          The realization share applies only to positive labor savings; a labor increase and the incremental technology
          cost count in full. Actual savings depend on quality, exceptions and staffing.
        </Note>
      </>
    );
  }

  if (view === "maturity") {
    const ms = maturity(a);
    const start = ms[0];
    const end = ms[4];
    return (
      <>
        <Metrics
          items={[
            ["Annual MLO fee", millions(fee)],
            ["Year 1 gross profit", money(start.gross)],
            ["Year 5 gross margin", pct(end.margin)],
            ["Year 1 operating contribution", money(start.contribution)],
            [
              "Simple Year 1 steady-state payback",
              start.contribution > 0 ? `${((a.initialCapital / start.contribution) * 12).toFixed(1)} months` : "Not achieved",
            ],
            ["Year 5 gross profit", money(end.gross)],
          ]}
        />
        <LineChart
          title="Five-year fee and delivery cost ($K)"
          labels={ms.map((r) => `Y${r.year}`)}
          series={[
            { name: "Fee", values: ms.map((r) => r.revenue) },
            { name: "Delivery cost", values: ms.map((r) => r.cost) },
            { name: "Gross profit", values: ms.map((r) => r.gross) },
          ]}
        />
        <BarList
          title="Year 1 fee allocation ($K)"
          items={[
            { label: "Direct labor", value: (fee * a.directLaborShare) / 100 },
            { label: "Technology and AI", value: (fee * a.techShare) / 100 },
            { label: "Other delivery costs", value: start.cost - (fee * (a.directLaborShare + a.techShare)) / 100 },
            { label: "Gross profit", value: start.gross },
          ]}
        />
        <DataTable
          title="Firm-MSO five-year P&L ($K)"
          headers={["Year", "Fee", "Delivery cost", "Gross profit", "Gross margin", "Operating contribution"]}
          rows={ms.map((r) => [r.year, money(r.revenue), money(r.cost), money(r.gross), pct(r.margin), money(r.contribution)])}
          raw={ms.map((r) => [r.year, round2(r.revenue), round2(r.cost), round2(r.gross), round2(r.margin ?? 0), round2(r.contribution)])}
          file="individual-mso-usd-k.csv"
        />
        <Note>
          Allocated overhead and simple payback are standalone diagnostics. The network model deducts the full central
          budget once instead, so nothing is counted twice. Payback leaves out timing, ramp losses, tax and changes in
          working capital.
        </Note>
      </>
    );
  }

  if (view === "portfolio") {
    const p = portfolio(a);
    return (
      <>
        <Metrics
          items={[
            ["Operating MSOs", num(p.count)],
            ["Annualized external fees", millions(p.revenue)],
            ["Annual gross profit", millions(p.gross)],
            ["Target penetration", p.penetration === null ? "N/A" : `${p.penetration.toFixed(2)}%`],
          ]}
        />
        <BarList title="Annualized fees by member segment ($K)" items={p.rows.map((r) => ({ label: r.segment, value: r.revenue }))} />
        <DataTable
          title="Portfolio economics ($K)"
          headers={["Segment", "MSOs", "Fee per MSO", "Revenue", "Gross profit"]}
          rows={[
            ...p.rows.map((r) => [r.segment, r.count, money(r.fee), money(r.revenue), money(r.gross)]),
            ["Total", p.count, "", money(p.revenue), money(p.gross)],
          ]}
          raw={p.rows.map((r) => [r.segment, r.count, round2(r.fee), round2(r.revenue), round2(r.gross)])}
          file="portfolio-usd-k.csv"
        />
        <Note>
          An annualized steady-state portfolio, separate from the timed launches in the network model. The target firm
          count is a planning estimate, not validated addressability.
        </Note>
      </>
    );
  }

  if (view === "scale") {
    const s = scale(a);
    // The standard sizes, plus the scenario's own network size when it is not among them (the range runs to 500).
    const sizes = [...new Set([1, 5, 10, 20, 30, 44, 60, 100, a.scaleMembers])].filter((x) => x > 0).sort((x, y) => x - y);
    return (
      <>
        <Metrics
          items={[
            ["Network annualized fees", millions(s.revenue)],
            ["Central cost per MSO", s.centralPerMso === null ? "N/A" : money(s.centralPerMso)],
            ["Central cost as a share of revenue", pct(s.centralShare)],
            ["Gross profit less central expense", money(s.afterCentral)],
            ["Revenue per central dollar", s.revenuePerCentralDollar === null ? "N/A" : `${s.revenuePerCentralDollar.toFixed(1)}×`],
            ["Steady-state break-even MSOs", s.breakEven === null ? "Not achieved" : num(s.breakEven)],
          ]}
        />
        <LineChart
          title="Central expense per operating MSO ($K)"
          labels={sizes.map(String)}
          series={[{ name: "Central cost per MSO", values: sizes.map((x) => a.scaleBudget / x) }]}
        />
        <DataTable
          title="Fixed central budget sensitivity ($K)"
          headers={["Operating MSOs", "Annualized fees", "Central cost per MSO", "Central cost / revenue", "Gross profit less central"]}
          rows={sizes.map((x) => {
            const r = scale(a, x);
            return [x, money(r.revenue), money(r.centralPerMso ?? 0), pct(r.centralShare), money(r.afterCentral)];
          })}
        />
        <Note>
          The central budget and fee are held constant to show operating scale; this is not a capacity guarantee. The
          capacity-based scale view adds central cost in steps as the network grows. Firm-MSO delivery costs enter only
          through the assumed margin, and launch expense is excluded.
        </Note>
      </>
    );
  }

  if (view === "budget") {
    const c = central(a);
    const two = c[0].total + c[1].total;
    const indirectSum = (i: 1 | 2) => (reference?.indirect ?? []).reduce((s, r) => s + r[i], 0);
    return (
      <>
        <Metrics
          items={[
            ["Year 1 gross budget", millions(c[0].total)],
            ["Year 2 gross budget", millions(c[1].total)],
            ["24-month gross central budget", millions(two)],
            ["Average monthly spend", money(two / 24)],
          ]}
        />
        <BarList
          title="Central budget by year ($K)"
          items={[
            { label: "Year 1 direct budget", value: c[0].direct },
            { label: "Year 1 indirect costs", value: c[0].indirect },
            { label: "Year 2 direct budget", value: c[1].direct },
            { label: "Year 2 indirect costs", value: c[1].indirect },
          ]}
        />
        <DataTable
          title="Selected budget assumptions ($K)"
          headers={["Line", "Year 1", "Year 2", "24 months"]}
          rows={[
            ["Direct budget", money(c[0].direct), money(c[1].direct), money(c[0].direct + c[1].direct)],
            ["Indirect expense", money(c[0].indirect), money(c[1].indirect), money(c[0].indirect + c[1].indirect)],
            ["Total", money(c[0].total), money(c[1].total), money(two)],
          ]}
        />
        {reference && reference.roles.length > 0 && (
          <DataTable
            title="Reference staffing plan, original inputs ($K)"
            headers={["Role or expense", "Function", "Year 1", "Year 2"]}
            rows={reference.roles.map((r) => [r[0], r[1], money(r[2]), money(r[3])])}
            raw={reference.roles.map((r) => [...r])}
            file="reference-staffing-usd-k.csv"
          />
        )}
        {reference && reference.indirect.length > 0 && (
          <DataTable
            title="Illustrative indirect cost breakdown, reference ($K)"
            headers={["Expense", "Year 1", "Year 2"]}
            rows={reference.indirect.map((r) => [r[0], money(r[1]), money(r[2])])}
            raw={reference.indirect.map((r) => [...r])}
            file="reference-indirect-usd-k.csv"
          />
        )}
        <Note>
          Indirect costs are a share of the total budget, not a markup: at {num(a.indirectShare)}%, the total is the direct
          budget divided by {num(1 - a.indirectShare / 100)}. Growth after Year 2 is a modeling assumption, not an approved
          budget.
          {reference &&
            reference.indirect.length > 0 &&
            ` The reference lines are the original planning inputs, fixed and not allocated from the totals; the direct totals and indirect share above drive the model. The reference indirect lines sum to ${money(indirectSum(1))} and ${money(indirectSum(2))}, rounded.`}
        </Note>
      </>
    );
  }

  if (view === "acquisition") {
    const x = acquisition(a);
    return (
      <>
        <Metrics
          items={[
            ["Expected business cases", num(x.designed)],
            ["Expected signed members", num(x.signed)],
            ["Allocated acquisition cost per member", x.cac === null ? "N/A" : money(x.cac)],
            ["Potential annual agreement value", millions(x.contractValue)],
          ]}
        />
        <DataTable
          title="Expected funnel"
          headers={["Stage", "Expected count"]}
          rows={[
            ["Qualified opportunities", num(a.qualified)],
            ["Advance to design", num(x.designed)],
            ["Signed", num(x.signed)],
          ]}
          raw={[
            ["Qualified opportunities", a.qualified],
            ["Advance to design", round2(x.designed)],
            ["Signed", round2(x.signed)],
          ]}
          file="acquisition-funnel.csv"
        />
        <Note>
          A diagnostic, not a pipeline. Expected counts are fractional, and a signed agreement is neither revenue nor a
          launched Firm-MSO. The acquisition spend is part of the central budget, so it is not added to central expenses
          again, and no launch cost is included.
        </Note>
      </>
    );
  }

  if (view === "capacity") {
    const x = capacity(a, a.scaleMembers);
    const rows = [1, 5, 6, 10, 20, 30, 44, 60, 100].map((n) => capacity(a, n));
    return (
      <>
        <Metrics
          items={[
            ["Annual central expense", money(x.cost)],
            ["Central cost as a share of annualized fees", pct(x.share)],
            ["Contribution before launches", money(x.contribution)],
          ]}
        />
        <LineChart
          title="Central expense and contribution by network size ($K)"
          labels={rows.map((r) => String(r.n))}
          series={[
            { name: "Central cost", values: rows.map((r) => r.cost) },
            { name: "Contribution", values: rows.map((r) => r.contribution) },
          ]}
        />
        <DataTable
          title="Capacity sensitivity ($K)"
          headers={["Operating MSOs", "Capacity steps", "Central expense", "Annualized fees", "Contribution"]}
          rows={rows.map((r) => [r.n, r.steps, money(r.cost), money(r.revenue), money(r.contribution)])}
          raw={rows.map((r) => [r.n, r.steps, round2(r.cost), round2(r.revenue), round2(r.contribution)])}
          file="capacity-usd-k.csv"
        />
        <Note>
          The capacity steps are planning hypotheses, not staffing limits. The network model uses them only when stepped
          central capacity is switched on, and then only after month 24; Years 1 and 2 stay as budgeted.
        </Note>
      </>
    );
  }

  if (view === "sensitivity") {
    const rows = sensitivities(a);
    return (
      <>
        <LineChart
          title="Change in 24-month financing by test ($K)"
          labels={rows.map((_, i) => `T${i + 1}`)}
          series={[{ name: "Change in financing", values: rows.map((r) => r.delta) }]}
        />
        <DataTable
          title="One-variable downside tests ($K)"
          headers={["Test", "24-month financing", "Change", "60-month financing with reserve", "Gap after month 24"]}
          rows={rows.map((r, i) => [`T${i + 1}. ${r.label}`, money(r.raise), money(r.delta), money(r.raise60), money(r.after24Gap)])}
          raw={rows.map((r) => [r.label, round2(r.raise), round2(r.delta), round2(r.raise60), round2(r.after24Gap)])}
          file="funding-sensitivity-usd-k.csv"
        />
        <Note>
          Each test moves one assumption from the current scenario and holds the rest. These are sensitivities, not
          probabilities or a recommendation.
        </Note>
      </>
    );
  }

  const n = network(a);
  const yr = n.annual;
  const last = yr[4];
  const isFunding = view === "funding";
  const months = n.rows.slice(0, isFunding ? 24 : 60);
  const years = yr.slice(0, isFunding ? 2 : 5);

  return (
    <>
      <Metrics
        items={
          isFunding
            ? [
                ["Modeled new financing", millions(n.raise)],
                ["Peak cash need before financing", millions(n.peak)],
                ["Liquidity reserve", money(n.buffer)],
                ["24-month central expense", millions(n.central24)],
                ["Month 24 cash balance", millions(n.cash24)],
                ["Month 24 activated annualized fees", millions(n.last24.exitFees)],
                ["Month 24 contracted annualized fees", millions(n.last24.contractedFees)],
                ["60-month financing with reserve", millions(n.raise60)],
                ["Gap after month 24, without more reserve", millions(n.after24Gap)],
              ]
            : [
                ["Year 5 operating MSOs", num(last.live)],
                ["Year 5 recognized revenue", millions(last.revenue)],
                ["Year 5 operating contribution", millions(last.operating)],
                ["Year 5 activated annualized fees", millions(last.exitFees)],
                ["Year 5 gross margin", pct(last.margin)],
                ["Further cash gap after month 24", millions(n.after24Gap)],
              ]
        }
      />
      {n.after24Gap > 0 && (
        <p role="note" className="rounded-xl border border-[#e8c98f] bg-[#fdf6e7] px-4 py-3 text-[14px] text-[#6b4a12]">
          <strong className="font-semibold">Cash goes negative after month 24.</strong> With no further financing, the
          balance falls to {millions(-n.after24Gap)} at its lowest, and the cash trough is month {n.troughMonth}. The model
          shows this rather than hiding it: it means more financing or different assumptions.
        </p>
      )}
      {isFunding ? (
        <>
          <LineChart
            title="Monthly cash ($K)"
            labels={months.map((x) => `M${x.month}`)}
            series={[
              { name: "Cash after opening cash and financing", values: months.map((x) => n.funding + x.cumulative) },
              { name: "Cumulative cash flow before financing", values: months.map((x) => x.cumulative) },
            ]}
          />
          <DataTable
            title="Funding bridge ($K)"
            headers={["Component", "Amount"]}
            rows={[
              ["Peak cumulative cash deficit before financing", money(n.peak)],
              ["Reserve on the peak", money(n.buffer)],
              ["Less available opening cash", money(-a.openingCash)],
              ["New financing (not below zero)", money(n.raise)],
              ["Incremental launch expense over 24 months", money(n.launch24)],
              ["Accounts receivable at month 24", money(n.last24.ar)],
              ["Other working capital at month 24", money(n.last24.otherWC)],
            ]}
          />
        </>
      ) : (
        <>
          <LineChart
            title="Recognized revenue, gross profit and operating contribution ($K)"
            labels={yr.map((x) => `Y${x.year}`)}
            series={[
              { name: "Revenue", values: yr.map((x) => x.revenue) },
              { name: "Gross profit", values: yr.map((x) => x.gross) },
              { name: "Operating contribution", values: yr.map((x) => x.operating) },
            ]}
          />
          <LineChart
            title="Network expansion and annualized fees ($K)"
            labels={yr.map((x) => `Y${x.year}`)}
            series={[
              { name: "Contracted annualized fees", values: yr.map((x) => x.contractedFees) },
              { name: "Activated annualized fees", values: yr.map((x) => x.exitFees) },
              { name: "Recognized revenue", values: yr.map((x) => x.revenue) },
            ]}
          />
        </>
      )}
      <DataTable
        title={`${isFunding ? "Two" : "Five"}-year consolidated scenario ($K)`}
        headers={[
          "Year",
          "New",
          "Live at year end",
          "Revenue",
          "Delivery",
          "Gross profit",
          "Gross margin",
          "Central cost",
          "Launch expense",
          "Operating contribution",
          "Cash flow",
          "Cash at year end",
          "Receivables",
          "Other working capital",
          "Activated exit fees",
          "Contracted exit fees",
        ]}
        rows={years.map((x) => [
          x.year,
          x.launches,
          x.live,
          money(x.revenue),
          money(x.delivery),
          money(x.gross),
          pct(x.margin),
          money(x.central),
          money(x.launchExpense),
          money(x.operating),
          money(x.cashFlow),
          money(x.cashEnd),
          money(x.ar),
          money(x.otherWC),
          money(x.exitFees),
          money(x.contractedFees),
        ])}
        raw={years.map((x) => [
          x.year,
          x.launches,
          x.live,
          round2(x.revenue),
          round2(x.delivery),
          round2(x.gross),
          x.margin === null ? "" : round2(x.margin),
          round2(x.central),
          round2(x.launchExpense),
          round2(x.operating),
          round2(x.cashFlow),
          round2(x.cashEnd),
          round2(x.ar),
          round2(x.otherWC),
          round2(x.exitFees),
          round2(x.contractedFees),
        ])}
        file="network-annual-usd-k.csv"
      />
      <details className="border-line group rounded-2xl border bg-white p-4 md:p-5">
        <summary className="text-fg cursor-pointer text-[15px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">
          Monthly detail and launch schedule ({months.length} months)
        </summary>
        <div className="mt-4">
          <DataTable
            title="Cash and P&L by month ($K)"
            headers={[
              "Month",
              "New",
              "Live",
              "Revenue",
              "Delivery",
              "Central",
              "Launch expense",
              "Operating contribution",
              "Collections",
              "Receivables",
              "Other working capital",
              "Net cash flow",
              "Cash balance",
              "Activated exit fees",
              "Contracted exit fees",
            ]}
            rows={months.map((x) => [
              x.month,
              x.launches,
              x.live,
              money(x.revenue),
              money(x.delivery),
              money(x.central),
              money(x.launchExpense),
              money(x.operating),
              money(x.receipts),
              money(x.ar),
              money(x.otherWC),
              money(x.cashFlow),
              money(n.funding + x.cumulative),
              money(x.exitFees),
              money(x.contractedFees),
            ])}
            raw={months.map((x) => [
              x.month,
              x.launches,
              x.live,
              round2(x.revenue),
              round2(x.delivery),
              round2(x.central),
              round2(x.launchExpense),
              round2(x.operating),
              round2(x.receipts),
              round2(x.ar),
              round2(x.otherWC),
              round2(x.cashFlow),
              round2(n.funding + x.cumulative),
              round2(x.exitFees),
              round2(x.contractedFees),
            ])}
            file="network-monthly-usd-k.csv"
          />
        </div>
      </details>
      <Note>
        Every cohort uses the representative member fee, with fee and cost reductions on each launch anniversary. New
        Firm-MSOs go live at evenly spaced months ending each year, moved by any launch delay; services activate over the
        ramp, and the delivery floor is the share of full delivery cost incurred while they do. Contracted fees are full
        scope for launched entities, not a separate signed pipeline. Collection lag affects cash, not recognized revenue.
        Not modeled: churn, volume growth, taxes, financing fees, debt, capital spending or further financing. Central
        costs are paid evenly and launch expense at go-live. Other working capital is an extra non-receivable use of cash
        and is not released. Operating contribution is a simplified pre-tax measure, not audited EBITDA.
        {isFunding &&
          " The 60-month figure is the peak deficit over five years plus the same reserve, less opening cash. The trough month is not a break-even. This financing figure is a sensitivity from the monthly cash model, separate from the illustrative raise in the deck, and it is not a recommendation."}
      </Note>
    </>
  );
}
