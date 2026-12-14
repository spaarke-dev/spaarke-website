"use client";

import type { ReactNode } from "react";
import { readExhibit } from "@/components/reports/ExhibitView";
import { formatUnit, SERIES_COLORS } from "@/components/reports/format";
import { SvgChart } from "@/components/reports/SvgChart";
import { capitalMonthlyCash } from "@/lib/reports/exhibits/capital-monthly-cash";
import { memberFiveYearAlternatives } from "@/lib/reports/exhibits/member-alternatives";
import { memberFeeBridge } from "@/lib/reports/exhibits/member-fee-bridge";
import { memberValueCapture } from "@/lib/reports/exhibits/member-value-capture";
import { msoMaturity } from "@/lib/reports/exhibits/mso-maturity";
import { capitalAssessment, summaryCapital, summaryNetwork, summaryUnitEconomics } from "@/lib/reports/exhibits/summary-dashboard";
import type { ExhibitDef } from "@/lib/reports/types";
import type { JourneyStageId } from "@/lib/scenario/builder-journey";
import { FIRM_SIZES, type FirmSize, type InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";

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
const SIZE_TONE: Record<FirmSize, string> = { small: "#2f4fa8", medium: "#7f9be0", large: "#c3d0f0" };

/** A size's profile as entered: Medium on the base terms, Small and Large on their own where the set has them. */
function profileOf(inputs: InvestorV5Inputs, size: FirmSize) {
  const own = size === "medium" ? undefined : inputs.firmSizes?.[size];
  return { firmRevenue: own?.firmRevenue ?? inputs.firmRevenue, partners: own?.partners ?? inputs.partners };
}

export function MarketProfiles({ inputs }: { inputs: InvestorV5Inputs }) {
  const sizes = FIRM_SIZES.filter((s) => s === "medium" || Boolean(inputs.firmSizes?.[s]));
  return (
    <ul className={`grid gap-3 ${sizes.length === 3 ? "sm:grid-cols-3" : sizes.length === 2 ? "sm:grid-cols-2" : ""}`} aria-label="Representative member firms">
      {sizes.map((s) => {
        const p = profileOf(inputs, s);
        return (
          <li key={s} className={tile} data-profile={s}>
            <p className="text-fg-mid text-[13px] font-medium">{SIZE_NAME[s]}</p>
            <p className={big}>{formatUnit("usd", p.firmRevenue)}</p>
            <p className="text-fg-mid text-[13px]">
              Annual revenue, {p.partners} equity partner{p.partners === 1 ? "" : "s"}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

/** The portfolio mix the engine applied: the mix shares, or under signings by size each size's share of all signings. */
export function MixBar({ result, bySigning }: { result: R; bySigning: boolean }) {
  const w = result.sizes?.weights ?? { small: 0, medium: 100, large: 0 };
  const parts = FIRM_SIZES.map((s) => ({ size: s, share: w[s] ?? 0 })).filter((p) => p.share > 0);
  const text = (n: number) => `${Number(n.toFixed(1))}%`;
  return (
    <figure className="m-0" aria-label={`Portfolio mix: ${parts.map((p) => `${SIZE_NAME[p.size]} ${text(p.share)}`).join(", ")}`}>
      <div aria-hidden="true" className="flex h-4 overflow-hidden rounded-full">
        {parts.map((p) => (
          <div key={p.size} style={{ width: `${p.share}%`, background: SIZE_TONE[p.size] }} />
        ))}
      </div>
      <figcaption className="text-fg-mid mt-1.5 flex flex-wrap justify-between gap-x-4 text-[13px]">
        {parts.map((p) => (
          <span key={p.size} data-mix={p.size}>
            {SIZE_NAME[p.size].replace(" firms", "")} {text(p.share)}
          </span>
        ))}
      </figcaption>
      {bySigning && <p className="text-fg-mid mt-1 text-[12px]">Each size&apos;s share of all signings over five years, set by the signing plan in Enterprise Scale.</p>}
    </figure>
  );
}

function MarketExhibit({ result }: { result: R }) {
  const spend = metric(memberFeeBridge, result, "comparableBaseline");
  const fee = metric(memberValueCapture, result, "vcpPercent");
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {spend && <Figure label="Comparable spend today, weighted by the mix" text={spend.text} note="What a member firm spends a year on the work its Firm-MSO takes over" testId="comparable" />}
      {fee && <Figure label="Value Capture Premium, Year 1" text={fee.text} note="The fee against that spend (analysis, not revenue)" testId="vcp" />}
    </div>
  );
}

// ----- 2 Member Value -----

function MemberExhibit({ result }: { result: R }) {
  const read = readExhibit(memberFiveYearAlternatives, result);
  const at = (id: string) => {
    const i = memberFiveYearAlternatives.series.findIndex((s) => s.seriesId === id);
    const v = i >= 0 ? read.series[i].values[0] : null;
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  };
  const rows = [
    { id: "statusQuo", label: "Current comparable spend", tone: "#8a94a6" },
    { id: "mlo", label: "Managed Legal Operations fee and transition", tone: "#3d63c4" },
    { id: "internalBuild", label: "Build equivalent capabilities", tone: "#c08a2e" },
  ]
    .map((r) => ({ ...r, value: at(r.id) }))
    .filter((r): r is typeof r & { value: number } => r.value !== null && (r.id !== "internalBuild" || r.value > 0))
    .map((r) => ({ label: r.label, value: r.value, text: formatUnit("usd-k", r.value), tone: r.tone }));
  return (
    <div className="grid gap-4">
      <Title>The commercial exchange, Year 1</Title>
      <Bars label="The commercial exchange, Year 1" rows={rows} />
      <Data exhibit={memberFiveYearAlternatives} result={result} />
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

function ScaleExhibit({ result }: { result: R }) {
  return (
    <div className="grid gap-4">
      <Title>Network growth: Firm-MSOs launched and operating</Title>
      <Chart exhibit={summaryNetwork} result={result} only={["launches", "live"]} />
      <Data exhibit={summaryNetwork} result={result} />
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
export function StageExhibit({ stage, result }: { stage: JourneyStageId; result: R }) {
  switch (stage) {
    case "market":
      return <MarketExhibit result={result} />;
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
