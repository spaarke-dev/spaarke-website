"use client";

import type { InvestorInputs } from "@/lib/scenario/investor";
import type { InvestorV5Inputs, InvestorV5Numbers } from "@/lib/scenario/commercial/types";
import { COST_CLASSIFICATION_NOTE } from "@/lib/scenario/commercial/costs";
import { feeBridge } from "@/lib/scenario/commercial/fees";
import { toTermsFromInvestor } from "@/lib/scenario/commercial/terms";
import { workflowLedger } from "@/lib/scenario/commercial/productivity";
import {
  acquisition,
  capacity,
  maturity,
  member,
  network,
  portfolio,
  scale,
  sensitivities,
  HORIZON_NOTE,
} from "@/lib/scenario/investor-v5";
import { millions, money, num, pct, round2 } from "../format";
import { pill, pillAccent, pillOff } from "../chrome";
import { BarList, DataTable, LineChart, Metrics, Note } from "../parts";
import { InvestorResults, type InvestorReference } from "./Results";
import { ExhibitView, exhibitIdentity } from "@/components/reports/ExhibitView";
import { networkAnnualRevenue } from "@/lib/reports/exhibits/network-annual-revenue";
import { ENGINE_RELEASES } from "@/lib/scenario/versions";
import { isReleasedScenario, pinKey, releasedIdentity, type LabRelease } from "@/lib/reports/release-identity";
import type { InvestorViewId } from "./views";

/**
 * The outputs of the view in front on investor-v5 (BP-02 tasks 078, 079).
 * The Value Capture Premium (VCP) and the Capability Dividend are analysis,
 * always labeled so, and never shown as revenue. There is no fee decline: the
 * fee stays flat unless an explicit escalation applies. Every chart has its
 * table. Sustainability is never asserted beyond month 60.
 */
export function InvestorResultsV5({
  view,
  a,
  reference,
  onPatch,
  released,
}: {
  view: InvestorViewId;
  a: InvestorV5Inputs;
  reference?: InvestorReference;
  /** Lets the funding view switch the funding mode in place; read-only without it. */
  onPatch?: (patch: Partial<InvestorV5Numbers>) => void;
  /** The investor release (task 063): while the inputs are the released snapshot's, a pinned exhibit prints the release's identity. */
  released?: LabRelease;
}) {
  // The central budget reads only inputs v5 keeps unchanged, so the v4 view renders it as it was.
  if (view === "budget") return <InvestorResults view={view} a={a as unknown as InvestorInputs} reference={reference} />;

  if (view === "workflow") {
    // Release 2 (task 092): the productivity ledger. Released hours are allocated once; cash only where spend is removed.
    const l = workflowLedger(a);
    return (
      <>
        <Metrics
          items={[
            ["Released hours a year", num(l.hours.released)],
            ["Modeled cost reduction (not cash)", l.modeled.reductionPercent === null ? "Not defined" : pct(l.modeled.reductionPercent)],
            ["Projected cash savings, after technology", money(l.cash.net)],
            ["Released hours left unallocated", num(l.allocation.unallocated)],
          ]}
        />
        <DataTable
          title="Hours"
          headers={["Measure", "Annual hours"]}
          rows={[
            ["Baseline human hours for the same accepted work", num(l.hours.baseline)],
            ["Actual human hours, including review", num(l.hours.actual)],
            ["Released hours", num(l.hours.released)],
          ]}
        />
        <DataTable
          title="Released hours, allocated once"
          headers={["Use", "Annual hours"]}
          rows={[
            ["Retired: spend removed", num(l.allocation.retired)],
            ["Redeployed, monetized or avoided hiring", num(l.allocation.redeployed + l.allocation.monetized + l.allocation.avoidedHiring)],
            ["Unallocated capacity", num(l.allocation.unallocated)],
            ["Total, never above the released hours", num(l.hours.released)],
          ]}
        />
        <DataTable
          title="Modeled annual cost and projected cash ($K)"
          headers={["Measure", "Value"]}
          rows={[
            ["Baseline labor cost (modeled)", money(l.modeled.baselineCost)],
            ["Residual labor plus technology (modeled)", money(l.modeled.allocated)],
            ["Labor spend removed (projected)", money(l.cash.recurring + l.modeled.ai)],
            ["Less the full technology cost", money(-l.modeled.ai)],
            ["Projected cash savings", money(l.cash.net)],
          ]}
        />
        <Note>
          The modeled reduction compares costs; it is not cash. Cash savings count only the labor spend actually removed, net of the technology cost. Hours that are not retired stay capacity, not savings, and none of this is revenue.
        </Note>
      </>
    );
  }

  const bridge = feeBridge(toTermsFromInvestor(a));
  const vcpText = `${money(bridge.vcp)}${bridge.vcpPercent === null ? "" : ` (${bridge.vcpPercent.toFixed(1)}%)`}`;

  if (view === "member") {
    const m = member(a);
    return (
      <>
        <Metrics
          items={[
            ["Capability Dividend: avoided annual investment (analysis)", money(a.avoidedInvestment)],
            ["Year-one contracted fee", millions(bridge.total)],
            ["Value Capture Premium against the baseline (analysis)", vcpText],
            ["Profit per partner, Year 1", money(m[0].partnerAfter)],
          ]}
        />
        <LineChart
          title="Comparable baseline and the contracted fee ($K)"
          labels={m.map((r) => `Y${r.year}`)}
          series={[
            { name: "Comparable baseline", values: m.map((r) => r.baseline) },
            { name: "Contracted fee", values: m.map((r) => r.fee) },
          ]}
        />
        <DataTable
          title="Fee bridge, Year 1 at full scope ($K)"
          headers={["Line", "Amount"]}
          rows={[
            ["Comparable baseline spend", money(bridge.comparableBaseline)],
            [bridge.basis === "relative" ? "Fee priced against the baseline" : "Managed Operating Capacity base", money(bridge.base)],
            ["Options", money(bridge.options)],
            ["Expected overage (not a contracted minimum)", money(bridge.overage)],
            ["Dedicated capacity", money(bridge.dedicated)],
            ["Reimbursables", money(bridge.reimbursables)],
            ["Less credits", money(-bridge.credits)],
            ["Contracted fee", money(bridge.total)],
            ["Value Capture Premium (analysis, not revenue)", vcpText],
          ]}
          raw={[
            ["Comparable baseline spend", round2(bridge.comparableBaseline)],
            ["Base", round2(bridge.base)],
            ["Options", round2(bridge.options)],
            ["Expected overage", round2(bridge.overage)],
            ["Dedicated capacity", round2(bridge.dedicated)],
            ["Reimbursables", round2(bridge.reimbursables)],
            ["Credits", round2(-bridge.credits)],
            ["Contracted fee", round2(bridge.total)],
            ["Value Capture Premium (analysis)", round2(bridge.vcp)],
          ]}
          file="fee-bridge-usd-k.csv"
        />
        <DataTable
          title="Member P&L bridge, Year 1 ($K)"
          headers={["Line item", "Before", "With MLO"]}
          rows={[
            ["Firm revenue", money(a.firmRevenue), money(a.firmRevenue)],
            ["Retained costs", money(m[0].retained), money(m[0].retained)],
            ["Comparable baseline or contracted fee", money(m[0].baseline), money(m[0].fee)],
            ["Partner profit", money(m[0].profitBefore), money(m[0].profitAfter)],
            ["Profit per partner", money(m[0].partnerBefore), money(m[0].partnerAfter)],
            ["Profit margin", pct((m[0].profitBefore / a.firmRevenue) * 100), pct(m[0].margin)],
          ]}
        />
        <DataTable
          title="Five-year member economics ($K)"
          headers={["Year", "Comparable baseline", "Contracted fee", "Value Capture Premium (analysis)", "Profit per partner before", "Profit per partner with MLO"]}
          rows={m.map((r) => [r.year, money(r.baseline), money(r.fee), money(r.vcp), money(r.partnerBefore), money(r.partnerAfter)])}
          raw={m.map((r) => [r.year, round2(r.baseline), round2(r.fee), round2(r.vcp), round2(r.partnerBefore), round2(r.partnerAfter)])}
          file="member-economics-usd-k.csv"
        />
        <Note>
          The Value Capture Premium is the contracted fee less the comparable baseline: the value captured in the agreed fee
          for technology-led capability. It is analysis, never added to revenue, and never a share of the firm&apos;s revenue
          or profit. The Capability Dividend is the investment the firm no longer has to make itself; it is analysis too and
          appears in no Spaarke revenue. The fee stays flat unless an explicit contractual escalation applies. Revenue and
          retained costs are held constant; baseline growth applies only to the comparable baseline.
        </Note>
      </>
    );
  }

  if (view === "maturity") {
    const ms = maturity(a);
    const start = ms[0];
    const end = ms[4];
    const lines = (y: (typeof ms)[number]) => [
      { label: "Delivery personnel", value: y.costByClass.personnel },
      { label: "Technology and AI", value: y.costByClass.technology },
      { label: "Other delivery cost", value: y.costByClass.other },
      { label: "Dedicated capacity", value: y.costByClass.dedicated },
      { label: "Assurance and minimum cost", value: y.costByClass.assurance },
    ];
    return (
      <>
        <Metrics
          items={[
            ["Year-one contracted fee", millions(start.revenue)],
            ["Year 1 delivery cost", money(start.cost)],
            ["Year 1 gross margin", pct(start.margin)],
            ["Year 5 gross margin", pct(end.margin)],
            ["Year 1 operating contribution", money(start.contribution)],
            [
              "Simple Year 1 steady-state payback",
              start.contribution > 0 ? `${((a.initialCapital / start.contribution) * 12).toFixed(1)} months` : "Not achieved",
            ],
          ]}
        />
        <LineChart
          title="Five-year fee and delivery cost ($K)"
          labels={ms.map((r) => `Y${r.year}`)}
          series={[
            { name: "Contracted fee", values: ms.map((r) => r.revenue) },
            { name: "Delivery cost", values: ms.map((r) => r.cost) },
            { name: "Gross profit", values: ms.map((r) => r.gross) },
          ]}
        />
        <BarList title="Year 1 delivery cost by line ($K)" items={lines(start).filter((l) => l.value !== 0)} />
        <DataTable
          title="Firm-MSO five-year P&L ($K)"
          headers={["Year", "Fee", ...lines(start).map((l) => l.label), "Delivery cost", "Gross profit", "Gross margin", "Operating contribution"]}
          rows={ms.map((r) => [r.year, money(r.revenue), ...lines(r).map((l) => money(l.value)), money(r.cost), money(r.gross), pct(r.margin), money(r.contribution)])}
          raw={ms.map((r) => [
            r.year,
            round2(r.revenue),
            ...lines(r).map((l) => round2(l.value)),
            round2(r.cost),
            round2(r.gross),
            r.margin === null ? "" : round2(r.margin),
            round2(r.contribution),
          ])}
          file="firm-mso-usd-k.csv"
        />
        <Note>
          Delivery cost is planned by line, independent of price: a higher or lower fee changes the margin, not the cost. The
          fee stays flat at constant volume unless an explicit escalation applies; cost moves only with the productivity
          assumption, after any readiness and retirement lags. {COST_CLASSIFICATION_NOTE} Allocated overhead and simple payback
          are standalone diagnostics; the network model deducts the full central budget once instead.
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
            ["Portfolio gross margin", pct(p.margin)],
            ["Target penetration", p.penetration === null ? "N/A" : `${p.penetration.toFixed(2)}%`],
          ]}
        />
        <BarList title="Annualized fees by member segment ($K)" items={p.rows.map((r) => ({ label: r.segment, value: r.revenue }))} />
        <DataTable
          title="Portfolio economics ($K)"
          headers={["Segment", "MSOs", "Fee per MSO", "Delivery cost per MSO", "Revenue", "Gross profit", "Gross margin"]}
          rows={[
            ...p.rows.map((r) => [r.segment, r.count, money(r.fee), money(r.cost), money(r.revenue), money(r.gross), pct(r.margin)]),
            ["Total", p.count, "", "", money(p.revenue), money(p.gross), pct(p.margin)],
          ]}
          raw={p.rows.map((r) => [r.segment, r.count, round2(r.fee), round2(r.cost), round2(r.revenue), round2(r.gross)])}
          file="portfolio-usd-k.csv"
        />
        <Note>
          An annualized steady-state portfolio, separate from the timed launches in the network model. Each segment has its
          own delivery cost; the mid-sized segment uses the shared fee and cost lines. The target firm count is a planning
          estimate, not validated addressability.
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
          launched Firm-MSO. Agreement value uses the contracted fee. The acquisition spend is part of the central budget, so
          it is not added to central expenses again.
        </Note>
      </>
    );
  }

  if (view === "scale") {
    const s = scale(a);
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
          The central budget and fee are held constant to show operating scale; this is not a capacity guarantee. Gross
          profit uses the planned delivery cost of one Firm-MSO at full scope, and launch expense is excluded.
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
          central capacity is switched on, and then only after month 24.
        </Note>
      </>
    );
  }

  return <NetworkResults view={view} a={a} onPatch={onPatch} released={released} />;
}

/** Network, funding and sensitivities (task 079). */
function NetworkResults({ view, a, onPatch, released }: { view: InvestorViewId; a: InvestorV5Inputs; onPatch?: (patch: Partial<InvestorV5Numbers>) => void; released?: LabRelease }) {
  const n = network(a);
  const f = n.funding;
  const yr = n.annual;
  const fixed = f.mode === "fixedSeed";
  const sustained = f.firstSustainedPositiveMonth === null ? "Not within 60 months" : `Month ${f.firstSustainedPositiveMonth}`;

  if (view === "sensitivity") {
    const rows = sensitivities(a);
    return (
      <>
        <LineChart
          title="Cash trough by test ($K)"
          labels={["Plan", ...rows.map((_, i) => `T${i + 1}`)]}
          series={[{ name: "Lowest cash balance", values: [f.troughCash, ...rows.map((r) => r.troughCash)] }]}
        />
        <DataTable
          title="One-variable downside tests ($K)"
          headers={["Test", "Lowest cash", "Change in lowest cash", "First month below zero", "Auto-sized raise", "Change in raise", "First sustained positive month"]}
          rows={[
            ["Plan", money(f.troughCash), money(0), f.firstBreachMonth ?? "None", money(f.autoRaise24), money(0), f.firstSustainedPositiveMonth ?? "Not within 60"],
            ...rows.map((r, i) => [
              `T${i + 1}. ${r.label}`,
              money(r.troughCash),
              money(r.troughCash - f.troughCash),
              r.firstBreachMonth ?? "None",
              money(r.autoRaise24),
              money(r.autoRaiseDelta),
              r.firstSustainedPositiveMonth ?? "Not within 60",
            ]),
          ]}
          raw={rows.map((r) => [r.label, round2(r.troughCash), round2(r.troughCash - f.troughCash), r.firstBreachMonth ?? "", round2(r.autoRaise24), round2(r.autoRaiseDelta), r.firstSustainedPositiveMonth ?? ""])}
          file="funding-sensitivity-usd-k.csv"
        />
        <Note>
          Each test moves one assumption from the current scenario and holds the rest{fixed ? ", with the same seed in the same month" : ""}.
          The auto-sized raise is shown in every case for comparison. These are sensitivities, not probabilities or a
          recommendation. {HORIZON_NOTE}.
        </Note>
      </>
    );
  }

  const isFunding = view === "funding";
  const months = n.rows;

  if (isFunding) {
    return (
      <>
        {onPatch && (
          <div role="radiogroup" aria-label="Funding" className="flex flex-wrap items-center gap-2">
            <span className="text-fg-mid mr-1 text-[13px] font-medium">Funding</span>
            {(
              [
                [0, "Fixed seed"],
                [1, "Auto-sized raise"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={a.fundingMode === mode}
                onClick={() => onPatch({ fundingMode: mode })}
                className={`${pill} ${a.fundingMode === mode ? pillAccent : pillOff}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <Metrics
          items={[
            fixed ? ["Seed", `${millions(f.seedAmount)} in month ${f.seedMonth}`] : ["Auto-sized raise in month 1", millions(f.autoRaise24)],
            ["Lowest cash balance", `${millions(f.troughCash)}, month ${f.troughMonth}`],
            ["First month below zero", f.firstBreachMonth === null ? "None" : `Month ${f.firstBreachMonth}`],
            ["Further funding needed to stay above zero", millions(f.gapToZero)],
            ["Further funding to hold the minimum balance", millions(f.gapToMinimum)],
            ["Months below the minimum balance", num(f.minimumBreaches)],
            ["First month operating cash flow stays positive", sustained],
            ["Cash at month 24", millions(f.cash24)],
            [fixed ? "Auto-sized raise, for comparison" : "60-month requirement with reserve", millions(fixed ? f.autoRaise24 : f.autoRaise60)],
          ]}
        />
        {f.gapToZero > 0 && (
          <p role="note" className="rounded-xl border border-[#e8c98f] bg-[#fdf6e7] px-4 py-3 text-[14px] text-[#6b4a12]">
            <strong className="font-semibold">Cash goes below zero in month {f.firstBreachMonth}.</strong> With no further
            funding, the balance falls to {millions(f.troughCash)} at its lowest, in month {f.troughMonth}. The model shows
            the shortfall rather than filling it: it means more funding or different assumptions.
          </p>
        )}
        <LineChart
          title="Monthly cash ($K)"
          labels={months.map((x) => `M${x.month}`)}
          series={[
            { name: "Cash balance", values: months.map((x) => x.cash) },
            { name: "Minimum cash balance", values: months.map(() => a.minimumLiquidity) },
            { name: "Cumulative operating cash flow", values: months.map((x) => x.cumulative) },
          ]}
        />
        <DataTable
          title="Funding bridge ($K)"
          headers={["Component", "Amount"]}
          rows={[
            ["Available opening cash", money(a.openingCash)],
            [fixed ? `Seed in month ${f.seedMonth}` : "Auto-sized raise in month 1", money(fixed ? f.seedAmount : f.autoRaise24)],
            ["Peak cumulative cash need, 24 months", money(f.peak24)],
            ["Peak cumulative cash need, 60 months", money(f.peak60)],
            ["Auto-sized raise: 24-month peak, any reserve and minimum cash, less opening cash", money(f.autoRaise24)],
            ["Minimum capitalization: 60-month operating need, any reserve and minimum cash, less opening cash", money(f.autoRaise60)],
            ["Incremental launch expense over 24 months", money(n.launch24)],
            ["Receivables at month 24", money(months[23].receivables)],
            ["Contract liabilities at month 24", money(months[23].contractLiabilities)],
            ["Other working capital at month 24", money(months[23].otherWC)],
          ]}
        />
        <AnnualTable years={yr.slice(0, 2)} title="Two-year consolidated scenario ($K)" />
        <MonthlyDetail months={months.slice(0, 24)} />
        <Note>
          {fixed
            ? "Cash is opening cash plus the seed plus the cumulative operating cash flow. A shortfall is shown, never filled; the further funding figures are what it would take to close it. "
            : "The auto-sized raise is the 24-month peak cash need plus the reserve, less opening cash, received in month 1; the 60-month requirement sits beside it. "}
          The reserve is a cushion on the peak need, not spending. The first sustained positive month is the first month from
          which operating cash flow stays at or above zero through month 60; nothing is asserted beyond month 60. This is a
          sensitivity from the monthly cash model, not a recommendation.
        </Note>
      </>
    );
  }

  const last = yr[4];
  // Shared library exhibit (BP-03 task 011): the same definition Our Pitch, the plan and exports render.
  // The opening scenario of a published release (task 063) names the release; any edit makes it the investor's own.
  const releasedNow =
    released && released.pinned.includes(pinKey(networkAnnualRevenue.exhibitId, networkAnnualRevenue.version, "interactive")) && isReleasedScenario(a, released)
      ? releasedIdentity(released)
      : null;
  const growth = exhibitIdentity(networkAnnualRevenue, {
    ...(releasedNow ?? { scenarioLabel: "Your scenario", asOf: "Current inputs" }),
    versionLine: `Model ${ENGINE_RELEASES["investor-v5"] ?? "investor-v5"}`,
  });
  return (
    <>
      <ExhibitView exhibit={networkAnnualRevenue} result={{ network: n }} variant="interactive" identity={growth} />
      <Metrics
        items={[
          ["Year 5 EBITDA", millions(last.ebitda)],
          ["Year 5 gross margin", pct(last.margin)],
          ["Year 5 operating cash flow", millions(last.operatingCashFlow)],
          ["Year 5 activated annualized fees", millions(last.exitFees)],
        ]}
      />
      <LineChart
        title="Revenue earned, billed and collected ($K)"
        labels={yr.map((x) => `Y${x.year}`)}
        series={[
          { name: "Earned", values: yr.map((x) => x.revenue) },
          { name: "Billed", values: yr.map((x) => x.billed) },
          { name: "Collected", values: yr.map((x) => x.collected) },
        ]}
      />
      <LineChart
        title="Revenue, gross profit and EBITDA ($K)"
        labels={yr.map((x) => `Y${x.year}`)}
        series={[
          { name: "Revenue", values: yr.map((x) => x.revenue) },
          { name: "Gross profit", values: yr.map((x) => x.gross) },
          { name: "EBITDA", values: yr.map((x) => x.ebitda) },
        ]}
      />
      <AnnualTable years={yr} title="Five-year consolidated scenario ($K)" />
      <DataTable
        title="Revenue earned by fee component ($K)"
        headers={["Year", "Base", "Options", "Overage", "Dedicated capacity", "Reimbursables", "Credits", "Total"]}
        rows={yr.map((x) => [
          x.year,
          money(x.fees.base),
          money(x.fees.options),
          money(x.fees.overage),
          money(x.fees.dedicated),
          money(x.fees.reimbursables),
          money(-x.fees.credits),
          money(x.revenue),
        ])}
        raw={yr.map((x) => [
          x.year,
          round2(x.fees.base),
          round2(x.fees.options),
          round2(x.fees.overage),
          round2(x.fees.dedicated),
          round2(x.fees.reimbursables),
          round2(-x.fees.credits),
          round2(x.revenue),
        ])}
        file="network-fees-usd-k.csv"
      />
      <MonthlyDetail months={months} />
      <Note>
        Every cohort uses the representative contracted fee, flat unless an explicit escalation applies, and delivery cost
        planned by line. New Firm-MSOs go live at evenly spaced months ending each year, moved by any launch delay; services
        activate over the ramp. Revenue is earned as services are delivered, billed under the billing terms, and collected
        after the collection lag; advance billing shows as a contract liability. Counts of Firm-MSOs are kept apart from
        money. Not modeled: churn, volume growth, taxes, financing fees, debt or capital spending, so EBITA equals EBITDA
        and free cash flow equals operating cash flow. {COST_CLASSIFICATION_NOTE}
      </Note>
    </>
  );
}

type Annual = ReturnType<typeof network>["annual"][number];

function AnnualTable({ years, title }: { years: Annual[]; title: string }) {
  const headers = [
    "Year",
    "New",
    "Live at year end",
    "Revenue earned",
    "Billed",
    "Collected",
    "Delivery cost",
    "Gross profit",
    "Gross margin",
    "Central cost",
    "Launch expense",
    "EBITDA",
    "Operating cash flow",
    "Funding received",
    "Cash at year end",
    "Receivables",
    "Contract liabilities",
    "Other working capital",
    "Activated annualized fees",
    "Contracted annualized fees",
  ];
  const cells = (x: Annual, display: boolean) => {
    const f = display ? money : round2;
    return [
    x.year,
    x.launches,
    x.live,
    f(x.revenue),
    f(x.billed),
    f(x.collected),
    f(x.delivery),
    f(x.gross),
    x.margin === null ? (display ? "N/A" : "") : display ? pct(x.margin) : round2(x.margin),
    f(x.central),
    f(x.launchExpense),
    f(x.ebitda),
    f(x.operatingCashFlow),
    f(x.financing),
    f(x.cashEnd),
    f(x.receivables),
    f(x.contractLiabilities),
    f(x.otherWC),
    f(x.exitFees),
    f(x.contractedFees),
    ];
  };
  return <DataTable title={title} headers={headers} rows={years.map((x) => cells(x, true))} raw={years.map((x) => cells(x, false))} file="network-annual-usd-k.csv" />;
}

function MonthlyDetail({ months }: { months: ReturnType<typeof network>["rows"] }) {
  const headers = [
    "Month",
    "New",
    "Live",
    "Revenue earned",
    "Delivery cost",
    "Central",
    "Launch expense",
    "EBITDA",
    "Billed",
    "Collected",
    "Receivables",
    "Contract liabilities",
    "Other working capital",
    "Operating cash flow",
    "Funding received",
    "Cash balance",
  ];
  const cells = (x: (typeof months)[number], f: (n: number) => string | number) => [
    x.month,
    x.launches,
    x.live,
    f(x.revenue),
    f(x.delivery),
    f(x.central),
    f(x.launchExpense),
    f(x.ebitda),
    f(x.billed),
    f(x.collected),
    f(x.receivables),
    f(x.contractLiabilities),
    f(x.otherWC),
    f(x.operatingCashFlow),
    f(x.financing),
    f(x.cash),
  ];
  return (
    <details className="border-line group rounded-2xl border bg-white p-4 md:p-5">
      <summary className="text-fg cursor-pointer text-[15px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">
        Monthly detail ({months.length} months)
      </summary>
      <div className="mt-4">
        <DataTable title="Cash and P&L by month ($K)" headers={headers} rows={months.map((x) => cells(x, money))} raw={months.map((x) => cells(x, round2))} file="network-monthly-usd-k.csv" />
      </div>
    </details>
  );
}
