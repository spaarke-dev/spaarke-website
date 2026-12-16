import type { ReactNode } from "react";
import { ANCHOR_SCROLL } from "./anchor";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { millions, num, pct } from "@/components/scenario/format";
import { revenueRecurringV2 as recurring } from "@/lib/reports/exhibits/pitch";
import { networkAnnualRevenue as network } from "@/lib/reports/exhibits/network-annual-revenue";
import { financeContributionBridge as bridge, scaleSeasonedMargin as seasoned } from "@/lib/reports/exhibits/story";
import { scaleTopDown as topDown } from "@/lib/reports/exhibits/scale-top-down";
import { Basis, ChartTitle, Kpi, Kpis, Section } from "./MemberValueReport";
import { SUMMARY_COLORS, textOf, valueOf } from "./SummaryDashboard";
import { ChartTable } from "./SummaryChartTable";
import { ticks, type ChartSeries } from "./SvgChart";

/**
 * The Enterprise Scale report's Analysis (owner brief "04 Enterprise Scale", revision 01, 2026-12-16;
 * Round 2 working review v04, 2026-12-16): five sections, in order the member network, operating
 * leverage, recurring revenue, portfolio maturity and commercial execution, each read from the
 * selected scenario. Read-only: no controls, and no calculation of its own beyond sums, differences,
 * ratios and Year 1 indexes of canonical outputs (the exhibits' metrics and series, and the engine's
 * `metrics.years`, `network.annual`, `network.financials.onboarding` and the signed-firm roster).
 * Revenue against delivery cost moves to Financial Performance and the top-down revenue target to
 * Business Planning; both keep an anchor here so links still land. Detailed schedules stay on Data.
 */

type R = InvestorV5Outputs;
const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];
const panel = "rounded-xl bg-[#eef2f7]";
const GRAY = "#6a7384";
const NAVY = "#1f2f57";
/** The model's last month: a go-live after it falls outside the five years. */
const HORIZON = 60;
/** $M at one decimal as the cards show it, so differences of shown figures add up on the page. */
const shownM = (k: number) => Math.round(k / 100) / 10;
const times = (x: number) => `${x.toFixed(1)}×`;
const rows = (label: string, values: (number | null)[], unit?: ChartSeries["unit"]): ChartSeries => ({ label, values, kind: "line", unit });
const finite = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const plural = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`;

// ------------------------------------------------------------- the chart

type Line = { name: string; values: (number | null)[]; color: string; end?: string; points?: (v: number) => string; dashed?: boolean; width?: number };
type Band = { upper: (number | null)[]; lower: (number | null)[] | null; color: string; opacity: number };
type Bars = { name: string; values: (number | null)[]; color: string; labels?: (v: number) => string };

/**
 * Lines over the five years, with optional shaded bands (between two series or down to the axis), bars
 * and labels at the last point. Geometry only: every value is passed in from a canonical output.
 */
function Plot({ label, lines, bands = [], bars, max, format, yTitle, height = 340, fixed, half = false }: { label: string; lines: Line[]; bands?: Band[]; bars?: Bars; max?: number; format: (t: number) => string; yTitle: string; height?: number; fixed?: number[]; half?: boolean }) {
  const all = [...lines.flatMap((l) => l.values), ...(bars?.values ?? [])].filter(finite);
  const t = fixed ?? ticks(0, Math.max(max ?? 0, ...all, 1e-9));
  const lo = Math.min(0, t[0]);
  const hi = t[t.length - 1] || 1;
  // A paired panel draws narrower, so its text keeps the same size at half the width.
  const W = half ? 400 : 860;
  const top = 24;
  const base = height - 44;
  const left = half ? 58 : 74;
  const right = W - (half ? 62 : 130);
  const n = YEARS.length;
  const slot = (right - left) / n;
  const x = (i: number) => left + slot * (i + 0.5);
  const y = (v: number) => base - ((v - lo) / (hi - lo)) * (base - top);
  const path = (vs: (number | null)[]) => {
    let d = "";
    let pen = false;
    vs.forEach((v, i) => {
      if (!finite(v)) return void (pen = false);
      d += `${pen ? "L" : "M"}${x(i).toFixed(2)},${y(v).toFixed(2)}`;
      pen = true;
    });
    return d;
  };
  const band = (b: Band) => {
    const idx = b.upper.map((v, i) => i).filter((i) => finite(b.upper[i]) && (b.lower === null || finite(b.lower[i])));
    if (idx.length < 2) return null;
    const up = idx.map((i) => `${x(i).toFixed(2)},${y(b.upper[i]!).toFixed(2)}`);
    const down = [...idx].reverse().map((i) => `${x(i).toFixed(2)},${y(b.lower === null ? Math.max(lo, 0) : b.lower[i]!).toFixed(2)}`);
    return [...up, ...down].join(" ");
  };
  // End labels, nudged apart when two would overlap.
  const ends = lines
    .map((l) => {
      const i = l.values.map((v, j) => (finite(v) ? j : -1)).filter((j) => j >= 0).pop();
      return i === undefined || !l.end ? null : { l, i, at: y(l.values[i]!) };
    })
    .filter((e): e is { l: Line; i: number; at: number } => e !== null)
    .sort((a, b) => a.at - b.at);
  for (let k = 1; k < ends.length; k++) if (ends[k].at - ends[k - 1].at < 20) ends[k].at = ends[k - 1].at + 20;
  const bw = Math.min(56, slot * 0.45);
  const near = (i: number, v: number) => lines.some((l) => l.points && finite(l.values[i]) && Math.abs(y(l.values[i]!) - y(v)) < 34);
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="mt-2 block h-auto w-full" role="img" aria-label={label}>
      {t.map((v) => (
        <g key={v}>
          <line x1={left} x2={right} y1={y(v)} y2={y(v)} stroke={v === 0 ? "#8a9099" : "#e3e6eb"} />
          <text x={left - 10} y={y(v) + 5} textAnchor="end" fontSize={13} className="fill-fg-mid">
            {format(v)}
          </text>
        </g>
      ))}
      <text x={16} y={(top + base) / 2} textAnchor="middle" fontSize={13} className="fill-fg-mid" transform={`rotate(-90 16 ${(top + base) / 2})`}>
        {yTitle}
      </text>
      {bands.map((b, k) => {
        const pts = band(b);
        return pts && <polygon key={k} points={pts} fill={b.color} opacity={b.opacity} />;
      })}
      {bars?.values.map((v, i) =>
        finite(v) ? (
          <g key={i}>
            <rect x={x(i) - bw / 2} y={Math.min(y(v), y(0))} width={bw} height={Math.max(1, Math.abs(y(0) - y(v)))} rx={3} fill={bars.color} />
            {bars.labels && (
              // Beside the bar's top when a labeled line point sits just above it, so the two labels never overlap.
              <text {...(near(i, v) ? { x: x(i) + bw / 2 + 6, y: y(v) + 5, textAnchor: "start" } : { x: x(i), y: y(v) - 8, textAnchor: "middle" })} fontSize={14} fontWeight={600} fill={bars.color}>
                {bars.labels(v)}
              </text>
            )}
          </g>
        ) : null,
      )}
      {lines.map((l) => (
        <g key={l.name}>
          <path d={path(l.values)} fill="none" stroke={l.color} strokeWidth={l.width ?? 3} strokeDasharray={l.dashed ? "6 5" : undefined} />
          {l.values.map((v, i) =>
            finite(v) ? (
              <g key={i}>
                <circle cx={x(i)} cy={y(v)} r={4.5} fill={l.color} />
                {l.points && (
                  <text x={x(i)} y={y(v) - 12} textAnchor="middle" fontSize={14} fontWeight={600} fill={l.color}>
                    {l.points(v)}
                  </text>
                )}
              </g>
            ) : null,
          )}
        </g>
      ))}
      {ends.map((e) => (
        <text key={e.l.name} x={x(e.i) + 12} y={e.at + 5} fontSize={15} fontWeight={700} fill={e.l.color}>
          {e.l.end}
        </text>
      ))}
      {YEARS.map((p, i) => (
        <text key={p} x={x(i)} y={base + 28} textAnchor="middle" fontSize={14} fill="currentColor">
          {p}
        </text>
      ))}
    </svg>
  );
}

function Legend({ items }: { items: { name: string; color: string; box?: boolean }[] }) {
  return (
    <p className="text-fg m-0 mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[14px]">
      {items.map((i) => (
        <span key={i.name}>
          <span className={`mr-1.5 inline-block align-middle ${i.box ? "h-3 w-3 rounded-sm" : "h-[3px] w-5"}`} style={{ background: i.color }} />
          {i.name}
        </span>
      ))}
    </p>
  );
}

const Panel = ({ children, ...rest }: { children: ReactNode; [k: `data-${string}`]: string }) => (
  <p className={`${panel} text-fg m-0 px-4 py-3 text-[15px] leading-relaxed`} {...rest}>
    {children}
  </p>
);

/** A horizontal bar split in two, each part labeled with its shown value; the text carries the figures for screen readers. */
function SplitBar({ label, parts }: { label: string; parts: { name: string; value: number; text: string; color: string }[] }) {
  const total = parts.reduce((t, p) => t + Math.max(0, p.value), 0);
  return (
    <figure className="m-0" data-split-bar={label}>
      <ChartTitle>{label}</ChartTitle>
      <div className="mt-2 flex h-9 w-full overflow-hidden rounded-md" aria-hidden="true">
        {total > 0 && parts.map((p) => (p.value > 0 ? <div key={p.name} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} /> : null))}
      </div>
      <p className="text-fg m-0 mt-2 flex flex-wrap justify-between gap-x-5 gap-y-1 text-[15px]">
        {parts.map((p) => (
          <span key={p.name}>
            <span className="mr-1.5 inline-block h-3 w-3 rounded-sm align-middle" style={{ background: p.color }} />
            <span className="font-semibold tabular-nums">{p.text}</span> {p.name}
          </span>
        ))}
      </p>
    </figure>
  );
}

// ------------------------------------------------------------------ 01

function Network({ result }: { result: R }) {
  const a = result.network.annual;
  const live = a.map((y) => y.live);
  const live1 = live[0];
  const live5 = live[4];
  const growth = live1 > 0 ? live5 / live1 : null;
  return (
    <Section
      id="network.annual-revenue"
      number="01"
      title="Building the Member Network"
      tagline="A repeatable operating model. A scalable enterprise."
      lead="Spaarke establishes dedicated Firm-MSOs on a common technology foundation, supported by shared intellectual property, legal engineering and operating expertise. The network grows by replicating this operating model rather than building separate infrastructure for every member."
    >
      <Kpis>
        <Kpi id="firms5" label="Operating Firm-MSOs" value={textOf(network, "firms5", result)} note="Year 5, at year end" />
        <Kpi id="revenue5" label="Recognized revenue" value={textOf(network, "revenue5", result)} note="Year 5, earned in the year" />
        <Kpi id="networkGrowth" label="Network growth" value={growth === null ? "N/A" : times(growth)} note={growth === null ? "No operating Firm-MSO in Year 1" : `Year 1 to Year 5, from ${plural(live1, "member", "members")} in Year 1`} />
      </Kpis>
      <div>
        <ChartTitle>Operating Firm-MSOs at year end</ChartTitle>
        <Plot
          label={`Operating Firm-MSOs at year end grow from ${num(live1)} in Year 1 to ${num(live5)} in Year 5.`}
          lines={[{ name: "live", values: live, color: SUMMARY_COLORS.teal, end: `${num(live5)} operating`, points: (v) => num(v), width: 3.5 }]}
          bands={[{ upper: live, lower: null, color: SUMMARY_COLORS.teal, opacity: 0.12 }]}
          format={(v) => num(v)}
          yTitle="Operating Firm-MSOs"
        />
        <ChartTable caption="Operating Firm-MSOs at year end" periods={YEARS} series={[rows("Operating Firm-MSOs at year end", live, "count")]} unit="count" />
      </div>
      <Basis>
        Operating counts Firm-MSOs live at year end, after exits. Year 5 revenue is recognized revenue earned in the year, not an annualized run rate.{" "}
        {growth === null ? "Network growth is not defined without an operating Firm-MSO in Year 1." : `Network growth is Year 5 operating Firm-MSOs over Year 1's, a small starting base of ${plural(live1, "member", "members")}, so the multiple describes the build-out rather than a rate to extend.`}{" "}
        Signed agreements and their activation are reconciled in Commercial Execution (05); annual signings, go-lives, exits and the firm-size mix are on the Data tab.
      </Basis>
    </Section>
  );
}

// ------------------------------------------------------------------ 02

function Leverage({ result }: { result: R }) {
  const a = result.network.annual;
  const r1 = a[0].revenue;
  const c1 = a[0].central;
  const indexed = r1 > 0 && c1 > 0;
  const revenueIndex = a.map((y) => (indexed ? y.revenue / r1 : null));
  const centralIndex = a.map((y) => (indexed ? y.central / c1 : null));
  const central5 = valueOf(bridge, "central5", result);
  const share5 = valueOf(bridge, "centralShare5", result);
  const cGrowth = centralIndex[4];
  const rGrowth = revenueIndex[4];
  const s = result.scale;
  const gap = result.metrics.years[4].centralGap;
  return (
    <Section
      id="scale.operating-leverage"
      number="02"
      title="Enterprise Operating Leverage"
      tagline="Build once. Deploy across the network."
      lead="Each additional Firm-MSO draws on shared technology, intellectual property and central operating capabilities. As the network expands, central expenditure can grow substantially more slowly than revenue, complementing the delivery efficiencies realized within individual Firm-MSOs."
    >
      <Kpis>
        <Kpi id="revenueGrowth" label="Revenue growth" value={finite(rGrowth) ? times(rGrowth) : "Not defined"} note={finite(rGrowth) ? "Year 1 to Year 5, modeled" : "Needs Year 1 revenue and central cost"} />
        <Kpi id="centralGrowth" label="Central cost growth" value={finite(cGrowth) ? times(cGrowth) : "Not defined"} note={finite(cGrowth) ? "Year 1 to Year 5, modeled" : "Needs Year 1 revenue and central cost"} />
        <Kpi id="centralShare5" label="Central cost / revenue" value={share5 === null ? "Not defined" : pct(share5)} note="Year 5, share of recognized revenue" />
      </Kpis>
      {central5 !== null && a[4].revenue > 0 && (
        <p className="text-fg m-0 text-[16px] font-semibold" data-central-supports="">
          {millions(central5)} of central expenditure supports {millions(a[4].revenue)} of recognized revenue in Year 5.
        </p>
      )}
      <div>
        <ChartTitle>Growth multiples since Year 1: recognized revenue and central cost (Year 1 = 1{"×"})</ChartTitle>
        {indexed ? (
          <>
            <Legend
              items={[
                { name: "Recognized revenue", color: SUMMARY_COLORS.blue },
                { name: "Central cost", color: SUMMARY_COLORS.amber },
              ]}
            />
            <Plot
              label={`Since Year 1, recognized revenue grows ${times(rGrowth!)} and central cost ${times(cGrowth!)} by Year 5.`}
              lines={[
                { name: "revenue", values: revenueIndex, color: SUMMARY_COLORS.blue, end: `${times(rGrowth!)} revenue` },
                { name: "central", values: centralIndex, color: SUMMARY_COLORS.amber, end: `${times(cGrowth!)} central cost`, width: 3.5 },
              ]}
              format={(v) => `${num(v)}×`}
              yTitle="Multiple of Year 1"
            />
            <ChartTable
              caption="Recognized revenue and central cost, and each as a multiple of Year 1"
              periods={YEARS}
              series={[
                rows("Recognized revenue", a.map((y) => y.revenue), "usd"),
                rows("Central cost", a.map((y) => y.central), "usd"),
                rows("Revenue, multiple of Year 1 (derived)", revenueIndex, "multiple"),
                rows("Central cost, multiple of Year 1 (derived)", centralIndex, "multiple"),
              ]}
              unit="usd"
            />
          </>
        ) : (
          <p className="text-fg-mid m-0 mt-2 text-[15px]">Growth since Year 1 is not defined: it needs Year 1 recognized revenue and central cost above zero.</p>
        )}
      </div>
      <div>
        <ChartTitle>Central cost as a share of recognized revenue, by year</ChartTitle>
        <dl className="m-0 mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5" data-central-share="">
          {a.map((y, i) => (
            <div key={i} className={`${panel} px-3 py-2`}>
              <dt className="text-fg-mid text-[14px]">{YEARS[i]}</dt>
              <dd className="text-fg m-0 text-[20px] font-semibold tabular-nums">{y.revenue > 0 ? pct((y.central / y.revenue) * 100) : "N/A"}</dd>
            </div>
          ))}
        </dl>
      </div>
      <Basis>
        {indexed && `Year 1 recognized revenue is ${millions(r1)}, a small base while the first Firm-MSOs activate, so the revenue multiple is large and describes the build-out rather than a rate to extend. `}
        Central cost is the parent&rsquo;s shared cost in the network model, set against the network&rsquo;s recognized revenue in the same year. It excludes Firm-MSO delivery cost and launch cost: central leverage is not the delivery cost efficiency within each Firm-MSO (Firm-MSO Profitability) and not consolidated EBITDA (Financial Performance).{" "}
        {gap === null ? "Central capacity steps are not entered, so staffing capacity is not validated." : gap > 0 ? `${plural(gap, "live firm is", "live firms are")} above central capacity at Year 5 end.` : "Live firms stay within central capacity at Year 5 end."}{" "}
        The steady-state view, a fixed network of {num(s.members)} Firm-MSOs with central cost per Firm-MSO and break-even size, is a different basis from these five-year results and stays on the Data tab with central cost by year.
      </Basis>
    </Section>
  );
}

// ------------------------------------------------------------------ 03

function Recurring({ result }: { result: R }) {
  const ys = result.metrics.years;
  const y5 = ys[4];
  const cagr = valueOf(recurring, "crrCagr", result);
  const crr = ys.map((y) => y.crr);
  const arr = ys.map((y) => y.arr);
  // Shown figures, so the parts add up on the page: the gap is CRR less ARR as shown, split by the engine's two causes.
  const gap = Math.max(0, Math.round((shownM(y5.crr) - shownM(y5.arr)) * 10) / 10);
  const notLive = Math.min(gap, shownM(y5.signedNotLive));
  const activating = Math.round((gap - notLive) * 10) / 10;
  const exited = ys.reduce((s, y) => s + y.exited + y.notRenewed, 0);
  return (
    <Section
      id="revenue.recurring"
      number="03"
      title="Recurring Revenue and Durability"
      tagline="Long-term operating relationships create recurring revenue."
      lead="Each Firm-MSO represents an integrated operating relationship with substantial annual contract value and an intended agreement duration of 10 to 15 years or longer. Contracted recurring revenue provides forward visibility; activated ARR reflects scope already in operation."
    >
      <Kpis>
        <Kpi id="crr5" label="Year 5 CRR" value={textOf(recurring, "crr5", result)} note="Annualized signed scope" />
        <Kpi id="arr5" label="Year 5 ARR" value={textOf(recurring, "arr5", result)} note="Annualized active scope" />
        <Kpi id="crrCagr" label="CRR CAGR" value={cagr === null ? "Not defined" : `${Math.round(cagr)}%`} note={cagr === null ? "No Year 1 CRR to grow from" : "Year 1 to Year 5, four annual intervals"} tone={cagr !== null && cagr < 0 ? "negative" : "plain"} />
      </Kpis>
      {y5.crr > 0 && (
        <SplitBar
          label="Year 5 contracted recurring revenue composition"
          parts={[
            { name: "activated", value: shownM(y5.arr), text: millions(y5.arr), color: SUMMARY_COLORS.teal },
            { name: "awaiting activation", value: gap, text: `$${gap.toFixed(1)}M`, color: SUMMARY_COLORS.blueLight },
          ]}
        />
      )}
      <div>
        <ChartTitle>Recurring revenue growth ($M, annualized at year end)</ChartTitle>
        <Legend
          items={[
            { name: "Activated (ARR)", color: SUMMARY_COLORS.teal },
            { name: "Contracted (CRR)", color: SUMMARY_COLORS.blue },
          ]}
        />
        <Plot
          label={`Activated recurring revenue reaches ${millions(y5.arr)} and contracted recurring revenue ${millions(y5.crr)} at Year 5 end.`}
          lines={[
            { name: "crr", values: crr, color: SUMMARY_COLORS.blue, end: `${millions(y5.crr)} CRR`, dashed: true, width: 2 },
            { name: "arr", values: arr, color: SUMMARY_COLORS.teal, end: `${millions(y5.arr)} ARR`, width: 4 },
          ]}
          format={(v) => `$${num(v / 1000)}M`}
          yTitle="$M annualized"
        />
        <ChartTable caption="Contracted and activated recurring revenue at year end" periods={recurring.periods} series={recurring.series.map((x) => rows(x.label, x.values(result)))} unit="usd" />
      </div>
      <Panel data-activation-gap="">
        {gap > 0 ? (
          <>
            Year 5 gap of <span className="font-semibold">${gap.toFixed(1)}M</span>:{" "}
            {notLive > 0 && activating > 0
              ? `$${notLive.toFixed(1)}M from signed firms not yet live; $${activating.toFixed(1)}M from scope still activating within live firms.`
              : notLive > 0
                ? "all of it from signed firms not yet live."
                : "all of it from scope still activating within live firms."}
          </>
        ) : y5.crr > 0 ? (
          "At Year 5 end, all contracted recurring revenue is activated."
        ) : (
          "No recurring revenue is contracted within the five years."
        )}{" "}
        {exited > 0 ? `${plural(exited, "firm leaves", "firms leave")} the network within the five years, by exit or at a term end; ${exited === 1 ? "its" : "their"} scope is out of CRR.` : "No exits or term expirations occur within the five years in this scenario."} Mid-term amendments and step-downs are not modeled. Contract duration is intended, not guaranteed.
      </Panel>
      <Basis>
        CRR and ARR are annualized point-in-time measures at year end, not recognized revenue or guaranteed contract value. Agreements are intended as long-duration commitments, subject to the actual agreement terms. The CAGR runs over four annual intervals, from Year 1 to Year 5 CRR, and is not defined without Year 1 CRR. The annual CRR and ARR schedule, with the activation gap split, is on the Data tab of Financial Performance.
      </Basis>
    </Section>
  );
}

// ------------------------------------------------------------------ 04

function Maturity({ result }: { result: R }) {
  const first = seasoned.series.find((x) => x.seriesId === "firstYearShare")!.values(result);
  const blended = seasoned.series.find((x) => x.seriesId === "blended")!.values(result);
  const mature = seasoned.series.find((x) => x.seriesId === "seasoned")!.values(result);
  const later = first.map((v) => (finite(v) ? 100 - v : null));
  const hundred = first.map((v) => (finite(v) ? 100 : null));
  const s5 = valueOf(seasoned, "seasoned5", result);
  const b5 = valueOf(seasoned, "blended5", result);
  const f5 = valueOf(seasoned, "firstYearShare5", result);
  const fixed = [0, 20, 40, 60, 80, 100];
  const marginMax = Math.max(10, ...[...blended, ...mature].filter(finite));
  const marginMin = Math.min(0, ...[...blended, ...mature].filter(finite));
  // The difference of the shown (one-decimal) margins, so it matches the cards.
  const one = (x: number) => Math.round(x * 10) / 10;
  const spread = s5 !== null && b5 !== null ? one(one(s5) - one(b5)) : null;
  const later5 = f5 === null ? null : one(100 - one(f5));
  return (
    <Section
      id="scale.seasoned-margin"
      number="04"
      title="Portfolio Maturity and Profitability"
      tagline="The network becomes more profitable as its members mature."
      lead="Newly activated Firm-MSOs are still transforming. Blended network profitability therefore reflects both the economics of mature members and the share of revenue from newer members."
    >
      <Kpis>
        <Kpi id="blended5" label="Blended margin" value={textOf(seasoned, "blended5", result)} note="Year 5, network delivery margin" tone={b5 !== null && b5 < 0 ? "negative" : "plain"} />
        <Kpi id="seasoned5" label="Seasoned margin" value={textOf(seasoned, "seasoned5", result)} note="Year 5, contract year 3+" />
        <Kpi id="firstYearShare5" label="First-year revenue" value={textOf(seasoned, "firstYearShare5", result)} note="Share of Year 5 revenue" />
      </Kpis>
      {f5 !== null && later5 !== null && (
        <SplitBar
          label="Year 5 revenue mix"
          parts={[
            { name: "first contract year", value: f5, text: pct(f5), color: GRAY },
            { name: "later contract years", value: later5, text: pct(later5), color: SUMMARY_COLORS.teal },
          ]}
        />
      )}
      {spread !== null && (
        <p className="text-fg m-0 text-[16px] font-semibold" data-margin-spread="">
          {spread > 0
            ? `Seasoned margin exceeds blended margin by ${num(spread)} percentage points in Year 5.`
            : spread < 0
              ? `Seasoned margin is below blended margin by ${num(-spread)} percentage points in Year 5.`
              : "Seasoned and blended margins are equal in Year 5."}
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <figure className="m-0 min-w-0" data-chart="Revenue by member maturity">
          <ChartTitle>Revenue by contract year (% of recognized revenue)</ChartTitle>
          <Legend
            items={[
              { name: "First contract year", color: GRAY, box: true },
              { name: "Later contract years", color: SUMMARY_COLORS.teal, box: true },
            ]}
          />
          <Plot
            label={f5 === null ? "Revenue mix by contract year." : `In Year 5, ${pct(f5)} of recognized revenue comes from Firm-MSOs in their first contract year.`}
            lines={[{ name: "first", values: first, color: "#3f4756", end: f5 === null ? undefined : pct(f5), points: (v) => `${Math.round(v)}%` }]}
            bands={[
              { upper: hundred, lower: first, color: SUMMARY_COLORS.teal, opacity: 0.75 },
              { upper: first, lower: null, color: GRAY, opacity: 0.55 },
            ]}
            fixed={fixed}
            half
            format={(v) => `${v}%`}
            yTitle="% of revenue"
          />
          <ChartTable caption="Share of recognized revenue by contract year" periods={YEARS} series={[rows("First contract year", first, "percent"), rows("Later contract years", later, "percent")]} unit="percent" />
        </figure>
        <figure className="m-0 min-w-0" data-chart="Delivery margin progression">
          <ChartTitle>Delivery margin: network blended and contract year 3+ (%)</ChartTitle>
          <Legend
            items={[
              { name: "Network blended", color: SUMMARY_COLORS.blue },
              { name: "Contract year 3+", color: SUMMARY_COLORS.teal },
            ]}
          />
          <Plot
            label={`Year 5 delivery margin: network blended ${textOf(seasoned, "blended5", result)}, contract year 3 or later ${textOf(seasoned, "seasoned5", result)}.`}
            lines={[
              { name: "blended", values: blended, color: SUMMARY_COLORS.blue, end: b5 === null ? undefined : pct(b5) },
              { name: "seasoned", values: mature, color: SUMMARY_COLORS.teal, end: s5 === null ? undefined : pct(s5) },
            ]}
            fixed={ticks(marginMin, marginMax)}
            half
            format={(v) => `${num(v)}%`}
            yTitle="Delivery margin %"
          />
          <ChartTable caption="Delivery margin, network blended and contract year 3 or later" periods={YEARS} series={[rows("Network blended", blended, "percent"), rows("Contract year 3 or later", mature, "percent")]} unit="percent" />
        </figure>
      </div>
      <Basis>
        Margins are revenue-weighted: delivery profit over revenue for the group, never an average of percentages, before central cost and launch cost. Contract years count from go-live. Later contract years include contract year 2, so later-year revenue is not all seasoned; the seasoned group is contract year 3 or later, mixes Firm-MSOs in years 3 to 5 and is not a fully mature contract-year-5 Firm-MSO. Maturity lifts the blended margin only as fast as new members&rsquo; first-year revenue allows: a faster acquisition pace adds first-year revenue and can hold the blended margin down, and neither margin is consolidated EBITDA. A year with no firm in a group shows N/A and draws no point. The full contract-year schedule is on the Data tab of Financial Performance.
      </Basis>
    </Section>
  );
}

// ------------------------------------------------------------------ 05

/** Why signed firms are not yet operating at Year 5 end, from the go-live schedule the network ran. */
function activationGap(result: R, waiting: number): string {
  if (waiting <= 0) return "Every signed firm is operating at Year 5 end.";
  const tiers = result.launchPlan?.driver === "tiers";
  const onb = result.network.financials.onboarding;
  const late = tiers ? result.signedFirms.filter((f) => f.goLiveMonth > HORIZON) : [];
  const bySchedule = late.length <= waiting ? late.length : 0;
  const byLimit = onb.limit > 0 && onb.beyondHorizon <= waiting - bySchedule ? onb.beyondHorizon : 0;
  const rest = waiting - bySchedule - byLimit;
  const parts: string[] = [];
  if (bySchedule > 0) {
    const signs = late.map((f) => f.signMonth);
    const lead = late.map((f) => f.goLiveMonth - f.signMonth);
    const from = Math.min(...signs);
    const to = Math.max(...signs);
    const lo = Math.min(...lead);
    const hi = Math.max(...lead);
    parts.push(
      `${plural(bySchedule, "was", "were")} signed ${from === to ? `in month ${from}` : `between month ${from} and month ${to}`} and ${bySchedule === 1 ? "goes" : "go"} live after month 60 on ${bySchedule === 1 ? "its" : "their"} size's onboarding schedule, ${lo === hi ? `${num(lo)} months` : `${num(lo)} to ${num(hi)} months`} from signing to go-live`,
    );
  }
  if (byLimit > 0) parts.push(`${num(byLimit)} ${byLimit === 1 ? "is" : "are"} held past month 60 by the onboarding limit of ${plural(onb.limit, "go-live", "go-lives")} a year`);
  if (rest > 0) parts.push(`${num(rest)} ${rest === 1 ? "is" : "are"} still in ${rest === 1 ? "its" : "their"} onboarding period`);
  const head = `${plural(waiting, "signed firm is", "signed firms are")} not yet operating at Year 5 end`;
  if (parts.length === 1 && rest === 0) return `${head}: ${waiting === 1 ? "it" : "all"} ${parts[0].replace(/^\S+ /, "")}.`;
  return `${head}: ${parts.join("; ")}.`;
}

function Execution({ result }: { result: R }) {
  const f = result.acquisition.launchFeasibility;
  const ys = result.metrics.years;
  const y5 = ys[4];
  const tiers = result.launchPlan?.driver === "tiers";
  const planned = f.years.map((y) => y.planned);
  const needed = f.years.map((y) => y.qualifiedNeeded);
  const need5 = needed[4];
  const waiting = y5.signedFirms - y5.liveFirms;
  const available = ys[0].qualifiedAvailable;
  const short = ys.map((y, i) => ({ year: i + 1, gap: y.funnelShortfall })).filter((y) => y.gap > 0);
  const conversion = ys[0].conversion;
  const onb = result.network.financials.onboarding;
  const ftes = ys.some((y) => y.onboardingCapacity !== null);
  const ftesShort = ys.filter((y) => finite(y.onboardingGap) && y.onboardingGap! > 0).map((y) => y.year);
  const what = tiers ? "signings" : "launches";
  const one = (v: number) => (Math.round(v * 10) / 10).toFixed(1);
  const opportunities = finite(need5);
  // Engine 05.21: sales capacity and the secured pipeline (owner, 2026-12-16, Q11).
  const salesEntered = ys.some((y) => y.salesCapacity !== null);
  const capShort = ys.filter((y) => finite(y.salesCapacityGap) && y.salesCapacityGap! > 1e-9);
  const securedEntered = ys.some((y) => y.securedCovered !== null);
  const coveredTotal = ys.reduce((t, y) => t + (y.securedCovered ?? 0), 0);
  const neededTotal = ys.reduce((t, y) => t + (y.opportunitiesNeeded ?? 0), 0);
  const firstToFind = ys.find((y) => (y.stillToFind ?? 0) > 1e-9)?.year ?? null;
  const salesText = !salesEntered
    ? ""
    : !opportunities
      ? "Sales capacity is entered, but without the funnel's rates the required opportunities are not defined, so it is not tested."
      : capShort.length
        ? `Sales capacity falls short of the required opportunities in Year ${capShort.map((y) => y.year).join(", Year ")}, by ${one(capShort[capShort.length - 1].salesCapacityGap!)} in Year ${capShort[capShort.length - 1].year}.`
        : "Sales capacity covers the required opportunities in every year.";
  const securedText = !securedEntered
    ? ""
    : firstToFind === null
      ? `The secured pipeline covers all ${one(neededTotal)} opportunities the five years require.`
      : `The secured pipeline covers ${one(coveredTotal)} of the ${one(neededTotal)} opportunities the five years require; the rest are still to find, from Year ${firstToFind}.`;
  return (
    <Section
      id="scale.launch-feasibility"
      number="05"
      title="Commercial Execution"
      tagline="Turning market opportunity into operating scale."
      lead={
        securedEntered
          ? "Projected member additions translate into the qualified opportunities, signed agreements and activation capacity they require. The opportunities shown are the pipeline the plan requires; the secured pipeline shows how much of it is already in hand."
          : "Projected member additions translate into the qualified opportunities, signed agreements and activation capacity they require. The opportunities shown are the pipeline the plan requires, not a pipeline already secured."
      }
    >
      <Kpis>
        <Kpi id="planned5" label={tiers ? "Year 5 planned signings" : "Year 5 planned launches"} value={num(planned[4])} note="Annual target" />
        <Kpi id="qualifiedNeeded5" label="Year 5 qualified opportunities" value={opportunities ? num(Math.round(need5)) : "Funnel not set"} note={opportunities ? "Required, not actual" : "Design and signing rates not entered"} />
        <Kpi id="signedNotOperating5" label="Signed not operating" value={num(waiting)} note="At Year 5 end" />
      </Kpis>
      <div className="grid gap-6 lg:grid-cols-2">
        <figure className="m-0 min-w-0" data-chart="Planned additions">
          <ChartTitle>{tiers ? "Planned signings" : "Planned launches"}, by year</ChartTitle>
          <Plot
            label={`Planned ${what} by year, reaching ${num(planned[4])} in Year 5.`}
            lines={[]}
            bars={{ name: "planned", values: planned, color: SUMMARY_COLORS.blue, labels: (v) => num(v) }}
            half
            format={(v) => num(v)}
            yTitle={tiers ? "Firms signed" : "Firm-MSOs launched"}
          />
          <ChartTable caption={`Planned ${what}, by year`} periods={YEARS} series={[rows(tiers ? "Planned signings" : "Planned launches", planned, "count")]} unit="count" />
        </figure>
        <figure className="m-0 min-w-0" data-chart="Required opportunities">
          <ChartTitle>Qualified opportunities required, by year</ChartTitle>
          {opportunities ? (
            <>
              {(available > 0 || salesEntered) && (
                <Legend
                  items={[
                    { name: "Required", color: SUMMARY_COLORS.amber, box: true },
                    ...(available > 0 ? [{ name: "Assumed available (input)", color: GRAY }] : []),
                    ...(salesEntered ? [{ name: "Sales capacity (input)", color: NAVY }] : []),
                  ]}
                />
              )}
              <Plot
                label={`Year 5: ${num(planned[4])} planned ${what} require ${one(need5)} qualified opportunities.`}
                lines={[
                  ...(available > 0 ? [{ name: "available", values: ys.map((y) => y.qualifiedAvailable), color: GRAY, dashed: true, width: 2 }] : []),
                  ...(salesEntered ? [{ name: "sales capacity", values: ys.map((y) => y.salesCapacity ?? 0), color: NAVY, width: 2 }] : []),
                ]}
                bars={{ name: "needed", values: needed, color: SUMMARY_COLORS.amber, labels: one }}
                half
                format={(v) => num(v)}
                yTitle="Qualified opportunities"
              />
              <ChartTable
                caption="Qualified opportunities required, by year"
                periods={YEARS}
                series={[
                  rows("Qualified opportunities required", needed, "count"),
                  ...(available > 0 ? [rows("Qualified opportunities assumed available (input)", ys.map((y) => y.qualifiedAvailable), "count")] : []),
                  ...(salesEntered ? [rows("Sales capacity (input)", ys.map((y) => y.salesCapacity ?? 0), "count")] : []),
                ]}
                unit="count"
              />
            </>
          ) : (
            <p className="text-fg-mid m-0 mt-2 text-[15px]">Not defined: the funnel&rsquo;s design and signing rates are not entered.</p>
          )}
        </figure>
      </div>
      <Panel data-activation-schedule="">{activationGap(result, waiting)}</Panel>
      <Panel data-execution-gap="">
        {!(available > 0) ? (
          "No available qualified pipeline is entered, so the required opportunities are not tested against a pipeline."
        ) : short.length > 0 ? (
          <>
            <span className="font-semibold">Execution gap:</span> at the scenario&rsquo;s {num(available)} qualified opportunities a year{conversion === null ? "" : ` and ${pct(conversion)} conversion`}, the funnel is expected to sign {one(ys[0].expectedSignings)} firms a year. Planned {what} exceed that from Year {short[0].year}, by {one(short[short.length - 1].gap)} in Year {short[short.length - 1].year}.
          </>
        ) : (
          "The funnel inputs in the scenario are expected to sign the planned firms in every year."
        )}{" "}
        {onb.limit > 0
          ? `Activation is capped at ${plural(onb.limit, "go-live", "go-lives")} a year${onb.binding ? `, which holds ${plural(onb.carriedByYear[4], "member", "members")} back at Year 5 end` : ", which does not bind in this scenario"}; signings are not capped by it.`
          : ""}{" "}
        {ftes ? (ftesShort.length ? `Onboarding demand exceeds the FTEs available in Year ${ftesShort.join(", Year ")}.` : "Onboarding demand stays within the FTEs available.") : ""}{" "}
        {salesText} {securedText}{" "}
        {salesEntered
          ? ""
          : onb.limit > 0 || ftes
            ? "No sales capacity is entered, so the capacity to work the required opportunities is not established."
            : "No onboarding limit, onboarding capacity or sales capacity is entered, so the feasibility of this plan is not yet established."}
      </Panel>
      <Basis>
        Required opportunities are modeled expectations at the funnel&rsquo;s conversion rates (fractional values), not an actual pipeline or achieved signings;{" "}
        {securedEntered ? "the secured pipeline is the scenario's count of opportunities in hand, used against them in year order." : "no pipeline evidence is in the model."} {tiers ? "A signing is not a launch: each signed firm goes live after its size's onboarding time." : "Launches are counted after the launch delay."} Signed and operating counts by year, the conversion stages, business cases, acquisition cost per member and capacity gaps are on the Data tab.
      </Basis>
    </Section>
  );
}


// ------------------------------------------------------- moved elsewhere

function Moved({ result }: { result: R }) {
  const set = result.topDown.set;
  return (
    <section className="border-line rounded-2xl border bg-white p-5 md:p-6" aria-labelledby="es-moved" data-moved="">
      <h3 id="es-moved" className="text-fg m-0 text-[18px] font-semibold">
        Analysis held in other reports
      </h3>
      <ul className="text-fg m-0 mt-2 grid list-disc gap-1 pl-5 text-[15px] leading-relaxed">
        <li id={`exhibit-${topDown.exhibitId}`} className={`${ANCHOR_SCROLL}`} data-exhibit={topDown.exhibitId}>
          The top-down check against a Year 5 revenue target belongs to Business Planning. {set ? topDown.conclusion(result) : "No revenue target is set in this scenario."}
        </li>
      </ul>
    </section>
  );
}

/** The five sections in order, then where the relocated analysis sits, with the identity line when the host does not show it elsewhere. */
export function EnterpriseScaleAnalysis({ result, identity }: { result: R; identity?: string[] }) {
  return (
    <div className="grid gap-5 [&_svg[role=img]]:max-h-[400px]" data-enterprise-scale="">
      <Network result={result} />
      <Leverage result={result} />
      <Recurring result={result} />
      <Maturity result={result} />
      <Execution result={result} />
      <Moved result={result} />
      {identity && <p className="text-fg-mid m-0 text-[12px]">{identity.join(" · ")}</p>}
    </div>
  );
}
