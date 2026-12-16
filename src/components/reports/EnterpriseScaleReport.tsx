import type { ReactNode } from "react";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { millions, num, pct } from "@/components/scenario/format";
import { revenueRecurringV2 as recurring, scaleRevenueDeliveryV2 as revenueDelivery } from "@/lib/reports/exhibits/pitch";
import { networkAnnualRevenue as network } from "@/lib/reports/exhibits/network-annual-revenue";
import { financeContributionBridge as bridge, scaleSeasonedMargin as seasoned } from "@/lib/reports/exhibits/story";
import { scaleLaunchFeasibility as feasibility } from "@/lib/reports/exhibits/scale-launch-feasibility";
import { scaleTopDown as topDown } from "@/lib/reports/exhibits/scale-top-down";
import { Basis, ChartTitle, Kpi, Kpis, Section } from "./MemberValueReport";
import { SUMMARY_COLORS, textOf, valueOf } from "./SummaryDashboard";
import { ChartTable } from "./SummaryChartTable";
import { ticks, type ChartSeries } from "./SvgChart";

/**
 * The Enterprise Scale report's Analysis (owner brief "04 Enterprise Scale", revision 01, 2026-12-16):
 * five sections, each with one principal visual, read from the selected scenario. Read-only: no
 * controls, and no calculation of its own beyond sums, differences and Year 1 indexes of canonical
 * outputs (the exhibits' metrics and series, and the engine's `metrics.years` and `network.annual`).
 * Revenue against delivery cost moves to Financial Performance and the top-down revenue target to
 * Business Planning; both keep an anchor here so links still land. Detailed schedules stay on Data.
 */

type R = InvestorV5Outputs;
const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];
const panel = "rounded-xl bg-[#eef2f7]";
const GRAY = "#6a7384";
/** $M at one decimal as the cards show it, so differences of shown figures add up on the page. */
const shownM = (k: number) => Math.round(k / 100) / 10;
const times = (x: number) => `${x.toFixed(1)}×`;
const rows = (label: string, values: (number | null)[], unit?: ChartSeries["unit"]): ChartSeries => ({ label, values, kind: "line", unit });
const finite = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const plural = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`;

// ------------------------------------------------------------- the chart

type Line = { name: string; values: (number | null)[]; color: string; end?: string; points?: (v: number) => string; dashed?: boolean };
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
          <path d={path(l.values)} fill="none" stroke={l.color} strokeWidth={3} strokeDasharray={l.dashed ? "6 5" : undefined} />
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

// ------------------------------------------------------------------ 01

function Recurring({ result }: { result: R }) {
  const ys = result.metrics.years;
  const y5 = ys[4];
  const cagr = valueOf(recurring, "crrCagr", result);
  const crr = ys.map((y) => y.crr);
  const arr = ys.map((y) => y.arr);
  const gap = shownM(y5.crr) - shownM(y5.arr);
  const exited = ys.reduce((s, y) => s + y.exited + y.notRenewed, 0);
  return (
    <Section
      id="revenue.recurring"
      number="01"
      title="Recurring Revenue and Durability"
      tagline="Building a durable recurring revenue base."
      lead="Each Firm-MSO represents an integrated, long-duration recurring operating commitment. Signed agreements establish forward revenue visibility; activation converts those commitments into an operating run rate."
    >
      <Kpis>
        <Kpi id="crr5" label="CRR at Year 5" value={textOf(recurring, "crr5", result)} note="Annualized signed scope" />
        <Kpi id="arr5" label="ARR at Year 5" value={textOf(recurring, "arr5", result)} note="Activated recurring scope" />
        <Kpi id="crrCagr" label="CRR growth" value={cagr === null ? "Not defined" : `${Math.round(cagr)}%`} note={cagr === null ? "No Year 1 CRR to grow from" : "Compound annual growth, Year 1 to Year 5"} tone={cagr !== null && cagr < 0 ? "negative" : "plain"} />
      </Kpis>
      <div>
        <ChartTitle>Contracted and activated recurring revenue ($M, annualized at year end)</ChartTitle>
        <Legend
          items={[
            { name: "Contracted (CRR)", color: SUMMARY_COLORS.blue },
            { name: "Activated (ARR)", color: SUMMARY_COLORS.teal },
            { name: "Activation gap", color: SUMMARY_COLORS.blueLight, box: true },
          ]}
        />
        <Plot
          label={`Contracted recurring revenue reaches ${millions(y5.crr)} and activated recurring revenue ${millions(y5.arr)} at Year 5 end.`}
          lines={[
            { name: "crr", values: crr, color: SUMMARY_COLORS.blue, end: millions(y5.crr) },
            { name: "arr", values: arr, color: SUMMARY_COLORS.teal, end: millions(y5.arr) },
          ]}
          bands={[{ upper: crr, lower: arr, color: SUMMARY_COLORS.blueLight, opacity: 0.45 }]}
          format={(v) => `$${num(v / 1000)}M`}
          yTitle="$M annualized"
        />
        <ChartTable caption="Contracted and activated recurring revenue at year end" periods={recurring.periods} series={recurring.series.map((s) => rows(s.label, s.values(result)))} unit="usd" />
      </div>
      <Panel data-activation-gap="">
        {gap > 0 ? (
          <>
            At Year 5 end, <span className="font-semibold">${gap.toFixed(1)}M</span> of contracted recurring revenue is signed but not yet activated: {millions(y5.signedNotLive)} from signed firms not yet live, the rest from live firms whose scope is still activating.
          </>
        ) : (
          "At Year 5 end, all contracted recurring revenue is activated."
        )}{" "}
        {exited > 0 ? `${plural(exited, "firm leaves", "firms leave")} the network within the five years; ${exited === 1 ? "its" : "their"} scope is out of CRR.` : "No firm exits or ends its term within the five years."} Step-downs and mid-term amendments are not modeled.
      </Panel>
      <Basis>
        CRR and ARR are annualized point-in-time measures at year end, not recognized revenue or guaranteed contract value. Agreements are intended as long-duration commitments, 10 to 15 years or more, subject to the actual agreement terms. The growth rate runs over four years, from Year 1 to Year 5 CRR, and is not defined without Year 1 CRR. The annual CRR and ARR schedule, with the activation gap split, is on the Data tab of Financial Performance.
      </Basis>
    </Section>
  );
}

// ------------------------------------------------------------------ 02

function Network({ result }: { result: R }) {
  const ys = result.metrics.years;
  const y5 = ys[4];
  const signed = ys.map((y) => y.signedFirms);
  const live = ys.map((y) => y.liveFirms);
  const waiting = y5.signedFirms - y5.liveFirms;
  const ramping = y5.liveFirms - y5.fullyActiveFirms;
  const beyond = result.acquisition.launchFeasibility.beyondHorizon;
  const tiers = result.launchPlan?.driver === "tiers";
  const exited = ys.reduce((s, y) => s + y.exited + y.notRenewed, 0);
  return (
    <Section
      id="network.annual-revenue"
      number="02"
      title="Building the Member Network"
      tagline="From individual members to an operating network."
      lead="Spaarke expands through signing and activating Firm-MSO relationships. Activation requires a transition period, so signed commitments and operating members are tracked separately."
    >
      <Kpis>
        <Kpi id="signed5" label="Signed by Year 5" value={textOf(recurring, "signed5", result)} note={exited > 0 ? "Agreements in force, cumulative" : "Cumulative agreements"} />
        <Kpi id="live5" label="Operating at Year 5" value={textOf(recurring, "live5", result)} note="Year-end count" />
        <Kpi id="revenue5" label="Year 5 revenue" value={textOf(network, "revenue5", result)} note="Recognized during the year" />
      </Kpis>
      <div>
        <ChartTitle>Cumulative signed and operating Firm-MSOs at year end</ChartTitle>
        <Legend
          items={[
            { name: "Signed, cumulative", color: SUMMARY_COLORS.blue },
            { name: "Operating at year end", color: SUMMARY_COLORS.teal },
          ]}
        />
        <Plot
          label={`Signed Firm-MSOs reach ${num(y5.signedFirms)} and operating Firm-MSOs ${num(y5.liveFirms)} at Year 5 end.`}
          lines={[
            { name: "signed", values: signed, color: SUMMARY_COLORS.blue, end: `${num(y5.signedFirms)} signed` },
            { name: "live", values: live, color: SUMMARY_COLORS.teal, end: `${num(y5.liveFirms)} operating` },
          ]}
          bands={[
            { upper: signed, lower: live, color: SUMMARY_COLORS.blueLight, opacity: 0.4 },
            { upper: live, lower: null, color: SUMMARY_COLORS.teal, opacity: 0.14 },
          ]}
          format={(v) => num(v)}
          yTitle="Firm-MSOs"
        />
        <ChartTable caption="Signed and operating Firm-MSOs at year end" periods={YEARS} series={[rows("Signed, cumulative", signed, "count"), rows("Operating at year end", live, "count")]} unit="count" />
      </div>
      <Panel data-network-gap="">
        {waiting > 0
          ? `${plural(waiting, "signed firm is", "signed firms are")} not yet operating at Year 5 end${tiers && beyond > 0 ? `: ${beyond === waiting ? (waiting === 1 ? "it goes" : "all go") : plural(beyond, "goes", "go")} live after month 60, outside the five-year horizon, after ${beyond === 1 ? "its" : "their"} size's onboarding time` : ", still in their transition period"}.`
          : "Every signed firm is operating at Year 5 end."}{" "}
        {y5.liveFirms > 0 && (ramping > 0 ? `Of the ${num(y5.liveFirms)} operating, ${num(y5.fullyActiveFirms)} are at full scope and ${num(ramping)} are still activating.` : `All ${num(y5.liveFirms)} operating Firm-MSOs are at full scope.`)}{" "}
        {exited > 0 ? `${plural(exited, "firm has", "firms have")} exited and ${exited === 1 ? "is" : "are"} not counted.` : "No firm exits within the five years."}
      </Panel>
      <Basis>
        Signed counts firms signed and not exited; operating counts firms live at year end. Year 5 revenue is recognized revenue earned in the year, not an annualized run rate. Annual signings, launches, activations, exits and the firm-size mix are on the Data tab; annual recognized revenue is on the Data tab of Financial Performance.
      </Basis>
    </Section>
  );
}

// ------------------------------------------------------------------ 03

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
      number="03"
      title="Enterprise Operating Leverage"
      tagline="Build once. Deploy across the network."
      lead="Shared technology, legal engineering and central operating expertise can support an expanding member network without a proportional increase in central expenditure. This is distinct from efficiency within each Firm-MSO."
    >
      <Kpis>
        <Kpi id="central5" label="Year 5 central cost" value={central5 === null ? "Not defined" : millions(central5)} note="Annual expenditure" />
        <Kpi id="centralShare5" label="Year 5 central cost / revenue" value={share5 === null ? "Not defined" : pct(share5)} note="Share of recognized revenue" />
        <Kpi id="centralGrowth" label="Central cost growth" value={finite(cGrowth) ? times(cGrowth) : "Not defined"} note={finite(rGrowth) ? `Year 1 to Year 5, against ${times(rGrowth)} revenue` : "Year 1 to Year 5"} />
      </Kpis>
      <div>
        <ChartTitle>Growth since Year 1: recognized revenue and central cost (Year 1 = 1.0{"×"})</ChartTitle>
        {indexed ? (
          <>
            <Legend
              items={[
                { name: "Recognized revenue", color: SUMMARY_COLORS.blue },
                { name: "Central cost", color: GRAY },
              ]}
            />
            <Plot
              label={`Since Year 1, recognized revenue grows ${times(rGrowth!)} and central cost ${times(cGrowth!)} by Year 5.`}
              lines={[
                { name: "revenue", values: revenueIndex, color: SUMMARY_COLORS.blue, end: `${times(rGrowth!)} revenue` },
                { name: "central", values: centralIndex, color: GRAY, end: `${times(cGrowth!)} central cost` },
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
      <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-5" data-central-share="">
        {a.map((y, i) => (
          <div key={i} className={`${panel} px-3 py-2`}>
            <dt className="text-fg-mid text-[13px]">Central / revenue, {YEARS[i]}</dt>
            <dd className="text-fg m-0 text-[18px] font-semibold tabular-nums">{y.revenue > 0 ? pct((y.central / y.revenue) * 100) : "N/A"}</dd>
          </div>
        ))}
      </dl>
      <Basis>
        Central cost is the parent&rsquo;s shared cost in the network model, set against the network&rsquo;s recognized revenue in the same year; it excludes Firm-MSO delivery cost and launch cost, and central leverage is not consolidated EBITDA (Financial Performance reconciles both).{" "}
        {gap === null ? "Central capacity steps are not entered, so staffing capacity is not validated." : gap > 0 ? `${plural(gap, "live firm is", "live firms are")} above central capacity at Year 5 end.` : "Live firms stay within central capacity at Year 5 end."}{" "}
        The steady-state view, a fixed network of {num(s.members)} Firm-MSOs with central cost per Firm-MSO and break-even size, is a different basis from these five-year results and stays on the Data tab with central cost by year.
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
  return (
    <Section
      id="scale.seasoned-margin"
      number="04"
      title="Portfolio Maturity and Profitability"
      tagline="A growing network contains members at different stages of transformation."
      lead="Newly activated Firm-MSOs are still realizing delivery efficiencies. As established members mature, their margins can improve; continued rapid acquisition may keep the blended network margin below seasoned member margins."
    >
      <Kpis>
        <Kpi id="blended5" label="Year 5 blended margin" value={textOf(seasoned, "blended5", result)} note="Network delivery margin" tone={b5 !== null && b5 < 0 ? "negative" : "plain"} />
        <Kpi id="seasoned5" label="Year 5 seasoned margin" value={textOf(seasoned, "seasoned5", result)} note="Contract year 3 or later" />
        <Kpi id="firstYearShare5" label="Year 5 first-year mix" value={textOf(seasoned, "firstYearShare5", result)} note="Share of recognized revenue" />
      </Kpis>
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
            lines={[{ name: "first", values: first, color: "#3f4756", end: f5 === null ? undefined : pct(f5) }]}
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
        Margins are revenue-weighted: delivery profit over revenue for the group, never an average of percentages, before central cost and launch cost. Contract years count from go-live. The contract year 3+ group mixes Firm-MSOs in years 3 to 5 and is not a fully mature contract-year-5 Firm-MSO. A year with no firm in a group shows N/A and draws no point. The full contract-year schedule is on the Data tab of Financial Performance.
      </Basis>
    </Section>
  );
}

// ------------------------------------------------------------------ 05

function Execution({ result }: { result: R }) {
  const f = result.acquisition.launchFeasibility;
  const ys = result.metrics.years;
  const tiers = result.launchPlan?.driver === "tiers";
  const planned = f.years.map((y) => y.planned);
  const needed = f.years.map((y) => y.qualifiedNeeded);
  const need5 = needed[4];
  const short = ys.map((y, i) => ({ year: i + 1, gap: y.funnelShortfall })).filter((y) => y.gap > 0);
  const conversion = ys[0].conversion;
  const onboarding = ys.some((y) => y.onboardingCapacity !== null);
  const onboardingShort = ys.filter((y) => finite(y.onboardingGap) && y.onboardingGap! > 0).map((y) => y.year);
  const what = tiers ? "signings" : "launches";
  return (
    <Section
      id="scale.launch-feasibility"
      number="05"
      title="Commercial Execution"
      tagline="Growth must be supported by a credible acquisition and activation plan."
      lead="The member growth plan depends on generating qualified opportunities, converting them into signed agreements and activating operations. The required commercial and implementation capacity should be visible rather than assumed."
    >
      <Kpis>
        <Kpi id="planned5" label={tiers ? "Year 5 planned signings" : "Year 5 planned launches"} value={num(planned[4])} note="Annual plan" />
        <Kpi id="qualifiedNeeded5" label="Year 5 qualified pipeline" value={finite(need5) ? num(Math.round(need5)) : "Funnel not set"} note={finite(need5) ? "Required opportunities, rounded" : undefined} />
        <Kpi id="beyondHorizon" label="Beyond month 60" value={textOf(feasibility, "beyondHorizon", result)} note={tiers ? "Signed firms awaiting launch" : "Planned launches after the horizon"} />
      </Kpis>
      <div>
        <ChartTitle>Qualified opportunities required against planned {what}, by year</ChartTitle>
        <Legend
          items={[
            { name: "Qualified opportunities required", color: SUMMARY_COLORS.amber },
            { name: tiers ? "Planned signings" : "Planned launches", color: SUMMARY_COLORS.blue, box: true },
          ]}
        />
        <Plot
          label={`Year 5: ${num(planned[4])} planned ${what}${finite(need5) ? ` need ${num(Math.round(need5 * 10) / 10)} qualified opportunities` : ""}.`}
          lines={[{ name: "needed", values: needed, color: SUMMARY_COLORS.amber, points: (v) => (Math.round(v * 10) / 10).toFixed(1) }]}
          bars={{ name: "planned", values: planned, color: SUMMARY_COLORS.blue, labels: (v) => num(v) }}
          format={(v) => num(v)}
          yTitle="Annual count"
        />
        <ChartTable caption={`Planned ${what} and qualified opportunities required, by year`} periods={YEARS} series={[rows(tiers ? "Planned signings" : "Planned launches", planned, "count"), rows("Qualified opportunities required", needed, "count")]} unit="count" />
      </div>
      <Panel data-execution-gap="">
        {short.length > 0 ? (
          <>
            <span className="font-semibold">Execution gap:</span> at the scenario&rsquo;s {num(ys[0].qualifiedAvailable)} qualified opportunities a year{conversion === null ? "" : ` and ${pct(conversion)} conversion`}, the funnel is expected to sign {num(Math.round(ys[0].expectedSignings * 10) / 10)} firms a year. Planned signings exceed that from Year {short[0].year}, by {num(Math.round(short[short.length - 1].gap * 10) / 10)} in Year {short[short.length - 1].year}.
          </>
        ) : (
          "The funnel inputs in the scenario are expected to sign the planned firms in every year."
        )}{" "}
        {onboarding ? (onboardingShort.length ? `Onboarding demand exceeds the FTEs available in Year ${onboardingShort.join(", Year ")}.` : "Onboarding demand stays within the FTEs available.") : "Onboarding capacity is not entered, so activation capacity is not verified."}
      </Panel>
      <Basis>
        Required opportunities are modeled expectations at the funnel&rsquo;s conversion rates (fractional values), not an actual pipeline or achieved signings; no pipeline evidence is in the model. {tiers ? "A signing is not a launch: each signed firm goes live after its size's onboarding time." : "Launches are counted after the launch delay."} The conversion stages, business cases, acquisition cost per member and capacity gaps are on the Data tab.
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
        <li id={`exhibit-${revenueDelivery.exhibitId}`} className="scroll-mt-32" data-exhibit={revenueDelivery.exhibitId}>
          Revenue against delivery cost (scaling through technology, not headcount) is in Financial Performance and Summary 03.
        </li>
        <li id={`exhibit-${topDown.exhibitId}`} className="scroll-mt-32" data-exhibit={topDown.exhibitId}>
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
      <Recurring result={result} />
      <Network result={result} />
      <Leverage result={result} />
      <Maturity result={result} />
      <Execution result={result} />
      <Moved result={result} />
      {identity && <p className="text-fg-mid m-0 text-[12px]">{identity.join(" · ")}</p>}
    </div>
  );
}
