import type { ReactNode } from "react";
import { ANCHOR_SCROLL } from "./anchor";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { axisMoney, money, pct } from "@/components/scenario/format";
import { moneyK } from "@/lib/reports/executive-overview";
import { msoMemberPayback as paybackV1, msoMemberPaybackV2 as payback, primarySize, sizeLabel, type PitchSize } from "@/lib/reports/exhibits/pitch";
import { msoUnitEconomics as unit } from "@/lib/reports/exhibits/mso-unit-economics";
import { msoMaturity as maturity } from "@/lib/reports/exhibits/mso-maturity";
import { msoReleasedHours as released } from "@/lib/reports/exhibits/mso-released-hours";
import { hasMix, sizesIn } from "@/lib/reports/exhibits/firm-sizes";
import { millionTicks, SUMMARY_COLORS, textOf, valueOf } from "./SummaryDashboard";
import { ChartTable } from "./SummaryChartTable";
import type { ChartSeries } from "./SvgChart";

/**
 * The Firm-MSO Profitability report's Analysis (owner brief "03 Firm-MSO Profitability", revision 01,
 * 2026-12-16): four sections, each answering one question from the selected scenario. Read-only: no
 * controls, and no calculation of its own beyond sums and differences of canonical outputs. Every figure
 * is an existing exhibit metric or series (mso.member-payback, mso.unit-economics, mso.maturity,
 * mso.contract-year, mso.released-hours) or the engine output those exhibits select. Each section names
 * its segment, time basis and cost scope, and the bases are never mixed. Schedules stay on the Data tab.
 */

type R = InvestorV5Outputs;
type Tone = "plain" | "positive" | "negative";
const TONE: Record<Tone, string> = { plain: "text-fg", positive: "text-[#0f6b5f]", negative: "text-[#b42318]" };
const panel = "rounded-xl bg-[#eef2f7]";
const SIZES: PitchSize[] = ["small", "medium", "large"];
/** The Executive Summary payback panel's colors by size, so the two charts read alike. */
const SIZE_COLORS: Record<PitchSize, string> = { small: SUMMARY_COLORS.blueLight, medium: SUMMARY_COLORS.blue, large: SUMMARY_COLORS.blueDark };
/** $K at one decimal for bridge labels, as the exhibits' own tables show it, so a bridge's shown steps add up to its result. */
const bridgeK = (k: number) => money(Math.round(k * 10) / 10);
/** A percentage as shown (one decimal), back as a number, so differences of shown figures add up on the page. */
const shownPct = (x: number) => Math.round(x * 10) / 10;
const rows = (label: string, values: (number | null)[]): ChartSeries => ({ label, values, color: "#000", kind: "bar" });

function Section({ id, number, title, tagline, lead, children }: { id: string; number: string; title: string; tagline: string; lead: string; children: ReactNode }) {
  return (
    <section id={`exhibit-${id}`} data-exhibit={id} aria-labelledby={`mso-${number}`} className={`border-line min-w-0 ${ANCHOR_SCROLL} rounded-2xl border bg-white p-5 md:p-6`}>
      <p className="m-0 text-[12px] font-semibold tracking-[0.08em] text-[#2f4bc0] uppercase">Report {number}</p>
      <h3 id={`mso-${number}`} className="text-fg m-0 mt-1 text-[22px] leading-tight font-semibold">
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

const Kpis = ({ children, four = false }: { children: ReactNode; four?: boolean }) => <dl className={`m-0 grid gap-2 sm:grid-cols-2 ${four ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>{children}</dl>;
const Basis = ({ children }: { children: ReactNode }) => <p className="text-fg-mid m-0 text-[13px] leading-relaxed" data-basis="">{children}</p>;
const ChartTitle = ({ children }: { children: ReactNode }) => <h4 className="text-fg m-0 text-[16px] font-semibold">{children}</h4>;

function Legend({ items }: { items: { label: string; color: string; swatch?: "line" | "area" }[] }) {
  return (
    <ul className="text-fg-mid m-0 mt-1 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[14px]" aria-hidden="true">
      {items.map((l) => (
        <li key={l.label} className="flex items-center gap-1.5">
          <span className={`inline-block ${l.swatch === "area" ? "h-3 w-3 rounded-sm opacity-30" : "h-[3px] w-5 rounded-full"}`} style={{ background: l.color }} />
          {l.label}
        </li>
      ))}
    </ul>
  );
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-[14px]">
        <thead>
          <tr className="bg-[#1f2f57] text-white">
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row[0]} className={i % 2 ? "bg-white" : "bg-[#f3f5f9]"}>
              {row.map((c, j) =>
                j === 0 ? (
                  <th key={j} scope="row" className="text-fg px-3 py-2 font-medium">
                    {c}
                  </th>
                ) : (
                  <td key={j} className="text-fg px-3 py-2 tabular-nums">
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Axis ticks for a $K range: a 1, 2 or 5 step (so every label has at most one decimal) giving about ten intervals, always through zero. */
function kTicks(lo: number, hi: number): number[] {
  const span = Math.max(1, hi - lo);
  const raw = span / 10;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const out: number[] = [];
  for (let t = Math.floor(lo / step) * step; t <= Math.ceil(hi / step) * step + 1e-9; t += step) out.push(Math.round(t * 1000) / 1000);
  return out;
}

/** A bridge from a starting amount through deductions to a result, on a $K axis. Geometry only. */
function Bridge({ label, steps, height = 340 }: { label: string; steps: { name: string; k: number; kind: "start" | "less" | "end"; color: string }[]; height?: number }) {
  // Each bar's top and bottom in $K: start and end stand on zero; a deduction hangs from the running total.
  const bars: ((typeof steps)[number] & { hi: number; lo: number })[] = [];
  for (const s of steps) {
    const before = bars.length ? bars[bars.length - 1] : null;
    const from = before ? (before.kind === "less" ? before.lo : before.k) : 0;
    bars.push(s.kind === "less" ? { ...s, hi: from, lo: from - s.k } : { ...s, hi: Math.max(0, s.k), lo: Math.min(0, s.k) });
  }
  // Labels as shown: $0.1M once any step reaches $1M, else $0.1K; the largest deduction takes the rounding residual so the
  // shown steps add up to the shown result.
  const inMillions = Math.max(...steps.map((x) => Math.abs(x.k))) >= 999.5;
  const shown = (k: number) => (inMillions ? Math.round(k / 100) * 100 : Math.round(k * 10) / 10);
  const fmt = (k: number) => (inMillions ? `${k < 0 ? "-" : ""}$${(Math.abs(k) / 1000).toFixed(1)}M` : money(k));
  // Long step names wrap onto two lines so neighbors never overlap.
  const lines = (name: string): string[] => {
    if (name.length <= 13 || !name.includes(" ")) return [name];
    const cut = name.lastIndexOf(" ", Math.ceil(name.length / 2) + 3);
    const at = cut > 0 ? cut : name.indexOf(" ");
    return [name.slice(0, at), name.slice(at + 1)];
  };
  const labels = bars.map((b) => shown(b.kind === "less" ? -b.k : b.k));
  const less = bars.flatMap((b, i) => (b.kind === "less" ? [i] : []));
  if (bars[0]?.kind === "start" && bars[bars.length - 1]?.kind === "end" && less.length) {
    const big = less.reduce((a, i) => (bars[i].k > bars[a].k ? i : a));
    labels[big] = shown(labels[labels.length - 1] - labels[0] - less.filter((i) => i !== big).reduce((t, i) => t + labels[i], 0));
  }
  const ticks = kTicks(Math.min(0, ...bars.map((b) => b.lo)), Math.max(1, ...bars.map((b) => b.hi)));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1] || 1;
  const W = 640;
  const top = 40;
  const base = height - 48;
  const left = 78;
  const slot = (W - left - 16) / bars.length;
  const bw = Math.min(130, slot * 0.62);
  const y = (k: number) => base - ((k - lo) / (hi - lo)) * (base - top);
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="block h-auto w-full" role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={left} x2={W - 10} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#8a9099" : "#e3e6eb"} />
          <text x={left - 10} y={y(t) + 5} textAnchor="end" fontSize={14} className="fill-fg-mid">
            {axisMoney(t)}
          </text>
        </g>
      ))}
      {bars.map((b, i) => {
        const x = left + slot * i + (slot - bw) / 2;
        const next = bars[i + 1];
        const level = b.kind === "less" ? b.lo : b.k;
        return (
          <g key={b.name}>
            <rect x={x} y={y(b.hi)} width={bw} height={Math.max(1, y(b.lo) - y(b.hi))} rx={3} fill={b.color} />
            {next && <line x1={x + bw} x2={x + slot} y1={y(level)} y2={y(level)} stroke="#8a9099" strokeDasharray="5 4" />}
            <text x={x + bw / 2} y={y(b.hi) - 10} textAnchor="middle" fontSize={17} fontWeight={700} fill="currentColor">
              {fmt(labels[i])}
            </text>
            <text x={x + bw / 2} y={base + 24} textAnchor="middle" fontSize={14} fill="currentColor">
              {lines(b.name).map((t, j) => (
                <tspan key={t} x={x + bw / 2} dy={j === 0 ? 0 : 17}>
                  {t}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ------------------------------------------------------------------ 01

/** Cumulative cash of one Firm-MSO of each size from signing, with the zero line and the main size's recovery. Geometry only. */
function CashRecoveryChart({ result }: { result: R }) {
  const main = primarySize(result);
  const lines = SIZES.map((s) => ({ size: s, values: payback.series.find((x) => x.seriesId === s)!.values(result) })).filter((l) => l.values.some((v) => v !== null));
  if (!lines.length) return null;
  const all = lines.flatMap((l) => l.values.filter((v): v is number => v !== null));
  const ticks = kTicks(Math.min(0, ...all), Math.max(0, ...all));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1] || 1;
  const n = payback.periods.length;
  const W = 640;
  const H = 360;
  const top = 24;
  const base = H - 64;
  const left = 78;
  const right = W - 76;
  const x = (m: number) => left + ((m - 1) / (n - 1)) * (right - left);
  const y = (k: number) => base - ((k - lo) / (hi - lo)) * (base - top);
  const recovery = valueOf(paybackV1, "payback", result);
  const marker = recovery !== null && recovery <= n ? recovery : null;
  const path = (v: (number | null)[]) =>
    v
      .map((k, i) => (k === null ? null : `${x(i + 1)},${y(k)}`))
      .filter(Boolean)
      .join(" ");
  const end = (v: (number | null)[]) => {
    for (let i = v.length - 1; i >= 0; i--) if (v[i] !== null) return { i, k: v[i] as number };
    return null;
  };
  const monthTicks = [1, 3, 6, 9, 12, 15, 18].filter((m) => m <= n);
  const summary = `Cumulative cash from signing, ${lines.map((l) => `${sizeLabel(l.size).toLowerCase()} ${moneyK(end(l.values)?.k ?? 0)} by month ${n}`).join(", ")}${marker !== null ? `; the ${sizeLabel(main).toLowerCase()} firm recovers its investment in month ${marker}` : ""}.`;
  return (
    <figure className="m-0" data-chart="Cumulative cash from signing">
      <Legend items={lines.map((l) => ({ label: `${sizeLabel(l.size)} firm`, color: SIZE_COLORS[l.size] }))} />
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 block h-auto w-full" role="img" aria-label={summary}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#1f2f57" : "#e3e6eb"} strokeWidth={t === 0 ? 2 : 1} />
            <text x={left - 10} y={y(t) + 5} textAnchor="end" fontSize={14} className="fill-fg-mid">
              {axisMoney(t)}
            </text>
          </g>
        ))}
        {marker !== null && (
          <g data-recovery-marker="">
            <line x1={x(marker)} x2={x(marker)} y1={top} y2={base} stroke={SIZE_COLORS[main]} strokeDasharray="5 4" strokeWidth={1.5} />
            <text x={x(marker) + 8} y={top + 16} fontSize={15} fontWeight={700} fill={SIZE_COLORS[main]}>
              {sizeLabel(main)}: month {marker} recovery
            </text>
          </g>
        )}
        {lines.map((l) => {
          const e = end(l.values);
          return (
            <g key={l.size}>
              <polyline points={path(l.values)} fill="none" stroke={SIZE_COLORS[l.size]} strokeWidth={l.size === main ? 4 : 3} strokeLinejoin="round" />
              {e && (
                <>
                  <circle cx={x(e.i + 1)} cy={y(e.k)} r={5} fill={SIZE_COLORS[l.size]} />
                  <text x={x(e.i + 1) + 10} y={y(e.k) + 5} fontSize={14} fontWeight={600} fill="currentColor">
                    {moneyK(e.k)}
                  </text>
                </>
              )}
            </g>
          );
        })}
        {monthTicks.map((m) => (
          <text key={m} x={x(m)} y={base + 24} textAnchor="middle" fontSize={14} fill="currentColor">
            {m}
          </text>
        ))}
        <text x={(left + right) / 2} y={base + 52} textAnchor="middle" fontSize={15} fill="currentColor">
          Months after signing
        </text>
      </svg>
      <ChartTable caption="Cumulative cash of one Firm-MSO of each size, months after signing" periods={payback.periods} series={lines.map((l) => rows(`${sizeLabel(l.size)} firm`, l.values))} unit="usd-k" />
    </figure>
  );
}

function Payback({ result }: { result: R }) {
  const main = primarySize(result);
  const size = sizeLabel(main);
  const e = result.metrics.bySize[main] ?? null;
  const recovery = valueOf(paybackV1, "payback", result);
  const parts = e
    ? [
        `the launch cost (${moneyK(e.launchCost)})`,
        ...(e.workingCapital !== 0 ? [`working capital (${moneyK(e.workingCapital)})`] : []),
        ...(e.earlyLoss !== 0 ? [`losses before contribution turns positive for good (${moneyK(e.earlyLoss)})`] : []),
      ]
    : [];
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts.join("");
  return (
    <Section
      id="mso.member-payback"
      number="01"
      title="Member Investment and Payback"
      tagline="A repeatable, high-value economic unit."
      lead="Each Firm-MSO requires investment to establish and transform its operations. Recovering that investment through recurring operating contribution enables Spaarke to redeploy capital into new member relationships."
    >
      <Kpis four>
        <Kpi id="payback" label="Cash recovery" value={textOf(paybackV1, "payback", result)} note={`${size} firm; from signing`} tone={recovery === null ? "negative" : "plain"} />
        <Kpi id="tmi" label="Total member investment" value={textOf(payback, "tmi", result)} note="Launch cost, working capital and early losses" />
        <Kpi id="peakExposure" label="Peak cash exposure" value={textOf(payback, "peakExposure", result)} note="Maximum cumulative deficit" />
        <Kpi id="annualFee" label="Annual contracted fee" value={textOf(payback, "annualFee", result)} note={`${size} firm`} />
      </Kpis>
      <div>
        <ChartTitle>Recover the investment, then generate recurring cash</ChartTitle>
        <div className="mt-2">
          <CashRecoveryChart result={result} />
        </div>
        <Basis>
          One Firm-MSO of each size signed in month 1, cumulative cash for the {payback.periods.length} months from signing; the cards show the {size.toLowerCase()} firm, the size with the largest share of
          launches. Cash recovery is the first month from which cumulative cash stays at or above zero. Cash counts fees as collected, less delivery cost (which carries the transformation), the launch cost
          and working capital, each once. Acquisition spend and Spaarke central cost are not included; capex is not modeled.
        </Basis>
        {e && (
          <Basis>
            <span data-tmi-reconciliation="">
              Total member investment is {list}. Peak cash exposure is the deepest point of the same cumulative line, so it is not added to the investment
              {e.peakCash < e.tmi ? "; it is lower when fees collected after go-live offset part of the investment before it is fully spent" : ""}.
            </span>{" "}
            {valueOf(payback, "crrToTmi", result) !== null && <>{textOf(payback, "crrToTmi", result)}: the annual contracted fee over the total member investment, a coverage ratio, not an investment return. </>}
            Investment, peak exposure and recovery for each size are on the Data tab.
          </Basis>
        )}
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ 02

type Year = R["maturity"][number];
/** Delivery cost lines in the engine's classes. Under the three levers the firm's existing operations, workforce included, are its "other" line and new capabilities its "technology" line. */
function costLines(result: R): { label: string; read: (y: Year) => number; color: string }[] {
  const levers = result.levers !== null;
  return [
    { label: "Delivery personnel", read: (y) => y.costByClass.personnel, color: "#6a7a9c" },
    { label: levers ? "Existing operations" : "Other delivery cost", read: (y) => y.costByClass.other, color: "#8a93a3" },
    { label: levers ? "New capabilities" : "Technology and AI", read: (y) => y.costByClass.technology, color: "#a6b0c3" },
    { label: "Dedicated capacity", read: (y) => y.costByClass.dedicated, color: "#7d8799" },
    { label: "Assurance and minimum cost", read: (y) => y.costByClass.assurance, color: SUMMARY_COLORS.amber },
  ];
}

function UnitEconomics({ result }: { result: R }) {
  const y = result.maturity[0];
  const lines = costLines(result).filter((l) => l.read(y) !== 0);
  const levers = result.levers !== null;
  const gross = y.gross;
  const mix = sizesIn(result).map((s) => `${Math.round(s.weight)}% ${s.label}`);
  const basis = hasMix(result) ? `The mix-weighted Firm-MSO (${mix.slice(0, -1).join(", ")} and ${mix[mix.length - 1]})` : "One Medium Firm-MSO";
  return (
    <Section
      id="mso.unit-economics"
      number="02"
      title="The Economics of One Firm-MSO"
      tagline="One recurring fee. A profitable operating relationship."
      lead="Spaarke delivers integrated operating capabilities for a contracted recurring fee. The difference between the fee and the cost of delivery establishes the economic contribution of each Firm-MSO before central expenditure."
    >
      <Kpis four>
        <Kpi id="msoFee1" label="Annual contracted fee" value={textOf(unit, "msoFee1", result)} note={hasMix(result) ? "Mix-weighted Firm-MSO" : "Medium Firm-MSO"} />
        <Kpi id="msoCost1" label="Year 1 delivery cost" value={moneyK(y.cost)} note="Direct delivery cost" />
        <Kpi id="msoGross" label="Year 1 gross profit" value={moneyK(gross)} note="Before central cost" tone={gross < 0 ? "negative" : "plain"} />
        <Kpi id="msoMargin1" label="Year 1 gross margin" value={textOf(unit, "msoMargin1", result)} note="Run-rate, full scope" tone={gross < 0 ? "negative" : "plain"} />
      </Kpis>
      <div>
        <ChartTitle>From contracted fee to gross profit</ChartTitle>
        <div className="mt-2">
          <Bridge
            label={`Year 1 at full scope: contracted fee ${bridgeK(y.revenue)}, ${lines.map((l) => `less ${l.label.toLowerCase()} ${bridgeK(l.read(y))}`).join(", ")}, gross profit ${bridgeK(gross)}.`}
            steps={[
              { name: "Contracted fee", k: y.revenue, kind: "start", color: SUMMARY_COLORS.blue },
              ...lines.map((l) => ({ name: l.label, k: l.read(y), kind: "less" as const, color: l.color })),
              { name: "Gross profit", k: gross, kind: "end", color: gross < 0 ? SUMMARY_COLORS.red : SUMMARY_COLORS.teal },
            ]}
          />
          <ChartTable caption="From contracted fee to gross profit, Year 1 at full scope" periods={["Contracted fee", ...lines.map((l) => l.label), "Gross profit"]} series={[rows("Year 1", [y.revenue, ...lines.map((l) => -l.read(y)), gross])]} unit="usd" />
        </div>
        <Basis>
          {basis}, first contract year at full scope: run-rate economics on the annual contracted fee, not recognized revenue, which is lower while scope activates. Before Spaarke central cost.{" "}
          {levers
            ? "Existing operations is the member's operating cost base as it transfers to the Firm-MSO, its workforce included; the model classes it as one delivery cost line, so delivery personnel has no separate amount. New capabilities is Spaarke's cost of the enhanced capabilities. "
            : ""}
          Delivery cost is treated as external cost in full until finance reconciles the split. Lines with no cost and the P&L for each size are on the Data tab.
        </Basis>
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ 03

/** The contracted fee against delivery cost over five contract years, the gap shaded. Geometry only. */
function MarginGapChart({ result }: { result: R }) {
  const fee = result.maturity.map((y) => y.revenue);
  const cost = result.maturity.map((y) => y.cost);
  const ticks = millionTicks(0, Math.max(...fee, ...cost));
  const hi = ticks[ticks.length - 1] || 1;
  const W = 640;
  const H = 350;
  const top = 24;
  const base = H - 56;
  const left = 70;
  const right = W - 30;
  const x = (i: number) => left + 30 + (i / 4) * (right - left - 60);
  const y = (k: number) => base - (k / hi) * (base - top);
  const line = (v: number[]) => v.map((k, i) => `${x(i)},${y(k)}`).join(" ");
  const shade = `${line(fee)} ${[...cost].map((k, i) => `${x(i)},${y(k)}`).reverse().join(" ")}`;
  const m = result.maturity.map((r) => r.margin);
  const label = (i: number) => (m[i] === null ? null : pct(m[i]));
  const midY = (i: number) => (y(fee[i]) + y(cost[i])) / 2 + 6;
  return (
    <figure className="m-0" data-chart="Contracted fee against delivery cost">
      <Legend
        items={[
          { label: "Contracted fee", color: SUMMARY_COLORS.blue },
          { label: "Delivery cost", color: SUMMARY_COLORS.gray },
          { label: "Gross profit", color: SUMMARY_COLORS.teal, swatch: "area" },
        ]}
      />
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-2 block h-auto w-full"
        role="img"
        aria-label={`Contracted fee ${moneyK(fee[0])} in Year 1 and ${moneyK(fee[4])} in Year 5; delivery cost ${moneyK(cost[0])} and ${moneyK(cost[4])}; gross margin ${label(0) ?? "not defined"} and ${label(4) ?? "not defined"}.`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#8a9099" : "#e3e6eb"} />
            <text x={left - 10} y={y(t) + 5} textAnchor="end" fontSize={14} className="fill-fg-mid">
              {axisMoney(t)}
            </text>
          </g>
        ))}
        <polygon points={shade} fill={SUMMARY_COLORS.teal} opacity={0.15} />
        <polyline points={line(fee)} fill="none" stroke={SUMMARY_COLORS.blue} strokeWidth={4} />
        <polyline points={line(cost)} fill="none" stroke={SUMMARY_COLORS.gray} strokeWidth={4} />
        {[0, 4].map((i) =>
          label(i) !== null && y(cost[i]) - y(fee[i]) > 26 ? (
            <text key={i} x={i === 0 ? x(i) + 10 : x(i) - 10} y={midY(i)} textAnchor={i === 0 ? "start" : "end"} fontSize={20} fontWeight={700} fill="#0f6b5f">
              {label(i)}
            </text>
          ) : null,
        )}
        {maturity.periods.map((p, i) => (
          <text key={p} x={x(i)} y={base + 26} textAnchor="middle" fontSize={14} fill="currentColor">
            {p}
          </text>
        ))}
      </svg>
      <ChartTable
        caption="Contracted fee, delivery cost and gross profit by contract year, at full scope"
        periods={maturity.periods}
        series={[rows("Contracted fee", fee), rows("Delivery cost", cost), rows("Gross profit", result.maturity.map((r) => r.gross))]}
        unit="usd"
      />
    </figure>
  );
}

function Margin({ result }: { result: R }) {
  const m1 = valueOf(maturity, "msoMargin1", result);
  const m5 = valueOf(maturity, "msoMargin5", result);
  const change = m1 === null || m5 === null ? null : shownPct(shownPct(m5) - shownPct(m1));
  const points = (d: number) => `${d > 0 ? "+" : d < 0 ? "-" : ""}${Math.abs(d).toFixed(1)} pts`;
  const sizes = sizesIn(result);
  return (
    <Section
      id="mso.maturity"
      number="03"
      title="Margin Transformation"
      tagline="Technology changes the economics of delivery."
      lead="As member operations mature, reusable technology, AI and legal engineering can reduce the cost of delivering equivalent operating capabilities. Spaarke captures realized delivery efficiencies while maintaining contracted capacity, quality and service commitments."
    >
      <Kpis four>
        <Kpi id="msoMargin1" label="Year 1 gross margin" value={textOf(maturity, "msoMargin1", result)} note="Run-rate, full scope" />
        <Kpi id="msoMargin5" label="Year 5 gross margin" value={textOf(maturity, "msoMargin5", result)} note="Run-rate, full scope; a target" tone={m5 !== null && m5 < 0 ? "negative" : "plain"} />
        <Kpi id="marginChange" label={change !== null && change < 0 ? "Margin change" : "Margin expansion"} value={change === null ? "Not defined" : points(change)} note="Year 1 to Year 5" tone={change !== null && change < 0 ? "negative" : "plain"} />
        <Kpi id="msoGross5" label="Year 5 gross profit" value={moneyK(result.maturity[4].gross)} note="Before central cost" tone={result.maturity[4].gross < 0 ? "negative" : "plain"} />
      </Kpis>
      <div>
        <ChartTitle>The expanding margin between fee and delivery cost</ChartTitle>
        <div className="mt-2">
          <MarginGapChart result={result} />
        </div>
        <Basis>
          {hasMix(result) ? "The mix-weighted Firm-MSO" : "One Medium Firm-MSO"} at full scope and constant volume over its first five contract years, the same run-rate basis as Report 02; margin is
          gross profit over the fee, from the weighted fee and cost. The fee stays flat unless a contractual escalation applies; delivery cost moves only with the productivity assumption, after the
          readiness and retirement lags. Margin expansion is a target, not a result. Before Spaarke central cost.
        </Basis>
      </div>
      {sizes.length > 1 && (
        <div data-segment-margins="">
          <ChartTitle>Gross margin by firm size</ChartTitle>
          <div className="mt-2">
            <Table
              head={["Firm size", "Year 1", "Year 5", "Change"]}
              rows={sizes.map((s) => {
                const a = s.out.maturity[0].margin;
                const b = s.out.maturity[4].margin;
                return [`${s.label} (${Math.round(s.weight)}% of the mix)`, pct(a), pct(b), a === null || b === null ? "Not defined" : points(shownPct(shownPct(b) - shownPct(a)))];
              })}
            />
          </div>
        </div>
      )}
      <p id="exhibit-mso.contract-year" data-exhibit="mso.contract-year" className={`text-fg-mid m-0 ${ANCHOR_SCROLL} text-[13px] leading-relaxed`} data-basis="">
        The margins in this report are full-scope run-rate margins. The margin on recognized fees of every Firm-MSO in the plan, by contract year, is a different metric and is on the Data tab.
      </p>
    </Section>
  );
}

// ------------------------------------------------------------------ 04

function Productivity({ result }: { result: R }) {
  const w = result.workflow;
  const hours = valueOf(released, "releasedHours", result);
  const bridge = w.beforeAnnual > 0;
  return (
    <Section
      id="mso.released-hours"
      number="04"
      title="Productivity and Cost Realization"
      tagline="Released capacity is not the same as cash savings."
      lead="Technology can reduce human effort, release operating capacity and avoid future hiring. Financial returns arise when those improvements translate into realized expenditure reductions or additional profitable capacity, after incremental technology costs."
    >
      {hours === null || hours <= 0 ? (
        <p className={`${panel} text-fg m-0 px-4 py-4 text-[15px]`} data-not-in-plan="">
          {released.conclusion(result)}
        </p>
      ) : (
        <>
          <Kpis>
            <Kpi id="releasedHours" label="Released hours" value={Math.round(hours).toLocaleString("en-US")} note="Modeled annual capacity" />
            <Kpi id="modeledSaving" label="Modeled net cost reduction" value={textOf(released, "modeledSaving", result)} note="After technology; not cash" tone={w.saving < 0 ? "negative" : "plain"} />
            <Kpi id="modeledReduction" label="Cost reduction" value={textOf(released, "modeledReduction", result)} note="Measured process only" />
          </Kpis>
          {bridge && (
            <div>
              <ChartTitle>From labor expenditure to modeled cost reduction</ChartTitle>
              <div className="mt-2">
                <Bridge
                  label={`One process, a year: labor before the change ${bridgeK(w.beforeAnnual)}, less remaining labor ${bridgeK(w.afterLaborAnnual)}, less technology ${bridgeK(w.afterTechAnnual)}, modeled cost reduction ${bridgeK(w.saving)}.`}
                  steps={[
                    { name: "Labor before", k: w.beforeAnnual, kind: "start", color: SUMMARY_COLORS.blue },
                    { name: "Remaining labor", k: w.afterLaborAnnual, kind: "less", color: "#8a93a3" },
                    { name: "Technology cost", k: w.afterTechAnnual, kind: "less", color: SUMMARY_COLORS.amber },
                    { name: "Modeled reduction", k: w.saving, kind: "end", color: w.saving < 0 ? SUMMARY_COLORS.red : SUMMARY_COLORS.teal },
                  ]}
                />
                <ChartTable
                  caption="From labor expenditure to modeled cost reduction, one process, annual"
                  periods={["Labor before", "Remaining labor", "Technology cost", "Modeled reduction"]}
                  series={[rows("Annual", [w.beforeAnnual, -w.afterLaborAnnual, -w.afterTechAnnual, w.saving])]}
                  unit="usd-k"
                />
              </div>
            </div>
          )}
          <Basis>
            One repeatable process in the productivity ledger, a year, for {hasMix(result) ? "the mix-weighted member" : "a Medium member"}: a modeled comparison of costs, not a consolidated Firm-MSO cost
            bridge and not cash. Released hours may be redeployed, absorbed by growth or turned into avoided hiring rather than payroll reductions.{" "}
            {result.ledger.cash.basis === "projected"
              ? "The ledger marks its cash saving as projected, not realized, and no realization schedule is modeled, so no realized cash saving is claimed here."
              : "No realization schedule is modeled, so no realized cash saving is claimed here."}{" "}
            The ledger is not added to the delivery cost path in Report 03. The ledger, on Medium terms, with how the released hours are used and its cash basis, is on the Data tab.
          </Basis>
        </>
      )}
    </Section>
  );
}

/** The four sections in order, with the identity line when the host does not show it elsewhere. */
export function MsoProfitabilityAnalysis({ result, identity }: { result: R; identity?: string[] }) {
  return (
    <div className="grid gap-5 [&_svg[role=img]]:max-h-[400px]" data-mso-profitability="">
      <Payback result={result} />
      <UnitEconomics result={result} />
      <Margin result={result} />
      <Productivity result={result} />
      {identity && <p className="text-fg-mid m-0 text-[12px]">{identity.join(" · ")}</p>}
    </div>
  );
}
