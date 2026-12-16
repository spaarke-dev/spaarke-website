import type { MouseEvent, ReactNode } from "react";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ReportTarget } from "@/lib/reports/types";
import { millions, pct } from "@/components/scenario/format";
import { financeFiveYearSummaryV2 as fiveYear } from "@/lib/reports/exhibits/finance-five-year-summary";
import { financeRevenueToCashV2 as toCash } from "@/lib/reports/exhibits/finance-revenue-to-cash";
import { financeContributionBridge as bridge } from "@/lib/reports/exhibits/story";
import { scaleRevenueDeliveryV2 as leverage } from "@/lib/reports/exhibits/pitch";
import { summaryKpis } from "@/lib/reports/exhibits/summary-dashboard";
import { SUMMARY_COLORS, textOf, valueOf } from "./SummaryDashboard";
import { ChartTable } from "./SummaryChartTable";
import type { ChartSeries } from "./SvgChart";

/**
 * The Financial Performance report's Analysis (owner brief "05 Financial Performance", revision 01,
 * 2026-12-16): four sections, from growth and earnings to the EBITDA bridge, margins and cash conversion.
 * Read-only: no controls. Every figure is an engine output of the selected scenario or a metric of a
 * canonical exhibit (the same reads as the executive summary); the page only sums, subtracts and selects.
 * Capex, depreciation, income tax, payables and bad debt (engine 05.19) show only when the scenario enters them;
 * otherwise no free cash flow or statutory profit is claimed. The annual
 * P&L, the cash conversion schedule and the monthly schedule stay on the Data tab.
 */

type R = InvestorV5Outputs;
type Link = (target: ReportTarget) => { href: string; onClick: (e: MouseEvent<HTMLAnchorElement>) => void };
type Tone = "plain" | "positive" | "negative";
const TONE: Record<Tone, string> = { plain: "text-fg", positive: "text-[#0f6b5f]", negative: "text-[#b42318]" };
const panel = "rounded-xl bg-[#eef2f7]";
const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];
const MINUS = "−";

/** A $K amount as the page shows it ($M, one decimal), in tenths of $M, so sums of shown figures add up. */
const tenths = (k: number) => Math.round(k / 100);
/** Tenths of $M as text: $7.1M, -$2.9M. */
const tenthsText = (t: number) => `${t < 0 ? "-" : ""}$${(Math.abs(t) / 10).toFixed(1)}M`;
const toneOf = (v: number | null): Tone => (v === null ? "plain" : v < 0 ? "negative" : "plain");
const rows = (label: string, values: (number | null)[], color = "#000"): ChartSeries => ({ label, values, color, kind: "bar" });
/** Engine 05.19: which of the below-EBITDA and cash inputs the scenario enters. */
const fcfOn = (r: R) => r.network.financials.entered.capex || r.network.financials.entered.tax;
const notEntered = (r: R) => !fcfOn(r);
const enteredList = (r: R) => [r.network.financials.entered.capex ? "depreciation and capex" : "", r.network.financials.entered.tax ? "income tax" : ""].filter(Boolean).join(" and ");

function Section({ id, exhibit, number, title, tagline, lead, children }: { id: string; exhibit?: boolean; number: string; title: string; tagline: string; lead: string; children: ReactNode }) {
  return (
    <section id={`exhibit-${id}`} data-exhibit={exhibit === false ? undefined : id} aria-labelledby={`fp-${number}`} className="border-line min-w-0 scroll-mt-32 rounded-2xl border bg-white p-5 md:p-6">
      <p className="m-0 text-[12px] font-semibold tracking-[0.08em] text-[#2f4bc0] uppercase">Report {number}</p>
      <h3 id={`fp-${number}`} className="text-fg m-0 mt-1 text-[22px] leading-tight font-semibold">
        {title}
      </h3>
      <p className="text-fg m-0 mt-3 text-[16px] font-semibold">{tagline}</p>
      <p className="text-fg m-0 mt-1 text-[15px] leading-relaxed" data-section-lead="">
        {lead}
      </p>
      <div className="mt-4 grid gap-4">{children}</div>
    </section>
  );
}

function Kpi({ id, label, value, note, tone = "plain" }: { id: string; label: string; value: string; note?: string; tone?: Tone }) {
  return (
    <div data-metric={id} className={`${panel} min-w-0 px-4 py-3`}>
      <dt className="text-fg text-[14px] font-semibold">{label}</dt>
      <dd className={`font-display m-0 mt-1 text-[30px] leading-tight font-semibold tabular-nums ${TONE[tone]}`}>{value}</dd>
      {note && <dd className="text-fg-mid m-0 mt-1 text-[14px]">{note}</dd>}
    </div>
  );
}

const Kpis = ({ children }: { children: ReactNode }) => <dl className="m-0 grid gap-2 sm:grid-cols-3">{children}</dl>;
const Basis = ({ children }: { children: ReactNode }) => <p className="text-fg-mid m-0 text-[13px] leading-relaxed" data-basis="">{children}</p>;
const ChartTitle = ({ children }: { children: ReactNode }) => <h4 className="text-fg m-0 text-[16px] font-semibold">{children}</h4>;
const Note = ({ children, data }: { children: ReactNode; data: string }) => (
  <p className="text-fg m-0 text-[15px] leading-relaxed" {...{ [`data-${data}`]: "" }}>
    {children}
  </p>
);

/** Round axis ticks spanning lo..hi (any unit), about five of them, always including zero. */
function niceTicks(lo: number, hi: number): number[] {
  const span = Math.max(hi - lo, 1e-9);
  const raw = span / 5;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= raw) ?? 10 * mag;
  const out: number[] = [];
  for (let t = Math.floor(Math.min(lo, 0) / step) * step; t <= Math.ceil(Math.max(hi, 0) / step) * step + step * 1e-6; t += step) out.push(Math.round(t * 1e6) / 1e6);
  return out;
}
/** Axis ticks and the drawn range: a bottom tick far below the data is dropped and the range stops just under the data. */
function domain(min: number, max: number): { ticks: number[]; lo: number; hi: number } {
  const ticks = niceTicks(min, max);
  const step = ticks.length > 1 ? ticks[1] - ticks[0] : 1;
  const hi = ticks[ticks.length - 1];
  if (ticks.length > 2 && ticks[0] < 0 && min - ticks[0] > step / 2) {
    const span = hi - min;
    return { ticks: ticks.slice(1), lo: min - span * 0.06, hi };
  }
  return { ticks, lo: ticks[0], hi };
}
const axisM = (k: number) => `${k < 0 ? MINUS : ""}$${Math.abs(k / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })}M`;

// ------------------------------------------------------------------ 01

/** Recognized revenue as columns, with Firm-MSO contribution and operating EBITDA as directly labeled lines. Geometry only. */
function GrowthChart({ result }: { result: R }) {
  const a = result.network.annual;
  const rev = a.map((y) => y.revenue);
  const con = a.map((y) => y.gross);
  const ebitda = a.map((y) => y.ebitda);
  const { ticks, lo, hi } = domain(Math.min(0, ...con, ...ebitda), Math.max(1, ...rev));
  const W = 720;
  const H = 380;
  const top = 34;
  const base = H - 50;
  const left = 78;
  const right = W - 150;
  const slot = (right - left) / a.length;
  const bw = slot * 0.56;
  const cx = (i: number) => left + slot * i + slot / 2;
  const y = (k: number) => base - ((k - lo) / (hi - lo || 1)) * (base - top);
  const line = (v: number[]) => v.map((k, i) => `${cx(i)},${y(k)}`).join(" ");
  const lines: [string, number[], string][] = [
    ["Firm-MSO contribution", con, SUMMARY_COLORS.teal],
    ["Operating EBITDA", ebitda, SUMMARY_COLORS.blueDark],
  ];
  // End labels apart by at least 34px.
  const ends = lines.map(([, v]) => y(v[v.length - 1]));
  if (Math.abs(ends[0] - ends[1]) < 34) {
    const mid = (ends[0] + ends[1]) / 2;
    const up = ends[0] <= ends[1] ? 0 : 1;
    ends[up] = mid - 17;
    ends[1 - up] = mid + 17;
  }
  const label = `Recognized revenue by year: ${rev.map((k, i) => `${YEARS[i]} ${millions(k)}`).join(", ")}. Firm-MSO contribution ${millions(con[0])} in Year 1 and ${millions(con[4])} in Year 5. Operating EBITDA ${millions(ebitda[0])} in Year 1 and ${millions(ebitda[4])} in Year 5.`;
  return (
    <figure className="m-0" data-chart="Revenue and earnings">
      <p className="text-fg-mid m-0 flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
        <span>
          <span className="mr-1.5 inline-block h-3 w-3 rounded-[2px] align-middle" style={{ background: SUMMARY_COLORS.blueLight }} />
          Recognized revenue
        </span>
        {lines.map(([name, , color]) => (
          <span key={name}>
            <span className="mr-1.5 inline-block h-[3px] w-4 rounded-full align-middle" style={{ background: color }} />
            {name}
          </span>
        ))}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 block h-auto w-full" role="img" aria-label={label}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#6b7280" : "#e3e6eb"} strokeWidth={t === 0 ? 1.5 : 1} />
            <text x={left - 10} y={y(t) + 5} textAnchor="end" fontSize={14} className="fill-fg-mid">
              {axisM(t)}
            </text>
          </g>
        ))}
        {rev.map((k, i) => (
          <g key={i}>
            <rect x={cx(i) - bw / 2} y={y(Math.max(0, k))} width={bw} height={Math.max(1, Math.abs(y(0) - y(k)))} rx={3} fill={SUMMARY_COLORS.blueLight} />
            <text x={cx(i)} y={y(Math.max(0, k)) - 8} textAnchor="middle" fontSize={14} fontWeight={600} fill="currentColor">
              {millions(k)}
            </text>
            <text x={cx(i)} y={base + 30} textAnchor="middle" fontSize={15} fill="currentColor">
              {YEARS[i]}
            </text>
          </g>
        ))}
        {lines.map(([name, v, color], j) => (
          <g key={name}>
            <polyline points={line(v)} fill="none" stroke={color} strokeWidth={3} />
            {v.map((k, i) => (
              <circle key={i} cx={cx(i)} cy={y(k)} r={4} fill={color} />
            ))}
            <text x={cx(v.length - 1) + 12} y={ends[j] - 2} fontSize={14} fontWeight={600} fill={color}>
              {name === "Operating EBITDA" ? "EBITDA" : "Contribution"}
            </text>
            <text x={cx(v.length - 1) + 12} y={ends[j] + 15} fontSize={14} fontWeight={700} fill={color}>
              {millions(v[v.length - 1])}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  );
}

function Growth({ result, link }: { result: R; link?: Link }) {
  const a = result.network.annual;
  const turn = a.findIndex((y) => y.ebitda >= 0);
  const y1 = a[0];
  const cash = textOf(summaryKpis, "cashPositive", result);
  return (
    <Section
      id={fiveYear.exhibitId}
      number="01"
      title="Growth & Profitability"
      tagline="Commercial scale translates into operating earnings."
      lead="As the network expands, recurring member contribution absorbs central expenditure and launch costs. The financial model shows when the enterprise moves from initial operating losses to positive earnings."
    >
      <Kpis>
        <Kpi id="earned5" label="Year 5 recognized revenue" value={textOf(toCash, "earned5", result)} note="Earned during the year" />
        <Kpi id="ebitda5" label="Year 5 operating EBITDA" value={textOf(fiveYear, "ebitda5", result)} note="Before capex and tax" tone={toneOf(valueOf(fiveYear, "ebitda5", result))} />
        <Kpi id="ebitdaPositiveYear" label="Annual EBITDA positive" value={turn < 0 ? "Not within 5 years" : `Year ${turn + 1}`} note="Modeled annual result" tone={turn < 0 ? "negative" : "plain"} />
      </Kpis>
      {y1.ebitda < 0 && (
        <Note data="first-year-loss">
          In Year 1, modeled operating EBITDA is a loss of {millions(-y1.ebitda)} as the enterprise invests ahead of scale{y1.revenue > 0 ? `, on recognized revenue of ${millions(y1.revenue)}` : ""}.
        </Note>
      )}
      <div>
        <ChartTitle>Revenue and earnings by year</ChartTitle>
        <div className="mt-2">
          <GrowthChart result={result} />
          <ChartTable
            caption="Recognized revenue, Firm-MSO contribution and operating EBITDA by year"
            periods={YEARS}
            series={[rows("Recognized revenue", a.map((y) => y.revenue)), rows("Firm-MSO contribution", a.map((y) => y.gross)), rows("Operating EBITDA", a.map((y) => y.ebitda))]}
            unit="usd"
          />
        </div>
        <Basis>
          Consolidated recognized revenue: the fees earned from member firms in each year, not contracted value or ARR. Firm-MSO contribution is that revenue less direct delivery cost. {notEntered(result)
            ? "Operating EBITDA is before capex and tax, which this scenario does not enter."
            : `Operating EBITDA is before ${enteredList(result)}, which appear in the cash conversion section.`}{" "}
          Annual EBITDA is not monthly cash sustainability: operating cash flow{" "}
          {cash.startsWith("Month") ? `turns positive and stays positive from ${cash}` : "does not turn sustainably positive within 60 months"}
          {link ? (
            <>
              {" "}
              (
              <a {...link({ report: "capital-requirements" })} className="underline underline-offset-2">
                Capital Requirements
              </a>
              )
            </>
          ) : (
            " (Capital Requirements)"
          )}
          . The annual P&amp;L is on the Data tab.
        </Basis>
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ 02

/** Year 5 from Firm-MSO contribution, less central SG&A and launch cost, to operating EBITDA. Geometry only. */
function BridgeChart({ result }: { result: R }) {
  const y5 = result.network.annual[4];
  const c = y5.gross;
  const afterCentral = c - y5.central;
  const e = y5.ebitda;
  type Step = { name: [string, string]; from: number; to: number; color: string; text: string };
  const steps: Step[] = [
    { name: ["Firm-MSO", "contribution"], from: 0, to: c, color: SUMMARY_COLORS.teal, text: millions(c) },
    { name: ["Central", "SG&A"], from: c, to: afterCentral, color: SUMMARY_COLORS.gray, text: millions(-y5.central) },
    { name: ["Launch", "cost"], from: afterCentral, to: afterCentral - y5.launchExpense, color: SUMMARY_COLORS.gray, text: millions(-y5.launchExpense) },
    { name: ["Operating", "EBITDA"], from: 0, to: e, color: e < 0 ? SUMMARY_COLORS.red : SUMMARY_COLORS.blue, text: millions(e) },
  ];
  const { ticks, lo, hi } = domain(Math.min(0, ...steps.map((s) => Math.min(s.from, s.to))), Math.max(1, ...steps.map((s) => Math.max(s.from, s.to))));
  const W = 720;
  const H = 370;
  const top = 34;
  const base = H - 66;
  const left = 78;
  const right = W - 20;
  const slot = (right - left) / steps.length;
  const bw = slot * 0.58;
  const y = (k: number) => base - ((k - lo) / (hi - lo || 1)) * (base - top);
  const label = `Year 5: Firm-MSO contribution ${millions(c)}, less central SG&A ${millions(y5.central)}, less launch cost ${millions(y5.launchExpense)}, operating EBITDA ${millions(e)}.`;
  return (
    <figure className="m-0" data-chart="Contribution to EBITDA">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={label}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#6b7280" : "#e3e6eb"} strokeWidth={t === 0 ? 1.5 : 1} />
            <text x={left - 10} y={y(t) + 5} textAnchor="end" fontSize={14} className="fill-fg-mid">
              {axisM(t)}
            </text>
          </g>
        ))}
        {steps.map((s, i) => {
          const x = left + slot * i + (slot - bw) / 2;
          const y1 = y(Math.max(s.from, s.to));
          const h = Math.max(1, Math.abs(y(s.from) - y(s.to)));
          const next = steps[i + 1];
          const labelAbove = s.to >= s.from && s.to >= 0;
          return (
            <g key={s.name.join(" ")}>
              {next && i < 2 && <line x1={x + bw} x2={x + slot} y1={y(s.to)} y2={y(s.to)} stroke="#8a9099" strokeDasharray="4 3" />}
              <rect x={x} y={y1} width={bw} height={h} rx={3} fill={s.color} />
              <text x={x + bw / 2} y={labelAbove ? y1 - 9 : y1 + h + 20} textAnchor="middle" fontSize={17} fontWeight={700} fill="currentColor">
                {s.text}
              </text>
              <text x={x + bw / 2} y={base + 28} textAnchor="middle" fontSize={15} fill="currentColor">
                <tspan x={x + bw / 2} fontWeight={600}>
                  {s.name[0]}
                </tspan>
                <tspan x={x + bw / 2} dy={19}>
                  {s.name[1]}
                </tspan>
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function Bridge({ result, link }: { result: R; link?: Link }) {
  const y5 = result.network.annual[4];
  const [c, s, l, e] = [y5.gross, y5.central, y5.launchExpense, y5.ebitda].map(tenths);
  const costs = s + l;
  const adds = c - s - l === e;
  const margin = valueOf(summaryKpis, "ebitdaMargin5", result);
  const plan = result.central;
  const planTwo = plan.length >= 2 ? tenths(plan[0].total + plan[1].total) : null;
  const appliedTwo = tenths(result.network.annual[0].central + result.network.annual[1].central);
  return (
    <Section
      id={bridge.exhibitId}
      number="02"
      title="From Member Contribution to EBITDA"
      tagline="Member contribution becomes enterprise profit."
      lead="Firm-MSO contribution funds shared central capabilities and the cost of establishing new members. The residual is operating EBITDA, demonstrating how the two levels of operating leverage translate into earnings."
    >
      <Kpis>
        <Kpi id="contribution5" label="Year 5 contribution" value={textOf(bridge, "contribution5", result)} note="Before central and launch costs" tone={toneOf(c)} />
        <Kpi id="centralLaunch5" label="Year 5 central + launch" value={tenthsText(costs)} note={`${tenthsText(s)} + ${tenthsText(l)}`} />
        <Kpi id="ebitda5" label="Year 5 operating EBITDA" value={textOf(fiveYear, "ebitda5", result)} note={margin === null ? undefined : `${textOf(summaryKpis, "ebitdaMargin5", result)} of revenue`} tone={toneOf(e)} />
      </Kpis>
      <div>
        <ChartTitle>Year 5: from Firm-MSO contribution to operating EBITDA</ChartTitle>
        <div className="mt-2">
          <BridgeChart result={result} />
          <ChartTable
            caption="Year 5 bridge from Firm-MSO contribution to operating EBITDA"
            periods={["Year 5"]}
            series={[rows("Firm-MSO contribution", [y5.gross]), rows("Less central SG&A", [-y5.central]), rows("Less launch cost", [-y5.launchExpense]), rows("Operating EBITDA", [y5.ebitda])]}
            unit="usd"
          />
        </div>
        <Basis>
          {adds
            ? `Year 5 bridge, rounded as shown: ${tenthsText(c)} ${MINUS} ${tenthsText(s)} ${MINUS} ${tenthsText(l)} = ${tenthsText(e)}. `
            : "Year 5 bridge; the figures are rounded and the exact bridge is on the Data tab. "}
          Firm-MSO contribution is recognized revenue less direct delivery cost. Central SG&amp;A and launch cost are deducted once, at the consolidated level, and neither is in delivery cost. Contribution is an operating measure, not
          distributable cash. Central SG&amp;A is {textOf(bridge, "centralShare5", result)} of revenue in Year 5.
        </Basis>
        {planTwo !== null && (
          <Basis>
            <span data-central-budget="">
              The scenario applies {tenthsText(appliedTwo)} of central SG&amp;A over Years 1 and 2.{" "}
              {planTwo === appliedTwo ? "It equals the central budget plan for those years" : `The central budget plan, the reference staffing plan, totals ${tenthsText(planTwo)} over the same years`}
              {link ? (
                <>
                  {" "}
                  (
                  <a {...link({ report: "enterprise-scale" })} className="underline underline-offset-2">
                    Enterprise Scale
                  </a>
                  )
                </>
              ) : (
                " (Enterprise Scale)"
              )}
              . The annual bridge is in the P&amp;L on the Data tab.
            </span>
          </Basis>
        )}
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ 03

/** Below this, an EBITDA margin point is drawn at the floor with its value, so the other years stay readable. */
const MARGIN_FLOOR = -150;

/** Gross and operating EBITDA margin by year on a percentage axis, endpoints labeled. Geometry only. */
function MarginChart({ result }: { result: R }) {
  const a = result.network.annual;
  const gross = a.map((y) => (y.revenue > 0 ? (y.margin ?? null) : null));
  const ebitda = a.map((y) => (y.revenue > 0 ? (y.ebitda / y.revenue) * 100 : null));
  const all = [...gross, ...ebitda].filter((v): v is number => v !== null);
  if (!all.length) return null;
  const shown = all.map((v) => Math.max(v, MARGIN_FLOOR));
  // Below the floor a point is drawn at the bottom of the range, labeled with its value.
  const { ticks, lo, hi } = domain(Math.min(0, ...shown), Math.max(10, ...shown));
  const W = 720;
  const H = 360;
  const top = 30;
  const base = H - 46;
  const left = 70;
  const right = W - 150;
  const slot = (right - left) / a.length;
  const cx = (i: number) => left + slot * i + slot / 2;
  const y = (v: number) => base - ((Math.max(v, lo) - lo) / (hi - lo || 1)) * (base - top);
  const series: [string, (number | null)[], string][] = [
    ["Gross margin", gross, SUMMARY_COLORS.teal],
    ["EBITDA margin", ebitda, SUMMARY_COLORS.blueDark],
  ];
  const lastOf = (v: (number | null)[]) => {
    for (let i = v.length - 1; i >= 0; i--) if (v[i] !== null) return i;
    return -1;
  };
  const ends = series.map(([, v]) => (lastOf(v) < 0 ? 0 : y(v[lastOf(v)]!)));
  if (Math.abs(ends[0] - ends[1]) < 34) {
    const mid = (ends[0] + ends[1]) / 2;
    const up = ends[0] <= ends[1] ? 0 : 1;
    ends[up] = mid - 17;
    ends[1 - up] = mid + 17;
  }
  const label = `Gross margin ${gross.map((v, i) => `${YEARS[i]} ${pct(v)}`).join(", ")}. Operating EBITDA margin ${ebitda.map((v, i) => `${YEARS[i]} ${pct(v)}`).join(", ")}.`;
  return (
    <figure className="m-0" data-chart="Margins by year">
      <p className="text-fg-mid m-0 flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
        {series.map(([name, , color]) => (
          <span key={name}>
            <span className="mr-1.5 inline-block h-[3px] w-4 rounded-full align-middle" style={{ background: color }} />
            {name}
          </span>
        ))}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 block h-auto w-full" role="img" aria-label={label}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#6b7280" : "#e3e6eb"} strokeWidth={t === 0 ? 1.5 : 1} />
            <text x={left - 10} y={y(t) + 5} textAnchor="end" fontSize={14} className="fill-fg-mid">
              {t < 0 ? MINUS : ""}
              {Math.abs(t)}%
            </text>
          </g>
        ))}
        {YEARS.map((n, i) => (
          <text key={n} x={cx(i)} y={base + 30} textAnchor="middle" fontSize={15} fill="currentColor">
            {n}
          </text>
        ))}
        {series.map(([name, v, color], j) => {
          const pts = v.map((m, i) => (m === null ? null : { i, m }));
          const drawn = pts.filter((p): p is { i: number; m: number } => p !== null);
          const end = lastOf(v);
          return (
            <g key={name}>
              <polyline points={drawn.map((p) => `${cx(p.i)},${y(p.m)}`).join(" ")} fill="none" stroke={color} strokeWidth={3} />
              {drawn.map((p) => (
                <g key={p.i}>
                  <circle cx={cx(p.i)} cy={y(p.m)} r={4} fill={color} />
                  {(p.i === 0 || p.m < lo) && p.i !== end && (
                    <text x={cx(p.i) + 8} y={y(p.m) + (p.m < lo ? -8 : j === 0 ? -10 : 20)} fontSize={14} fontWeight={600} fill={color}>
                      {pct(p.m)}
                      {p.m < lo ? " (off scale)" : ""}
                    </text>
                  )}
                </g>
              ))}
              {end >= 0 && (
                <>
                  <text x={cx(end) + 12} y={ends[j] - 2} fontSize={14} fontWeight={600} fill={color}>
                    {name}
                  </text>
                  <text x={cx(end) + 12} y={ends[j] + 15} fontSize={14} fontWeight={700} fill={color}>
                    {pct(v[end])}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/**
 * Revenue against delivery cost by year (moved from Enterprise Scale, owner decision 2026-12-16): recognized revenue and
 * delivery cost of every Firm-MSO, the space between them shaded as gross profit. Geometry only.
 */
function RevenueDeliveryChart({ result }: { result: R }) {
  const a = result.network.annual;
  const revenue = a.map((y) => y.revenue);
  const delivery = a.map((y) => y.delivery);
  const ticks = niceTicks(0, Math.max(...revenue, ...delivery, 1) / 1000);
  const hi = ticks[ticks.length - 1] || 1;
  const W = 720;
  const H = 360;
  const top = 30;
  const base = H - 46;
  const left = 70;
  const right = W - 150;
  const slot = (right - left) / a.length;
  const cx = (i: number) => left + slot * i + slot / 2;
  const y = (k: number) => base - (k / 1000 / hi) * (base - top);
  const line = (v: number[]) => v.map((k, i) => `${cx(i)},${y(k)}`).join(" ");
  const shade = `${line(revenue)} ${delivery.map((k, i) => `${cx(i)},${y(k)}`).reverse().join(" ")}`;
  const ends: [string, number, string][] = [
    ["Revenue", revenue[4], SUMMARY_COLORS.blue],
    ["Delivery cost", delivery[4], SUMMARY_COLORS.gray],
  ];
  const endY = ends.map(([, k]) => y(k));
  if (Math.abs(endY[0] - endY[1]) < 34) {
    const mid = (endY[0] + endY[1]) / 2;
    endY[0] = mid - 17;
    endY[1] = mid + 17;
  }
  const label = `Recognized revenue ${revenue.map((k, i) => `${YEARS[i]} ${millions(k)}`).join(", ")}. Delivery cost ${delivery.map((k, i) => `${YEARS[i]} ${millions(k)}`).join(", ")}.`;
  return (
    <figure className="m-0" data-chart="Revenue against delivery cost">
      <p className="text-fg-mid m-0 flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
        <span>
          <span className="mr-1.5 inline-block h-[3px] w-4 rounded-full align-middle" style={{ background: SUMMARY_COLORS.blue }} />
          Recognized revenue
        </span>
        <span>
          <span className="mr-1.5 inline-block h-[3px] w-4 rounded-full align-middle" style={{ background: SUMMARY_COLORS.gray }} />
          Delivery cost
        </span>
        <span>
          <span className="mr-1.5 inline-block h-3 w-4 rounded-sm align-middle" style={{ background: SUMMARY_COLORS.teal, opacity: 0.2 }} />
          Gross profit
        </span>
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 block h-auto w-full" role="img" aria-label={label}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={right} y1={base - (t / hi) * (base - top)} y2={base - (t / hi) * (base - top)} stroke={t === 0 ? "#6b7280" : "#e3e6eb"} strokeWidth={t === 0 ? 1.5 : 1} />
            <text x={left - 10} y={base - (t / hi) * (base - top) + 5} textAnchor="end" fontSize={14} className="fill-fg-mid">
              ${t}M
            </text>
          </g>
        ))}
        <polygon points={shade} fill={SUMMARY_COLORS.teal} opacity={0.15} />
        {ends.map(([name, , color], j) => (
          <g key={name}>
            <polyline points={line(j === 0 ? revenue : delivery)} fill="none" stroke={color} strokeWidth={4} strokeLinejoin="round" />
            <text x={cx(4) + 14} y={endY[j] + 5} fontSize={15} fontWeight={600} fill="currentColor">
              {millions(ends[j][1])}
            </text>
          </g>
        ))}
        {YEARS.map((n, i) => (
          <text key={n} x={cx(i)} y={base + 30} textAnchor="middle" fontSize={15} fill="currentColor">
            {n}
          </text>
        ))}
      </svg>
      <ChartTable
        caption="Recognized revenue, delivery cost and gross profit by year"
        periods={YEARS}
        series={[{ ...rows("Recognized revenue", revenue), unit: "usd-k" }, { ...rows("Delivery cost", delivery), unit: "usd-k" }, { ...rows("Gross profit", a.map((y) => y.gross)), unit: "usd-k" }]}
        unit="usd-k"
      />
    </figure>
  );
}

function Margins({ result, link }: { result: R; link?: Link }) {
  const a = result.network.annual;
  const gain = valueOf(leverage, "grossMarginGain", result);
  const e5 = valueOf(leverage, "ebitdaMargin5", result);
  const y1 = a[0];
  const e1 = y1.revenue > 0 ? (y1.ebitda / y1.revenue) * 100 : null;
  return (
    <Section
      id={leverage.exhibitId}
      number="03"
      title="Margin Expansion"
      tagline="Technology-led delivery supports expanding margins."
      lead="Profitability improves as member operations mature and shared infrastructure supports a larger revenue base. Rapid acquisition of new members can dilute blended margins even while mature member economics improve."
    >
      <Kpis>
        <Kpi id="grossMargin1" label="Year 1 gross margin" value={textOf(leverage, "grossMargin1", result)} note="Initial network economics" tone={toneOf(valueOf(leverage, "grossMargin1", result))} />
        <Kpi
          id="grossMargin5"
          label="Year 5 gross margin"
          value={textOf(leverage, "grossMargin5", result)}
          note={gain === null ? undefined : `${gain >= 0 ? "+" : MINUS}${Math.abs(gain).toFixed(1)} percentage points`}
          tone={toneOf(valueOf(leverage, "grossMargin5", result))}
        />
        <Kpi id="ebitdaMargin5" label="Year 5 EBITDA margin" value={textOf(leverage, "ebitdaMargin5", result)} note="Consolidated operating margin" tone={toneOf(e5)} />
      </Kpis>
      <div>
        <ChartTitle>Revenue against delivery cost</ChartTitle>
        <div className="mt-2">
          <RevenueDeliveryChart result={result} />
        </div>
        <Basis>{leverage.conclusion(result)} The space between the lines is gross profit, before central cost and launch cost.</Basis>
      </div>
      <div>
        <ChartTitle>Gross and operating EBITDA margin by year</ChartTitle>
        <div className="mt-2">
          <MarginChart result={result} />
          <ChartTable
            caption="Gross margin and operating EBITDA margin by year"
            periods={YEARS}
            series={[
              { ...rows("Gross margin", a.map((y) => (y.revenue > 0 ? (y.margin ?? null) : null))), unit: "percent" },
              { ...rows("Operating EBITDA margin", a.map((y) => (y.revenue > 0 ? (y.ebitda / y.revenue) * 100 : null))), unit: "percent" },
            ]}
            unit="percent"
          />
        </div>
        {valueOf(fiveYear, "ruleOf40Ebitda5", result) !== null && (
          <Note data="rule-of-40">
            Rule of 40 in Year 5: revenue growth of {pct(a[4].revenueGrowth)} plus an operating EBITDA margin of {pct(a[4].ebitdaMargin)} gives {textOf(fiveYear, "ruleOf40Ebitda5", result)}.
          </Note>
        )}
        {e1 !== null && e1 < 0 && (
          <Note data="early-margin">
            The Year 1 EBITDA margin of {pct(e1)} reflects a loss of {millions(-y1.ebitda)} on recognized revenue of {millions(y1.revenue)}: a small revenue base in the first year, not a measure of mature economics.
          </Note>
        )}
        <Basis>
          Margins are calculated from unrounded recognized revenue and are not shown for a year without revenue. Gross margin is revenue less direct delivery cost, before central SG&amp;A and launch cost. The blended margin includes newly
          launched Firm-MSOs; margin by portfolio maturity is on the{" "}
          {link ? (
            <a {...link({ report: "enterprise-scale" })} className="underline underline-offset-2">
              Enterprise Scale
            </a>
          ) : (
            "Enterprise Scale"
          )}{" "}
          report.
        </Basis>
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ 04

/** Year 5 revenue earned, billed and collected as three labeled columns. Geometry only. */
function CashChart({ result }: { result: R }) {
  const y5 = result.network.annual[4];
  const bars: [string, number, string][] = [
    ["Earned", y5.revenue, SUMMARY_COLORS.blue],
    ["Billed", y5.billed, "#6a7a9c"],
    ["Collected", y5.collected, SUMMARY_COLORS.teal],
  ];
  const ticks = niceTicks(0, Math.max(1, ...bars.map((b) => b[1])));
  const hi = ticks[ticks.length - 1];
  const W = 720;
  const H = 340;
  const top = 36;
  const base = H - 50;
  const left = 78;
  const right = W - 20;
  const slot = (right - left) / bars.length;
  const bw = Math.min(150, slot * 0.55);
  const y = (k: number) => base - (Math.max(0, k) / (hi || 1)) * (base - top);
  return (
    <figure className="m-0" data-chart="Revenue earned, billed and collected">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full"
        role="img"
        aria-label={`Year 5: revenue earned ${millions(y5.revenue)}, billed ${millions(y5.billed)}, collected ${millions(y5.collected)}.`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#6b7280" : "#e3e6eb"} />
            <text x={left - 10} y={y(t) + 5} textAnchor="end" fontSize={14} className="fill-fg-mid">
              {axisM(t)}
            </text>
          </g>
        ))}
        {bars.map(([name, k, color], i) => {
          const x = left + slot * i + (slot - bw) / 2;
          return (
            <g key={name}>
              <rect x={x} y={y(k)} width={bw} height={Math.max(1, base - y(k))} rx={3} fill={color} />
              <text x={x + bw / 2} y={y(k) - 10} textAnchor="middle" fontSize={18} fontWeight={700} fill="currentColor">
                {millions(k)}
              </text>
              <text x={x + bw / 2} y={base + 28} textAnchor="middle" fontSize={15} fill="currentColor">
                {name}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function CashConversion({ result }: { result: R }) {
  const a = result.network.annual;
  const y5 = a[4];
  const gap = tenths(y5.collected) - tenths(y5.revenue);
  const sameBilled = tenths(y5.billed) === tenths(y5.collected);
  const wc5 = y5.otherWC - a[3].otherWC;
  const ocfAbove = y5.operatingCashFlow > y5.ebitda;
  const timing =
    gap > 0
      ? `Collections exceed revenue earned by ${tenthsText(gap)} in Year 5`
      : gap < 0
        ? `Collections trail revenue earned by ${tenthsText(-gap)} in Year 5`
        : "Collections match revenue earned in Year 5, as rounded";
  return (
    <Section
      id={toCash.exhibitId}
      number="04"
      title="Revenue & Cash Conversion"
      tagline="Contracted operations convert earned revenue into cash."
      lead="Revenue recognition, billing and collection measure different stages of the commercial relationship. Billing in advance can support working capital, but cash received before services are earned represents an obligation to deliver those services."
    >
      <Kpis>
        <Kpi id="earned5" label="Year 5 revenue earned" value={textOf(toCash, "earned5", result)} note="Recognized revenue" />
        <Kpi id="collected5" label="Year 5 cash collected" value={textOf(toCash, "collected5", result)} note="Includes timing differences" />
        <Kpi id="contractLiabilities5" label="Year 5 contract liabilities" value={textOf(toCash, "contractLiabilities5", result)} note="Year-end balance" />
      </Kpis>
      {fcfOn(result) && (
        <Kpis>
          <Kpi id="fcf5" label="Year 5 free cash flow" value={textOf(fiveYear, "fcf5", result)} note="After capex and income tax paid" tone={toneOf(valueOf(fiveYear, "fcf5", result))} />
          <Kpi id="netIncome5" label="Year 5 net income" value={textOf(fiveYear, "netIncome5", result)} note="After depreciation and income tax" tone={toneOf(valueOf(fiveYear, "netIncome5", result))} />
          <Kpi id="ruleOf40Fcf5" label="Year 5 Rule of 40, FCF basis" value={textOf(fiveYear, "ruleOf40Fcf5", result)} note="Revenue growth plus FCF margin" />
        </Kpis>
      )}
      <div>
        <ChartTitle>Year 5: revenue earned, billed and collected</ChartTitle>
        <div className="mt-2">
          <CashChart result={result} />
          <ChartTable caption="Year 5 revenue earned, billed and collected" periods={["Year 5"]} series={[rows("Earned", [y5.revenue]), rows("Billed", [y5.billed]), rows("Collected", [y5.collected])]} unit="usd" />
        </div>
        <Note data="cash-timing">
          {timing}; modeled receivables at year end are {textOf(toCash, "receivables5", result)}.{sameBilled ? " Billed and collected coincide in this scenario; they need not." : ""} The {textOf(toCash, "contractLiabilities5", result)} of contract
          liabilities is a year-end balance for services billed and not yet delivered, not additional revenue.
        </Note>
        <Note data="cash-ebitda">
          Operating cash flow of {millions(y5.operatingCashFlow)} is {ocfAbove ? "above" : y5.operatingCashFlow < y5.ebitda ? "below" : "equal to"} operating EBITDA of {millions(y5.ebitda)} in Year 5 because of the same timing: cash collected
          against revenue earned{Math.abs(wc5) < 0.5 ? ", with no other working capital in this scenario" : `, less ${millions(wc5)} of other working capital`}. {fcfOn(result)
            ? ` After capital expenditure and income tax paid, free cash flow is ${textOf(fiveYear, "fcf5", result)} in Year 5.`
            : " It is not free cash flow: this scenario enters no capital expenditure or income tax."}
        </Note>
        <Basis>
          Revenue is earned as services are delivered, billed under the billing terms and collected after the collection lag. {result.network.financials.entered.badDebt
            ? `Bad debt of ${result.network.financials.badDebtRate}% of billed revenue is written off (${textOf(toCash, "badDebt5", result)} in Year 5); delayed collections beyond the lag are not modeled, so`
            : "Collections assume every invoice is paid after the lag; delayed collections and bad debt are not entered, so"}
          the figures do not imply that cash conversion is certain. The five-year earned, billed and collected schedule and the year-end balances are on the Data tab.
        </Basis>
      </div>
    </Section>
  );
}

/** The four sections in order, with the identity line when the host does not show it elsewhere. */
export function FinancialPerformanceAnalysis({ result, link, identity }: { result: R; link?: Link; identity?: string[] }) {
  return (
    <div className="grid gap-5 [&_svg[role=img]]:max-h-[400px]" data-financial-performance="">
      <Growth result={result} link={link} />
      <Bridge result={result} link={link} />
      <Margins result={result} link={link} />
      <CashConversion result={result} />
      {identity && <p className="text-fg-mid m-0 text-[12px]">{identity.join(" · ")}</p>}
    </div>
  );
}
