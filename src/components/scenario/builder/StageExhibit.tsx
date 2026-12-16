"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A chart's drawing width: its container's width in pixels once measured (520
 * before, and on the server), so one SVG unit is one pixel and the labels keep
 * their size on a narrow screen instead of shrinking with the chart.
 */
function useChartWidth(): [React.RefObject<SVGSVGElement | null>, number] {
  const ref = useRef<SVGSVGElement | null>(null);
  const [w, setW] = useState(520);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(220, Math.min(720, Math.round(e.contentRect.width)))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
import { readExhibit } from "@/components/reports/ExhibitView";
import { SERIES_COLORS } from "@/components/reports/format";
import { SvgChart } from "@/components/reports/SvgChart";
import { capitalMonthlyCash } from "@/lib/reports/exhibits/capital-monthly-cash";
import { msoMaturity } from "@/lib/reports/exhibits/mso-maturity";
import { capitalAssessment, summaryCapital, summaryUnitEconomics } from "@/lib/reports/exhibits/summary-dashboard";
import type { ExhibitDef } from "@/lib/reports/types";
import type { JourneyStageId } from "@/lib/scenario/builder-journey";
import { FIRM_SIZES, type FirmSize, type GrowthV5, type InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { sizeInputs, withDerivedProfile, type InvestorV5Outputs } from "@/lib/scenario/investor-v5";

/**
 * The one principal exhibit of each Builder stage (design addendum v02,
 * Contextual exhibits): compact readings of the canonical report exhibits,
 * from the draft's own engine run, at the full width of the working surface.
 * Pure selection: every figure is an exhibit's metric or series, or an input
 * shown as entered; the bars only scale those figures to the widest one.
 * The identity footer and methodology stay in the reports.
 */

type R = InvestorV5Outputs;

const tile = "rounded-2xl bg-[#eef2fb] px-4 py-3";
const big = "font-display mt-1 text-[clamp(24px,3vw,32px)] font-semibold leading-tight tabular-nums tracking-[-0.02em]";

/** One metric of a canonical exhibit: its label, text and number. */
function metric<T>(exhibit: ExhibitDef<T>, result: T, id: string) {
  const m = exhibit.metrics.find((x) => x.metricId === id);
  if (!m) return null;
  const value = m.read(result);
  return { label: m.label, text: value === null ? (m.empty ?? "N/A") : m.format(value), value };
}

function Figure({ label, text, note, testId }: { label: string; text: string; note?: string; testId?: string }) {
  return (
    <div className={tile} data-figure={testId}>
      <p className="text-fg-mid text-[13px] leading-snug">{label}</p>
      <p className={big}>{text}</p>
      {note && <p className="text-fg-mid mt-0.5 text-[12px] leading-snug">{note}</p>}
    </div>
  );
}

function Title({ children }: { children: ReactNode }) {
  return <h3 className="text-fg text-[17px] font-semibold leading-snug">{children}</h3>;
}

/** Horizontal bars for a few figures in one unit, scaled to the largest. */
function Bars({ label, rows }: { label: string; rows: { label: string; value: number; text: string; tone: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  return (
    <figure aria-label={label} className="m-0">
      <ul className="grid grid-cols-1 gap-3">
        {rows.map((r) => (
          <li key={r.label}>
            <div className="flex items-baseline justify-between gap-3 text-[14px]">
              <span className="text-fg-mid">{r.label}</span>
              <span className="text-fg font-semibold tabular-nums">{r.text}</span>
            </div>
            <div aria-hidden="true" className="mt-1 h-3 rounded-full bg-[#eef0f4]">
              <div className="h-3 rounded-full" style={{ width: `${Math.max(2, (Math.abs(r.value) / max) * 100)}%`, background: r.tone }} />
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function Chart<T>({ exhibit, result, only }: { exhibit: ExhibitDef<T>; result: T; only?: string[] }) {
  const read = readExhibit(exhibit, result);
  const series = only ? read.series.filter((s, i) => only.includes(exhibit.series[i].seriesId)) : read.series;
  if (!series.length) return null;
  // Compact charts draw no legend of their own; the colors follow the chart's series order.
  return (
    <figure className="m-0">
      {series.length > 1 && (
        <figcaption className="text-fg-mid mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          {series.map((s, i) => (
            <span key={s.label} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block size-2.5 rounded-sm" style={{ background: s.color ?? SERIES_COLORS[i % SERIES_COLORS.length] }} />
              {s.label}
            </span>
          ))}
        </figcaption>
      )}
      <SvgChart label={`${exhibit.title}: ${series.map((s) => s.label).join(" and ")}`} periods={exhibit.periods} series={series} unit={series[0].unit} compact viewWidth={760} />
    </figure>
  );
}

/** The data behind the stage's exhibit, for anyone who wants the figures (and the accessible equivalent of the chart). */
function Data<T>({ exhibit, result }: { exhibit: ExhibitDef<T>; result: T }) {
  const read = readExhibit(exhibit, result);
  return (
    <details className="text-[13px]">
      <summary className="text-fg-mid min-h-8 cursor-pointer py-1 font-medium hover:text-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
        Show the data
      </summary>
      <div role="region" aria-label={`${exhibit.title}, data, scrolls sideways`} tabIndex={0} className="mt-2 overflow-x-auto focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
        <table className="w-full border-collapse text-[13px] tabular-nums">
          <caption className="text-fg-mid pb-2 text-left">{exhibit.title}</caption>
          <thead>
            <tr className="bg-[#f6f6f4]">
              {read.headers.map((h, i) => (
                <th key={`${h}-${i}`} scope="col" className={`text-fg-mid px-2.5 py-2 font-medium whitespace-nowrap ${i === 0 ? "text-left" : "text-right"}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {read.rows.map((r) => (
              <tr key={r.label} className="border-line border-b last:border-b-0">
                <th scope="row" className="text-fg px-2.5 py-2 text-left font-normal">
                  {r.label}
                </th>
                {r.cells.map((c, j) => (
                  <td key={j} className="text-fg px-2.5 py-2 text-right whitespace-nowrap">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

// ----- 1 The Market -----

const SIZE_NAME: Record<FirmSize, string> = { small: "Small firms", medium: "Medium firms", large: "Large firms" };
const SIZE_TONE: Record<FirmSize, string> = { small: "#2f4fa8", medium: "#6f8fe0", large: "#a9bdf0" };

/**
 * A size's profile: Medium on the base terms, Small and Large on their own
 * where the set has them. Read through the engine's derivation (05.07): when
 * a set derives revenue and spend from attorneys and cost shares, the stored
 * dollars are stale.
 */
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

function profileOf(inputs: InvestorV5Inputs, size: FirmSize) {
  const own = sizeInputs(withDerivedProfile(inputs), size);
  // Engine 05.07: with attorneys entered, operating spend is revenue less direct costs and profit (all of it, before the transferable share).
  const derived = num(own.attorneys) > 0;
  const operatingShare = derived ? 100 - num(own.directCostShare) - num(own.profitShare) : null;
  return {
    firmRevenue: own.firmRevenue,
    partners: own.partners,
    operating: operatingShare !== null ? (own.firmRevenue * operatingShare) / 100 : null,
    transferable: derived ? num(own.transferableShare) : null,
  };
}

/** The sizes the set gives terms for: Medium always, Small and Large when the set has their terms. */
const sizesOf = (inputs: InvestorV5Inputs) => FIRM_SIZES.filter((s) => s === "medium" || Boolean(inputs.firmSizes?.[s]));
const cols = (n: number) => (n === 3 ? "sm:grid-cols-3" : n === 2 ? "sm:grid-cols-2" : "");

/**
 * Money in $K as a rounded figure, without false precision: whole millions from
 * $10M, one decimal below that (no trailing ".0"), thousands below $1M
 * ("$170K", to the nearest $10K from $100K).
 */
export function roughMoney(k: number): string {
  const sign = k < 0 ? "-" : "";
  const v = Math.abs(k);
  if (v < 100) return `${sign}$${Math.round(v)}K`;
  if (v < 995) return `${sign}$${Math.round(v / 10) * 10}K`;
  const m = v / 1000;
  return `${sign}$${m >= 10 ? Math.round(m) : Number(m.toFixed(1))}M`;
}

/** A firm's comparable spend in Year 1: the engine's fee bridge for its size, else the input as entered. */
function spendOf(inputs: InvestorV5Inputs, result: R | null, size: FirmSize): number {
  const bridge = result?.sizes?.bySize?.[size]?.bridge ?? (size === "medium" ? result?.bridge : undefined);
  if (bridge) return bridge.comparableBaseline;
  return sizeInputs(withDerivedProfile(inputs), size).comparableBaseline;
}

const SIZE_TITLE: Record<FirmSize, string> = { small: "Small Firm", medium: "Medium Firm", large: "Large Firm" };

/**
 * The representative member firm of each size: its annual revenue, its
 * operating spend and the part its Firm-MSO takes over (the comparable spend).
 * The headline share is the firms' operating spend against their revenue, to
 * the whole percent, so it moves with the profile (Ralph's review, 2026-12-15).
 * Without a derived profile the operating spend is the comparable spend.
 */
export function MarketProfiles({ inputs, result = null, firmsVary = false }: { inputs: InvestorV5Inputs; result?: R | null; firmsVary?: boolean }) {
  const rows = sizesOf(inputs).map((s) => ({ size: s, ...profileOf(inputs, s), spend: spendOf(inputs, result, s) }));
  const revenue = rows.reduce((t, r) => t + r.firmRevenue, 0);
  const spend = rows.reduce((t, r) => t + (r.operating ?? r.spend), 0);
  const share = revenue > 0 ? Math.round((spend / revenue) * 100) : null;
  return (
    <div>
      <Title>{share !== null ? `Our member firms spend approximately ${share}% of revenue on operations` : "Our member firms' operating spend"}</Title>
      <p className="text-fg-mid mt-1 text-[13px] leading-snug">
        One typical firm of each size: its annual revenue, what it spends a year on operations, and the part its Firm-MSO takes over.{" "}
        {firmsVary ? "The Small and Large firms follow the starting case you choose." : "These firms are the same in every starting case."}
      </p>
      <ul className={`mt-3 grid grid-cols-1 gap-3 ${cols(rows.length)}`} aria-label="Representative member firms">
        {rows.map((r) => (
          <li key={r.size} className={tile} data-profile={r.size}>
            <h4 className="text-fg text-[16px] font-semibold">{SIZE_TITLE[r.size]} - Operating Spend</h4>
            <p className={big} data-spend-line={r.size}>
              {roughMoney(r.firmRevenue)}
              <span className="sr-only"> annual revenue,</span> <span aria-hidden="true">→</span> {roughMoney(r.operating ?? r.spend)}
              <span className="sr-only"> operating spend</span>
            </p>
            <p className="text-fg-mid text-[13px]">Annual revenue → annual operating spend</p>
            {r.operating !== null && (
              <p className="text-fg mt-1 text-[13px]" data-transferable={r.size}>
                Firm-MSO takes over {roughMoney(r.spend)}
                {r.transferable !== null ? ` (${Math.round(r.transferable)}%)` : ""}
              </p>
            )}
            <p className="text-fg-mid mt-1 text-[13px]">
              {r.partners} equity partner{r.partners === 1 ? "" : "s"}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Network revenue by size and plan year, where the engine reports it (an optional output). */
type RevenueBySize = Partial<Record<FirmSize, number[]>>;

/**
 * The member portfolio by firm size (Ralph's Builder brief, 2026-12-16): one
 * proportional strip of the Firm-MSOs launched over five years, by size, with
 * each size's share of Year 5 fees where the engine reports it. The
 * representative firms above carry the member economics; the mix sets the
 * enterprise outcomes. Read from the result, nothing calculated here.
 */
export function MemberPortfolio({ result, bySigning }: { result: R; bySigning: boolean }) {
  const sizes = result.sizes;
  if (!sizes) return null;
  const revenue = (sizes as { revenueByYear?: RevenueBySize }).revenueByYear;
  const parts = FIRM_SIZES.map((s) => ({
    size: s,
    count: (sizes.launchesByYear?.[s] ?? []).reduce((t, n) => t + n, 0),
    fees: revenue?.[s]?.[4] ?? null,
  })).filter((p) => p.count > 0);
  const members = parts.reduce((t, p) => t + p.count, 0);
  if (members === 0) return null;
  const fees = parts.reduce((t, p) => t + (p.fees ?? 0), 0);
  const share = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0);
  const label = parts.map((p) => `${SIZE_NAME[p.size]}: ${p.count} (${share(p.count, members)}%)`).join("; ");
  return (
    <figure className="m-0 grid grid-cols-1 gap-2" data-portfolio="strip">
      <figcaption>
        <Title>Portfolio mix: {members} Firm-MSO members over five years</Title>
        <p className="text-fg-mid mt-1 text-[13px] leading-snug">
          {bySigning ? "Set by the signing plan in Enterprise Scale. " : ""}A consistent member profile carries through member economics, while the portfolio mix determines enterprise outcomes.
        </p>
      </figcaption>
      <div role="img" aria-label={`Members launched over five years by firm size. ${label}.`} className="flex h-12 w-full overflow-hidden rounded-xl">
        {parts.map((p) => {
          const w = share(p.count, members);
          return (
            <div
              key={p.size}
              data-share={p.size}
              className="flex min-w-0 items-center justify-center px-1 text-[13px] font-semibold whitespace-nowrap"
              style={{ width: `${(p.count / members) * 100}%`, background: SIZE_TONE[p.size], color: p.size === "small" ? "#fff" : "#10224d" }}
            >
              <span aria-hidden="true" className="truncate">
                {w >= 12 ? `${SIZE_NAME[p.size].replace(" firms", "")} ${w}%` : `${w}%`}
              </span>
            </div>
          );
        })}
      </div>
      <ul aria-hidden="true" className="text-fg-mid flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
        {parts.map((p) => (
          <li key={p.size} className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm" style={{ background: SIZE_TONE[p.size] }} />
            <span className="text-fg font-medium">{SIZE_NAME[p.size]}</span> {p.count} firm{p.count === 1 ? "" : "s"}
            {p.fees !== null && fees > 0 ? `, ${share(p.fees, fees)}% of Year 5 fees` : ""}
          </li>
        ))}
      </ul>
      <details className="text-[13px]">
        <summary className="text-fg-mid min-h-8 cursor-pointer py-1 font-medium hover:text-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
          Show the data
        </summary>
        <div role="region" aria-label="Portfolio mix, data, scrolls sideways" tabIndex={0} className="mt-2 overflow-x-auto focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
          <table className="w-full border-collapse text-[13px] tabular-nums" data-portfolio-table="">
            <thead>
              <tr className="bg-[#f6f6f4]">
                <th scope="col" className="px-2 py-1.5 text-left font-medium">Firm size</th>
                <th scope="col" className="px-2 py-1.5 text-right font-medium">Members, five years</th>
                <th scope="col" className="px-2 py-1.5 text-right font-medium">Share of members</th>
                {fees > 0 && <th scope="col" className="px-2 py-1.5 text-right font-medium">Year 5 MLO service fees</th>}
                {fees > 0 && <th scope="col" className="px-2 py-1.5 text-right font-medium">Share of fees</th>}
              </tr>
            </thead>
            <tbody>
              {parts.map((p) => (
                <tr key={p.size} className="border-line border-t">
                  <th scope="row" className="px-2 py-1.5 text-left font-normal">{SIZE_NAME[p.size]}</th>
                  <td className="px-2 py-1.5 text-right">{p.count}</td>
                  <td className="px-2 py-1.5 text-right">{share(p.count, members)}%</td>
                  {fees > 0 && <td className="px-2 py-1.5 text-right">{p.fees === null ? "N/A" : roughMoney(p.fees)}</td>}
                  {fees > 0 && <td className="px-2 py-1.5 text-right">{p.fees === null ? "N/A" : `${share(p.fees, fees)}%`}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

// ----- 2 Member Value -----

/** A small table of yearly figures: the stage's "Show the data", for a chart the stage draws itself. */
function YearTable({ caption, rows }: { caption: string; rows: { label: string; values: string[] }[] }) {
  return (
    <details className="text-[13px]">
      <summary className="text-fg-mid min-h-8 cursor-pointer py-1 font-medium hover:text-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
        Show the data
      </summary>
      <div role="region" aria-label={`${caption}, data, scrolls sideways`} tabIndex={0} className="mt-2 overflow-x-auto focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
        <table className="w-full border-collapse text-[13px] tabular-nums">
          <caption className="text-fg-mid pb-2 text-left">{caption}</caption>
          <thead>
            <tr className="bg-[#f6f6f4]">
              <th scope="col" className="text-fg-mid px-2.5 py-2 text-left font-medium">
                <span className="sr-only">Line</span>
              </th>
              {YEARS.map((y) => (
                <th key={y} scope="col" className="text-fg-mid px-2.5 py-2 text-right font-medium whitespace-nowrap">
                  {y}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-line border-b last:border-b-0">
                <th scope="row" className="text-fg px-2.5 py-2 text-left font-normal">
                  {r.label}
                </th>
                {r.values.map((c, j) => (
                  <td key={j} className="text-fg px-2.5 py-2 text-right whitespace-nowrap">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];
const SIZE_LABEL: Record<FirmSize, string> = { small: "Small firm", medium: "Medium firm", large: "Large firm" };

/** A signed amount in words: "$170K less" or "$430K more". */
const lessOrMore = (k: number) => `${roughMoney(Math.abs(k))} ${k >= 0 ? "less" : "more"}`;

/**
 * Member Value (Ralph's review, 2026-12-14, after "Beyond cost savings"):
 * expected savings against today's spend for each firm size, then the three
 * ways a firm can get the capabilities over five years (keep today's
 * operations, build them, or Managed Legal Operations) for one typical
 * member. Every figure is the engine's member and alternatives output.
 */
function MemberExhibit({ result }: { result: R }) {
  const sizes = FIRM_SIZES.filter((s) => result.sizes?.bySize[s]);
  const typical: FirmSize | undefined = sizes.includes("medium") ? "medium" : sizes[0];
  const firm = typical ? result.sizes!.bySize[typical]! : null;
  const alt = firm?.alternatives ?? result.alternatives;
  const t = alt.totals;
  const transition = alt.years[0].mlo - (firm?.member[0].fee ?? result.member[0].fee);
  const rows = [
    { id: "statusQuo", label: "Keep today's operations, without the new capabilities", value: t.statusQuo, tone: "#8a94a6" },
    ...(alt.entered.internalBuild ? [{ id: "internalBuild", label: "Build the capabilities yourself", value: t.internalBuild, tone: "#c08a2e" }] : []),
    { id: "mlo", label: transition > 0 ? "Managed Legal Operations, including the one-time transition" : "Managed Legal Operations", value: t.mlo, tone: "#3d63c4" },
  ].map((r) => ({ label: r.label, value: r.value, text: roughMoney(r.value), tone: r.tone }));
  const sentence = [
    `Over five years, Managed Legal Operations costs ${lessOrMore(t.statusQuo - t.mlo)} than keeping today's operations`,
    alt.entered.internalBuild ? ` and ${lessOrMore(t.internalBuild - t.mlo)} than building the same capabilities` : "",
    transition > 0 ? `, including a one-time transition cost of ${roughMoney(transition)}.` : ".",
  ].join("");
  return (
    <div className="grid grid-cols-1 gap-4">
      <div>
        <Title>Expected annual savings against today&apos;s spend</Title>
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3" data-member-savings="">
          {sizes.map((s) => {
            const m = result.sizes!.bySize[s]!.member[0];
            const saving = m.baseline - m.fee;
            const share = m.baseline > 0 ? Math.round((Math.abs(saving) / m.baseline) * 100) : 0;
            return (
              <li key={s} className={tile} data-saving={s}>
                <p className="text-fg-mid text-[13px] leading-snug">{SIZE_LABEL[s]}</p>
                <p className={big}>{Math.round(saving) === 0 ? "Same as today" : saving > 0 ? `Saves ${roughMoney(saving)}` : `${roughMoney(-saving)} more`}</p>
                <p className="text-fg-mid mt-0.5 text-[12px] leading-snug">
                  {Math.round(saving) === 0 ? "The fee matches today's spend" : `${share}% ${saving > 0 ? "below" : "above"} today's spend of ${roughMoney(m.baseline)} a year`}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
      {typical && (
        <div className="grid grid-cols-1 gap-3">
          <Title>Three ways to get the capabilities: five-year cost for a {SIZE_LABEL[typical].toLowerCase()}</Title>
          <Bars label={`Five-year cost of three ways to get the capabilities, ${SIZE_LABEL[typical].toLowerCase()}`} rows={rows} />
          <p className="text-[14px]" data-member-sentence="">
            {sentence}
          </p>
        </div>
      )}
      <p className="text-[14px] font-medium text-[#1f3f99]">
        Beyond savings: enterprise AI, legal engineering and professional operations management. Access, then transform, realize and compete.
      </p>
    </div>
  );
}

// ----- Line charts drawn here (Ralph's Builder brief, 2026-12-16): live, labeled, with a text alternative -----

type LineSeries = { label: string; values: (number | null)[]; color: string; area?: boolean; dash?: boolean; width?: number; endLabel?: string; pointLabels?: (v: number, i: number) => string | null };
type LineMark = { at: number; value: number; text: string; color: string; below?: boolean };

/**
 * A small line chart on one scale: equally spaced points, optional area under
 * a series, an optional shaded gap between two series, a zero line when the
 * values cross it, direct end labels and marked points. Values as given.
 */
function LineChart({
  x,
  series,
  fmt,
  gap,
  marks = [],
  zero = false,
  height = 250,
  ticks,
}: {
  x: string[];
  series: LineSeries[];
  fmt: (v: number) => string;
  gap?: [number, number];
  marks?: LineMark[];
  zero?: boolean;
  height?: number;
  /** The x labels to print, by index (all when absent). */
  ticks?: number[];
}) {
  const [svgRef, W] = useChartWidth();
  const H = height;
  const L = 52;
  const R = 26;
  const T = 26;
  const B = 26;
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null && Number.isFinite(v)));
  if (zero) all.push(0);
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (lo === hi) [lo, hi] = [lo - 1, hi + 1];
  const pad = (hi - lo) * 0.08;
  lo = zero || lo >= 0 ? Math.min(lo, lo - pad) : lo - pad;
  if (!zero && Math.min(...all) >= 0) lo = Math.max(0, lo);
  hi += pad;
  const n = x.length;
  const px = (i: number) => L + (n <= 1 ? 0 : (i / (n - 1)) * (W - L - R));
  const py = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const path = (vs: (number | null)[]) =>
    vs
      .map((v, i) => (v === null ? null : `${px(i).toFixed(1)},${py(v).toFixed(1)}`))
      .filter(Boolean)
      .map((pt, i) => `${i ? "L" : "M"}${pt}`)
      .join(" ");
  const grid = [lo, (lo + hi) / 2, hi];
  const all_ = ticks ?? x.map((_, i) => i);
  // Narrow: every other label, the last kept, and none crowding it.
  const shown = W < 420 && all_.length > 4 ? all_.filter((_, k) => k === 0 || k === all_.length - 1 || (k % 2 === 0 && all_.length - 1 - k >= 2)) : all_;
  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" aria-hidden="true">
      {grid.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={py(v)} y2={py(v)} stroke="#e3e7ee" />
          <text x={L - 6} y={py(v) + 4} textAnchor="end" fontSize="12" fill="#5b6475">
            {fmt(v)}
          </text>
        </g>
      ))}
      {zero && lo < 0 && hi > 0 && <line x1={L} x2={W - R} y1={py(0)} y2={py(0)} stroke="#8a94a6" strokeDasharray="4 4" />}
      {gap && (
        <path
          d={`${path(series[gap[0]].values)} ${[...series[gap[1]].values]
            .map((v, i) => ({ v, i }))
            .reverse()
            .filter((p) => p.v !== null)
            .map((p) => `L${px(p.i).toFixed(1)},${py(p.v as number).toFixed(1)}`)
            .join(" ")} Z`}
          fill="#e1f1ec"
        />
      )}
      {series.map((s) =>
        s.area ? (
          <path key={`a-${s.label}`} d={`${path(s.values)} L${px(n - 1).toFixed(1)},${py(Math.max(lo, 0)).toFixed(1)} L${px(0).toFixed(1)},${py(Math.max(lo, 0)).toFixed(1)} Z`} fill={s.color} opacity="0.14" />
        ) : null,
      )}
      {series.map((s) => (
        <g key={s.label}>
          <path d={path(s.values)} fill="none" stroke={s.color} strokeWidth={s.width ?? (s.dash ? 1.5 : 2.5)} strokeDasharray={s.dash ? "6 4" : undefined} />
          {s.pointLabels &&
            s.values.map((v, i) => {
              if (v === null) return null;
              const t = s.pointLabels!(v, i);
              return t === null ? null : (
                <g key={i}>
                  <circle cx={px(i)} cy={py(v)} r="3.5" fill={s.color} />
                  <text x={px(i)} y={py(v) - 8} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize="12" fontWeight="600" fill="#1f2937">
                    {t}
                  </text>
                </g>
              );
            })}
          {s.endLabel && (
            <text x={W - R} y={py(s.values[n - 1] ?? 0) + (s.pointLabels ? 18 : -8)} textAnchor="end" fontSize="13" fontWeight="600" fill={s.color}>
              {s.endLabel}
            </text>
          )}
        </g>
      ))}
      {marks.map((m) => (
        <g key={`${m.at}-${m.text}`}>
          <circle cx={px(m.at)} cy={py(m.value)} r="4.5" fill={m.color} />
          <text x={px(m.at) + (m.at > n * 0.6 ? -8 : 8)} y={py(m.value) + (m.below ? 18 : -9)} textAnchor={m.at > n * 0.6 ? "end" : "start"} fontSize="12" fontWeight="600" fill={m.color}>
            {m.text}
          </text>
        </g>
      ))}
      {shown.map((i) => (
        <text key={i} x={px(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize="12" fill="#5b6475">
          {W < 420 ? x[i].replace(/^Month /, "M") : x[i]}
        </text>
      ))}
    </svg>
  );
}

// ----- 2 Member Value, three levers (engine 05.08) and growth in operating demand (05.17) -----

const GREY = "#646e82";
const BLUE = "#3d63c4";
const TEAL = "#0b6b5d";

/** A card around one of Step 2's two charts. */
function Panel({ title, children, foot, testId }: { title: string; children: ReactNode; foot: ReactNode; testId: string }) {
  return (
    <figure className="border-line m-0 grid min-w-0 content-start gap-3 rounded-2xl border bg-white p-4" data-member-panel={testId}>
      <figcaption className="text-fg text-[16px] font-semibold">{title}</figcaption>
      {children}
      <p className="text-[14px] font-semibold" style={{ color: TEAL }}>
        {foot}
      </p>
    </figure>
  );
}

/**
 * Three operating alternatives for the typical member (Ralph's Step 2 brief,
 * visual 1): maintain today (B), build independently (B + K, K the yearly
 * cost of building the capabilities) and the MLO (matched fee plus the
 * capability fee). Vertical bars on one scale, the capability part in blue.
 */
function AlternativesBars({ bars }: { bars: { label: string; base: number; extra: number }[] }) {
  const max = Math.max(...bars.map((b) => b.base + b.extra), 1);
  const H = 180;
  return (
    <div>
      <ul className="grid grid-cols-3 items-end gap-3" style={{ height: H + 56 }} aria-hidden="true">
        {bars.map((b) => {
          const total = b.base + b.extra;
          return (
            <li key={b.label} className="grid h-full content-end justify-items-center gap-1 text-center">
              <span className="text-fg text-[15px] font-semibold tabular-nums">{roughMoney(total)}</span>
              <div className="flex w-full max-w-[84px] flex-col overflow-hidden rounded-t-md" style={{ height: (total / max) * H }}>
                {b.extra > 0 && (
                  <div className="grid place-items-center text-[11px] font-medium text-white" style={{ height: `${(b.extra / total) * 100}%`, background: BLUE }}>
                    {b.extra / total > 0.07 ? roughMoney(b.extra) : ""}
                  </div>
                )}
                <div className="grid flex-1 place-items-center text-[11px] font-medium text-white" style={{ background: GREY }}>
                  {b.extra > 0 && b.base / total > 0.2 ? roughMoney(b.base) : ""}
                </div>
              </div>
              <span className="text-fg text-[13px] leading-tight font-medium">{b.label}</span>
            </li>
          );
        })}
      </ul>
      <ul aria-hidden="true" className="text-fg-mid mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
        <li className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-sm" style={{ background: GREY }} />
          Existing operating scope
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-sm" style={{ background: BLUE }} />
          Enhanced capability cost / fee
        </li>
      </ul>
    </div>
  );
}

/**
 * The economics of growth (Ralph's Step 2 brief, visual 2): conventional
 * operations and the MLO as demand grows, from the engine's curve (05.17),
 * the gap between them shaded and the member's own growth marked.
 */
function GrowthChart({ growth }: { growth: GrowthV5 }) {
  // Drawn at the card's own width, so the labels read at their natural size.
  const [svgRef, W] = useChartWidth();
  const H = 250;
  const L = 48;
  const R = 22;
  const B = 24;
  const pts = growth.curve;
  const at = growth.atGrowth;
  const xMax = Math.max(100, at.growth);
  const all = [...pts.flatMap((p) => [p.conventional, p.mlo]), at.conventional, at.mlo];
  const lo = Math.min(...all) * 0.9;
  const hi = Math.max(...all) * 1.03;
  const x = (g: number) => L + (g / xMax) * (W - L - R);
  const y = (v: number) => 8 + (1 - (v - lo) / (hi - lo || 1)) * (H - B - 8);
  const line = (k: "conventional" | "mlo") => pts.map((p, i) => `${i ? "L" : "M"}${x(p.growth).toFixed(1)},${y(p[k]).toFixed(1)}`).join(" ");
  const area = `${line("conventional")} ${[...pts].reverse().map((p) => `L${x(p.growth).toFixed(1)},${y(p.mlo).toFixed(1)}`).join(" ")} Z`;
  const ticks = [0, 25, 50, 75, 100].filter((t) => t <= xMax);
  const last = pts[pts.length - 1];
  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" aria-hidden="true">
      <path d={area} fill="#e1f1ec" />
      {[lo, (lo + hi) / 2, hi].map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e3e7ee" />
          <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="12" fill="#5b6475">
            {roughMoney(v)}
          </text>
        </g>
      ))}
      <path d={line("conventional")} fill="none" stroke="#8a94a6" strokeWidth="2.5" />
      <path d={line("mlo")} fill="none" stroke={BLUE} strokeWidth="2.5" />
      <text x={x(last.growth)} y={y(last.conventional) - 6} textAnchor="end" fontSize="13" fontWeight="600" fill="#5b6475">
        Conventional
      </text>
      <text x={x(last.growth)} y={y(last.mlo) + 15} textAnchor="end" fontSize="13" fontWeight="600" fill={BLUE}>
        MLO
      </text>
      <line x1={x(at.growth)} x2={x(at.growth)} y1={y(at.conventional)} y2={y(at.mlo)} stroke={TEAL} strokeDasharray="3 3" strokeWidth="1.5" />
      <circle cx={x(at.growth)} cy={y(at.conventional)} r="4" fill="#8a94a6" />
      <circle cx={x(at.growth)} cy={y(at.mlo)} r="4" fill={BLUE} />
      {ticks.map((t) => (
        <text key={t} x={x(t)} y={H - 6} textAnchor={t === xMax ? "end" : "middle"} fontSize="12" fill="#5b6475">
          {t}%
        </text>
      ))}
    </svg>
  );
}

/**
 * Member Value (Ralph's Step 2 design brief, 2026-12-16): spend less, gain
 * more, earn more. A typical member's three operating alternatives, then the
 * economics of growth in operating demand, then one value statement. Every
 * figure comes from the engine run of the draft: the levers (fees), the
 * alternatives (the build cost) and the growth curve.
 */
/** Step 2's two charts: the three operating alternatives and the economics of growth (also on Your Investment Case). */
export function MemberCharts({ result }: { result: R }) {
  const sizes = FIRM_SIZES.filter((s) => result.sizes?.bySize[s]?.levers);
  const typical: FirmSize | undefined = sizes.includes("medium") ? "medium" : sizes[0];
  const own = typical ? result.sizes!.bySize[typical]! : null;
  const l = own?.levers ?? result.levers!;
  const p = l.inception;
  const alt = own?.alternatives ?? result.alternatives;
  // K: the yearly cost of building the capabilities, a year without the one-off build cost.
  const steady = alt.years[1] ?? alt.years[0];
  const build = alt.entered.internalBuild && steady ? Math.max(0, steady.internalBuild - steady.statusQuo) : null;
  const firm = typical ? SIZE_LABEL[typical].toLowerCase() : "typical member firm";
  const bars = [
    { label: "Today", base: l.baseline, extra: 0 },
    ...(build !== null ? [{ label: "Build independently", base: l.baseline, extra: build }] : []),
    { label: "MLO", base: p.feeExisting, extra: p.feeCapability },
  ];
  const vsToday = l.baseline - p.fee;
  const vsBuild = build !== null ? l.baseline + build - p.fee : null;
  const growth = l.growth ?? null;
  const gap = growth?.atGrowth.gap ?? null;
  return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel
          title="Three operating alternatives"
          testId="alternatives"
          foot={
            vsBuild !== null
              ? `${roughMoney(Math.abs(vsBuild))} annual ${vsBuild >= 0 ? "advantage" : "premium"} vs. build`
              : `${roughMoney(Math.abs(vsToday))} a year ${vsToday >= 0 ? "below" : "above"} today`
          }
        >
          <p className="sr-only">
            Annual operating expenditure for a {firm}: today {roughMoney(l.baseline)}
            {build !== null ? `; building independently ${roughMoney(l.baseline + build)}` : ""}; MLO {roughMoney(p.fee)}, of which {roughMoney(p.feeCapability)} for new capabilities.
          </p>
          <AlternativesBars bars={bars} />
          <p className="text-fg-mid text-[13px] leading-snug" data-member-today="">
            {Math.round(vsToday) === 0
              ? "The MLO costs the same as today's in-scope budget, new capabilities included."
              : `${roughMoney(Math.abs(vsToday))} a year ${vsToday > 0 ? "below" : "above"} today's in-scope budget (${Math.abs(Math.round((vsToday / (l.baseline || 1)) * 100))}% ${vsToday > 0 ? "below" : "above"}), new capabilities included.`}
          </p>
        </Panel>
        {growth && gap !== null && (
          <Panel
            title="Economics of growth"
            testId="growth"
            foot={`${roughMoney(Math.abs(gap))} annual ${gap >= 0 ? "advantage" : "premium"} at ${Math.round(growth.demandGrowth)}% growth`}
          >
            <p className="sr-only">
              Annual expenditure as operating demand grows: at {Math.round(growth.demandGrowth)}% growth, conventional operations {roughMoney(growth.atGrowth.conventional)} and the MLO {roughMoney(growth.atGrowth.mlo)}.{" "}
              {growth.curve.map((c) => `${c.growth}%: conventional ${roughMoney(c.conventional)}, MLO ${roughMoney(c.mlo)}`).join("; ")}.
            </p>
            <GrowthChart growth={growth} />
            <p className="text-fg-mid text-[13px] leading-snug">
              Increase in operating workload. Today&apos;s spend grows with {Math.round(growth.variableShareBaseline)}% of it; the MLO fee with {Math.round(growth.variableShareMlo)}%. Illustrative and linear.
            </p>
          </Panel>
        )}
      </div>
  );
}

function MemberLevers({ result }: { result: R }) {
  return (
    <div className="grid grid-cols-1 gap-5">
      <MemberCharts result={result} />
      <div className="rounded-2xl bg-[#eef2fb] px-4 py-3" data-member-sentence="">
        <h3 className="text-fg text-[15px] font-semibold">Member advantage</h3>
        <p className="text-fg-mid mt-0.5 text-[14px]">Lower operating spend. Expanded capabilities. Greater potential profitability and scalability.</p>
      </div>
      <p className="text-fg-mid text-[12px] leading-snug">
        The Value Capture Premium is a contracted fee, not a dollar measure of the benefit received. The Capability Dividend is the broader value of those capabilities: enterprise AI and intelligence, legal engineering and managed operations.
      </p>
    </div>
  );
}

// ----- 3 Service Economics, three levers (engine 05.08) -----

const pctText = (n: number | null) => (n === null ? "N/A" : `${Number(n.toFixed(1))}%`);

/**
 * Firm-MSO Economics under the three levers (Ralph's Builder brief,
 * 2026-12-16): the fee against the delivery cost at launch, at the end of the
 * transformation and in Year 5, with the gross margin between them; then one
 * representative member's cumulative cash from signing, its deepest point and
 * the month it pays back. Both read from the result, nothing calculated here.
 */
export function ServiceCharts({ result }: { result: R }) {
  const l = result.levers!;
  // Mix-weighted, the period can carry float noise (9.000000000000002).
  const months = Math.round(l.transformationMonths);
  const pts = [
    { key: "inception", label: "At launch", p: l.inception },
    { key: "after", label: `After ${months} months`, p: l.afterTransformation },
    { key: "year5", label: "Year 5", p: l.year5 },
  ] as const;
  const fee = pts.map((c) => c.p.fee);
  const cost = pts.map((c) => c.p.cost);
  const existingFall = l.inception.costExisting > 0 ? Math.round((1 - l.afterTransformation.costExisting / l.inception.costExisting) * 100) : null;
  const totalFall = l.inception.cost > 0 ? Math.round((1 - l.afterTransformation.cost / l.inception.cost) * 100) : null;

  const bySize = result.metrics?.bySize;
  const size: FirmSize | null = bySize?.medium ? "medium" : (FIRM_SIZES.find((s) => bySize?.[s]) ?? null);
  const e = size ? bySize![size]! : null;
  const cash = e ? e.cumulative.slice(e.signMonth - 1) : [];
  const peakAge = e && e.peakMonth !== null ? e.peakMonth - e.signMonth + 1 : null;
  const payback = e?.paybackAge ?? null;
  const monthTicks = cash.map((_, i) => i).filter((i) => i === 0 || (i + 1) % 12 === 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Panel
        title="Contracted fee against delivery cost"
        testId="service-margin"
        foot={
          <span>
            Gross margin {pts.map((c) => `${pctText(c.p.margin)} ${c.label.toLowerCase().replace("year 5", "in Year 5")}`).join(", ")}.
          </span>
        }
      >
        <div role="img" aria-label={`Firm-MSO annual fee and delivery cost, mix-weighted. ${pts.map((c) => `${c.label}: fee ${roughMoney(c.p.fee)}, cost ${roughMoney(c.p.cost)}, margin ${pctText(c.p.margin)}`).join("; ")}.`}>
          <LineChart
            x={pts.map((c) => c.label)}
            series={[
              { label: "Fee", values: fee, color: BLUE, endLabel: "Fee", pointLabels: (v) => roughMoney(v) },
              { label: "Delivery cost", values: cost, color: GREY, endLabel: "Delivery cost", pointLabels: (v) => roughMoney(v) },
            ]}
            gap={[0, 1]}
            fmt={roughMoney}
          />
        </div>
        <ul aria-hidden="true" className="text-fg-mid flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          <li className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4" style={{ background: BLUE }} />
            Annual fee
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4" style={{ background: GREY }} />
            Direct delivery cost
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm bg-[#e1f1ec]" />
            Gross margin
          </li>
        </ul>
      </Panel>
      {e && (
        <Panel
          title={`One member firm's cumulative cash, from signing (${SIZE_LABEL[size!].toLowerCase()})`}
          testId="service-payback"
          foot={payback !== null ? <span>Pays back in month {payback} after signing</span> : <span>Not paid back within 60 months</span>}
        >
          <div
            role="img"
            aria-label={`Cumulative member cash for one ${SIZE_LABEL[size!].toLowerCase()}, from signing: deepest point ${roughMoney(-e.peakCash)}${peakAge !== null ? ` in month ${peakAge}` : ""}; ${payback !== null ? `paid back in month ${payback}` : "not paid back within 60 months"}; ${roughMoney(cash[cash.length - 1] ?? 0)} by month ${cash.length}.`}
          >
            <LineChart
              x={cash.map((_, i) => `Month ${i + 1}`)}
              ticks={monthTicks}
              zero
              series={[{ label: "Cumulative cash", values: cash, color: TEAL, area: true }]}
              marks={[
                ...(peakAge !== null ? [{ at: peakAge - 1, value: -e.peakCash, text: `${roughMoney(-e.peakCash)}, month ${peakAge}`, color: "#8b2525", below: true }] : []),
                ...(payback !== null && cash[payback - 1] !== undefined ? [{ at: payback - 1, value: cash[payback - 1], text: `Paid back, month ${payback}`, color: TEAL, below: true }] : []),
              ]}
              fmt={roughMoney}
            />
          </div>
        </Panel>
      )}
      <p className="text-fg-mid text-[13px] leading-snug lg:col-span-2" data-efficiency-note="">
        Mix-weighted Firm-MSO at full scope, before Spaarke central cost; at launch and after the transformation, one month annualized.
        {existingFall !== null && totalFall !== null
          ? ` The process efficiency gain lowers the cost of the firm's existing operations by ${existingFall}% over the transformation; total delivery cost, which also carries new capabilities and assurance, falls ${totalFall}%.`
          : ""}
        {e ? ` Member cash counts the launch cost, working capital and cash collected less delivery cost, once each.` : ""}
      </p>
    </div>
  );
}

function ServiceLevers({ result }: { result: R }) {
  const l = result.levers!;
  const months = Math.round(l.transformationMonths);
  const cols = [
    { key: "inception", label: "At launch", p: l.inception },
    { key: "after", label: `After ${months} months`, p: l.afterTransformation },
    { key: "year5", label: "Year 5", p: l.year5 },
  ] as const;
  const rows: { label: string; values: string[] }[] = [
    { label: "Revenue: existing operations", values: cols.map((c) => roughMoney(c.p.feeExisting)) },
    { label: "Revenue: new capabilities", values: cols.map((c) => roughMoney(c.p.feeCapability)) },
    { label: "Delivery cost: existing operations", values: cols.map((c) => roughMoney(-c.p.costExisting)) },
    { label: "Delivery cost: new capabilities and assurance", values: cols.map((c) => roughMoney(-(c.p.costCapability + c.p.costOther))) },
    { label: "Gross profit", values: cols.map((c) => roughMoney(c.p.grossProfit)) },
    { label: "Gross margin", values: cols.map((c) => pctText(c.p.margin)) },
  ];
  return (
    <div className="grid grid-cols-1 gap-5">
      <ServiceCharts result={result} />
      <div className="rounded-2xl bg-[#eef2fb] px-4 py-3" data-service-sentence="">
        <p className="text-[14px] font-medium text-[#1f3f99]">A repeatable member investment pays back; the recurring margin after it funds the network&apos;s growth.</p>
      </div>
      <details className="text-[13px]" data-service-table="">
        <summary className="text-fg-mid min-h-8 cursor-pointer py-1 font-medium hover:text-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
          Show the data
        </summary>
        <DataTable caption="Firm-MSO annual economics, average across firm sizes" head={cols.map((c) => c.label)} rows={rows} />
      </details>
    </div>
  );
}

/** A plain table with a row header and labelled columns, for a chart's "Show the data". */
function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: { label: string; values: string[] }[] }) {
  return (
    <div role="region" aria-label={`${caption}, scrolls sideways`} tabIndex={0} className="mt-2 overflow-x-auto focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
      <table className="w-full border-collapse text-[13px] tabular-nums">
        <caption className="text-fg-mid pb-2 text-left">{caption}</caption>
        <thead>
          <tr className="bg-[#f6f6f4]">
            <th scope="col" className="text-fg-mid px-2.5 py-2 text-left font-medium">
              <span className="sr-only">Line</span>
            </th>
            {head.map((h) => (
              <th key={h} scope="col" className="text-fg-mid px-2.5 py-2 text-right font-medium whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-line border-b last:border-b-0">
              <th scope="row" className="text-fg px-2.5 py-2 text-left font-normal">
                {r.label}
              </th>
              {r.values.map((c, j) => (
                <td key={j} className="text-fg px-2.5 py-2 text-right whitespace-nowrap">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ----- 3 Service Economics -----

function ServiceExhibit({ result }: { result: R }) {
  const m1 = metric(msoMaturity, result, "msoMargin1");
  const m5 = metric(msoMaturity, result, "msoMargin5");
  const change = metric(summaryUnitEconomics, result, "msoMarginChange");
  const costShare = metric(summaryUnitEconomics, result, "msoCostShare1");
  const cost = costShare && typeof costShare.value === "number" ? Math.max(0, Math.min(100, costShare.value)) : null;
  return (
    <div className="grid grid-cols-1 gap-4">
      <Title>Firm-MSO margin maturity</Title>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {m1 && <Figure label="Year 1 gross margin" text={m1.text} note="Mix-weighted Firm-MSO, before central cost" testId="margin1" />}
        {m5 && <Figure label="Year 5 gross margin" text={m5.text} note={change && typeof change.value === "number" ? change.text : "Target"} testId="margin5" />}
      </div>
      {cost !== null && m1 && (
        <figure className="m-0" aria-label={`Year 1: delivery cost ${costShare!.text} of the fee, gross margin ${m1.text}`}>
          <div aria-hidden="true" className="flex h-3 overflow-hidden rounded-full bg-[#0f7a6a]">
            <div style={{ width: `${cost}%` }} className="bg-[#8a94a6]" />
          </div>
          <figcaption className="mt-1.5 flex justify-between text-[13px]">
            <span className="text-fg-mid">Delivery cost {costShare!.text}</span>
            <span className="text-[#0b5f52]">Gross margin {m1.text}</span>
          </figcaption>
        </figure>
      )}
      <Chart exhibit={msoMaturity} result={result} />
      <p className="text-[14px] font-medium text-[#1f3f99]">Managed Capability Assurance keeps service capacity, quality and access to human expertise in place as costs fall.</p>
      <Data exhibit={msoMaturity} result={result} />
    </div>
  );
}

// ----- 4 Enterprise Scale -----

/**
 * Enterprise Scale (Ralph's Builder brief, 2026-12-16): the operating network
 * at each year end, then revenue and Spaarke's central cost indexed to the
 * first year with revenue, so the gap in their growth reads directly. Signed,
 * exits and the dollar figures are in the data. Read from the result.
 */
export function ScaleCharts({ result }: { result: R }) {
  const annual = result.network.annual;
  const live = annual.map((y) => y.live);
  const revenue = annual.map((y) => y.revenue);
  const central = annual.map((y) => y.central);
  const first = annual.findIndex((y) => y.revenue > 0 && y.central > 0);
  const index = (xs: number[]) => xs.map((v, i) => (first >= 0 && i >= first ? v / xs[first] : null));
  const rIdx = index(revenue);
  const cIdx = index(central);
  const times = (x: number | null | undefined) => (x === null || x === undefined ? "N/A" : x >= 10 ? `${Math.round(x)}×` : `${Number(x.toFixed(1))}×`);
  const share = revenue[4] > 0 ? Math.round((central[4] / revenue[4]) * 100) : null;
  const signed = result.metrics?.years?.reduce((t, y) => t + (y.signed ?? 0), 0) ?? null;
  // Engine 05.18: the acquisition pace, when it moved anything, flagged where it outruns onboarding capacity or the funnel's expected signings.
  const pace = result.acquisitionPace && result.acquisitionPace.pace !== 0 && result.acquisitionPace.appliedTo ? result.acquisitionPace : null;
  const what = pace?.appliedTo === "launches" ? "Launches" : "Signings";
  const years = (ys: number[]) => `Year${ys.length > 1 ? "s" : ""} ${ys.join(", ")}`;
  const limits = pace
    ? [
        pace.overOnboardingCapacity.length > 0 ? `onboarding capacity in ${years(pace.overOnboardingCapacity)}` : null,
        pace.overFunnel.length > 0 ? `the funnel's expected signings in ${years(pace.overFunnel)}` : null,
      ].filter((x): x is string => x !== null)
    : [];
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Panel
        title="Operating Firm-MSOs at year end"
        testId="scale-network"
        foot={
          <span>
            {live[4]} operating by the end of Year 5{signed !== null && signed !== live[4] ? `, of ${signed} signed over five years` : ""}
          </span>
        }
      >
        <div role="img" aria-label={`Operating Firm-MSOs at year end, Years 1 to 5: ${live.join(", ")}.`}>
          <LineChart x={YEARS} series={[{ label: "Operating Firm-MSOs", values: live, color: BLUE, area: true, pointLabels: (v) => String(Math.round(v)) }]} fmt={(v) => String(Math.round(v))} />
        </div>
      </Panel>
      {first >= 0 && first < 4 && (
        <Panel
          title={`Revenue and central cost, indexed to Year ${first + 1}`}
          testId="scale-leverage"
          foot={<span>{share !== null ? `Central cost is ${share}% of revenue in Year 5` : "Central cost share not defined"}</span>}
        >
          <div role="img" aria-label={`From Year ${first + 1} to Year 5, MLO service revenue grows ${times(rIdx[4])} and Spaarke central cost grows ${times(cIdx[4])}.`}>
            <LineChart
              x={YEARS}
              series={[
                { label: "Revenue", values: rIdx, color: BLUE, endLabel: `Revenue ${times(rIdx[4])}` },
                { label: "Central cost", values: cIdx, color: GREY, endLabel: `Central cost ${times(cIdx[4])}` },
              ]}
              fmt={(v) => times(v)}
            />
          </div>
        </Panel>
      )}
      {pace && (
        <p className="text-fg text-[14px] leading-snug lg:col-span-2" data-pace="">
          At {pace.pace > 0 ? "+" : ""}
          {pace.pace}% pace, {what.toLowerCase()} by year move from {pace.before.join(", ")} to {pace.after.join(", ")}
          {pace.dropped > 0 ? `; ${pace.dropped} move past Year 5 and out of the plan.` : ", with the five-year total kept."}
          {limits.length > 0 && (
            <span className="font-medium text-[#8b2525]" data-pace-infeasible="">
              {" "}
              Not feasible at this pace: {what.toLowerCase()} exceed {limits.join(" and ")}.
            </span>
          )}
        </p>
      )}
      <div className="grid grid-cols-1 gap-1 lg:col-span-2">
        <p className="text-fg-mid text-[13px] leading-snug">
          Delivery cost sits in each Firm-MSO and grows with its workload; Spaarke&apos;s central team supports the whole network. Year 1 = 1× is the first year with both revenue and central cost.
        </p>
        <YearTable
          caption="Operating network, revenue and central cost by year"
          rows={[
            ...(pace ? [{ label: `${what} in the year, before the pace`, values: pace.before.map(String) }] : []),
            ...(result.metrics?.years ? [{ label: "Firms signed in the year", values: result.metrics.years.map((y) => String(y.signed ?? 0)) }] : []),
            { label: "Firm-MSOs launched", values: annual.map((y) => String(y.launches)) },
            { label: "Exits", values: annual.map((y) => String(y.exits)) },
            { label: "Operating Firm-MSOs at year end", values: live.map(String) },
            ...(result.metrics?.years ? [{ label: "Signed, not yet live, at year end", values: result.metrics.years.map((y) => String(y.signedNotLive ?? 0)) }] : []),
            { label: "MLO service revenue", values: revenue.map(roughMoney) },
            ...(result.metrics?.years ? [{ label: "ARR at year end", values: result.metrics.years.map((y) => roughMoney(y.arr)) }] : []),
            { label: "Spaarke central cost", values: central.map(roughMoney) },
            { label: "Central cost, share of revenue", values: annual.map((y) => (y.revenue > 0 ? `${Math.round((y.central / y.revenue) * 100)}%` : "N/A")) },
            { label: "EBITDA", values: annual.map((y) => roughMoney(y.ebitda)) },
          ]}
        />
      </div>
    </div>
  );
}

function ScaleExhibit({ result }: { result: R }) {
  return (
    <div className="grid grid-cols-1 gap-5">
      <ScaleCharts result={result} />
      <div className="rounded-2xl bg-[#eef2fb] px-4 py-3" data-scale-sentence="">
        <p className="text-[14px] font-medium text-[#1f3f99]">Recurring member economics and reusable capabilities, not only new members, drive the enterprise&apos;s operating leverage.</p>
      </div>
    </div>
  );
}

// ----- 5 Financial Sustainability -----

/** One case for Step 5's comparison: the set's Downside, Plan or Upside Case (or the investor's own scenario) with the investor's capital. */
export type FundingCase = { id: string; label: string; result: R; own?: boolean };

const CASE_COLORS = ["#b45309", "#1f2937", TEAL, "#7c3aed"];
const STATUS_TEXT: Record<string, string> = { funded: "Funded", "additional-funding": "Needs more capital", "not-sustainable": "Not sustainable in five years" };
const monthText = (m: number | null | undefined) => (m === null || m === undefined ? "Not within 60 months" : `Month ${m}`);

/**
 * The capital tested across the cases (Ralph, 2026-12-16): one chart of the
 * monthly cash balance for each case against the minimum reserve, and a table
 * of the funding need, the lowest cash and the month operating cash flow turns
 * positive and stays positive. The same capital in every case, so the rows
 * show whether it carries the plan when the plan runs slow or fast.
 */
export function FundingCases({ cases }: { cases: FundingCase[] }) {
  if (cases.length === 0) return null;
  const reserve = cases[0].result.network.funding.minimumLiquidity ?? 0;
  const months = cases[0].result.network.rows.map((_, i) => `Month ${i + 1}`);
  const ticks = months.map((_, i) => i).filter((i) => i === 0 || (i + 1) % 12 === 0);
  // Each case keeps its color (Downside amber, Plan dark, Upside teal); the investor's own scenario is blue.
  const caseColor = (label: string) => (/downside/i.test(label) ? CASE_COLORS[0] : /upside/i.test(label) ? CASE_COLORS[2] : /plan/i.test(label) ? CASE_COLORS[1] : CASE_COLORS[3]);
  const lines = cases.map((c) => ({ ...c, color: c.own ? BLUE : caseColor(c.label) }));
  const rows = lines.map((c) => {
    const f = c.result.network.funding;
    const a = capitalAssessment(c.result);
    return { c, f, a };
  });
  const lowest = rows.reduce((m, r) => (r.f.troughCash < m.f.troughCash ? r : m), rows[0]);
  return (
    <div className="grid grid-cols-1 gap-3" data-funding-cases="">
      <figure className="border-line m-0 grid min-w-0 content-start gap-3 rounded-2xl border bg-white p-4" data-member-panel="funding-cases">
        <figcaption className="text-fg text-[16px] font-semibold">Cash balance by case, with your capital</figcaption>
        <div
          role="img"
          aria-label={`Monthly cash balance over 60 months against the ${roughMoney(reserve)} minimum reserve. ${rows
            .map((r) => `${r.c.label}: lowest ${roughMoney(r.f.troughCash)} in month ${r.f.troughMonth}`)
            .join("; ")}.`}
        >
          <LineChart
            x={months}
            ticks={ticks}
            series={[
              ...lines.map((c) => ({ label: c.label, values: c.result.network.rows.map((m) => m.cash), color: c.color, width: c.own ? 3 : 2 })),
              ...(reserve > 0 ? [{ label: "Minimum reserve", values: months.map(() => reserve), color: GREY, dash: true }] : []),
            ]}
            marks={[{ at: lowest.f.troughMonth - 1, value: lowest.f.troughCash, text: `Lowest ${roughMoney(lowest.f.troughCash)}`, color: lowest.c.own ? BLUE : lines[rows.indexOf(lowest)].color, below: true }]}
            fmt={roughMoney}
            zero
          />
        </div>
        <ul aria-hidden="true" className="text-fg-mid flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          {lines.map((c) => (
            <li key={c.id} className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4" style={{ background: c.color }} />
              {c.label}
            </li>
          ))}
          {reserve > 0 && (
            <li className="inline-flex items-center gap-1.5">
              <span className="inline-block w-4 border-t-2 border-dashed" style={{ borderColor: GREY }} />
              Minimum reserve
            </li>
          )}
        </ul>
      </figure>
      <div role="region" aria-label="Funding by case, scrolls sideways" tabIndex={0} className="overflow-x-auto focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none" data-funding-table="">
        <table className="w-full border-collapse text-[14px] tabular-nums">
          <caption className="text-fg-mid pb-2 text-left text-[13px]">The same capital in every case: funding need, lowest cash and sustained cash flow</caption>
          <thead>
            <tr className="bg-[#f6f6f4]">
              <th scope="col" className="text-fg-mid px-2.5 py-2 text-left font-medium">Case</th>
              <th scope="col" className="text-fg-mid px-2.5 py-2 text-right font-medium whitespace-nowrap">Need before reserve</th>
              <th scope="col" className="text-fg-mid px-2.5 py-2 text-right font-medium whitespace-nowrap">Lowest cash</th>
              <th scope="col" className="text-fg-mid px-2.5 py-2 text-right font-medium whitespace-nowrap">Cash flow positive from</th>
              <th scope="col" className="text-fg-mid px-2.5 py-2 text-left font-medium whitespace-nowrap">Result</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ c, f, a }) => (
              <tr key={c.id} className="border-line border-b last:border-b-0" data-case={c.id}>
                <th scope="row" className={`text-fg px-2.5 py-2 text-left ${c.own ? "font-semibold" : "font-normal"}`}>
                  {c.label}
                </th>
                <td className="text-fg px-2.5 py-2 text-right whitespace-nowrap">{f.fundingToSustainability === null || f.fundingToSustainability === undefined ? "N/A" : roughMoney(f.fundingToSustainability)}</td>
                <td className="text-fg px-2.5 py-2 text-right whitespace-nowrap">
                  {roughMoney(f.troughCash)}, M{f.troughMonth}
                </td>
                <td className="text-fg px-2.5 py-2 text-right whitespace-nowrap">{monthText(f.firstSustainedPositiveMonth)}</td>
                <td className={`px-2.5 py-2 text-left font-medium whitespace-nowrap ${a.status === "funded" ? "text-[#14573a]" : a.status === "additional-funding" ? "text-[#7a3a06]" : "text-[#8b2525]"}`} data-status={a.status}>
                  {STATUS_TEXT[a.status]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SustainabilityExhibit({ result, cases }: { result: R; cases?: FundingCase[] }) {
  const need = metric(summaryCapital, result, "fundingToSustainability");
  const trough = metric(summaryCapital, result, "trough");
  const troughMonth = metric(summaryCapital, result, "troughMonth");
  const sustained = metric(summaryCapital, result, "sustainedMonth");
  const a = capitalAssessment(result);
  const tone = a.status === "funded" ? "border-[#1f7a4d]/35 bg-[#eef7f1] text-[#14573a]" : a.status === "additional-funding" ? "border-[#b45309]/40 bg-[#fdf6e7] text-[#7a3a06]" : "border-[#8b2525]/35 bg-[#fdf3f3] text-[#8b2525]";
  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {need && <Figure label="Need before reserve" text={need.text} note="Through modeled sustainability" testId="need" />}
        {trough && <Figure label="Minimum cash" text={trough.text} note={troughMonth ? `Lowest point: ${troughMonth.text}` : undefined} testId="trough" />}
        {sustained && <Figure label="Sustained cash flow" text={sustained.text} note="First month operating cash flow stays positive" testId="sustained" />}
      </div>
      <p className={`rounded-xl border px-3 py-2.5 text-[14px] ${tone}`} data-assessment={a.status}>
        <span className="font-semibold">{a.headline}.</span> <span className="text-fg">{a.detail}</span>
      </p>
      {cases && cases.length > 1 ? <FundingCases cases={cases} /> : <Chart exhibit={capitalMonthlyCash} result={result} only={["cash"]} />}
      <Data exhibit={capitalMonthlyCash} result={result} />
    </div>
  );
}

/** Step 5's monthly cash chart and its data, for Your Investment Case. */
export function CashChart({ result }: { result: R }) {
  return (
    <div className="grid grid-cols-1 gap-2">
      <Chart exhibit={capitalMonthlyCash} result={result} only={["cash"]} />
      <Data exhibit={capitalMonthlyCash} result={result} />
    </div>
  );
}

/** The stage's principal exhibit, from the draft's run. */
export function StageExhibit({ stage, result, cases }: { stage: JourneyStageId; result: R; inputs?: InvestorV5Inputs; cases?: FundingCase[] }) {
  switch (stage) {
    case "market":
      // The firm profiles and the five-year target (above, with the plan chooser) are the market stage's exhibits.
      return null;
    case "member":
      return result.levers ? <MemberLevers result={result} /> : <MemberExhibit result={result} />;
    case "service":
      return result.levers ? <ServiceLevers result={result} /> : <ServiceExhibit result={result} />;
    case "scale":
      return <ScaleExhibit result={result} />;
    case "sustainability":
      return <SustainabilityExhibit result={result} cases={cases} />;
    default:
      return null;
  }
}
