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
import { SUMMARY_COLORS, textOf, valueOf } from "./SummaryDashboard";
import { ChartTable } from "./SummaryChartTable";
import type { ChartSeries } from "./SvgChart";

/**
 * The Capital Requirements report's Analysis (owner brief "06 Capital Efficiency & Productivity", Round 2 working
 * review v04, 2026-12-16): four sections in the brief's order. 01 the funding bridge, 02 the path to sustained
 * positive operating cash flow, 03 capital productivity and 04 capital sensitivity and resilience. Report 05,
 * capitalization alternatives, is deferred until distinct feasible plans exist.
 *
 * Read-only: no controls. Every figure is a metric of a canonical exhibit or an engine output of the same
 * result; the page adds only sums, differences and ratios of the figures it shows. The bridge's arithmetic runs
 * on unrounded values and each piece is shown rounded. The 60-month cash balance, the cash reconciliation, the
 * 24- and 60-month comparisons, the reserve calculation and the full sensitivity results are on the Data tab.
 */

type R = InvestorV5Outputs;
type Tone = "plain" | "positive" | "warning" | "negative";
const TONE: Record<Tone, string> = { plain: "text-fg", positive: "text-[#0f6b5f]", warning: "text-[#a1560b]", negative: "text-[#b42318]" };
const panel = "rounded-xl bg-[#eef2f7]";
const AMBER = "#c08a3e";
const NAVY = "#1f2f57";
const STEEL = "#8da0b8";

/** A $K amount as the page shows it ($0.1M), back in $K, so ratios of shown figures match the page. */
const shown = (k: number) => Math.round(k / 100) * 100;
/** A signed $M amount with a true minus sign, rounded as shown. */
const signed = (k: number) => {
  const s = shown(k);
  return `${s > 0 ? "+" : s < 0 ? "−" : ""}${millions(Math.abs(s))}`;
};
/** A $M amount with a true minus sign. */
const money = (k: number) => (shown(k) < 0 ? `−${millions(-k)}` : millions(Math.max(0, k)));
const fixed = (f: R["network"]["funding"]) => f.mode === "fixedSeed";
const caseTitle = (label: string) => (SENSITIVITY_CASE_TEXT[label] ?? [label])[0];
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
const Text = ({ children, ...data }: { children: ReactNode } & Record<`data-${string}`, string>) => (
  <p className="text-fg m-0 text-[15px] leading-relaxed" {...data}>
    {children}
  </p>
);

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

/**
 * The funding bridge: modeled need + reserve + minimum cash + unallocated headroom = selected funding, or, when the funding
 * is below the requirement, the part of the requirement it does not cover. Amounts unrounded; geometry only.
 */
function FundingBridge({ need, reserve, floor, selected, label }: { need: number; reserve: number; floor: number; selected: number; label: string }) {
  const req = need + reserve + floor;
  const ticks = niceTicks(0, Math.max(req, selected, 1));
  const hi = ticks[ticks.length - 1] || 1;
  const W = 1000;
  const left = 30;
  const right = W - 30;
  const x = (k: number) => left + (k / hi) * (right - left);
  const bar = 84;
  const pieces: { from: number; to: number; name: string; color: string; ink: string }[] = [
    // Release 05.22 (owner): the three components of capitalization, with the contingency reserve only when one is set.
    { from: 0, to: need, name: "Required operating capital", color: SUMMARY_COLORS.blue, ink: "#fff" },
    { from: need, to: need + reserve, name: "Contingency reserve", color: SUMMARY_COLORS.blueLight, ink: NAVY },
    { from: need + reserve, to: req, name: "Minimum liquidity reserve", color: "#9fb1db", ink: NAVY },
  ];
  if (selected > req) pieces.push({ from: req, to: selected, name: "Strategic capital headroom", color: "#dbe4f3", ink: NAVY });
  const short = selected < req ? { from: selected, to: req } : null;
  // Labels of narrow pieces sit above the bar, one row each (the reserve and the minimum cash are often both narrow), each
  // from its piece's left edge, or back from its right edge near the end of the axis, so they never collide.
  const narrow = pieces.filter((p) => p.to > p.from && x(p.to) - x(p.from) < 170).length;
  const top = 52 + 22 * Math.max(0, narrow - 1);
  const H = top + bar + 110;
  let above = 0;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={label}>
      {pieces
        .filter((p) => p.to > p.from)
        .map((p) => {
          const w = x(p.to) - x(p.from);
          const inside = w >= 170;
          const row = inside ? 0 : above++;
          const fromEnd = x(p.from) > W * 0.75;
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
                <text x={fromEnd ? x(p.to) : x(p.from)} y={top - 12 - 22 * (narrow - 1 - row)} textAnchor={fromEnd ? "end" : "start"} fontSize={15} fontWeight={600} fill="currentColor">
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
  const needK = valueOf(funding, "needed60", result);
  const reqK = valueOf(funding, "raise60", result);
  const selectedK = valueOf(summaryCapital, "capitalSelected", result);
  const gapZero = valueOf(funding, "gapToZero", result) ?? 0;
  const reservePct = f.reservePercent ?? null;
  if (needK === null || reqK === null || selectedK === null) return null;
  // Unrounded arithmetic (Round 2 review): engine 05.20 sizes the requirement as the need plus the reserve on the peak
  // plus the minimum cash balance (owner, 2026-12-16); the headroom (or shortfall) is the selected funding less the
  // requirement. Each is shown rounded.
  const req = Math.max(needK, reqK);
  const opening = f.openingCash ?? 0;
  const minimum = f.minimumLiquidity ?? 0;
  const reserve = Math.min(req - needK, (f.peak60 * (reservePct ?? 0)) / 100);
  const floor = Math.max(0, req - needK - reserve);
  const headroom = selectedK - req;
  // Funded at exactly the requirement in month 1, the lowest balance is opening cash + the requirement less the 60-month peak need.
  const lowestAtRequirement = req > 0 ? opening + req - f.peak60 : null;
  const roundingNote = shown(needK) + shown(reserve) + shown(floor) + (headroom >= 0 ? shown(headroom) : -shown(-headroom)) !== shown(selectedK);
  const source = fixed(f) ? `fixed seed in month ${f.seedMonth}` : "auto-sized raise in month 1";
  const tested =
    f.firstBreachMonth !== null
      ? `Tested month by month, the selected funding does not hold: cash goes below zero in month ${f.firstBreachMonth} and reaches ${money(f.troughCash)} in month ${f.troughMonth}${gapZero > 0 ? `; a further ${millions(gapZero)} would keep it above zero` : ""}.`
      : minimum > 0 && f.minimumBreaches > 0
        ? `Tested month by month, cash stays above zero but is below the ${millions(minimum)} minimum cash balance in ${f.minimumBreaches} ${f.minimumBreaches === 1 ? "month" : "months"}, lowest ${money(f.troughCash)} in month ${f.troughMonth}; a further ${millions(f.gapToMinimum)} would hold the minimum.`
        : minimum > 0
          ? `Tested month by month, the lowest balance with the selected funding is ${money(f.troughCash)}, in month ${f.troughMonth}, at or above the ${millions(minimum)} minimum cash balance in every month through month 60.`
          : `Tested month by month, the lowest balance with the selected funding is ${money(f.troughCash)}, in month ${f.troughMonth}. The scenario sets no minimum cash balance.`;
  return (
    <Section
      id={funding.exhibitId}
      number="01"
      title="Capital Requirements and Funding"
      tagline="Fund the plan. Allocate additional capital deliberately."
      lead="Spaarke calculates the capital required to execute the selected operating plan, with appropriate liquidity protection. Funding beyond that requirement can support resilience or accelerate growth, but only when tied to a defined operating plan and use of funds."
    >
      <Kpis>
        <Kpi id="needed60" label="Required operating capital" value={millions(shown(needK))} note="Peak operating need through month 60, before reserves" />
        <Kpi
          id="raise60"
          label="Minimum capitalization"
          value={millions(shown(req))}
          note={`Operating capital${reservePct ? `, ${reservePct}% contingency reserve` : ""}${minimum > 0 ? ` and ${millions(minimum)} liquidity reserve` : ""}`}
        />
        <Kpi id="capitalSelected" label="Selected funding" value={millions(shown(selectedK))} note="Not an approved optimal raise" tone={selectedK < needK ? "warning" : "plain"} />
      </Kpis>
      <div>
        <ChartTitle>Funding bridge</ChartTitle>
        <div className="mt-2">
          <FundingBridge
            need={needK}
            reserve={reserve}
            floor={floor}
            selected={selectedK}
            label={`Capitalization: required operating capital ${millions(needK)}${reserve > 0 ? `, plus a contingency reserve of ${millions(reserve)}` : ""}${floor > 0 ? `, plus the minimum liquidity reserve of ${millions(floor)}` : ""}, is the minimum capitalization of ${millions(req)}; selected funding ${millions(selectedK)}${
              headroom >= 0 ? `, leaving ${millions(headroom)} of strategic capital headroom` : `, ${millions(-headroom)} short of the minimum capitalization`
            }.`}
          />
          <ChartTable
            caption="Funding bridge"
            periods={["Required operating capital", "Contingency reserve", "Minimum liquidity reserve", "Minimum capitalization", headroom >= 0 ? "Strategic capital headroom" : "Not covered", "Selected funding"]}
            series={[rows("Amount", [needK, reserve, floor, req, Math.abs(headroom), selectedK])]}
            unit="usd"
          />
        </div>
        <p className="text-fg-mid m-0 mt-1 text-[13px]">
          Rounded displayed amounts{roundingNote ? "; they may not add exactly" : ""}.{headroom >= 0 ? " Strategic capital headroom is unallocated: it is not an approved growth allocation." : ""}
        </p>
      </div>
      <Text data-funding-position="">
        {headroom >= 0
          ? `The selected funding of ${millions(selectedK)} is ${millions(headroom)} above the minimum capitalization. That strategic capital headroom is unallocated: it is available for contingencies or approved growth initiatives once tied to a defined operating plan and use of funds.`
          : selectedK >= needK
            ? `The selected funding of ${millions(selectedK)} covers the required operating capital of ${millions(needK)} but leaves ${millions(-headroom)} of the reserves uncovered.`
            : `The selected funding of ${millions(selectedK)} is ${millions(needK - selectedK)} below the required operating capital of ${millions(needK)}, before any reserve.`}{" "}
        {tested}
      </Text>
      <Text data-reserve-policy="">
        {minimum > 0 && !reservePct
          ? `The minimum capitalization is the required operating capital plus the ${millions(minimum)} minimum liquidity reserve, the cash balance kept to protect existing operating commitments. No percentage reserve is applied, so funded at the requirement in month 1 the balance at its lowest is the minimum.`
          : minimum > 0
            ? `The requirement holds both liquidity policies: a contingency reserve of ${reservePct}% of the peak cash need, ${millions(reserve)}, and the ${millions(minimum)} minimum liquidity reserve on top, so funded at the requirement in month 1 the balance at its lowest is the minimum plus the contingency reserve.`
            : reservePct
              ? `The contingency reserve adds ${reservePct}% of the peak cash need, ${millions(reserve)}, to size the requirement. The scenario sets no minimum cash balance.`
              : "The scenario sets no reserve and no minimum cash balance: the requirement is the required operating capital."}
        {lowestAtRequirement !== null && minimum > 0 ? ` That lowest balance would be ${money(lowestAtRequirement)}.` : ""}
      </Text>
      <Basis>
        Required operating capital is the deepest cumulative operating cash need through month 60 less opening cash ({millions(opening)}), before any reserve. The minimum capitalization is that peak plus any
        contingency reserve{reservePct ? ` of ${reservePct}%` : ""} on it, plus the minimum liquidity reserve, less opening cash, as if raised in month 1. The selected funding is the scenario&rsquo;s {source}. Neither figure implies the raise is approved or optimal.
        The auto-sized 24-month raise, the 24- and 60-month comparisons and the reserve calculation are on the Data tab (funding summary).
      </Basis>
    </Section>
  );
}

// ------------------------------------------------------------------ 02

type Mark = { month: number; label: string; color: string; row: number };

/** Monthly cash over a window of months, with the zero line, the minimum balance and labeled months. Geometry only. */
function CashChart({ values, from, to, marks, minimum, label }: { values: number[]; from: number; to: number; marks: Mark[]; minimum: number | null; label: string }) {
  const win = values.slice(from - 1, to);
  const refs = [0, ...(minimum !== null && minimum > 0 ? [minimum] : [])];
  const ticks = niceTicks(Math.min(0, ...win, ...refs), Math.max(...win, ...refs));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1] || 1;
  const W = 1000;
  const height = 380;
  const left = 80;
  const right = W - 30;
  const top = 74;
  const base = height - 52;
  const x = (m: number) => left + ((m - from) / Math.max(1, to - from)) * (right - left);
  const y = (k: number) => base - ((k - lo) / (hi - lo || 1)) * (base - top);
  const step = to - from + 1 > 30 ? 12 : 6;
  const xTicks = [from, ...Array.from({ length: Math.floor(to / step) }, (_, i) => (i + 1) * step).filter((m) => m > from && m <= to)];
  const shownMarks = marks.filter((m) => m.month >= from && m.month <= to);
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
          <text x={left + 8} y={y(minimum) - 6} fontSize={14} fill="#a1560b">
            Minimum cash balance {millions(minimum)}
          </text>
        </g>
      )}
      {shownMarks.map((m) => (
        <g key={m.label}>
          <line x1={x(m.month)} x2={x(m.month)} y1={top - 8 - m.row * 22} y2={base} stroke={m.color} strokeWidth={2} strokeDasharray="6 4" />
          <text
            x={x(m.month)}
            y={top - 14 - m.row * 22}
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
      {win.map((v, i) => (
        <circle key={i} cx={x(from + i)} cy={y(v)} r={2.5} fill={SUMMARY_COLORS.blue} />
      ))}
      {shownMarks.map((m) => (
        <circle key={m.label} cx={x(m.month)} cy={y(values[m.month - 1])} r={6} fill={m.color} />
      ))}
      <circle cx={x(to)} cy={y(values[to - 1])} r={5} fill={SUMMARY_COLORS.blue} />
      <text x={x(to) - 8} y={y(values[to - 1]) - 12} textAnchor="end" fontSize={16} fontWeight={700} fill="currentColor">
        {money(values[to - 1])}
      </text>
      {xTicks.map((m) => (
        <text key={m} x={x(m)} y={base + 24} textAnchor="middle" fontSize={15} className="fill-fg-mid">
          M{m}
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
  const edge = sustained === null ? 0 : cx(sustained) - band / 2;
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
          <line x1={edge} x2={edge} y1={top - 14} y2={base} stroke="#0f6b5f" strokeWidth={2} strokeDasharray="6 4" />
          <text x={edge} dx={edge > W * 0.7 ? -6 : 6} textAnchor={edge > W * 0.7 ? "end" : "start"} y={top - 18} fontSize={15} fontWeight={600} fill="#0f6b5f">
            Sustained positive from M{sustained}
          </text>
        </g>
      )}
      {[1, 12, 24, 36, 48, 60]
        .filter((m) => m <= values.length)
        .map((m) => (
          <text key={m} x={cx(m)} y={base + 24} textAnchor="middle" fontSize={15} className="fill-fg-mid">
            M{m}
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
  const cash24 = valueOf(monthly, "cash24", result);
  const marks: Mark[] = [];
  if (sustained !== null) marks.push({ month: sustained, label: `M${sustained}: operating cash flow sustained positive`, color: "#0f6b5f", row: 0 });
  if (troughMonth !== null && trough !== null) marks.push({ month: troughMonth, label: `Lowest M${troughMonth}: ${money(trough)}`, color: "#a1560b", row: 1 });
  if (breach !== null) marks.push({ month: breach, label: `Below zero M${breach}`, color: SUMMARY_COLORS.red, row: 2 });
  // The initial funding period: months 1 to 24, or a little past the low and the turn when they come later.
  const early = Math.min(months, Math.max(24, Math.ceil((Math.max(troughMonth ?? 0, sustained ?? 0) + 2) / 6) * 6));
  const below = f.minimumBreaches > 0 && (f.minimumLiquidity ?? 0) > 0;
  const entered = result.network.financials.entered;
  const deducted = [entered.capex ? "capital expenditure" : "", entered.tax ? "income tax paid" : ""].filter(Boolean).join(" and ");
  const describe = `Monthly cash balance, months 1 to ${early}. ${breach !== null ? `Cash first goes below zero in month ${breach}. ` : ""}Lowest balance ${trough === null ? "not available" : money(trough)} in month ${troughMonth ?? "N/A"}. ${
    sustained !== null ? `Operating cash flow stays positive from month ${sustained} through month 60.` : "Operating cash flow does not stay positive within 60 months."
  } Month ${early} closes at ${money(cash[early - 1])}.`;
  return (
    <Section
      id={monthly.exhibitId}
      number="02"
      title="Path to Financial Sustainability"
      tagline="From initial capital consumption to recurring cash generation."
      lead={
        sustained !== null
          ? "The initial investment establishes the operating platform and member network. As member cash contribution increases, the modeled business reaches sustained positive monthly operating cash flow, reducing its dependence on external operating funding."
          : "The initial investment establishes the operating platform and member network. In this scenario, member cash contribution does not yet bring monthly operating cash flow to a sustained positive level within the 60-month horizon."
      }
    >
      <Kpis>
        <Kpi id="trough" label="Minimum cash" value={textOf(monthly, "trough", result)} note={troughMonth === null ? undefined : `Month ${troughMonth}`} tone={trough !== null && trough < 0 ? "negative" : "plain"} />
        <Kpi
          id="sustainedMonth"
          label="Operating cash flow positive"
          value={sustained === null ? "Not within 60 months" : `Month ${sustained}`}
          note={sustained === null ? undefined : "Through month 60"}
          tone={sustained === null ? "negative" : "positive"}
        />
        <Kpi id="cash24" label="Cash at month 24" value={textOf(monthly, "cash24", result)} note="Modeled balance" tone={cash24 !== null && cash24 < 0 ? "negative" : "plain"} />
      </Kpis>
      <figure className="m-0 min-w-0" data-chart="Initial funding period">
        <ChartTitle>Initial funding period: cash balance, months 1 to {early}</ChartTitle>
        <div className="mt-2">
          <CashChart values={cash} from={1} to={early} marks={marks} minimum={minimum} label={describe} />
        </div>
        <ChartTable caption={`Monthly cash balance, months 1 to ${early}`} periods={monthly.periods.slice(0, early)} series={[rows("Cash balance", cash.slice(0, early), "line")]} unit="usd" />
        <figcaption className="text-fg-mid m-0 mt-1 text-[13px]">Actual modeled month-end balances.{early > 24 ? ` Extended past month 24 to show the lowest balance and the turn in operating cash flow.` : ""}</figcaption>
      </figure>
      {below && (
        <Text data-reserve-breach="">
          Cash is below the minimum cash balance of {millions(f.minimumLiquidity ?? 0)} in {f.minimumBreaches} {f.minimumBreaches === 1 ? "month" : "months"}; a further {millions(f.gapToMinimum)} would hold it.
        </Text>
      )}
      <figure className="m-0 min-w-0" data-chart="Monthly operating cash flow">
        <ChartTitle>Monthly operating cash flow</ChartTitle>
        <div className="mt-2">
          <OperatingCashChart
            values={ocf}
            sustained={sustained}
            label={`Monthly operating cash flow over 60 months. ${sustained !== null ? `It stays at or above zero from month ${sustained} through month 60.` : "It does not stay positive within 60 months."}`}
          />
          <ChartTable caption="Monthly operating cash flow" periods={monthly.periods} series={[rows("Operating cash flow", ocf)]} unit="usd" />
        </div>
        <figcaption className="text-fg-mid m-0 mt-1 text-[13px]">Each month&rsquo;s operating cash flow on its own, actual modeled values: negative months in amber, positive in teal.</figcaption>
      </figure>
      <Basis>
        Operating cash flow is cash collected less delivery cost, central cost, launch spend and other working capital.{" "}
        {deducted
          ? `It is not free cash flow: the cash balance and the funding need also deduct ${deducted}, as entered in the scenario.`
          : "It is not free cash flow: this scenario enters no capital expenditure or income tax, and investing cash flows are not modeled, so it does not show fully self-funded growth."}{" "}
        The month operating cash flow turns positive is the first month from which it stays at or above zero through month 60; nothing is asserted beyond month 60. Cash is opening cash plus funding received plus the cumulative
        cash flow. The 60-month cash balance and that reconciliation are in the Data tab&rsquo;s monthly cash table.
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
  // Cumulative external funding: every funding event in the scenario through month 60, the same horizon as Year 5.
  const capitalK = result.network.annual.reduce((s, y) => s + y.financing, 0);
  const capital = shown(capitalK);
  // Release 05.22: operating capital efficiency and capital utilization, the secondary measures, from the engine's metrics.
  const y5m = result.metrics.years[4];
  const secondary = y5m && y5m.capitalConsumed > 0 ? { need: y5m.capitalConsumed, arr: y5m.operatingEfficiency.arr, utilization: y5m.capitalUtilization } : null;
  const ratio = (k: number | null) => (k === null || capital <= 0 ? null : `${(shown(k) / capital).toFixed(1)}x`);
  const crrX = ratio(crr);
  const arrX = ratio(arr);
  const outcomes: [string, string, string, string][] = [
    ["CRR", textOf(recurring, "crr5", result), crrX === null ? "N/A against capital raised" : `${crrX} capital raised`, SUMMARY_COLORS.blue],
    ["ARR", textOf(recurring, "arr5", result), arrX === null ? "N/A against capital raised" : `${arrX} capital raised`, SUMMARY_COLORS.teal],
    ["Operating members", live5 === null ? "Not available" : String(live5), signed5 === null ? "" : `${signed5} signed`, "#3b5a8f"],
    ["Operating EBITDA", textOf(finance, "ebitda5", result), "Year 5", ebitda !== null && ebitda < 0 ? SUMMARY_COLORS.red : NAVY],
  ];
  return (
    <Section
      id="capital-productivity"
      number="03"
      title="Capital Productivity"
      tagline="Capital establishes a recurring revenue enterprise."
      lead="The investment thesis is to establish long-duration operating relationships that generate recurring revenue and economic contribution. Investment capital productivity measures the modeled operating scale achieved relative to the external capital raised, rather than simply the cash remaining."
    >
      <Kpis>
        <Kpi id="crr5" label="Year 5 CRR" value={textOf(recurring, "crr5", result)} note="Signed annualized scope" />
        <Kpi id="arr5" label="Year 5 ARR" value={textOf(recurring, "arr5", result)} note="Activated annualized scope" />
        <Kpi id="ebitda5" label="Year 5 operating EBITDA" value={textOf(finance, "ebitda5", result)} note="Modeled earnings, before capex and tax" tone={ebitda !== null && ebitda < 0 ? "negative" : "plain"} />
      </Kpis>
      <figure className="m-0 min-w-0" data-chart="Capital productivity">
        <ChartTitle>One capitalization plan, four economic outcomes</ChartTitle>
        <div
          className="mt-3"
          role="img"
          aria-label={`External capital raised ${millions(capital)}. Parallel Year 5 outcomes: CRR ${outcomes[0][1]}, ${outcomes[0][2]}; ARR ${outcomes[1][1]}, ${outcomes[1][2]}; ${outcomes[2][1]} operating members${signed5 === null ? "" : `, ${signed5} signed`}; operating EBITDA ${outcomes[3][1]}.`}
        >
          <div className="mx-auto max-w-[320px] rounded-xl px-5 py-4 text-center text-white" style={{ background: NAVY }} data-funding-box="">
            <p className="m-0 text-[15px] font-semibold">External capital raised</p>
            <p className="font-display m-0 mt-1 text-[32px] leading-tight font-semibold tabular-nums">{millions(capital)}</p>
          </div>
          <div aria-hidden="true" className="mx-auto h-5 w-[2px] bg-[#9aa6b8]" />
          <div aria-hidden="true" className="mx-[12.5%] hidden h-[2px] bg-[#9aa6b8] md:block" />
          <div className="grid gap-3 md:grid-cols-4">
            {outcomes.map(([name, value, note, color]) => (
              <div key={name} className="min-w-0">
                <div aria-hidden="true" className="mx-auto hidden h-4 w-[2px] bg-[#9aa6b8] md:block" />
                <div className="h-full rounded-xl px-4 py-4 text-center text-white" style={{ background: color }} data-outcome={name}>
                  <p className="m-0 text-[15px] font-semibold">{name}</p>
                  <p className="font-display m-0 mt-1 text-[30px] leading-tight font-semibold tabular-nums">{value}</p>
                  {note && (
                    <p className="m-0 mt-1 text-[15px] font-semibold" data-ratio={name === "CRR" || name === "ARR" ? "" : undefined}>
                      {note}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
        <ChartTable
          caption="External capital raised and the Year 5 outcomes"
          periods={["External capital raised", "Year 5 CRR", "Year 5 ARR", "Year 5 operating EBITDA"]}
          series={[rows("Amount", [capitalK, crr, arr, ebitda])]}
          unit="usd"
        />
      </figure>
      <Text data-members="">
        All outputs are parallel results of the same modeled operating plan; CRR includes ARR and is not additive. Ratios are revenue-to-capital measures, not investment returns or valuation multiples. They follow from the operating
        plan: more capital raised alone does not change the outcomes.
      </Text>
      {secondary && (
        <Text data-operating-efficiency="">
          Operating capital efficiency, a secondary management measure, divides the same outputs by the peak cumulative operating funding need before reserves ({millions(shown(secondary.need))}): ARR is{" "}
          {secondary.arr === null ? "N/A" : `${secondary.arr.toFixed(1)}x`} that need. Capital utilization, the need over the capital raised, is {secondary.utilization === null ? "N/A" : `${Math.round(secondary.utilization * 100)}%`}.
        </Text>
      )}
      <Basis>
        CRR and ARR are Year 5 year-end annualized run rates, the same figures as the Enterprise Scale report. Investment capital productivity divides them, as shown, by the cumulative external capital raised through month 60 (
        {millions(capital)}); with no capital raised the ratio is N/A. Capital raised, the funding requirement and the operating funding need are different figures. Every ratio, including revenue and EBITDA to capital, is on the
        Data tab (capital productivity, efficiency and utilization).
      </Basis>
    </Section>
  );
}

// ------------------------------------------------------------------ 04

/** Horizontal bars on their own scale: a label, a value and a bar each. */
function Bars({ items, data }: { items: { label: string; note?: string; value: number; text: string; color: string; tone?: string }[]; data: string }) {
  const widest = Math.max(1e-9, ...items.map((x) => Math.abs(x.value)));
  return (
    <ul className="m-0 mt-3 grid list-none gap-3 p-0" {...{ [data]: "" }}>
      {items.map((x) => (
        <li key={x.label} className="min-w-0">
          <p className="m-0 flex items-end justify-between gap-3">
            <span className="min-w-0">
              <span className="text-fg block text-[15px] font-semibold">{x.label}</span>
              {x.note && <span className="text-fg-mid block text-[14px]">{x.note}</span>}
            </span>
            <span className={`text-[17px] font-semibold tabular-nums ${x.tone ?? "text-fg"}`}>{x.text}</span>
          </p>
          <span className="mt-1.5 block h-6 rounded-md bg-white" aria-hidden="true">
            <span className="block h-6 rounded-md" style={{ width: `${(Math.abs(x.value) / widest) * 100}%`, background: x.color }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Resilience({ result }: { result: R }) {
  const t = result.tornado;
  const f = result.network.funding;
  const top = t.ranked[0] ?? null;
  const c = t.combined;
  const selectedK = valueOf(summaryCapital, "capitalSelected", result);
  const reserve = f.reservePercent ?? 0;
  const minimum = f.minimumLiquidity ?? 0;
  // Against the requirement with reserve, the same basis as section 01's headroom (owner decision 2026-12-16).
  const gap = selectedK === null ? null : shown(c.autoRaise60) - shown(selectedK);
  const sumOfCases = t.ranked.reduce((a, x) => a + shown(x.needDelta), 0);
  const singles = t.ranked.filter((x) => x.firstBreachMonth !== null).map((x) => caseTitle(x.label));
  // How far each single case moves the start of sustained positive operating cash flow, where both are within month 60.
  const shifts = t.ranked.map((x) => (x.firstSustainedPositiveMonth !== null && f.firstSustainedPositiveMonth !== null ? x.firstSustainedPositiveMonth - f.firstSustainedPositiveMonth : null));
  const maxShift = shifts.every((s) => s !== null) ? Math.max(0, ...(shifts as number[])) : null;
  const compounds = shown(c.needDelta) > sumOfCases;
  const n = t.ranked.length;
  return (
    <Section
      id={tornado.exhibitId}
      number="04"
      title="Capital Sensitivity and Resilience"
      tagline="Understand the risks. Manage the operating levers."
      lead="Capital exposure is influenced by collection terms, activation readiness, transformation effectiveness and the pace of expansion. Spaarke can monitor these drivers at member and enterprise level and adjust resource deployment, contractual terms and growth pacing as execution conditions change."
    >
      <Kpis>
        <Kpi id="largestDelta" label="Largest single impact" value={top === null ? "Not available" : signed(top.needDelta)} note={top === null ? undefined : caseTitle(top.label)} tone={top !== null && top.needDelta > 0 ? "warning" : "plain"} />
        <Kpi id="combinedDelta" label="Combined downside" value={signed(c.needDelta)} note="Incremental funding need, before reserve" tone={c.needDelta > 0 ? "warning" : "plain"} />
        <Kpi
          id="stressedGap"
          label={gap !== null && gap <= 0 ? "Stressed funding headroom" : "Stressed funding gap"}
          value={gap === null ? "Not available" : millions(Math.abs(gap))}
          note={selectedK === null ? undefined : `Against selected ${millions(shown(selectedK))}, after reserve and minimum cash`}
          tone={gap !== null && gap > 0 ? "warning" : "plain"}
        />
      </Kpis>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${panel} px-4 py-4`} data-sensitivity-panel="cases">
          <ChartTitle>Individual sensitivity impacts</ChartTitle>
          <p className="text-fg-mid m-0 mt-1 text-[14px]">Change in the 60-month funding need, before reserve, one assumption at a time</p>
          <Bars
            data="data-sensitivities"
            items={t.ranked.map((x) => {
              const [title, change] = SENSITIVITY_CASE_TEXT[x.label] ?? [x.label, ""];
              return { label: title, note: change, value: x.needDelta, text: signed(x.needDelta), color: x.needDelta > 0 ? AMBER : SUMMARY_COLORS.teal };
            })}
          />
        </div>
        <div className={`${panel} px-4 py-4`} data-sensitivity-panel="downside">
          <ChartTitle>Combined downside</ChartTitle>
          <p className="text-fg-mid m-0 mt-1 text-[14px]">Capital required through month 60{reserve ? `, including the ${reserve}% reserve` : ""}{(result.network.funding.minimumLiquidity ?? 0) > 0 ? " and the minimum cash balance" : ""}; a separate scale</p>
          <Bars
            data="data-downside"
            items={[
              { label: "Base requirement", value: f.autoRaise60, text: millions(shown(f.autoRaise60)), color: STEEL },
              { label: "Selected funding", value: selectedK ?? 0, text: selectedK === null ? "Not available" : millions(shown(selectedK)), color: SUMMARY_COLORS.blue },
              { label: "Stressed requirement", value: c.autoRaise60, text: millions(shown(c.autoRaise60)), color: AMBER, tone: gap !== null && gap > 0 ? "text-[#a1560b]" : "text-fg" },
            ]}
          />
          {gap !== null && (
            <p className={`border-line m-0 mt-4 border-t pt-3 text-[17px] font-semibold ${gap > 0 ? "text-[#a1560b]" : "text-fg"}`} data-downside-gap="">
              {gap > 0 ? `${millions(gap)} funding gap` : `${millions(-gap)} headroom`} against the selected funding
            </p>
          )}
          <p className="text-fg-mid m-0 mt-2 text-[13px]">Provisional pending validation of the combined case.</p>
        </div>
      </div>
      <ChartTable
        caption="Change in the 60-month funding need by case"
        periods={[...t.ranked.map((x) => x.label), c.label]}
        series={[rows("Change in the 60-month funding need", [...t.ranked.map((x) => x.needDelta), c.needDelta])]}
        unit="usd"
      />
      {compounds && (
        <Text data-interaction="">
          The combined increase of {signed(c.needDelta)} is larger than the sum of the individual impacts ({signed(sumOfCases)}) because the shocks compound. Lower margins, later revenue and slower collection together keep a
          growing network in deficit for longer: the lowest cash balance moves from month {f.troughMonth} to month {c.troughMonth}, and sustained positive operating cash flow{" "}
          {c.firstSustainedPositiveMonth === null
            ? `${f.firstSustainedPositiveMonth === null ? "is still not reached" : `moves from month ${f.firstSustainedPositiveMonth} to beyond month 60`}`
            : f.firstSustainedPositiveMonth === null
              ? `starts in month ${c.firstSustainedPositiveMonth}`
              : `moves from month ${f.firstSustainedPositiveMonth} to month ${c.firstSustainedPositiveMonth}`}
          .{maxShift !== null ? ` No single shock moves that month by more than ${maxShift} ${maxShift === 1 ? "month" : "months"}.` : ""}
        </Text>
      )}
      {!compounds && shown(c.needDelta) < sumOfCases && (
        <Text data-interaction="">
          The combined increase of {signed(c.needDelta)} is smaller than the sum of the individual impacts ({signed(sumOfCases)}): in this scenario some shocks offset others when applied together.
        </Text>
      )}
      <Text data-stress-schedule="">
        {c.firstBreachMonth !== null
          ? `Under the combined downside, with the selected funding, cash first goes below zero in month ${c.firstBreachMonth} and reaches ${money(c.troughCash)} at its lowest, in month ${c.troughMonth}.`
          : `Under the combined downside, with the selected funding, cash stays above zero, at ${money(c.troughCash)} at its lowest, in month ${c.troughMonth}${minimum > 0 ? `, ${c.troughCash >= minimum ? "at or above" : "below"} the ${millions(minimum)} minimum cash balance` : ""}.`}{" "}
        {c.firstSustainedPositiveMonth === null ? "Operating cash flow does not reach a sustained positive level through month 60." : `Operating cash flow stays positive from month ${c.firstSustainedPositiveMonth} through month 60.`}
        {singles.length ? ` On its own, cash goes below zero under: ${singles.join("; ")}.` : " No single shock takes cash below zero."}
      </Text>
      <Basis>
        Separate scales. Individual shocks are sensitivities, not probabilities: each moves one assumption and holds the rest. The combined case applies all {n} shocks to the unchanged launch plan and the same funding; the model does
        not slow launches when cash runs short, so it is an unmitigated stress test, not a forecast. Mitigation is shown only once a distinct constrained plan is run. Single and combined impacts are changes in the 60-month need before
        reserve; the base and stressed requirements and the stressed gap include the scenario&rsquo;s reserve, the funding bridge&rsquo;s basis. Every case&rsquo;s full results are on the Data tab (sensitivity results).
      </Basis>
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
