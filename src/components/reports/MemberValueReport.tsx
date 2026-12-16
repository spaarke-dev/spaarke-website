import type { ReactNode } from "react";
import { ANCHOR_SCROLL } from "./anchor";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { moneyK } from "@/lib/reports/executive-overview";
import { memberValueCaptureV3 as valueCapture } from "@/lib/reports/exhibits/member-value-capture";
import { GROWTH_STEPS, memberScaleEconomicsV3 as growth, memberValueWaterfallV2 as waterfall, primarySize, sizeLabel } from "@/lib/reports/exhibits/pitch";
import { AdvantageChart, SUMMARY_COLORS, textOf, valueOf, Waterfall } from "./SummaryDashboard";
import { ChartTable } from "./SummaryChartTable";
import type { ChartSeries } from "./SvgChart";

/** A chart's values as a table for screen readers, in the summary's form. */
const rows = (label: string, values: (number | null)[], color = "#000"): ChartSeries => ({ label, values, color, kind: "bar" });

/**
 * The Member Value report's Analysis (owner brief "02 Member Value", revision 01, 2026-12-16): four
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
          <text x={left - 10} y={y(t) + 5} textAnchor="end" fontSize={14} className="fill-fg-mid">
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
                <text x={x + bw / 2} y={(top + base) / 2 + 20} textAnchor="middle" fontSize={14} className="fill-fg-mid">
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
                      (h > 30 ? (
                        <text x={x + bw / 2} y={y1 + h / 2 + 5} textAnchor="middle" fontSize={15} fontWeight={600} fill="#fff">
                          {p.text}
                        </text>
                      ) : (
                        <text x={x + bw + 12} y={y1 + h / 2 + 5} fontSize={15} fontWeight={600} fill={p.color}>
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
              <text x={x + bw / 2} y={y(totals[i]) - 10} textAnchor="middle" fontSize={18} fontWeight={700} fill="currentColor">
                {moneyK(totals[i])}
              </text>
            )}
            <text x={x + bw / 2} y={base + 26} textAnchor="middle" fontSize={15} fill="currentColor">
              {b.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ------------------------------------------------------------------ 01

const CAPABILITY_DIVIDEND: [string, string, string][] = [
  ["Scale", "Greater operating capacity", "#6a7a9c"],
  ["Compete", "Enhanced legal and client services", SUMMARY_COLORS.blue],
  ["Earn", "Improved practice contribution", SUMMARY_COLORS.teal],
];

function Proposition({ result }: { result: R }) {
  const net = valueOf(waterfall, "netPercent", result);
  const netK = valueOf(waterfall, "netSavings", result);
  const value = valueOf(waterfall, "valueRealization", result);
  return (
    <Section
      id="member.value-waterfall"
      number="01"
      title="The Member Value Proposition"
      tagline="Spend less. Gain more. Earn more."
      lead="Spaarke enables firms to acquire the technology, AI and operating capabilities they need to compete without independently building and funding them. Operating savings can help finance this transformation, while enhanced capabilities create opportunities for improved practice profitability and growth."
    >
      <Kpis>
        <Kpi id="savingsPercent" label="Operating savings" value={textOf(waterfall, "savingsPercent", result)} note="On existing operations" tone="positive" />
        <Kpi id="premiumPercent" label="Capability investment" value={textOf(waterfall, "premiumPercent", result)} note="Value Capture Premium" />
        <Kpi id="netPercent" label="Net savings" value={textOf(waterfall, "netPercent", result)} note={netK === null ? undefined : `${moneyK(netK)} per $1M of spend`} tone={net === null ? "plain" : net < 0 ? "negative" : "positive"} />
      </Kpis>
      <div>
        <ChartTitle>From operating savings to strategic value</ChartTitle>
        <div className="mx-auto mt-2 max-w-[680px]">
          <Waterfall result={result} caption={false} />
          <ChartTable caption="From operating savings to strategic value, per $1M of comparable spend" periods={waterfall.periods} series={[rows("Annual impact", waterfall.series[0].values(result))]} unit="usd-k" />
        </div>
        <Basis>
          Annual impact per $1M of comparable operating expenditure.{" "}
          {value === null ? "Additional economic value is not quantified or included in net savings." : "The economic value shown is the member's entered estimate; it is not included in net savings."}
        </Basis>
      </div>
      <div data-capability-dividend="">
        <ChartTitle>The Capability Dividend</ChartTitle>
        <div className="mt-2 grid overflow-hidden rounded-xl sm:grid-cols-3">
          {CAPABILITY_DIVIDEND.map(([k, v, c]) => (
            <div key={k} className="px-4 py-4 text-white" style={{ background: c }}>
              <p className="m-0 text-[14px] font-semibold tracking-[0.06em] uppercase">{k}</p>
              <p className="m-0 mt-1 text-[15px] font-semibold">{v}</p>
            </div>
          ))}
        </div>
        <p className={`${panel} text-fg m-0 mt-2 px-4 py-3 text-[14px]`}>
          <span className="font-semibold">The Capability Dividend:</span> potential economic benefits beyond savings. It is described, not quantified, until released capacity and incremental practice contribution can be supported.
        </p>
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ 02

const COMMERCIAL_BASIS: string[][] = [
  ["Foundation", "Core platform, governance and operating infrastructure"],
  ["Operating capacity", "Contracted workload and operating footprint"],
  ["Enhanced capabilities", "Additional technology, AI and legal engineering"],
  ["Service assurance", "Agreed quality, responsiveness and accessibility"],
];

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
  return (
    <Section
      id="member.fee-bridge"
      number="02"
      title="The Economics of Membership"
      tagline="One recurring fee. An integrated operating capability."
      lead="The member contracts for defined operating capabilities rather than individual personnel or technology resources. Savings on existing operations and investment in enhanced capabilities combine into a recurring fee that can adjust as operating requirements evolve."
    >
      <Kpis>
        <Kpi id="comparableBaseline" label="Current annual expenditure" value={moneyK(baseline)} note="Comparable scope" />
        <Kpi id="contractedFee" label="Annual MLO fee" value={moneyK(fee)} note={vcp !== null && vcp > 0 ? "Enhanced capabilities included" : undefined} />
        <Kpi
          id="netAnnualSavings"
          label={net >= 0 ? "Net annual savings" : "Net annual cost increase"}
          value={moneyK(Math.abs(net))}
          note={netPct === null ? undefined : net >= 0 ? `${netPct}% below current spend` : `${-netPct}% above current spend`}
          tone={net > 0 ? "positive" : net < 0 ? "negative" : "plain"}
        />
      </Kpis>
      <div>
        <ChartTitle>Lower expenditure. Greater capabilities.</ChartTitle>
        <div className="mt-2">
          <Columns
            label={`Current operations ${moneyK(baseline)}; Managed Legal Operations ${moneyK(fee)}${vcp === null ? "" : `, of which ${moneyK(vcp)} for enhanced capabilities`}.`}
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
        <Basis>
          Portfolio-weighted representative member, Year 1 at full scope.{" "}
          <span id="exhibit-member.value-capture" className={`${ANCHOR_SCROLL}`} data-exhibit="member.value-capture">
            {vcp !== null && existing !== null ? `The fee is ${moneyK(existing)} for the existing scope plus the Value Capture Premium of ${moneyK(vcp)} for enhanced capabilities.` : `Value Capture Premium, Year 1: ${textOf(valueCapture, "vcpYear1", result)}.`}
          </span>{" "}
          The fee components, overages and reimbursements are on the Data tab.
        </Basis>
      </div>
      <div>
        <ChartTitle>Commercial basis</ChartTitle>
        <div className="mt-2">
          <Table head={["Component", "Basis"]} rows={COMMERCIAL_BASIS} />
        </div>
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------ 03

const PATHS: string[][] = [
  ["Existing operations", "Included", "Included", "Included"],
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
  const adv = (k: number, what: string) => (
    <span>
      <span className="text-fg font-semibold">{moneyK(Math.abs(k))}</span> {k >= 0 ? "advantage" : "more"} versus {what}
    </span>
  );
  return (
    <Section
      id="member.alternatives"
      number="03"
      title="The Strategic Investment Decision"
      tagline="Acquire the capabilities to compete without building them alone."
      lead="The strategic decision is how to acquire and maintain the capabilities necessary to compete in a technology-led legal market. Managed Legal Operations provides an alternative to independently investing in technology, engineering and operating infrastructure."
    >
      <Kpis>
        <Kpi id="alternativeStatusQuo5" label="Maintain today" value={moneyK(t.statusQuo)} note="Five-year expenditure" />
        <Kpi id="alternativeBuild5" label="Build independently" value={build ? moneyK(t.internalBuild) : "Not entered"} note="Five-year expenditure" />
        <Kpi id="alternativeMlo5" label="Managed operations" value={moneyK(t.mlo)} note="Five-year expenditure" tone={t.mlo < t.statusQuo ? "positive" : "plain"} />
      </Kpis>
      <div>
        <ChartTitle>Three paths to operating capability</ChartTitle>
        <div className="mt-2">
          <Columns
            label={`Five-year expenditure: maintain today ${moneyK(t.statusQuo)}, build independently ${build ? moneyK(t.internalBuild) : "not entered"}, managed operations ${moneyK(t.mlo)}.`}
            bars={[
              { name: "Maintain today", parts: [{ k: t.statusQuo, color: "#8a93a3" }] },
              build ? { name: "Build independently", parts: [{ k: t.internalBuild, color: "#6a7a9c" }] } : { name: "Build independently", parts: [], dashed: true, note: "Not entered" },
              { name: "Managed operations", parts: [{ k: t.mlo, color: SUMMARY_COLORS.blue }] },
            ]}
          />
          <ChartTable caption="Five-year expenditure by path" periods={["Maintain today", "Build independently", "Managed operations"]} series={[rows("Five-year expenditure", [t.statusQuo, build ? t.internalBuild : null, t.mlo])]} unit="usd-k" />
        </div>
        <p className="text-fg-mid m-0 flex flex-wrap gap-x-4 gap-y-1 text-[15px]" data-advantages="">
          {adv(vsToday, "maintaining today")}
          {build && (
            <>
              <span aria-hidden="true">|</span>
              {adv(vsBuild, "building independently")}
            </>
          )}
        </p>
        <Basis>
          Portfolio-weighted representative member, five years. Maintaining today is the current comparable spend; managed operations is the contracted fee plus the transition cost.{" "}
          {build
            ? "Building independently adds the build's upfront and running cost to today's spend; those costs are planning estimates entered in the scenario, and the efficiencies a build might achieve are not modeled."
            : "No independent-build cost is entered, so that path is not compared."}{" "}
          The annual schedules are on the Data tab.
        </Basis>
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
      <figcaption className="text-fg text-[13px] leading-snug font-semibold">Annual expenditure</figcaption>
      <p className="text-fg-mid m-0 mt-1 flex gap-4 text-[12px]">
        <span>
          <span className="mr-1 inline-block h-0.5 w-4 align-middle" style={{ background: "#8a93a3" }} />
          Today&rsquo;s model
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
        aria-label={`Annual expenditure: today's model ${moneyK(c[0])} today and ${moneyK(c[c.length - 1])} when demand doubles; MLO fees ${moneyK(m[0])} and ${moneyK(m[m.length - 1])}.`}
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
  const m = valueOf(growth, "advantageMultiple", result);
  const tone = (v: number | null): Tone => (v === null ? "plain" : v < 0 ? "negative" : v > 0 ? "positive" : "plain");
  const size = sizeLabel(primarySize(result)).toLowerCase();
  const vs = result.sizes?.bySize?.[primarySize(result)]?.alternatives.variableShares ?? result.alternatives.variableShares;
  return (
    <Section
      id="member.scale-economics"
      number="04"
      title="Changing the Economics of Growth"
      tagline="The economic advantage expands as the member grows."
      lead="Spaarke changes the relationship between operating demand and operating expenditure. Scalable technology, AI and shared operating capabilities enable members to support increasing workloads without proportionally increasing costs, creating the potential for expanding practice margins."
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
            <Kpi id="advantage100" label="Double the demand" value={textOf(growth, "advantage100", result)} note={m === null ? "Annual advantage" : `${textOf(growth, "advantageMultiple", result)} initial advantage`} tone={tone(a100)} />
          </Kpis>
          <div>
            <ChartTitle>Member operating leverage</ChartTitle>
            <div className="mt-2 grid gap-6 lg:grid-cols-2">
              <ExpenditureChart result={result} />
              <AdvantageChart result={result} title="Annual advantage" multiple={false} />
            </div>
            <ChartTable
              caption="Annual expenditure and advantage as operating demand grows"
              periods={growth.periods}
              series={growth.series.map((s) => rows(s.label, s.values(result)))}
              unit="usd"
            />
          </div>
          {a100 !== null && a0 >= 0 && a100 > a0 && (
            <p className="text-fg m-0 text-[15px]" data-growth-split="">
              When demand doubles, {moneyK(shownK(a0))} of the {moneyK(shownK(a100))} advantage is the initial saving and {moneyK(shownK(a100) - shownK(a0))} comes from growth.
            </p>
          )}
          <Basis>
            {sizeLabel(primarySize(result))} firm, Year 1 comparable spend and fee.
            {vs ? ` ${Math.round(vs.baseline)}% of today's spend and ${Math.round(vs.mlo)}% of the MLO fee vary with demand.` : ""} Straight lines omit capacity step-ups and inflation. Actual fees depend on contracted scope, capacity and service requirements. Analysis of a {size} member firm&rsquo;s economics, not Spaarke revenue.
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
