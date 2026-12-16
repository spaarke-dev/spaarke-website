import type { ReactNode } from "react";
import { ANCHOR_SCROLL } from "./anchor";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { moneyK } from "@/lib/reports/executive-overview";
import { memberValueCaptureV3 as valueCapture } from "@/lib/reports/exhibits/member-value-capture";
import { GROWTH_STEPS, memberCapacitySchedule, memberScaleEconomicsV3 as growth, memberValueWaterfallV2 as waterfall, oneFirmAdjective, oneFirmLabel } from "@/lib/reports/exhibits/pitch";
import { AdvantageChart, SUMMARY_COLORS, textOf, valueOf } from "./SummaryDashboard";
import { ChartTable } from "./SummaryChartTable";
import type { ChartSeries } from "./SvgChart";

/** A chart's values as a table for screen readers, in the summary's form. */
const rows = (label: string, values: (number | null)[], color = "#000"): ChartSeries => ({ label, values, color, kind: "bar" });

/**
 * The Member Value report's Analysis (owner brief "02 Member Value", revision 01, and the Round 2 working review,
 * revision 04, 2026-12-16): four
 * sections, each answering one question from the selected scenario. Read-only: no controls, no
 * calculation of its own beyond sums and differences of the canonical outputs. Each section names its
 * basis (per $1M, portfolio-weighted member or medium firm), and the bases are never mixed. The detailed
 * schedules stay on the Data tab.
 */

type R = InvestorV5Outputs;
type Tone = "plain" | "positive" | "negative";
const TONE: Record<Tone, string> = { plain: "text-fg", positive: "text-[#0f6b5f]", negative: "text-[#b42318]" };
const panel = "rounded-xl bg-[#eef2f7]";
/** A $K amount as the cards show it, back in $K, so differences of shown figures add up on the page. */
const shownK = (k: number) => (Math.abs(k) >= 999.5 ? Math.round(k / 100) * 100 : Math.round(k));

export function Section({ id, number, title, tagline, lead, children }: { id: string; number: string; title: string; tagline: string; lead: string; children: ReactNode }) {
  return (
    <section id={`exhibit-${id}`} data-exhibit={id} aria-labelledby={`mv-${number}`} className={`border-line min-w-0 ${ANCHOR_SCROLL} rounded-2xl border bg-white p-5 md:p-6`}>
      <p className="m-0 text-[12px] font-semibold tracking-[0.08em] text-[#2f4bc0] uppercase">Report {number}</p>
      <h3 id={`mv-${number}`} className="text-fg m-0 mt-1 text-[22px] leading-tight font-semibold">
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

export function Kpi({ id, label, value, note, tone = "plain" }: { id: string; label: string; value: string; note?: string; tone?: Tone }) {
  return (
    <div data-metric={id} className={`${panel} min-w-0 px-4 py-3`}>
      <dt className="text-fg text-[14px] font-semibold">{label}</dt>
      <dd className={`font-display m-0 mt-1 text-[30px] leading-tight font-semibold tabular-nums ${TONE[tone]}`}>{value}</dd>
      {note && <dd className="text-fg-mid m-0 mt-1 text-[14px]">{note}</dd>}
    </div>
  );
}

export const Kpis = ({ children }: { children: ReactNode }) => <dl className="m-0 grid gap-2 sm:grid-cols-3">{children}</dl>;
export const Basis = ({ children }: { children: ReactNode }) => <p className="text-fg-mid m-0 text-[13px] leading-relaxed" data-basis="">{children}</p>;
export const ChartTitle = ({ children }: { children: ReactNode }) => <h4 className="text-fg m-0 text-[16px] font-semibold">{children}</h4>;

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
                  <td key={j} className="text-fg px-3 py-2">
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

/** $M axis ticks for 0..hi in $K: at most six, on a round step. */
function axisTicks(hi: number): number[] {
  const step = [500, 1000, 2000, 5000, 10000, 20000, 50000].find((st) => hi / st <= 5) ?? 100000;
  const out: number[] = [];
  for (let t = 0; t <= Math.ceil(hi / step) * step + 1e-9; t += step) out.push(t);
  return out;
}

/** Vertical bars on a $M axis; a bar may be stacked. Geometry only. */
function Columns({ label, bars, height = 380 }: { label: string; bars: { name: string; parts: { k: number; color: string; text?: string }[]; dashed?: boolean; note?: string }[]; height?: number }) {
  const totals = bars.map((b) => b.parts.reduce((a, p) => a + Math.max(0, p.k), 0));
  const ticks = axisTicks(Math.max(1, ...totals));
  const hi = ticks[ticks.length - 1] || 1;
  const W = 1000;
  const top = 36;
  const base = height - 60;
  const left = 70;
  const slot = (W - left - 20) / bars.length;
  const bw = Math.min(170, slot * 0.5);
  const y = (k: number) => base - (k / hi) * (base - top);
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="block h-auto w-full" role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={left} x2={W - 10} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#8a9099" : "#e3e6eb"} />
          <text x={left - 10} y={y(t) + 6} textAnchor="end" fontSize={17} className="fill-fg-mid">
            ${t / 1000}M
          </text>
        </g>
      ))}
      {bars.map((b, i) => {
        const x = left + slot * i + (slot - bw) / 2;
        let at = 0;
        return (
          <g key={b.name}>
            {b.dashed ? (
              <>
                <rect x={x} y={top + 40} width={bw} height={base - top - 40} rx={4} fill="none" stroke="#8a9099" strokeDasharray="5 4" />
                <text x={x + bw / 2} y={(top + base) / 2 + 20} textAnchor="middle" fontSize={18} className="fill-fg-mid">
                  {b.note}
                </text>
              </>
            ) : (
              b.parts.map((p, j) => {
                const y1 = y(at + p.k);
                const h = Math.max(1, y(at) - y1);
                const el = (
                  <g key={j}>
                    <rect x={x} y={y1} width={bw} height={h} rx={3} fill={p.color} />
                    {p.text &&
                      (h > 56 && p.text.includes(" ") ? (
                        // Two lines inside the bar (the amount, then what it is), so the label fits the bar's width.
                        <text x={x + bw / 2} y={y1 + h / 2 - 6} textAnchor="middle" fontSize={18} fontWeight={600} fill="#fff">
                          <tspan x={x + bw / 2}>{p.text.slice(0, p.text.indexOf(" "))}</tspan>
                          <tspan x={x + bw / 2} dy={22}>
                            {p.text.slice(p.text.indexOf(" ") + 1)}
                          </tspan>
                        </text>
                      ) : h > 30 ? (
                        <text x={x + bw / 2} y={y1 + h / 2 + 5} textAnchor="middle" fontSize={18} fontWeight={600} fill="#fff">
                          {p.text}
                        </text>
                      ) : (
                        <text x={x + bw + 12} y={y1 + h / 2 + 5} fontSize={18} fontWeight={600} fill={p.color}>
                          {p.text}
                        </text>
                      ))}
                  </g>
                );
                at += p.k;
                return el;
              })
            )}
            {!b.dashed && (
              <text x={x + bw / 2} y={y(totals[i]) - 10} textAnchor="middle" fontSize={22} fontWeight={700} fill="currentColor">
                {moneyK(totals[i])}
              </text>
            )}
            <text x={x + bw / 2} y={base + 30} textAnchor="middle" fontSize={19} fontWeight={600} fill="currentColor">
              {b.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ------------------------------------------------------------------ 01

/**
 * The member's annual impact per $1M of comparable spend in three columns (Round 2, revision 04): operating savings,
 * the capability fee and the net savings. The Capability Dividend is text beside it, never a column, so nothing
 * unquantified reads as a figure. Geometry only; the values are the canonical waterfall exhibit's.
 */
function ImpactWaterfall({ s, p, n }: { s: number; p: number; n: number }) {
  const W = 760;
  const top = 56;
  const zero0 = 250;
  const lo = Math.min(0, n);
  const hi = Math.max(s, n, 1);
  const span = hi - lo || 1;
  const y = (k: number) => top + ((hi - k) / span) * (zero0 - top);
  const zero = y(0);
  const bw = 150;
  const xs = [70, 305, 540];
  const sign = (k: number) => `${k < 0 ? "−" : "+"}${moneyK(Math.abs(k))}`;
  const bars = [
    { from: 0, to: s, color: SUMMARY_COLORS.green, value: sign(s), name: ["Operating", "savings"] },
    { from: s, to: n, color: SUMMARY_COLORS.blue, value: sign(-p), name: ["Capability", "fee"] },
    { from: 0, to: n, color: n < 0 ? "#b42318" : SUMMARY_COLORS.teal, value: moneyK(n), name: n < 0 ? ["Net cost", "increase"] : ["Net", "savings"] },
  ];
  const H = Math.max(zero, y(lo)) + 80;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="block h-auto w-full"
      role="img"
      aria-label={`Per $1M of comparable spend: operating savings ${moneyK(s)}, capability fee ${moneyK(-p)}, net savings ${moneyK(n)}.`}
    >
      <line x1={20} x2={W - 20} y1={zero} y2={zero} stroke="#8a9099" />
      {bars.map((b, i) => {
        const y1 = y(Math.max(b.from, b.to));
        const h = Math.max(2, Math.abs(y(b.from) - y(b.to)));
        const x = xs[i];
        const below = Math.min(b.from, b.to) < 0 && Math.max(b.from, b.to) <= 0;
        return (
          <g key={i}>
            {i < 2 && <line x1={x + bw} x2={xs[i + 1]} y1={y(i === 0 ? s : n)} y2={y(i === 0 ? s : n)} stroke="#8a9099" strokeDasharray="4 3" />}
            <rect x={x} y={y1} width={bw} height={h} rx={4} fill={b.color} />
            <text x={x + bw / 2} y={below ? y1 + h + 30 : y1 - 14} textAnchor="middle" fontSize={26} fontWeight={700} fill="currentColor">
              {b.value}
            </text>
            <text x={x + bw / 2} y={Math.max(zero, y(lo)) + 32} textAnchor="middle" fontSize={20} fill="currentColor">
              <tspan x={x + bw / 2} fontWeight={600}>
                {b.name[0]}
              </tspan>
              <tspan x={x + bw / 2} dy={24}>
                {b.name[1]}
              </tspan>
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function Proposition({ result }: { result: R }) {
  const s = valueOf(waterfall, "savings", result);
  const p = valueOf(waterfall, "premium", result);
  const n = valueOf(waterfall, "netSavings", result);
  const net = valueOf(waterfall, "netPercent", result);
  const value = valueOf(waterfall, "valueRealization", result);
  return (
    <Section
      id="member.value-waterfall"
      number="01"
      title="The Member Value Proposition"
      tagline="Acquire the capabilities to compete."
      lead="Managed Legal Operations gives firms access to enterprise technology, AI, legal engineering and professional operating expertise without building the infrastructure independently. Operating savings can help fund that transformation; the strategic return is the ability to scale, compete and earn more."
    >
      <Kpis>
        <Kpi id="savingsPercent" label="Existing-scope savings" value={textOf(waterfall, "savingsPercent", result)} note="Of comparable spend" tone="positive" />
        <Kpi id="premiumPercent" label="Capability investment" value={textOf(waterfall, "premiumPercent", result)} note="Value Capture Premium" />
        <Kpi
          id="netPercent"
          label={net !== null && net < 0 ? "Net operating change" : "Net operating savings"}
          value={textOf(waterfall, "netPercent", result)}
          note={n === null ? undefined : `${moneyK(n)} per $1M`}
          tone={net === null ? "plain" : net < 0 ? "negative" : "positive"}
        />
      </Kpis>
      {s === null || p === null || n === null ? (
        <p className={`${panel} text-fg m-0 px-4 py-4 text-[15px]`} data-not-in-plan="">
          {waterfall.conclusion(result)}
        </p>
      ) : (
        <div>
          <ChartTitle>Annual financial impact per $1M of comparable spend</ChartTitle>
          <div className="mx-auto mt-2 max-w-[760px]" data-chart="Member value waterfall">
            <ImpactWaterfall s={s} p={p} n={n} />
            <ChartTable
              caption="Annual financial impact per $1M of comparable spend"
              periods={["Operating savings", "Capability fee", n < 0 ? "Net cost increase" : "Net savings"]}
              series={[rows("Annual impact", [s, -p, n])]}
              unit="usd-k"
            />
          </div>
          <Basis>
            Annual impact per $1M of comparable operating expenditure, Year 1 at full scope. The capability fee is the Value Capture Premium, what the member pays for enhanced
            capabilities; it is an investment, not a benefit.
          </Basis>
        </div>
      )}
      <p className={`${panel} text-fg m-0 px-4 py-4 text-[15px] leading-relaxed`} data-capability-dividend="">
        <span className="font-semibold">Beyond savings: the Capability Dividend.</span> <span className="font-semibold">Scale</span> through greater capacity;{" "}
        <span className="font-semibold">compete</span> through enhanced legal and client services; <span className="font-semibold">earn</span> through improved practice
        contribution.{" "}
        {value === null
          ? "Economic realization is not quantified in this case."
          : `The member's entered estimate of economic value realization, ${moneyK(value)} per $1M, is on the Data tab; it is not included in net savings.`}
      </p>
    </Section>
  );
}

// ------------------------------------------------------------------ 02

/** The member profile sections 02 and 03 use: the mix-weighted firm, or the medium firm when every cohort is medium. */
const profileOf = (r: R) => (r.sizes && !r.sizes.allMedium ? "Weighted representative member" : "Representative medium firm");

function Membership({ result }: { result: R }) {
  const b = result.bridge;
  const baseline = b.comparableBaseline;
  const fee = b.total;
  // The Value Capture Premium is the positive fee for enhanced capabilities (never the net difference), read from its
  // canonical exhibit; the fee splits into existing scope and the premium only under the three-lever model.
  const vcp = result.levers ? valueOf(valueCapture, "vcpYear1", result) : null;
  const existing = vcp === null ? null : fee - vcp;
  const net = baseline - fee;
  const netPct = baseline > 0 ? Math.round(((baseline - fee) / baseline) * 100) : null;
  const profile = profileOf(result);
  return (
    <Section
      id="member.fee-bridge"
      number="02"
      title="The Economics of Membership"
      tagline="One recurring fee for an integrated operating capability."
      lead="The member contracts for defined operating capacity and capabilities, not individual salaries, software licenses or hours of effort. The fee combines existing operating scope and enhanced capabilities, and can adjust as contracted capacity or service requirements change."
    >
      <Kpis>
        <Kpi id="comparableBaseline" label="Comparable annual spend" value={moneyK(baseline)} note={profile} />
        <Kpi id="contractedFee" label="Annual MLO fee" value={moneyK(fee)} note={vcp !== null && vcp > 0 ? "Enhanced scope included" : undefined} />
        <Kpi
          id="netAnnualSavings"
          label={net >= 0 ? "Net annual savings" : "Net annual cost increase"}
          value={moneyK(Math.abs(net))}
          note={netPct === null ? undefined : net >= 0 ? `${netPct}% below baseline` : `${-netPct}% above baseline`}
          tone={net > 0 ? "positive" : net < 0 ? "negative" : "plain"}
        />
      </Kpis>
      <div>
        <ChartTitle>What the member pays and receives</ChartTitle>
        <div className="mx-auto mt-2 max-w-[860px]">
          <Columns
            label={`Current operations ${moneyK(baseline)}; Managed Legal Operations ${moneyK(fee)}${vcp === null || existing === null ? "" : `, of which ${moneyK(existing)} for the existing scope and ${moneyK(vcp)} for enhanced capabilities`}.`}
            bars={[
              { name: "Current operations", parts: [{ k: baseline, color: "#8a93a3" }] },
              {
                name: "Managed Legal Operations",
                parts:
                  existing === null || vcp === null
                    ? [{ k: fee, color: "#6a7a9c" }]
                    : [
                        { k: existing, color: "#6a7a9c", text: `${moneyK(existing)} existing scope` },
                        { k: vcp, color: SUMMARY_COLORS.blue, text: vcp > 0 ? `${moneyK(vcp)} enhanced` : undefined },
                      ],
              },
            ]}
          />
          <ChartTable
            caption="Current operations and Managed Legal Operations, Year 1"
            periods={["Current operations", "Managed Legal Operations"]}
            series={[rows("Total", [baseline, fee]), ...(existing === null || vcp === null ? [] : [rows("Existing scope", [null, existing]), rows("Enhanced capabilities", [null, vcp])])]}
            unit="usd-k"
          />
        </div>
        <p className="text-fg m-0 mt-3 text-[15px] leading-relaxed" data-commercial-basis="">
          <span className="font-semibold">Commercial basis:</span> foundation, contracted operating capacity, enhanced capabilities and service assurance. Fees may change with
          agreed scope, capacity and any contracted escalation, not with the firm&rsquo;s legal revenue.
        </p>
        <Basis>
          {profile}, Year 1 at full scope; the cards and the chart use the same profile.{" "}
          <span id="exhibit-member.value-capture" className={`${ANCHOR_SCROLL}`} data-exhibit="member.value-capture">
            {vcp !== null && existing !== null
              ? `The fee is ${moneyK(existing)} for the existing scope plus the Value Capture Premium of ${moneyK(vcp)} for enhanced capabilities.`
              : `Value Capture Premium, Year 1: ${textOf(valueCapture, "vcpYear1", result)}.`}
          </span>{" "}
          The fee components, overages and reimbursements are on the Data tab.
        </Basis>
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ 03

const PATHS: string[][] = [
  ["Existing scope", "Included", "Included", "Included"],
  ["Enhanced AI / technology", "Existing only", "Self-funded", "Agreed scope"],
  ["Legal engineering", "Existing only", "Self-funded", "Agreed scope"],
  ["Ongoing innovation", "Firm", "Firm", "Shared"],
  ["Transition investment", "Deferred", "Firm-funded", "Subject to agreement"],
];

function Decision({ result }: { result: R }) {
  const x = result.alternatives;
  const t = x.totals;
  const build = x.entered.internalBuild;
  const vsToday = shownK(t.statusQuo) - shownK(t.mlo);
  const vsBuild = shownK(t.internalBuild) - shownK(t.mlo);
  const diff = (k: number, what: string) => (k === 0 ? `the same as ${what}` : `${moneyK(Math.abs(k))} ${k > 0 ? "lower" : "higher"} than ${what}`);
  return (
    <Section
      id="member.alternatives"
      number="03"
      title="The Strategic Investment Decision"
      tagline="Maintain, build or acquire the capabilities to compete."
      lead="The decision is not simply whether to spend less today. It is whether to maintain existing capabilities, independently fund transformation, or acquire enhanced operating capabilities through Spaarke's shared infrastructure."
    >
      <Kpis>
        <Kpi id="alternativeStatusQuo5" label="Maintain today" value={moneyK(t.statusQuo)} note="Five-year expenditure" />
        <Kpi id="alternativeBuild5" label="Build independently" value={build ? moneyK(t.internalBuild) : "Not entered"} note="Modeled expenditure" />
        <Kpi id="alternativeMlo5" label="Managed operations" value={moneyK(t.mlo)} note="Modeled expenditure" />
      </Kpis>
      <div>
        <ChartTitle>Five-year expenditure by strategic alternative</ChartTitle>
        <div className="mx-auto mt-2 max-w-[860px]">
          <Columns
            label={`Five-year expenditure: maintain ${moneyK(t.statusQuo)}, build ${build ? moneyK(t.internalBuild) : "not entered"}, MLO ${moneyK(t.mlo)}.`}
            bars={[
              { name: "Maintain", parts: [{ k: t.statusQuo, color: "#8a93a3" }] },
              build ? { name: "Build", parts: [{ k: t.internalBuild, color: "#6a7a9c" }] } : { name: "Build", parts: [], dashed: true, note: "Not entered" },
              { name: "MLO", parts: [{ k: t.mlo, color: SUMMARY_COLORS.blue }] },
            ]}
          />
          <ChartTable caption="Five-year expenditure by strategic alternative" periods={["Maintain", "Build", "MLO"]} series={[rows("Five-year expenditure", [t.statusQuo, build ? t.internalBuild : null, t.mlo])]} unit="usd-k" />
        </div>
        <p className="text-fg m-0 mt-3 text-[15px] leading-relaxed" data-advantages="">
          <span className="font-semibold">Modeled expenditure differences:</span> Managed Legal Operations is {diff(vsToday, "maintaining today")}
          {build ? ` and ${diff(vsBuild, "building independently")}` : ""}.{" "}
          {build
            ? "The build case does not currently model the efficiencies it might achieve. These differences are not validated like-for-like savings."
            : "No independent-build cost is entered, so that path is not compared. These differences are not validated like-for-like savings."}
        </p>
        <Basis>{profileOf(result)}, five years. The cost basis of each alternative is on the Assumptions tab; the annual schedules are on the Data tab.</Basis>
      </div>
      <Table head={["Capability", "Maintain", "Build", "MLO"]} rows={PATHS} />
    </Section>
  );
}

// ------------------------------------------------------------------ 04

/** Conventional spend against the MLO fee as demand grows, with the difference shaded. Geometry only. */
function ExpenditureChart({ result }: { result: R }) {
  const conv = growth.series.find((s) => s.seriesId === "conventional")!.values(result);
  const mlo = growth.series.find((s) => s.seriesId === "mlo")!.values(result);
  if (conv.some((v) => v === null) || mlo.some((v) => v === null)) return null;
  const c = conv as number[];
  const m = mlo as number[];
  const ticks = axisTicks(Math.max(...c, ...m));
  const hi = ticks[ticks.length - 1] || 1;
  const W = 620;
  const top = 30;
  const base = 240;
  const left = 70;
  const right = W - 40;
  const x = (g: number) => left + 25 + (g / 100) * (right - left - 50);
  const y = (k: number) => base - (k / hi) * (base - top);
  const line = (v: number[]) => GROWTH_STEPS.map((g, i) => `${x(g)},${y(v[i])}`).join(" ");
  const shade = `${line(c)} ${[...GROWTH_STEPS].reverse().map((g, i) => `${x(g)},${y(m[m.length - 1 - i])}`).join(" ")}`;
  return (
    <figure className="m-0" data-chart="Member expenditure as demand grows">
      <figcaption className="text-fg text-[15px] leading-snug font-semibold">Supporting: annual expenditure as demand grows</figcaption>
      <p className="text-fg-mid m-0 mt-1 flex gap-4 text-[14px]">
        <span>
          <span className="mr-1 inline-block h-0.5 w-4 align-middle" style={{ background: "#8a93a3" }} />
          Conventional operations
        </span>
        <span>
          <span className="mr-1 inline-block h-0.5 w-4 align-middle" style={{ background: SUMMARY_COLORS.blue }} />
          MLO fees
        </span>
      </p>
      <svg
        viewBox={`0 0 ${W} 310`}
        className="mt-2 block h-auto w-full"
        role="img"
        aria-label={`Annual expenditure: conventional operations ${moneyK(c[0])} today and ${moneyK(c[c.length - 1])} when demand doubles; MLO fees ${moneyK(m[0])} and ${moneyK(m[m.length - 1])}.`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={right} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#8a9099" : "#d9dde3"} />
            <text x={left - 10} y={y(t) + 5} textAnchor="end" fontSize={16} className="fill-fg-mid">
              ${t / 1000}M
            </text>
          </g>
        ))}
        <polygon points={shade} fill={SUMMARY_COLORS.teal} opacity={0.15} />
        <polyline points={line(c)} fill="none" stroke="#8a93a3" strokeWidth={4} />
        <polyline points={line(m)} fill="none" stroke={SUMMARY_COLORS.blue} strokeWidth={4} />
        {[0, 50, 100].map((g) => (
          <text key={g} x={x(g)} y={base + 28} textAnchor="middle" fontSize={18} fontWeight={600} fill="currentColor">
            {g === 0 ? "Today" : `+${g}%`}
          </text>
        ))}
        <text x={(left + right) / 2} y={base + 62} textAnchor="middle" fontSize={17} fill="currentColor">
          Growth in operating demand
        </text>
      </svg>
    </figure>
  );
}

function GrowthEconomics({ result }: { result: R }) {
  const a0 = valueOf(growth, "advantage0", result);
  const a100 = valueOf(growth, "advantage100", result);
  const tone = (v: number | null): Tone => (v === null ? "plain" : v < 0 ? "negative" : v > 0 ? "positive" : "plain");
  // Owner, 2026-12-16: the one-firm basis is the mix-weighted firm, whose terms are the result's own.
  const vs = result.alternatives.variableShares;
  const tiers = memberCapacitySchedule(result);
  return (
    <Section
      id="member.scale-economics"
      number="04"
      title="Changing the Economics of Growth"
      tagline="The economic advantage expands as the member grows."
      lead="Technology-led operating capacity can enable firms to support increasing workloads without a proportional increase in operating expenditure. The resulting member operating leverage is distinct from Spaarke's own delivery and central operating leverage."
    >
      {a0 === null ? (
        <p className={`${panel} text-fg m-0 px-4 py-4 text-[15px]`} data-not-in-plan="">
          {growth.conclusion(result)}
        </p>
      ) : (
        <>
          <Kpis>
            <Kpi id="advantage0" label="Today's demand" value={textOf(growth, "advantage0", result)} note={a0 < 0 ? "Annual cost above today" : "Annual advantage"} tone={a0 < 0 ? "negative" : "plain"} />
            <Kpi id="advantage50" label="50% more demand" value={textOf(growth, "advantage50", result)} note="Annual advantage" tone={tone(valueOf(growth, "advantage50", result))} />
            <Kpi id="advantage100" label="Double demand" value={textOf(growth, "advantage100", result)} note="Annual advantage" tone={tone(a100)} />
          </Kpis>
          <div>
            <ChartTitle>Annual expenditure advantage over conventional operations</ChartTitle>
            <div className="mx-auto mt-2 max-w-[760px]">
              <AdvantageChart result={result} title={`${oneFirmLabel(result)} firm basis`} multiple={false} />
            </div>
            {a100 !== null && a0 >= 0 && a100 > a0 && (
              <p className="text-fg m-0 mt-3 text-[15px] leading-relaxed" data-growth-split="">
                <span className="font-semibold">At double demand:</span> {moneyK(shownK(a0))} of initial advantage plus {moneyK(shownK(a100) - shownK(a0))} attributable to growth.
              </p>
            )}
            <div className="mx-auto mt-5 max-w-[620px]">
              <ExpenditureChart result={result} />
            </div>
            <ChartTable
              caption="Annual expenditure and advantage as operating demand grows"
              periods={growth.periods}
              series={growth.series.map((s) => rows(s.label, s.values(result)))}
              unit="usd"
            />
          </div>
          <Basis>
            {oneFirmLabel(result)} firm; Year 1 comparable spend and fee. This is a demand sensitivity, not a time-series
            forecast.
            {vs
              ? ` Simplification: ${Math.round(vs.baseline)}% of conventional operating spend and ${Math.round(vs.mlo)}% of the MLO fee vary in proportion to demand; ${tiers ? "inflation is" : "capacity step-ups and inflation are"} excluded.`
              : ""}{" "}
            {tiers
              ? `Member capacity schedule: today's model adds a capacity tier costing ${Math.round(tiers.stepCostPercent * 10) / 10}% of comparable spend at each ${Math.round(tiers.stepPercent * 10) / 10}% of demand growth, shown at 10% intervals; the MLO fee follows its contracted variable share. Actual fees depend on contracted scope, capacity and service requirements.`
              : "The model has no member capacity schedule, so the lines do not show capacity limits; actual fees depend on contracted scope, capacity and service requirements."}{" "}
            Analysis of a{" "}
            {oneFirmAdjective(result)} member firm&rsquo;s economics, not Spaarke revenue.
          </Basis>
        </>
      )}
    </Section>
  );
}

/** The four sections in order, with the identity line when the host does not show it elsewhere. */
export function MemberValueAnalysis({ result, identity }: { result: R; identity?: string[] }) {
  return (
    <div className="grid gap-5 [&_svg[role=img]]:max-h-[400px]" data-member-value="">
      <Proposition result={result} />
      <Membership result={result} />
      <Decision result={result} />
      <GrowthEconomics result={result} />
      {identity && <p className="text-fg-mid m-0 text-[12px]">{identity.join(" \u00b7 ")}</p>}
    </div>
  );
}
