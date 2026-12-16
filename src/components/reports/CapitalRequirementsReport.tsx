import type { ReactNode } from "react";
import { ANCHOR_SCROLL } from "./anchor";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { millions } from "@/components/scenario/format";
import { SENSITIVITY_CASE_TEXT } from "@/lib/reports/executive-overview";
import { capitalFundingSummaryV2 as funding } from "@/lib/reports/exhibits/capital-funding-summary";
import { capitalMonthlyCash as monthly } from "@/lib/reports/exhibits/capital-monthly-cash";
import { capitalTornado as tornado } from "@/lib/reports/exhibits/capital-tornado";
import { financeFiveYearSummary as finance } from "@/lib/reports/exhibits/finance-five-year-summary";
import { revenueRecurringV2 as recurring } from "@/lib/reports/exhibits/pitch";
import { summaryCapital } from "@/lib/reports/exhibits/summary-dashboard";
import { DownsidePanel, SensitivityCases, SUMMARY_COLORS, textOf, valueOf } from "./SummaryDashboard";
import { ChartTable } from "./SummaryChartTable";
import type { ChartSeries } from "./SvgChart";

/**
 * The Capital Requirements report's Analysis (owner brief "06 Capital Efficiency & Productivity", revision 01,
 * 2026-12-16): four sections in the brief's order. 01 the funding bridge, 02 the path to sustained positive
 * operating cash flow, 03 capital productivity and 04 capital sensitivity and resilience. Report 05,
 * capitalization alternatives, is deferred until distinct feasible plans exist.
 *
 * Read-only: no controls. Every figure is a metric of a canonical exhibit or an engine output of the same
 * result; the page adds only sums, differences and ratios of the figures it shows, so the page adds up. The
 * monthly schedule, the 24- and 60-month comparisons, the reserve calculation and the full sensitivity results
 * stay on the Data tab.
 */

type R = InvestorV5Outputs;
type Tone = "plain" | "positive" | "warning" | "negative";
const TONE: Record<Tone, string> = { plain: "text-fg", positive: "text-[#0f6b5f]", warning: "text-[#a1560b]", negative: "text-[#b42318]" };
const panel = "rounded-xl bg-[#eef2f7]";
const AMBER = "#c08a3e";
const NAVY = "#1f2f57";

/** A $K amount as the page shows it ($0.1M), back in $K, so differences and ratios of shown figures add up. */
const shown = (k: number) => Math.round(k / 100) * 100;
const signed = (k: number) => `${k > 0 ? "+" : k < 0 ? "−" : ""}${millions(Math.abs(k))}`;
/** A signed amount with a true minus sign. */
const money = (k: number) => (k < 0 ? `\u2212${millions(-k)}` : millions(k));
const fixed = (f: R["network"]["funding"]) => f.mode === "fixedSeed";
/** A chart's values as a table for screen readers, in the summary's form. */
const rows = (label: string, values: (number | null)[], kind: ChartSeries["kind"] = "bar"): ChartSeries => ({ label, values, color: "#000", kind });

function Section({ id, number, title, tagline, lead, children }: { id: string; number: string; title: string; tagline: string; lead: string; children: ReactNode }) {
  const exhibit = id.includes(".") ? id : undefined;
  return (
    <section
      id={exhibit ? `exhibit-${id}` : id}
      data-exhibit={exhibit}
      aria-labelledby={`cr-${number}`}
      className={`border-line min-w-0 ${ANCHOR_SCROLL} rounded-2xl border bg-white p-5 md:p-6`}
    >
      <p className="m-0 text-[12px] font-semibold tracking-[0.08em] text-[#2f4bc0] uppercase">Report {number}</p>
      <h3 id={`cr-${number}`} className="text-fg m-0 mt-1 text-[22px] leading-tight font-semibold">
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

/** About five round $M ticks covering lo..hi ($K). */
function niceTicks(lo: number, hi: number): number[] {
  const raw = Math.max(1, hi - lo) / 5;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const out: number[] = [];
  for (let t = Math.floor(lo / step) * step; t < hi + step - 1e-9; t += step) out.push(Math.round(t));
  return out;
}
const axisM = (k: number) => (k === 0 ? "$0" : `${k < 0 ? "−" : ""}$${Math.abs(k) / 1000}M`);

// ------------------------------------------------------------------ 01

/** The funding bridge: the modeled need, the reserve on it, and the headroom or shortfall against the selected funding. Geometry only. */
function FundingBridge({ need, reserve, selected, comparator, label }: { need: number; reserve: number; selected: number; comparator: number | null; label: string }) {
  const req = need + reserve;
  const end = Math.max(req, selected, comparator ?? 0, 1);
  const ticks = niceTicks(0, end);
  const hi = ticks[ticks.length - 1] || 1;
  const W = 1000;
  const left = 30;
  const right = W - 30;
  const x = (k: number) => left + (k / hi) * (right - left);
  // Room above the bar for the comparator's label only when there is one.
  const top = comparator === null ? 52 : 92;
  const bar = 84;
  const H = top + bar + 110;
  const pieces: { from: number; to: number; name: string; color: string; ink: string }[] = [
    { from: 0, to: need, name: "Modeled need", color: SUMMARY_COLORS.blue, ink: "#fff" },
    { from: need, to: req, name: "Reserve", color: SUMMARY_COLORS.blueLight, ink: NAVY },
  ];
  if (selected > req) pieces.push({ from: req, to: selected, name: "Headroom above reserve", color: "#dbe4f3", ink: NAVY });
  const short = selected < req ? { from: selected, to: req } : null;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={label}>
      {pieces
        .filter((p) => p.to > p.from)
        .map((p) => {
          const w = x(p.to) - x(p.from);
          const inside = w >= 170;
          return (
            <g key={p.name}>
              <rect x={x(p.from)} y={top} width={w} height={bar} fill={p.color} />
              {inside ? (
                <>
                  <text x={x(p.from) + w / 2} y={top + 36} textAnchor="middle" fontSize={20} fontWeight={700} fill={p.ink}>
                    {millions(p.to - p.from)}
                  </text>
                  <text x={x(p.from) + w / 2} y={top + 62} textAnchor="middle" fontSize={16} fontWeight={600} fill={p.ink}>
                    {p.name}
                  </text>
                </>
              ) : (
                <text x={x(p.from) + w / 2} y={top - 12} textAnchor="middle" fontSize={15} fontWeight={600} fill="currentColor">
                  {p.name} {millions(p.to - p.from)}
                </text>
              )}
            </g>
          );
        })}
      {short && (
        <g>
          <rect x={x(short.from)} y={top} width={x(short.to) - x(short.from)} height={bar} fill={AMBER} opacity={0.9} />
          <text x={(x(short.from) + x(short.to)) / 2} y={top + bar + 26} textAnchor="middle" fontSize={15} fontWeight={700} fill="#a1560b">
            Not covered {millions(short.to - short.from)}
          </text>
        </g>
      )}
      {comparator !== null && (
        <g>
          <line x1={x(comparator)} x2={x(comparator)} y1={30} y2={top + bar + 12} stroke="#a1560b" strokeWidth={2.5} strokeDasharray="7 5" />
          <text x={x(comparator)} y={22} textAnchor={x(comparator) > W * 0.7 ? "end" : "start"} dx={x(comparator) > W * 0.7 ? -6 : 6} fontSize={15} fill="#a1560b">
            Auto-sized 24-month raise {millions(comparator)}
          </text>
        </g>
      )}
      <line x1={x(selected)} x2={x(selected)} y1={top - 6} y2={top + bar + 40} stroke={NAVY} strokeWidth={3} />
      {ticks.map((t) => (
        <text key={t} x={x(t)} y={top + bar + 64} textAnchor="middle" fontSize={15} className="fill-fg-mid">
          {axisM(t)}
        </text>
      ))}
      <text x={x(selected)} y={top + bar + 96} textAnchor={x(selected) > W * 0.8 ? "end" : x(selected) < W * 0.2 ? "start" : "middle"} fontSize={17} fontWeight={600} fill="currentColor">
        Selected funding: {millions(selected)}
      </text>
    </svg>
  );
}

function Requirements({ result }: { result: R }) {
  const f = result.network.funding;
  const fixed = f.mode === "fixedSeed";
  const needK = valueOf(funding, "needed60", result);
  const reqK = valueOf(funding, "raise60", result);
  const selectedK = valueOf(summaryCapital, "capitalSelected", result);
  const raise24K = valueOf(funding, "raise", result);
  const gapZero = valueOf(funding, "gapToZero", result) ?? 0;
  const reservePct = f.reservePercent ?? null;
  if (needK === null || reqK === null || selectedK === null) return null;
  const need = shown(needK);
  const req = Math.max(need, shown(reqK));
  const reserve = req - need;
  const selected = shown(selectedK);
  const raise24 = raise24K === null ? null : shown(raise24K);
  const comparator = raise24 !== null && raise24 !== req ? raise24 : null;
  const headroom = selected - req;
  const source = fixed ? `Fixed seed, month ${f.seedMonth}` : "Auto-sized raise, month 1";
  return (
    <Section
      id={funding.exhibitId}
      number="01"
      title="Capital Requirements and Funding"
      tagline="Fund the operating plan with appropriate financial resilience."
      lead="The model determines the capital needed to execute the selected plan. Funding above that requirement provides potential liquidity protection or capacity for additional investment, subject to an explicit allocation."
    >
      <Kpis>
        <Kpi id="needed60" label="Modeled need through month 60" value={millions(need)} note="Before reserve" />
        <Kpi id="capitalSelected" label="Selected funding" value={millions(selected)} note={source} tone={selected < need ? "warning" : "plain"} />
        <Kpi id="raise60" label="Requirement with reserve" value={millions(req)} note={reservePct === null ? "Need plus the reserve" : `Need plus a ${reservePct}% reserve`} />
      </Kpis>
      <div>
        <ChartTitle>Funding bridge</ChartTitle>
        <div className="mt-2">
          <FundingBridge
            need={need}
            reserve={reserve}
            selected={selected}
            comparator={comparator}
            label={`Funding bridge: modeled need ${millions(need)}, reserve ${millions(reserve)}, requirement with reserve ${millions(req)}; selected funding ${millions(selected)}${
              headroom >= 0 ? `, ${millions(headroom)} of headroom above the requirement with reserve` : `, ${millions(-headroom)} short of the requirement with reserve`
            }.`}
          />
          <ChartTable
            caption="Funding bridge"
            periods={["Modeled need", "Reserve", "Requirement with reserve", "Selected funding", headroom >= 0 ? "Headroom above reserve" : "Not covered"]}
            series={[rows("Amount", [need, reserve, req, selected, Math.abs(headroom)])]}
            unit="usd"
          />
        </div>
        <p className="text-fg m-0 mt-2 text-[15px]" data-funding-position="">
          {headroom >= 0
            ? `The selected funding of ${millions(selected)} covers the modeled need of ${millions(need)} and its reserve, leaving ${millions(headroom)} of headroom. The headroom is not deployed and is not an approved growth allocation.`
            : selected >= need
              ? `The selected funding of ${millions(selected)} covers the modeled need of ${millions(need)} but ${millions(-headroom)} of the reserve is not covered.`
              : `The selected funding of ${millions(selected)} is ${millions(need - selected)} below the modeled need of ${millions(need)}, before any reserve.`}
          {gapZero > 0 ? ` With this funding, cash goes below zero in month ${f.firstBreachMonth}; a further ${millions(shown(gapZero))} would keep it above zero.` : ""}
        </p>
        <Basis>
          The modeled need is the deepest cumulative operating cash need through month 60 less opening cash ({millions(shown(f.openingCash ?? 0))}), before any reserve. The requirement with reserve adds the scenario&rsquo;s
          reserve{reservePct === null ? "" : ` of ${reservePct}%`} on that peak.{" "}
          {comparator === null
            ? `The auto-sized raise (${millions(raise24 ?? req)}) uses the same reserve convention on the 24-month peak, and the lowest point falls within 24 months, so it equals the requirement with reserve.`
            : `The auto-sized raise (${millions(comparator)}) applies the same reserve to the 24-month peak only, so it differs from the 60-month requirement.`}{" "}
          Neither figure implies the raise is approved or optimal. The 24- and 60-month comparisons and the reserve calculation are on the Data tab.
        </Basis>
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ 02

type Mark = { month: number; label: string; color: string; row: number };

/** Monthly cash over a window of months, with the zero line, the minimum balance and labeled months. Geometry only. */
function CashChart({ values, from, to, marks, minimum, label, height = 330 }: { values: number[]; from: number; to: number; marks: Mark[]; minimum: number | null; label: string; height?: number }) {
  const win = values.slice(from - 1, to);
  const refs = [0, ...(minimum !== null && minimum > 0 ? [minimum] : [])];
  const ticks = niceTicks(Math.min(0, ...win, ...refs), Math.max(...win, ...refs));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1] || 1;
  const W = 620;
  const left = 70;
  const right = W - 24;
  const top = 50;
  const base = height - 52;
  const x = (m: number) => left + ((m - from) / Math.max(1, to - from)) * (right - left);
  const y = (k: number) => base - ((k - lo) / (hi - lo || 1)) * (base - top);
  const step = to - from + 1 > 30 ? 12 : 6;
  const xTicks = [from, ...Array.from({ length: Math.floor(to / step) }, (_, i) => (i + 1) * step).filter((m) => m > from && m <= to)];
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="block h-auto w-full" role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={left} x2={right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#5b6270" : "#e3e6eb"} strokeWidth={t === 0 ? 1.5 : 1} />
          <text x={left - 10} y={y(t) + 5} textAnchor="end" fontSize={15} className="fill-fg-mid">
            {axisM(t)}
          </text>
        </g>
      ))}
      {minimum !== null && minimum > 0 && (
        <g>
          <line x1={left} x2={right} y1={y(minimum)} y2={y(minimum)} stroke="#a1560b" strokeDasharray="6 4" strokeWidth={1.5} />
          <text x={right} y={y(minimum) - 6} textAnchor="end" fontSize={14} fill="#a1560b">
            Minimum balance {millions(minimum)}
          </text>
        </g>
      )}
      {marks
        .filter((m) => m.month >= from && m.month <= to)
        .map((m) => (
          <g key={m.label}>
            <line x1={x(m.month)} x2={x(m.month)} y1={top - 6 + m.row * 20} y2={base} stroke={m.color} strokeWidth={2} strokeDasharray="6 4" />
            <text
              x={x(m.month)}
              y={top - 12 + m.row * 20}
              dx={x(m.month) > W * 0.6 ? -6 : 6}
              textAnchor={x(m.month) > W * 0.6 ? "end" : "start"}
              fontSize={15}
              fontWeight={600}
              fill={m.color}
            >
              {m.label}
            </text>
          </g>
        ))}
      <polyline points={win.map((v, i) => `${x(from + i)},${y(v)}`).join(" ")} fill="none" stroke={SUMMARY_COLORS.blue} strokeWidth={3.5} strokeLinejoin="round" />
      {marks
        .filter((m) => m.month >= from && m.month <= to)
        .map((m) => (
          <circle key={m.label} cx={x(m.month)} cy={y(values[m.month - 1])} r={5.5} fill={m.color} />
        ))}
      <circle cx={x(to)} cy={y(values[to - 1])} r={5} fill={SUMMARY_COLORS.blue} />
      <text x={x(to) - 8} y={y(values[to - 1]) - 12} textAnchor="end" fontSize={16} fontWeight={700} fill="currentColor">
        {money(values[to - 1])}
      </text>
      {xTicks.map((m) => (
        <text key={m} x={x(m)} y={base + 24} textAnchor="middle" fontSize={15} className="fill-fg-mid">
          {m}
        </text>
      ))}
      <text x={(left + right) / 2} y={base + 46} textAnchor="middle" fontSize={15} fill="currentColor">
        Month
      </text>
    </svg>
  );
}

/** Monthly operating cash flow as bars, negative in amber and positive in teal, with the sustained month marked. Geometry only. */
function OperatingCashChart({ values, sustained, label }: { values: number[]; sustained: number | null; label: string }) {
  const ticks = niceTicks(Math.min(0, ...values), Math.max(0, ...values));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1] || 1;
  const W = 1000;
  const H = 320;
  const left = 74;
  const right = W - 20;
  const top = 40;
  const base = H - 50;
  const band = (right - left) / values.length;
  const y = (k: number) => base - ((k - lo) / (hi - lo || 1)) * (base - top);
  const cx = (m: number) => left + band * (m - 0.5);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={left} x2={right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#5b6270" : "#e3e6eb"} strokeWidth={t === 0 ? 1.5 : 1} />
          <text x={left - 10} y={y(t) + 5} textAnchor="end" fontSize={15} className="fill-fg-mid">
            {axisM(t)}
          </text>
        </g>
      ))}
      {values.map((v, i) => (
        <rect key={i} x={cx(i + 1) - band * 0.36} width={band * 0.72} y={Math.min(y(v), y(0))} height={Math.max(1, Math.abs(y(v) - y(0)))} fill={v < 0 ? AMBER : SUMMARY_COLORS.teal} />
      ))}
      {sustained !== null && (
        <g>
          <line x1={cx(sustained) - band / 2} x2={cx(sustained) - band / 2} y1={top - 14} y2={base} stroke="#0f6b5f" strokeWidth={2} strokeDasharray="6 4" />
          <text x={cx(sustained) - band / 2 + 6} y={top - 18} fontSize={15} fontWeight={600} fill="#0f6b5f">
            Positive from month {sustained}
          </text>
        </g>
      )}
      {[1, 12, 24, 36, 48, 60].filter((m) => m <= values.length).map((m) => (
        <text key={m} x={cx(m)} y={base + 24} textAnchor="middle" fontSize={15} className="fill-fg-mid">
          {m}
        </text>
      ))}
      <text x={(left + right) / 2} y={base + 46} textAnchor="middle" fontSize={15} fill="currentColor">
        Month
      </text>
    </svg>
  );
}

function Sustainability({ result }: { result: R }) {
  const f = result.network.funding;
  const cash = result.network.rows.map((m) => m.cash);
  const ocf = result.network.rows.map((m) => m.operatingCashFlow);
  const months = cash.length;
  const trough = valueOf(monthly, "trough", result);
  const troughMonth = valueOf(monthly, "troughMonth", result);
  const sustained = valueOf(funding, "sustainedMonth", result);
  const breach = valueOf(summaryCapital, "firstNegativeMonth", result);
  const minimum = valueOf(summaryCapital, "minimumLiquidity", result);
  const cash60 = valueOf(monthly, "cash60", result);
  const marks: Mark[] = [];
  if (breach !== null) marks.push({ month: breach, label: `Below zero M${breach}`, color: SUMMARY_COLORS.red, row: 1 });
  if (troughMonth !== null && trough !== null) marks.push({ month: troughMonth, label: `Low M${troughMonth}: ${millions(trough)}`, color: "#a1560b", row: 2 });
  if (sustained !== null) marks.push({ month: sustained, label: `Positive M${sustained}`, color: "#0f6b5f", row: 0 });
  // The early view covers the first 24 months, or a little past the low and the turn when they come later.
  const early = Math.min(months, Math.max(24, Math.ceil((Math.max(troughMonth ?? 0, sustained ?? 0) + 2) / 6) * 6));
  // The cash reconciliation in shown figures: opening cash plus funding received plus operating cash flow is the closing cash.
  const opening = shown(f.openingCash ?? 0);
  const received = shown(result.network.annual.reduce((s, y) => s + y.financing, 0));
  const closing = cash60 === null ? null : shown(cash60);
  const below = f.minimumBreaches > 0 && (f.minimumLiquidity ?? 0) > 0;
  const describe = (to: number) =>
    `Monthly cash balance, months 1 to ${to}. ${breach !== null ? `Cash first goes below zero in month ${breach}. ` : ""}Lowest balance ${trough === null ? "not available" : millions(trough)} in month ${troughMonth ?? "N/A"}. ${
      sustained !== null ? `Operating cash flow stays positive from month ${sustained}.` : "Operating cash flow does not stay positive within 60 months."
    } Month ${to} closes at ${millions(cash[to - 1])}.`;
  return (
    <Section
      id={monthly.exhibitId}
      number="02"
      title="Path to Financial Sustainability"
      tagline="Recurring operating contribution supports continued growth."
      lead="The cash trajectory shows the initial investment period, the lowest cash balance and when monthly operating cash flow becomes consistently positive within the modeled horizon."
    >
      <Kpis>
        <Kpi id="trough" label="Minimum cash" value={textOf(monthly, "trough", result)} note={troughMonth === null ? undefined : `Month ${troughMonth}`} tone={trough !== null && trough < 0 ? "negative" : "plain"} />
        <Kpi
          id="sustainedMonth"
          label="Operating cash flow positive"
          value={sustained === null ? "Not within 60 months" : `Month ${sustained}`}
          note={sustained === null ? undefined : "Sustained through month 60"}
          tone={sustained === null ? "negative" : "positive"}
        />
        <Kpi id="cash60" label="Cash at month 60" value={textOf(monthly, "cash60", result)} note="Modeled balance" tone={cash60 !== null && cash60 < 0 ? "negative" : "plain"} />
      </Kpis>
      <div>
        <ChartTitle>The cash trajectory</ChartTitle>
        <div className="mt-2 grid gap-6 lg:grid-cols-2">
          <figure className="m-0 min-w-0" data-chart="Initial funding period">
            <figcaption className="text-fg text-[15px] font-semibold">Initial funding period</figcaption>
            <CashChart values={cash} from={1} to={early} marks={marks} minimum={minimum} label={describe(early)} />
          </figure>
          <figure className="m-0 min-w-0" data-chart="Full modeled horizon">
            <figcaption className="text-fg text-[15px] font-semibold">Full modeled horizon</figcaption>
            <CashChart values={cash} from={1} to={months} marks={marks.filter((m) => m.row === 0 || m.row === 1)} minimum={minimum} label={describe(months)} />
          </figure>
        </div>
        <ChartTable caption="Monthly cash balance" periods={monthly.periods} series={[rows("Cash balance", cash, "line")]} unit="usd" />
      </div>
      <div>
        <ChartTitle>Monthly operating cash flow</ChartTitle>
        <div className="mt-2">
          <OperatingCashChart
            values={ocf}
            sustained={sustained}
            label={`Monthly operating cash flow over 60 months. ${sustained !== null ? `It stays at or above zero from month ${sustained}.` : "It does not stay positive within 60 months."}`}
          />
          <ChartTable caption="Monthly operating cash flow" periods={monthly.periods} series={[rows("Operating cash flow", ocf)]} unit="usd" />
        </div>
        <p className="text-fg-mid m-0 mt-1 text-[14px]">
          The balance above is cumulative: opening cash and funding plus every month&rsquo;s operating cash flow. These bars are each month&rsquo;s operating cash flow on its own.
        </p>
      </div>
      {closing !== null && (
        <div>
          <ChartTitle>Cash reconciliation through month 60</ChartTitle>
          <dl className="m-0 mt-2 grid gap-2 sm:grid-cols-4" data-cash-reconciliation="">
            {(
              [
                ["Opening cash", opening, ""],
                [fixed(f) ? `Funding received, month ${f.seedMonth}` : "Funding received, month 1", received, "+ "],
                ["Operating cash flow, months 1 to 60", closing - opening - received, "+ "],
                ["Cash at month 60", closing, "= "],
              ] as [string, number, string][]
            ).map(([l, k, op]) => (
              <div key={l} className={`${panel} px-4 py-3`}>
                <dt className="text-fg text-[14px] font-semibold">{l}</dt>
                <dd className="text-fg m-0 mt-1 text-[22px] font-semibold tabular-nums">
                  <span className="text-fg-mid">{op}</span>
                  {k < 0 ? `−${millions(-k)}` : millions(k)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {below && (
        <p className="text-fg m-0 text-[15px]" data-reserve-breach="">
          Cash is below the minimum balance of {millions(f.minimumLiquidity ?? 0)} in {f.minimumBreaches} {f.minimumBreaches === 1 ? "month" : "months"}; a further {millions(shown(f.gapToMinimum))} would hold it.
        </p>
      )}
      <Basis>
        Operating cash flow is cash collected less delivery cost, central cost, launch spend and other working capital.{" "}
        {result.network.financials.entered.capex || result.network.financials.entered.tax
          ? `The cash balance and the funding need also deduct ${[result.network.financials.entered.capex ? "capital expenditure" : "", result.network.financials.entered.tax ? "income tax paid" : ""].filter(Boolean).join(" and ")}, as entered in the scenario.`
          : "This scenario enters no capital expenditure or income tax, so operating cash flow is not free cash flow and does not show fully self-funded growth."} The month cash flow turns positive is the first month from which it stays at or above zero through month 60; nothing is asserted beyond month 60. The monthly schedule and
        cash at month 24 are on the Data tab.
      </Basis>
    </Section>
  );
}
// ------------------------------------------------------------------ 03

function Productivity({ result }: { result: R }) {
  const crr = valueOf(recurring, "crr5", result);
  const arr = valueOf(recurring, "arr5", result);
  const signed5 = valueOf(recurring, "signed5", result);
  const live5 = valueOf(recurring, "live5", result);
  const ebitda = valueOf(finance, "ebitda5", result);
  // Cumulative external capital: every funding event in the scenario through month 60.
  const capitalK = result.network.annual.reduce((s, y) => s + y.financing, 0);
  const capital = shown(capitalK);
  const ratio = (k: number | null) => (k === null || capital <= 0 ? null : `${(shown(k) / capital).toFixed(1)}x`);
  const boxes: [string, string, string][] = [
    ["External funding", millions(capital), NAVY],
    ["Year 5 contracted CRR", textOf(recurring, "crr5", result), SUMMARY_COLORS.blue],
    ["Year 5 activated ARR", textOf(recurring, "arr5", result), SUMMARY_COLORS.teal],
  ];
  const crrX = ratio(crr);
  const arrX = ratio(arr);
  return (
    <Section
      id="capital-productivity"
      number="03"
      title="Capital Productivity"
      tagline="Capital establishes durable recurring operating relationships."
      lead="Spaarke seeks to establish substantial recurring revenue commitments relative to initial funding. Capital productivity measures the operating scale created by a financing plan, rather than simply the cash balance remaining."
    >
      <Kpis>
        <Kpi id="crr5" label="Year 5 contracted CRR" value={textOf(recurring, "crr5", result)} note="Signed annualized fees" />
        <Kpi id="arr5" label="Year 5 activated ARR" value={textOf(recurring, "arr5", result)} note="Operating run rate" />
        <Kpi id="ebitda5" label="Year 5 operating EBITDA" value={textOf(finance, "ebitda5", result)} note="Before capex and tax" tone={ebitda !== null && ebitda < 0 ? "negative" : "plain"} />
      </Kpis>
      <div>
        <ChartTitle>From capital to recurring revenue</ChartTitle>
        <div className="mt-3 grid items-stretch gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]" role="img" aria-label={`External funding ${millions(capital)}; Year 5 contracted CRR ${textOf(recurring, "crr5", result)}${crrX ? `, ${crrX} the funding` : ""}; Year 5 activated ARR ${textOf(recurring, "arr5", result)}${arrX ? `, ${arrX} the funding` : ""}.`}>
          {boxes.map(([name, value, color], i) => (
            <div key={name} className="contents">
              {i > 0 && (
                <span aria-hidden="true" className="text-fg-mid hidden self-center text-[28px] md:block">
                  &rarr;
                </span>
              )}
              <div className="rounded-xl px-5 py-5 text-center text-white" style={{ background: color }}>
                <p className="m-0 text-[15px] font-semibold">{name}</p>
                <p className="font-display m-0 mt-1 text-[32px] leading-tight font-semibold tabular-nums">{value}</p>
                {i > 0 && (
                  <p className="m-0 mt-1 text-[15px] font-semibold" data-ratio="">
                    {(i === 1 ? crrX : arrX) === null ? "Ratio not defined" : `${i === 1 ? crrX : arrX} the funding`}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
        <ChartTable
          caption="External funding and Year 5 recurring revenue"
          periods={["External funding", "Year 5 contracted CRR", "Year 5 activated ARR"]}
          series={[rows("Amount", [capitalK, crr, arr])]}
          unit="usd"
        />
        <p className="text-fg m-0 mt-3 text-[15px]" data-members="">
          {signed5 !== null && live5 !== null ? `By the end of Year 5, ${signed5} Firm-MSO members have signed and ${live5} are operating. ` : ""}
          Modeled year-end run rates, not returns on invested capital.
        </p>
        <Basis>
          Ratios divide the Year 5 year-end annualized run rates, as shown, by the external funding received through month 60 ({millions(capital)}, the scenario&rsquo;s only financing). They are annualized revenue-to-funding
          measures, not valuation or investment return multiples. CRR and ARR per dollar of capital consumed are on the Data tab.
        </Basis>
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ 04

function Resilience({ result }: { result: R }) {
  const t = result.tornado;
  const top = t.ranked[0] ?? null;
  const c = t.combined;
  const selectedK = valueOf(summaryCapital, "capitalSelected", result);
  // Against the requirement with reserve, the same basis as section 01's headroom (owner decision 2026-12-16).
  const gap = selectedK === null ? null : shown(c.autoRaise60) - shown(selectedK);
  const sumOfCases = t.ranked.reduce((a, x) => a + shown(x.needDelta), 0);
  const singles = t.ranked.filter((x) => x.firstBreachMonth !== null).map((x) => (SENSITIVITY_CASE_TEXT[x.label] ?? [x.label])[0]);
  return (
    <Section
      id={tornado.exhibitId}
      number="04"
      title="Capital Sensitivity and Resilience"
      tagline="Understand the assumptions that drive capital exposure."
      lead="Management can influence collection terms, activation readiness, delivery transformation and growth pacing. Sensitivity analysis identifies the variables that matter most and supports disciplined resource and liquidity planning."
    >
      <Kpis>
        <Kpi
          id="largestDelta"
          label="Largest single impact"
          value={top === null ? "Not available" : signed(shown(top.needDelta))}
          note={top === null ? undefined : (SENSITIVITY_CASE_TEXT[top.label] ?? [top.label])[0]}
          tone={top !== null && top.needDelta > 0 ? "warning" : "plain"}
        />
        <Kpi id="combinedDelta" label="Combined downside" value={signed(shown(c.needDelta))} note="Incremental 60-month need" tone={c.needDelta > 0 ? "warning" : "plain"} />
        <Kpi
          id="stressedGap"
          label={gap !== null && gap <= 0 ? "Stressed funding headroom, after reserve" : "Stressed funding gap, after reserve"}
          value={gap === null ? "Not available" : millions(Math.abs(gap))}
          note={selectedK === null ? undefined : `Against ${millions(shown(selectedK))} ${fixed(result.network.funding) ? "seed" : "raise"}`}
          tone={gap !== null && gap > 0 ? "warning" : "plain"}
        />
      </Kpis>
      <div>
        <ChartTitle>What moves the capital requirement</ChartTitle>
        <div className="mt-2 grid gap-4 lg:grid-cols-2">
          <SensitivityCases result={result} level={5} count={t.ranked.length} />
          <DownsidePanel result={result} level={5} />
        </div>
        <ChartTable
          caption="Change in the 60-month funding need by case"
          periods={[...t.ranked.map((x) => x.label), c.label]}
          series={[rows("Change in the 60-month funding need", [...t.ranked.map((x) => x.needDelta), c.needDelta])]}
          unit="usd"
        />
        <p className="text-fg m-0 mt-3 text-[15px]" data-stress-schedule="">
          {c.firstBreachMonth !== null
            ? `Under the combined downside, with the scenario's funding, cash first goes below zero in month ${c.firstBreachMonth} and reaches ${money(shown(c.troughCash))} at its lowest, in month ${c.troughMonth}.`
            : `Under the combined downside, with the scenario's funding, cash stays above zero, at ${money(shown(c.troughCash))} at its lowest, in month ${c.troughMonth}.`}{" "}
          {c.firstSustainedPositiveMonth === null ? "Operating cash flow does not stay positive within 60 months." : `Operating cash flow stays positive from month ${c.firstSustainedPositiveMonth}.`}
          {singles.length ? ` On its own, cash goes below zero under: ${singles.join("; ")}.` : " No single case takes cash below zero."}
        </p>
        <Basis>
          Sensitivities, not probabilities. Each case moves one assumption and holds the rest; the combined downside applies all {t.ranked.length} together on the same funding.
          {shown(c.needDelta) > sumOfCases ? ` Its effect is larger than the sum of the individual cases (${signed(sumOfCases)}) because the changes compound.` : ""} The cases keep the scenario&rsquo;s launch plan: the model does not slow launches when cash runs short, so the stressed gap assumes unconstrained launches. The case impacts
          are changes in the 60-month need before reserve; the base and combined requirements, the headroom and the stressed gap include the scenario&rsquo;s reserve, the funding bridge&rsquo;s basis. Every case&rsquo;s full results are on the Data tab.
        </Basis>
      </div>
    </Section>
  );
}

/** The four sections in order, with the identity line when the host does not show it elsewhere. */
export function CapitalRequirementsAnalysis({ result, identity }: { result: R; identity?: string[] }) {
  return (
    <div className="grid gap-5 [&_svg[role=img]]:max-h-[400px]" data-capital-requirements="">
      <Requirements result={result} />
      <Sustainability result={result} />
      <Productivity result={result} />
      <Resilience result={result} />
      {identity && <p className="text-fg-mid m-0 text-[12px]">{identity.join(" · ")}</p>}
    </div>
  );
}
