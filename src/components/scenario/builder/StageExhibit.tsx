"use client";

import type { ReactNode } from "react";
import { readExhibit } from "@/components/reports/ExhibitView";
import { SERIES_COLORS } from "@/components/reports/format";
import { SvgChart } from "@/components/reports/SvgChart";
import { capitalMonthlyCash } from "@/lib/reports/exhibits/capital-monthly-cash";
import { msoMaturity } from "@/lib/reports/exhibits/mso-maturity";
import { capitalAssessment, summaryCapital, summaryUnitEconomics } from "@/lib/reports/exhibits/summary-dashboard";
import type { ExhibitDef } from "@/lib/reports/types";
import type { JourneyStageId } from "@/lib/scenario/builder-journey";
import { FIRM_SIZES, type FirmSize, type InvestorV5Inputs } from "@/lib/scenario/commercial/types";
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
      <ul className="grid gap-3">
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
const pct = (n: number) => `${Number(n.toFixed(1))}%`;

/**
 * A size's profile: Medium on the base terms, Small and Large on their own
 * where the set has them. Read through the engine's derivation (05.07): when
 * a set derives revenue and spend from attorneys and cost shares, the stored
 * dollars are stale.
 */
function profileOf(inputs: InvestorV5Inputs, size: FirmSize) {
  const own = sizeInputs(withDerivedProfile(inputs), size);
  return { firmRevenue: own.firmRevenue, partners: own.partners };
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
 * The representative member firm of each size: its annual revenue and the
 * operating spend its Firm-MSO takes over (the comparable spend). The headline
 * share is the firms' spend against their revenue, rounded to the nearest 5%.
 */
export function MarketProfiles({ inputs, result = null }: { inputs: InvestorV5Inputs; result?: R | null }) {
  const rows = sizesOf(inputs).map((s) => ({ size: s, ...profileOf(inputs, s), spend: spendOf(inputs, result, s) }));
  const revenue = rows.reduce((t, r) => t + r.firmRevenue, 0);
  const spend = rows.reduce((t, r) => t + r.spend, 0);
  const share = revenue > 0 ? Math.round((spend / revenue) * 20) * 5 : null;
  return (
    <div>
      <Title>{share !== null ? `Our member firms spend approximately ${share}% of revenue on operations` : "Our member firms' operating spend"}</Title>
      <p className="text-fg-mid mt-1 text-[13px] leading-snug">
        One typical firm of each size: its annual revenue, and what it spends a year on the operations its Firm-MSO takes over. These firms are the same in every starting case.
      </p>
      <ul className={`mt-3 grid gap-3 ${cols(rows.length)}`} aria-label="Representative member firms">
        {rows.map((r) => (
          <li key={r.size} className={tile} data-profile={r.size}>
            <h4 className="text-fg text-[16px] font-semibold">{SIZE_TITLE[r.size]} - Operating Spend</h4>
            <p className={big} data-spend-line={r.size}>
              {roughMoney(r.firmRevenue)}
              <span className="sr-only"> annual revenue,</span> <span aria-hidden="true">→</span> {roughMoney(r.spend)}
              <span className="sr-only"> operating spend</span>
            </p>
            <p className="text-fg-mid text-[13px]">Annual revenue → annual operating spend</p>
            <p className="text-fg-mid mt-1 text-[13px]">
              {r.partners} equity partner{r.partners === 1 ? "" : "s"}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A donut of a few shares, with its own legend of values. */
function Donut({ title, note, parts, total, testId }: { title: string; note: string; parts: { size: FirmSize; value: number; text: string }[]; total: string; testId: string }) {
  const sum = parts.reduce((t, p) => t + p.value, 0);
  const R0 = 42;
  const C = 2 * Math.PI * R0;
  let start = 0;
  return (
    <figure className={`${tile} m-0`} data-portfolio={testId} aria-label={`${title}: ${total}. ${parts.map((p) => `${SIZE_NAME[p.size]} ${p.text}, ${pct(sum ? (p.value / sum) * 100 : 0)}`).join("; ")}`}>
      <figcaption>
        <p className="text-fg text-[16px] font-bold">{title}</p>
        <p className="text-fg-mid text-[12px] leading-snug">{note}</p>
      </figcaption>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <p className="font-display text-[clamp(40px,5vw,56px)] leading-none font-semibold tracking-[-0.02em] tabular-nums" data-total="">
          {total}
        </p>
        <div className="flex min-w-0 flex-wrap items-center gap-4">
          <svg viewBox="0 0 100 100" className="size-24 shrink-0 -rotate-90" aria-hidden="true">
            <circle cx="50" cy="50" r={R0} fill="none" stroke="#e3e8f4" strokeWidth="16" />
            {sum > 0 &&
              parts.map((p) => {
                const len = (p.value / sum) * C;
                const el = <circle key={p.size} cx="50" cy="50" r={R0} fill="none" stroke={SIZE_TONE[p.size]} strokeWidth="16" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-start} />;
                start += len;
                return el;
              })}
          </svg>
          <ul aria-hidden="true" className="space-y-1 text-[13px]">
            {parts.map((p) => (
              <li key={p.size} className="flex items-center gap-2" data-share={p.size}>
                <span className="inline-block size-2.5 shrink-0 rounded-sm" style={{ background: SIZE_TONE[p.size] }} />
                <span className="text-fg-mid w-[3.25rem]">{SIZE_NAME[p.size].replace(" firms", "")}</span>
                <span className="text-fg w-11 text-right font-semibold tabular-nums">{pct(sum ? (p.value / sum) * 100 : 0)}</span>
                <span className="text-fg-mid w-[3.75rem] text-right tabular-nums">{p.text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </figure>
  );
}

/** Network revenue by size and plan year, where the engine reports it (an optional output). */
type RevenueBySize = Partial<Record<FirmSize, number[]>>;

/**
 * The member portfolio by firm size: the number of member firms (Firm-MSOs
 * launched over five years) and, where the engine reports it, the Year 5
 * revenue they bring. Both read from the result, nothing calculated here.
 */
export function MemberPortfolio({ result, bySigning }: { result: R; bySigning: boolean }) {
  const sizes = result.sizes;
  if (!sizes) return null;
  const counts = FIRM_SIZES.map((s) => ({ size: s, value: (sizes.launchesByYear?.[s] ?? []).reduce((t, n) => t + n, 0) })).filter((p) => p.value > 0);
  const members = counts.reduce((t, p) => t + p.value, 0);
  const revenue = (sizes as { revenueByYear?: RevenueBySize }).revenueByYear;
  const y5 = revenue ? FIRM_SIZES.map((s) => ({ size: s, value: revenue[s]?.[4] ?? 0 })).filter((p) => p.value > 0) : [];
  const y5Total = y5.reduce((t, p) => t + p.value, 0);
  return (
    <div>
      <Title>Our 5 Year Target for Firm-MSO Members</Title>
      <p className="text-fg-mid mt-1 text-[13px] leading-snug">
        {bySigning ? "Set by the signing plan in Enterprise Scale. " : ""}Each size runs on its own terms, so its share of members and its share of fees differ.
      </p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {members > 0 && (
          <Donut
            title="Number of members"
            note="Firm-MSOs launched over five years, by firm size"
            parts={counts.map((p) => ({ ...p, text: `${p.value} firm${p.value === 1 ? "" : "s"}` }))}
            total={String(members)}
            testId="members"
          />
        )}
        {y5.length > 0 && (
          <Donut title="Total MLO service fees" note="Year 5, by firm size" parts={y5.map((p) => ({ ...p, text: roughMoney(p.value) }))} total={roughMoney(y5Total)} testId="revenue" />
        )}
      </div>
    </div>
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
              <th scope="col" className="text-fg-mid px-2.5 py-2 text-left font-medium" />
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
    <div className="grid gap-4">
      <div>
        <Title>Expected annual savings against today&apos;s spend</Title>
        <ul className="mt-3 grid gap-3 sm:grid-cols-3" data-member-savings="">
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
        <div className="grid gap-3">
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

// ----- 3 Service Economics -----

function ServiceExhibit({ result }: { result: R }) {
  const m1 = metric(msoMaturity, result, "msoMargin1");
  const m5 = metric(msoMaturity, result, "msoMargin5");
  const change = metric(summaryUnitEconomics, result, "msoMarginChange");
  const costShare = metric(summaryUnitEconomics, result, "msoCostShare1");
  const cost = costShare && typeof costShare.value === "number" ? Math.max(0, Math.min(100, costShare.value)) : null;
  return (
    <div className="grid gap-4">
      <Title>Firm-MSO margin maturity</Title>
      <div className="grid gap-3 sm:grid-cols-2">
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
 * Enterprise Scale (Ralph's review, 2026-12-14): the operating network at each
 * year end, one figure per year (no split by stage of activation), then the
 * network's revenue against Spaarke's central cost, the point that the
 * central team grows far more slowly than the network.
 */
function ScaleExhibit({ result }: { result: R }) {
  const annual = result.network.annual;
  const live = annual.map((y) => y.live);
  const revenue = annual.map((y) => y.revenue);
  const central = annual.map((y) => y.central);
  const share = (i: number) => (revenue[i] > 0 ? Math.round((central[i] / revenue[i]) * 100) : null);
  const first = annual.findIndex((y) => y.revenue > 0);
  const growth = (xs: number[]) => (first >= 0 && xs[first] > 0 ? xs[4] / xs[first] : null);
  const times = (x: number | null) => (x === null ? null : x >= 10 ? `${Math.round(x)} times` : `${Number(x.toFixed(1))} times`);
  const revenueGrowth = times(growth(revenue));
  const centralGrowth = times(growth(central));
  const s5 = share(4);
  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <Title>Operating Firm-MSOs at year end</Title>
        <p className="text-fg text-[15px]" data-network-sentence="">
          <span className="font-display text-[clamp(28px,3.4vw,36px)] font-semibold tabular-nums">{live[4]}</span> operating Firm-MSOs by the end of Year 5.
        </p>
        <div className="max-w-[760px]">
        <SvgChart
            label={`Operating Firm-MSOs at year end, Years 1 to 5: ${live.join(", ")}`}
            periods={YEARS}
            series={[{ label: "Operating Firm-MSOs", kind: "bar", values: live, color: "#3d63c4" }]}
            unit="count"
            compact
            dataLabels
            viewWidth={760}
          />
        </div>
      </div>
      <div className="grid gap-3">
        <Title>The network grows; Spaarke&apos;s central team grows far more slowly</Title>
        <p className="text-fg-mid text-[13px] leading-snug">
          Delivery cost sits in each Firm-MSO. The central team has room to support the first Firm-MSOs in its first two years, then grows with the plan.
        </p>
        <div className="max-w-[760px]">
        <SvgChart
            label="MLO service revenue and Spaarke central cost, Years 1 to 5"
            periods={YEARS}
            series={[
              { label: "MLO service revenue", kind: "bar", values: revenue, color: "#3d63c4" },
              { label: "Spaarke central cost", kind: "bar", values: central, color: "#8a94a6" },
            ]}
            unit="usd"
            compact
            viewWidth={760}
          />
        </div>
        <ul aria-hidden="true" className="text-fg-mid -mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          <li className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm bg-[#3d63c4]" />
            MLO service revenue
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm bg-[#8a94a6]" />
            Spaarke central cost
          </li>
        </ul>
        {revenueGrowth && centralGrowth && (
          <p className="text-[14px]" data-scale-sentence="">
            From Year {first + 1} to Year 5, MLO service revenue grows {revenueGrowth} while Spaarke&apos;s central cost grows {centralGrowth}
            {s5 !== null ? `, to ${s5}% of revenue in Year 5.` : "."}
          </p>
        )}
      </div>
      <YearTable
        caption="Operating network, revenue and central cost by year"
        rows={[
          { label: "Operating Firm-MSOs at year end", values: live.map(String) },
          { label: "MLO service revenue", values: revenue.map(roughMoney) },
          { label: "Spaarke central cost", values: central.map(roughMoney) },
        ]}
      />
    </div>
  );
}

// ----- 5 Financial Sustainability -----

function SustainabilityExhibit({ result }: { result: R }) {
  const need = metric(summaryCapital, result, "fundingToSustainability");
  const selected = metric(summaryCapital, result, "capitalSelected");
  const trough = metric(summaryCapital, result, "trough");
  const troughMonth = metric(summaryCapital, result, "troughMonth");
  const sustained = metric(summaryCapital, result, "sustainedMonth");
  const a = capitalAssessment(result);
  const tone = a.status === "funded" ? "border-[#1f7a4d]/35 bg-[#eef7f1] text-[#14573a]" : a.status === "additional-funding" ? "border-[#b45309]/40 bg-[#fdf6e7] text-[#7a3a06]" : "border-[#8b2525]/35 bg-[#fdf3f3] text-[#8b2525]";
  const bars = [
    need && typeof need.value === "number" ? { label: "Funding need through sustainability, before reserve", value: need.value, text: need.text, tone: "#8a94a6" } : null,
    selected && typeof selected.value === "number" ? { label: "Selected capitalization", value: selected.value, text: selected.text, tone: "#3d63c4" } : null,
  ].filter((b): b is NonNullable<typeof b> => b !== null);
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {need && <Figure label="Need before reserve" text={need.text} note="Through modeled sustainability" testId="need" />}
        {trough && <Figure label="Minimum cash" text={trough.text} note={troughMonth ? `Lowest point: ${troughMonth.text}` : undefined} testId="trough" />}
        {sustained && <Figure label="Sustained cash flow" text={sustained.text} note="First month operating cash flow stays positive" testId="sustained" />}
      </div>
      <p className={`rounded-xl border px-3 py-2.5 text-[14px] ${tone}`} data-assessment={a.status}>
        <span className="font-semibold">{a.headline}.</span> <span className="text-fg">{a.detail}</span>
      </p>
      {bars.length > 0 && (
        <>
          <Title>Funding need against selected capital</Title>
          <Bars label="Funding need against selected capital" rows={bars} />
        </>
      )}
      <Chart exhibit={capitalMonthlyCash} result={result} only={["cash"]} />
      <Data exhibit={capitalMonthlyCash} result={result} />
    </div>
  );
}

/** The stage's principal exhibit, from the draft's run. */
export function StageExhibit({ stage, result }: { stage: JourneyStageId; result: R; inputs?: InvestorV5Inputs }) {
  switch (stage) {
    case "market":
      // The firm profiles and the five-year target (above, with the plan chooser) are the market stage's exhibits.
      return null;
    case "member":
      return <MemberExhibit result={result} />;
    case "service":
      return <ServiceExhibit result={result} />;
    case "scale":
      return <ScaleExhibit result={result} />;
    case "sustainability":
      return <SustainabilityExhibit result={result} />;
    default:
      return null;
  }
}
