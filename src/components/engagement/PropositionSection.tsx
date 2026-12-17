import type { ReactNode } from "react";
import { millions, num } from "@/components/scenario/format";
import type { Opportunity } from "@/lib/engagement/pitch";
import type { PitchExhibits } from "@/lib/engagement/pitch-source";
import {
  msoMemberPaybackV2 as msoMemberPayback,
  oneFirmIsMix,
  oneFirmLabel,
  ONE_FIRM_SERIES,
  revenueRecurringV2 as revenueRecurring,
} from "@/lib/reports/exhibits/pitch";
import { summaryKpis, summaryTrajectory } from "@/lib/reports/exhibits/summary-dashboard";
import type { ExhibitDef } from "@/lib/reports/types";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { AdvantageChart, SUMMARY_COLORS, textOf, valueOf } from "@/components/reports/SummaryDashboard";
import { SvgChart, type ChartMarker, type ChartSeries } from "@/components/reports/SvgChart";

/**
 * The Investment Proposition on Our Pitch, as Ralph's revision brief of
 * 2026-12-16 lays it out: a gateway to the pitch and the Scenario Lab, not a
 * second dashboard.
 *
 * The words that are not figures (the headline's line, the round's terms and
 * the capitalization strategy) come from the approved `opportunity` material.
 * Every model figure, chart and the sentences built on them come from one
 * published case, the Plan Case (`PitchExhibits`), read through the same
 * canonical exhibits the Scenario Lab's reports use, so the two can never
 * disagree. A version tag under the case names the case, the set, the engine
 * and the model it was computed from. Ratios to funding are derived here from
 * two exhibit figures and labeled as such. Server-rendered, no hooks.
 */

type R = InvestorV5Outputs;
// Exhibits are typed over the slice of the result they read; every slice is part of R.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyExhibit = ExhibitDef<any>;

const PANEL = "@container rounded-3xl bg-black/[0.04] p-4 sm:p-6";
const TILE = "min-w-0 rounded-2xl bg-white p-5";
const TILE_LABEL = "text-fg text-[15px] font-semibold sm:text-[16px]";
const TILE_FIGURE = "mt-2 text-[30px] leading-none font-semibold tracking-tight tabular-nums sm:text-[36px]";
const TILE_NOTE = "text-fg-mid mt-2 text-[14px] sm:text-[15px]";
const H3 = "text-[22px] leading-[1.25] font-semibold tracking-[-0.01em] sm:text-[26px]";
const LEAD = "text-fg-mid mt-2 text-[16px] leading-relaxed sm:text-[17px]";
const SMALL = "text-fg-mid text-[13px] leading-relaxed sm:text-[14px]";
const LINK_BLUE =
  "font-medium text-[#2f4bc0] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f4bc0]";

/** The tag that says which numbers these are: case, set, engine and model, never typed. */
export function versionTag(plan: Pick<PitchExhibits, "scenarioLabel" | "versionLine" | "setVersion" | "snapshotId">): string {
  return [plan.scenarioLabel, plan.setVersion ? `Set ${plan.setVersion}` : null, plan.versionLine || null, plan.snapshotId ? `Snapshot ${plan.snapshotId.slice(0, 8)}` : null]
    .filter(Boolean)
    .join(" | ");
}

export function VersionTag({ plan, className = "" }: { plan: PitchExhibits; className?: string }) {
  return (
    <p className={`text-fg-mid text-[12px] tracking-[0.01em] tabular-nums ${className}`} data-version-tag="">
      {versionTag(plan)}
    </p>
  );
}

function Tile({ label, value, note, dark = false, id }: { label: string; value: string; note?: string; dark?: boolean; id?: string }) {
  return (
    <div className={dark ? "min-w-0 rounded-2xl bg-[#111] p-5 text-white" : TILE} data-metric={id}>
      <p className={dark ? "text-[15px] font-semibold text-white/85 sm:text-[16px]" : TILE_LABEL}>{label}</p>
      <p className={TILE_FIGURE}>{value}</p>
      {note && <p className={dark ? "mt-2 text-[14px] text-white/75 sm:text-[15px]" : TILE_NOTE}>{note}</p>}
    </div>
  );
}

function seriesOf(e: AnyExhibit, id: string, result: R, style: { label?: string; color: string; kind?: ChartSeries["kind"] }): ChartSeries {
  const s = e.series.find((x) => x.seriesId === id);
  if (!s) throw new Error(`${e.exhibitId} has no series ${id}`);
  return { label: style.label ?? s.label, kind: style.kind ?? s.kind, unit: s.unit, values: s.values(result), color: style.color };
}

/** Investment capital productivity (release 05.22): a figure over the external capital raised, "24.9x capital raised"; null without capital. Derived. */
const timesFunding = (value: number | null, funding: number | null): string | null =>
  value === null || funding === null || funding <= 0 ? null : `${(value / funding).toFixed(1)}x capital raised`;

/** The first model year with operating EBITDA at or above zero (1 to 5), or null. A selection of the exhibit's series. */
function firstPositiveYear(result: R): number | null {
  const s = summaryTrajectory.series.find((x) => x.seriesId === "ebitda")!.values(result);
  const i = s.findIndex((v) => v !== null && v >= 0);
  return i < 0 ? null : i + 1;
}

/** Whether the case enters capex or income tax (engine 05.19); the cash notes say what is and is not modeled. */
function capexOrTax(result: R): boolean {
  return result.network.annual.some((y) => (y.capex ?? 0) > 0 || (y.tax ?? 0) > 0);
}

function Panel({ title, lead, children, note }: { title: string; lead: string; children: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col rounded-2xl bg-white p-5 sm:p-6">
      <h4 className="text-[20px] leading-snug font-semibold sm:text-[22px]">{title}</h4>
      <p className={LEAD}>{lead}</p>
      <div className="mt-4">{children}</div>
      {note && <div className={`${SMALL} mt-3`}>{note}</div>}
    </div>
  );
}

export function PropositionSection({
  o,
  plan,
  result,
  links,
}: {
  o: Opportunity;
  plan: PitchExhibits;
  result: R;
  /** Lab destinations, null when the lab is not in this workspace. */
  links: { summary: string | null; lab: string | null; capital: string | null; scale: string | null; member: string | null };
}) {
  const size = oneFirmLabel(result);
  const members5 = textOf(revenueRecurring, "live5", result);
  const funding = valueOf(summaryKpis, "fundingSelected", result);
  const crr5 = valueOf(revenueRecurring, "crr5", result);
  const arr5 = valueOf(revenueRecurring, "arr5", result);
  const payback = valueOf(msoMemberPayback, "payback", result);
  const fee = textOf(msoMemberPayback, "annualFee", result);
  const peak = textOf(msoMemberPayback, "peakExposure", result);
  const revenue5 = summaryTrajectory.series.find((s) => s.seriesId === "revenue")!.values(result)[4];
  const turn = firstPositiveYear(result);
  const need = valueOf(summaryKpis, "capitalNeeded", result);
  const positive = valueOf(summaryKpis, "cashPositive", result);
  const modeled = capexOrTax(result);

  const paybackLine = msoMemberPayback.series.find((s) => s.seriesId === (oneFirmIsMix(result) ? ONE_FIRM_SERIES : "medium"));
  const curve: ChartSeries[] = paybackLine ? [seriesOf(msoMemberPayback, paybackLine.seriesId, result, { label: `${size} Firm-MSO`, color: SUMMARY_COLORS.blue, kind: "area" })] : [];
  const markers: ChartMarker[] = payback !== null && payback <= msoMemberPayback.periods.length ? [{ index: payback - 1, label: `Recovery M${payback}`, tone: "good" }] : [];
  const earnings: ChartSeries[] = [
    seriesOf(summaryTrajectory, "revenue", result, { color: SUMMARY_COLORS.blueLight }),
    seriesOf(summaryTrajectory, "ebitda", result, { color: SUMMARY_COLORS.teal, kind: "line" }),
  ];

  const s = o.strategy;
  const deal: { label: string; value: string; note: string }[] = o.metrics.filter((m) => !m.exhibit && m.status !== "pending" && m.value).map((m) => ({ label: m.label, value: m.value, note: m.caption }));

  return (
    <section id="opportunity" aria-labelledby="opportunity-h" className="scroll-mt-6 pt-10" data-proposition="">
      <h2 id="opportunity-h" className="text-[26px] leading-tight font-semibold tracking-[-0.01em] sm:text-[34px]">
        Investment Proposition
      </h2>

      <div className={`${PANEL} mt-6`}>
        <h3 className={H3}>Invest in the next operating model for the business of law.</h3>
        {o.lead && <p className={LEAD}>{o.lead}</p>}
        <div className="mt-5 grid gap-3 @min-[600px]:grid-cols-3">
          {(o.raise || o.round) && <Tile dark label={o.raiseLabel ?? "Proposed seed"} value={o.raise ?? ""} note={o.round} />}
          {deal.slice(0, 2).map((d) => (
            <Tile key={d.label} label={d.label} value={d.value} note={d.note} />
          ))}
        </div>

        <h3 className={`${H3} mt-8`}>The five-year investment case</h3>
        <div className="mt-4 grid gap-3 @min-[600px]:grid-cols-3">
          <Tile id="live5" label="Operating members" value={members5} note="Year 5" />
          {/* Revenue, not ARR, beside EBITDA: the margin is on revenue, as in the deck and the executive summary (Ralph, 2026-12-17). ARR stays in the recurring revenue panel below. */}
          <Tile id="revenue5" label="Revenue" value={textOf(summaryKpis, "revenue5", result)} note="Year 5, recognized" />
          <Tile
            id="ebitda5"
            label="Operating EBITDA"
            value={textOf(summaryKpis, "ebitda5", result)}
            note={valueOf(summaryKpis, "ebitdaMargin5", result) === null ? "Year 5" : `${textOf(summaryKpis, "ebitdaMargin5", result)} of Y5 revenue`}
          />
        </div>
        <p className={`${SMALL} mt-3`}>Modeled scenario, not actual traction or a forecast guarantee.</p>

        <div className="mt-5 grid gap-3.5 @min-[720px]:grid-cols-2">
          <Panel
            title="Repeatable member economics"
            lead={`A ${size.toLowerCase()} Firm-MSO supports ${fee} in annual contracted fees${payback === null ? "; its cash does not recover within the period shown." : `, with modeled cash recovery in ${num(payback)} months.`}`}
            note={
              <>
                Peak exposure {peak}. Member cash recovery excludes central and acquisition costs.{" "}
                {links.scale && (
                  <a href={links.scale} className={LINK_BLUE}>
                    Firm-MSO profitability <span aria-hidden="true">→</span>
                  </a>
                )}
              </>
            }
          >
            {curve.length > 0 && (
              <SvgChart
                label={`Cumulative cash of one ${size.toLowerCase()} Firm-MSO, months after signing`}
                periods={msoMemberPayback.periods}
                series={curve}
                unit="usd-k"
                compact
                zeroLine
                markers={markers}
                viewWidth={540}
              />
            )}
          </Panel>
          <Panel
            title="Scale translates into earnings"
            lead="A growing member network and improving delivery economics support enterprise profitability."
            note={`Y5 recognized revenue ${revenue5 === null ? "not available" : millions(revenue5)}. ${turn === null ? "Annual operating EBITDA stays negative through Year 5." : turn === 1 ? "Annual operating EBITDA positive from Y1." : `Annual operating EBITDA positive in Y${turn}.`}`}
          >
            <SvgChart label="Recognized revenue and operating EBITDA by year" periods={summaryTrajectory.periods.map((p) => p.replace("Year ", "Y"))} series={earnings} unit="usd" compact zeroLine viewWidth={540} />
          </Panel>
        </div>
      </div>

      <div className={`${PANEL} mt-6`}>
        <h3 className={H3}>Why the model compounds</h3>
        <div className="mt-5 grid gap-3.5 @min-[720px]:grid-cols-2">
          <Panel
            title="The member advantage"
            lead="Members gain capabilities to compete and can support more demand without proportionate cost growth."
            note={
              <>
                {size} firm; modeled annual advantage versus conventional operations.{" "}
                {links.member && (
                  <a href={links.member} className={LINK_BLUE}>
                    Member value <span aria-hidden="true">→</span>
                  </a>
                )}
              </>
            }
          >
            <AdvantageChart result={result} title="Annual advantage as operating demand grows" multiple={false} />
          </Panel>
          <Panel
            title="Capital productivity"
            lead="Initial funding establishes a network of recurring operating relationships, rather than simply financing runway."
            note="Revenue-to-capital ratios over the external capital raised, not investment returns or valuation multiples."
          >
            <div className="grid gap-3">
              <div className="rounded-xl bg-[#eef2f7] p-4" data-metric="fundingSelected">
                <p className={TILE_LABEL}>External capital raised</p>
                <p className={TILE_FIGURE}>{textOf(summaryKpis, "fundingSelected", result)}</p>
                <p className={TILE_NOTE}>Proposed, in the scenario</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#eef2f7] p-4" data-metric="crr5">
                  <p className={TILE_LABEL}>Y5 CRR</p>
                  <p className={TILE_FIGURE}>{textOf(revenueRecurring, "crr5", result)}</p>
                  {timesFunding(crr5, funding) && <p className={TILE_NOTE}>{timesFunding(crr5, funding)}</p>}
                </div>
                <div className="rounded-xl bg-[#eef2f7] p-4" data-metric="arr5">
                  <p className={TILE_LABEL}>Y5 ARR</p>
                  <p className={TILE_FIGURE}>{textOf(revenueRecurring, "arr5", result)}</p>
                  {timesFunding(arr5, funding) && <p className={TILE_NOTE}>{timesFunding(arr5, funding)}</p>}
                </div>
              </div>
            </div>
          </Panel>
        </div>

        <h3 className={`${H3} mt-8`}>Capital establishes the business. Recurring contribution supports expansion.</h3>
        <p className={LEAD} data-capital-sentence="">
          {need === null
            ? "The modeled plan's capital need is not available."
            : `The modeled plan requires ${millions(need)} of operating capital before reserves${
                positive === null ? ", and monthly operating cash flow does not turn and stay positive within 60 months." : `, with positive monthly operating cash flow from Month ${num(positive)} through the modeled horizon.`
              }`}{" "}
          Additional funding should be justified by resilience or an executable accelerated growth plan.
        </p>
        <div className="mt-4 grid gap-3 @min-[600px]:grid-cols-3">
          <Tile id="capitalNeeded" label="Required operating capital" value={textOf(summaryKpis, "capitalNeeded", result)} note="Peak operating need, before reserves" />
          <Tile id="fundingSelected" label="Selected funding" value={textOf(summaryKpis, "fundingSelected", result)} note="Not final raise" />
          <Tile id="cashPositive" label="Operating cash flow" value={textOf(summaryKpis, "cashPositive", result)} note={positive === null ? "Not sustained" : "Sustained positive"} />
        </div>

        {(s.title || s.text || s.phases.length > 0) && (
          <div className="mt-8" data-strategy="">
            <h3 className={H3}>{s.title ?? "Capitalization strategy"}</h3>
            {s.text && <p className={LEAD}>{s.text}</p>}
            {s.phases.length > 0 && (
              <p className="text-fg mt-3 text-[16px] leading-relaxed sm:text-[17px]">
                {s.phases.map((p, i) => (
                  <span key={p.name}>
                    {i > 0 && " "}
                    <strong className="font-semibold">{p.name.replace(/\.?$/, ".")}</strong> {p.text}
                  </span>
                ))}
              </p>
            )}
          </div>
        )}
        <p className={`${SMALL} mt-4`}>
          {modeled
            ? "Operating cash flow is not free cash flow; the case enters capex or tax, which the cash figures include."
            : "Operating cash flow is not free cash flow; taxes and capex are not modeled in the displayed case."}{" "}
          {s.note ?? "No claim of fully self-funded growth until validated."}
        </p>
        {/* One way on (Ralph, 2026-12-16): the Scenario Lab, as a button. */}
        {links.lab && (
          <p className="mt-5">
            <a
              href={links.lab}
              data-try-lab=""
              className="inline-flex min-h-11 items-center rounded-full bg-[#4060DC] px-6 text-[15px] font-medium text-white hover:bg-[#3550c4] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              Try Scenario Lab
            </a>
          </p>
        )}
        {o.note && <p className={`${SMALL} mt-4`}>{o.note}</p>}
      </div>
      <VersionTag plan={plan} className="mt-3" />
    </section>
  );
}
