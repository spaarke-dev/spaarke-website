"use client";
/**
 * Stage 7 of the Scenario Builder, "Your Investment Analysis" (task 112).
 * The props are the contract between the Builder shell (task 111) and this
 * stage.
 *
 * Two columns on large screens, like the other stages: the left column
 * explains and summarizes (the scenario and its key decisions, material
 * assumptions by stage, differences from the published scenario, risks and
 * readiness); the right column holds the live headline exhibits and the two
 * actions. Every figure is a canonical exhibit selection (`summary.kpis`,
 * `summary.capital`) or the deterministic capital assessment; nothing is
 * calculated here. Invalid inputs show the engine's reason and block the
 * actions; an unfavorable but valid scenario never does.
 */
import type { ReactNode } from "react";
import type { InvestorV5Inputs, InvestorV5Key } from "@/lib/scenario/commercial/types";
import { MIX_KEYS } from "@/lib/scenario/commercial/types";
import type { Audience } from "@/lib/reports/types";
import type { ReportRun } from "@/components/scenario/investor/report-run";
import { CATALOG, catalogEntry, type CatalogEntry } from "@/lib/scenario/catalog";
import {
  BUILDER_STAGES,
  builderFields,
  builderWarnings,
  reportReadiness,
  stageOfKey,
  type BuilderAudience,
  type BuilderWarning,
  type InvestmentTermsState,
} from "@/lib/scenario/builder";
import { capitalAssessment, summaryCapital, summaryKpis } from "@/lib/reports/exhibits/summary-dashboard";
import type { FundingStatus } from "@/lib/reports/funding-assessment";
import { readExhibit } from "@/components/reports/ExhibitView";
import { PERIOD_LABELS } from "@/components/reports/format";
import { formatValue } from "@/components/scenario/investor/wizard-model";
import { allInvestorFieldsV5 } from "@/components/scenario/investor/views-v5";
import type { FieldSpec } from "../parts";
import { Readiness, reviseLinkClass } from "./Readiness";

export type ReviewStageProps = {
  /** The Builder's draft scenario and its engine run (the one state). */
  inputs: InvestorV5Inputs;
  run: ReportRun;
  /** What the selections set (presets plus the segment's launch plan): changes are measured against it. */
  baseline: InvestorV5Inputs;
  /** The published (approved set) inputs, for "differences from the published scenario". */
  published: InvestorV5Inputs;
  /** The scenario's name, e.g. "Mix · Premium · Bottom-up". */
  scenarioLabel: string;
  audience: Audience;
  /** Opens a stage, optionally with one input focused. */
  onRevise: (stage: number, key?: string) => void;
  /** Applies the draft and opens the Executive Financial Summary. */
  onViewAnalysis: () => void;
  /** Applies the draft and stores a Standard Print Analysis from the same snapshot; absent when printing is not offered. */
  onGenerate?: () => void;
  generating?: boolean;
  /** Inside the Builder, which draws the stage header itself: show only the explanation. */
  embedded?: boolean;
  /** Staff only: whether investment terms are held, for R6's readiness. Default "absent" (Terms required). */
  investmentTerms?: InvestmentTermsState;
};

const STAGE = BUILDER_STAGES.find((s) => s.id === "analysis")!;

const frame = "border-line rounded-2xl border bg-white";
const h3 = "text-fg text-[16px] font-semibold leading-snug";

// ----- Formatting inputs (no figures of its own: units only) -----

const FIELDS = new Map<string, FieldSpec>(allInvestorFieldsV5.map((f) => [f.key as string, f]));

/** The catalog unit in the lab's short form, for inputs the lab has no field for. */
function unitOf(entry: CatalogEntry | undefined): string {
  const u = entry?.unit ?? "";
  if (u.startsWith("USD K")) return "$K";
  if (u.startsWith("USD")) return "$";
  if (u === "code") return "";
  return u;
}

/** An input's value in words: a choice by its label, otherwise the number with its unit. */
export function formatInput(key: string, value: number | undefined): string {
  const entry = catalogEntry(key);
  if (typeof value === "number") {
    const choice = entry?.builder.choices?.find((c) => c.value === value);
    if (choice) return choice.label;
  }
  const field = FIELDS.get(key) ?? { label: entry?.name ?? key, min: 0, max: 0, step: 1, unit: unitOf(entry) };
  return formatValue(field, value as number);
}

const valueOf = (inputs: InvestorV5Inputs, key: string) => (inputs as unknown as Record<string, number | undefined>)[key];
const same = (a: number | undefined, b: number | undefined) => a === b || (typeof a === "number" && typeof b === "number" && Number.isNaN(a) && Number.isNaN(b));

// ----- Small parts -----

function Section({ id, title, children, className = "" }: { id: string; title: string; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={`${frame} p-4 md:p-5 ${className}`}>
      <h3 id={id} className={h3}>
        {title}
      </h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function ReviseButton({ stage, inputKey, name, onRevise }: { stage: number | undefined; inputKey?: string; name: string; onRevise: ReviewStageProps["onRevise"] }) {
  if (stage === undefined) return null;
  return (
    <button type="button" className={`${reviseLinkClass} text-[13px]`} onClick={() => onRevise(stage, inputKey)} aria-label={`Revise ${name}`}>
      Revise
    </button>
  );
}

const STATUS_STYLE: Record<FundingStatus, { box: string; text: string }> = {
  funded: { box: "border-[#1f7a4d]/35 bg-[#eef7f1]", text: "text-[#14573a]" },
  "additional-funding": { box: "border-[#b45309]/40 bg-[#fdf6e7]", text: "text-[#7a3a06]" },
  "not-sustainable": { box: "border-[#8b2525]/35 bg-[#fdf3f3]", text: "text-[#8b2525]" },
};

const SEVERITY_STYLE: Record<BuilderWarning["severity"], { box: string; label: string; text: string }> = {
  risk: { box: "border-[#8b2525]/35 bg-[#fdf3f3]", label: "Risk", text: "text-[#8b2525]" },
  warning: { box: "border-[#b45309]/40 bg-[#fdf6e7]", label: "Warning", text: "text-[#7a3a06]" },
};

// ----- Headline outcomes (canonical exhibits, compact) -----

const CAPITAL_FIGURES = ["capitalSelected", "trough", "troughMonth", "firstNegativeMonth", "sustainedMonth"] as const;

function Outcomes({ result }: { result: NonNullable<ReportRun["result"]> }) {
  const kpis = readExhibit(summaryKpis, result);
  const capital = readExhibit(summaryCapital, result);
  const a = capitalAssessment(result);
  const s = STATUS_STYLE[a.status];
  const figures = CAPITAL_FIGURES.map((id) => capital.metrics.find((m) => m.id === id)).filter((m): m is (typeof capital.metrics)[number] => Boolean(m));
  return (
    <div className="grid gap-4">
      <section aria-labelledby="review-kpis" className={`${frame} p-4`} data-exhibit={summaryKpis.exhibitId} data-variant="card">
        <h3 id="review-kpis" className={h3}>
          {summaryKpis.title}
        </h3>
        <p className="text-fg-mid mt-1 text-[13px] leading-relaxed">{kpis.conclusion}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2">
          {kpis.metrics.map((m, i) => (
            <div key={m.id} data-metric={m.id} className={`rounded-xl px-3 py-2.5 ${i === 0 ? "bg-[#0a0a0a] text-white" : "bg-[#f6f6f4]"}`}>
              <dt className={`text-[12px] leading-snug ${i === 0 ? "text-white/80" : "text-fg-mid"}`}>{m.label}</dt>
              <dd className="m-0 mt-0.5 text-[18px] font-semibold tabular-nums">{m.text}</dd>
              <dd className={`m-0 text-[11px] ${i === 0 ? "text-white/70" : "text-fg-mid"}`}>{PERIOD_LABELS[m.period]}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="review-capital" className={`rounded-2xl border p-4 ${s.box}`} data-exhibit="summary.assessment" data-status={a.status}>
        <h3 id="review-capital" className="text-fg-mid text-[12px] font-medium uppercase tracking-wide">
          Capital assessment
        </h3>
        <p className={`mt-1 text-[16px] font-semibold ${s.text}`}>{a.headline}</p>
        <p className="text-fg mt-1 text-[13px] leading-relaxed">{a.detail}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2" data-exhibit={summaryCapital.exhibitId} data-variant="card">
          {figures.map((m) => (
            <div key={m.id} data-metric={m.id} className="rounded-xl bg-white/70 px-3 py-2">
              <dt className="text-fg-mid text-[12px] leading-snug">{m.id === "trough" ? "Minimum cash balance" : m.label}</dt>
              <dd className="text-fg m-0 mt-0.5 text-[15px] font-semibold tabular-nums">{m.text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

// ----- Summary of the scenario -----

type Item = { key: string; name: string; text: string; stage: number | undefined };

function decisions(inputs: InvestorV5Inputs): Item[] {
  const item = (key: InvestorV5Key): Item => ({ key, name: catalogEntry(key)?.name ?? key, text: formatInput(key, valueOf(inputs, key)), stage: stageOfKey(key) });
  const out: Item[] = [];
  out.push({
    key: "mix",
    name: "Firm mix",
    text: MIX_KEYS.map((k) => `${k.replace("mix", "")} ${formatInput(k, valueOf(inputs, k))}`).join(", "),
    stage: stageOfKey("mixSmall"),
  });
  out.push(item("pricingBasis"));
  if (valueOf(inputs, "pricingBasis") === 0) out.push(item("priceAdjustment"));
  out.push(item("launchDriver"));
  out.push(item("fundingMode"));
  if (valueOf(inputs, "fundingMode") === 0) out.push(item("seedAmount"));
  return out;
}

const LAUNCH_KEYS = ["launches1", "launches2", "launches3", "launches4", "launches5"];

/** The visible material assumptions of stages 1 to 5, the launch plan on one line. */
function materialByStage(inputs: InvestorV5Inputs, audience: BuilderAudience): { stage: number; title: string; items: Item[] }[] {
  return BUILDER_STAGES.filter((s) => s.number <= 5).map((s) => {
    const entries = builderFields(s.number, inputs, audience).material;
    const items: Item[] = [];
    let launches = false;
    for (const e of entries) {
      if (LAUNCH_KEYS.includes(e.id)) {
        if (launches) continue;
        launches = true;
        items.push({ key: "launches", name: "Launches by year", text: LAUNCH_KEYS.map((k) => formatInput(k, valueOf(inputs, k))).join(" / "), stage: s.number });
        continue;
      }
      items.push({ key: e.id, name: e.name, text: formatInput(e.id, valueOf(inputs, e.id)), stage: s.number });
    }
    return { stage: s.number, title: s.title, items };
  });
}

type Diff = { key: InvestorV5Key; name: string; published: string; yours: string; stage: number | undefined };

function differences(inputs: InvestorV5Inputs, published: InvestorV5Inputs): Diff[] {
  return CATALOG.filter((e) => !same(valueOf(inputs, e.id), valueOf(published, e.id))).map((e) => ({
    key: e.id,
    name: e.name,
    published: formatInput(e.id, valueOf(published, e.id)),
    yours: formatInput(e.id, valueOf(inputs, e.id)),
    stage: e.builder.stage,
  }));
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// ----- The stage -----

export function ReviewStage(props: ReviewStageProps) {
  const { inputs, run, baseline, published, scenarioLabel, onRevise, onViewAnalysis, onGenerate, generating = false } = props;
  const audience: BuilderAudience = props.audience === "staff" ? "staff" : "investor";
  const readiness = reportReadiness(inputs, audience, { investmentTerms: props.investmentTerms });
  const warnings = run.result ? builderWarnings(inputs, run.result) : [];
  const assessment = run.result ? capitalAssessment(run.result) : null;
  const diffs = differences(inputs, published);
  const ownCount = CATALOG.filter((e) => !same(valueOf(inputs, e.id), valueOf(baseline, e.id))).length;
  const blocked = run.error !== null;
  const reasonId = "review-actions-reason";

  return (
    <div data-builder-review="" data-builder-stage={STAGE.number} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      {/* Left: understand and summarize */}
      <div className="grid min-w-0 gap-4">
        {props.embedded ? (
          <p className="text-fg text-[14px] leading-relaxed">{STAGE.understand}</p>
        ) : (
        <header>
          <p className="text-fg-mid text-[12px] font-medium uppercase tracking-wide">07 / Your Investment Analysis</p>
          <h2 className="text-fg mt-1 text-[24px] font-semibold tracking-tight">What do your assumptions add up to?</h2>
          <p className="text-fg mt-2 text-[14px] leading-relaxed">
            {STAGE.understand} Here is the complete business case for your scenario: its commercial and financial outcomes, whether the seed carries it to sustainability, the
            risks it carries and which reports are ready to read.
          </p>
        </header>
        )}

        {blocked && (
          <div role="alert" className="rounded-2xl border border-[#8b2525]/40 bg-[#fdf3f3] p-4" data-review-error="">
            <p className="text-[15px] font-semibold text-[#8b2525]">These assumptions cannot be calculated</p>
            <p className="text-fg mt-1 text-[14px] leading-relaxed">{run.error}</p>
            <p className="text-fg-mid mt-1 text-[13px]">Revise the inputs named under Analysis readiness below; the outcomes appear once the scenario calculates.</p>
          </div>
        )}

        <Section id="review-scenario" title="Your scenario and key decisions">
          <p className="text-fg text-[14px]">
            <span className="text-fg-mid">Scenario: </span>
            <span className="font-medium" data-scenario-label="">
              {scenarioLabel}
            </span>
          </p>
          <dl className="mt-2 grid gap-1.5 text-[14px]">
            {decisions(inputs).map((d) => (
              <div key={d.key} className="flex flex-wrap items-baseline gap-x-2" data-decision={d.key}>
                <dt className="text-fg-mid">{d.name}:</dt>
                <dd className="text-fg m-0 font-medium">{d.text}</dd>
                <dd className="m-0">
                  <ReviseButton stage={d.stage} inputKey={d.key === "mix" ? "mixSmall" : d.key} name={d.name} onRevise={onRevise} />
                </dd>
              </div>
            ))}
          </dl>
          <details className="mt-3 text-[14px]">
            <summary className="text-fg min-h-8 cursor-pointer py-1 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">Material assumptions by stage</summary>
            <div className="mt-2 grid gap-3">
              {materialByStage(inputs, audience)
                .filter((g) => g.items.length > 0)
                .map((g) => (
                  <div key={g.stage}>
                    <h4 className="text-fg text-[13px] font-semibold">
                      {String(g.stage).padStart(2, "0")} {g.title}
                    </h4>
                    <dl className="mt-1 grid gap-1 text-[13px]">
                      {g.items.map((i) => (
                        <div key={i.key} className="flex flex-wrap items-baseline gap-x-2">
                          <dt className="text-fg-mid">{i.name}:</dt>
                          <dd className="text-fg m-0 tabular-nums">{i.text}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
            </div>
          </details>
        </Section>

        <Section id="review-differences" title="Differences from the published scenario">
          {diffs.length === 0 ? (
            <p className="text-fg text-[14px]" data-differences="none">
              Same as the published scenario.
            </p>
          ) : (
            <>
              <p className="text-fg-mid text-[13px] leading-relaxed" data-differences={diffs.length}>
                {plural(diffs.length, "assumption differs", "assumptions differ")} from the published scenario.
                {ownCount > 0 && ownCount !== diffs.length
                  ? ` ${plural(ownCount, "is your own change", "are your own changes")} to the selections' starting values; the rest come from the presets you chose.`
                  : ""}
              </p>
              <div className="mt-2 grid gap-3">
                {BUILDER_STAGES.filter((s) => diffs.some((d) => d.stage === s.number)).map((s) => (
                  <div key={s.id} className="-mx-1 overflow-x-auto px-1">
                    <table className="w-full border-collapse text-[13px]">
                      <caption className="text-fg pb-1 text-left text-[13px] font-semibold">
                        {String(s.number).padStart(2, "0")} {s.title}
                      </caption>
                      <thead>
                        <tr className="bg-[#f6f6f4]">
                          <th scope="col" className="text-fg-mid px-2 py-1.5 text-left font-medium">
                            Input
                          </th>
                          <th scope="col" className="text-fg-mid px-2 py-1.5 text-right font-medium">
                            Published
                          </th>
                          <th scope="col" className="text-fg-mid px-2 py-1.5 text-right font-medium">
                            Yours
                          </th>
                          <th scope="col" className="px-2 py-1.5">
                            <span className="sr-only">Revise</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {diffs
                          .filter((d) => d.stage === s.number)
                          .map((d) => (
                            <tr key={d.key} data-difference={d.key} className="border-line border-b last:border-b-0">
                              <th scope="row" className="text-fg px-2 py-1.5 text-left font-normal">
                                {d.name}
                              </th>
                              <td className="text-fg-mid px-2 py-1.5 text-right tabular-nums">{d.published}</td>
                              <td className="text-fg px-2 py-1.5 text-right font-medium tabular-nums">{d.yours}</td>
                              <td className="px-2 py-1.5 text-right">
                                <ReviseButton stage={d.stage} inputKey={d.key} name={d.name} onRevise={onRevise} />
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            </>
          )}
        </Section>

        {!blocked && (
          <Section id="review-risks" title="Execution feasibility and material risks">
            {warnings.length === 0 ? (
              <p className="text-fg text-[14px] leading-relaxed" data-risks="none">
                No material risks were flagged for this scenario.
                {assessment?.status === "funded" ? " The capital assessment finds it funded through sustainability." : ""}
              </p>
            ) : (
              <ul className="grid gap-2" data-risks={warnings.length}>
                {warnings.map((w) => {
                  const st = SEVERITY_STYLE[w.severity];
                  const stage = BUILDER_STAGES.find((s) => s.number === w.stage);
                  return (
                    <li key={w.id} data-warning={w.id} data-severity={w.severity} className={`rounded-xl border px-3 py-2.5 ${st.box}`}>
                      <p className={`text-[14px] font-semibold ${st.text}`}>
                        <span className="sr-only">{st.label}: </span>
                        {w.title}
                      </p>
                      <p className="text-fg mt-0.5 text-[13px] leading-relaxed">{w.message}</p>
                      <p className="mt-1 text-[13px]">
                        <button type="button" className={reviseLinkClass} onClick={() => onRevise(w.stage, w.keys[0])} aria-label={`Revise ${w.title} in ${stage?.title ?? `stage ${w.stage}`}`}>
                          Revise in {stage?.title ?? `stage ${w.stage}`}
                        </button>
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>
        )}

        <div className={`${frame} p-4 md:p-5`}>
          <Readiness
            rows={readiness}
            onRevise={onRevise}
            headingLevel={3}
            intro="A report is ready when every input it needs is present and valid, whether you entered it or it comes from the presets."
          />
        </div>
      </div>

      {/* Right: live headline exhibits and actions */}
      <div className="grid min-w-0 gap-4 lg:sticky lg:top-4">
        {run.result && <Outcomes result={run.result} />}

        <section aria-labelledby="review-actions" className={`${frame} p-4 md:p-5`} data-review-actions="">
          <h3 id="review-actions" className={h3}>
            Use this scenario
          </h3>
          <p className="text-fg-mid mt-1 text-[13px] leading-relaxed">Both use the same scenario snapshot.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onViewAnalysis}
              disabled={blocked}
              aria-describedby={blocked ? reasonId : undefined}
              data-action="view-analysis"
              className="min-h-10 rounded-full bg-[#0a0a0a] px-5 text-[14px] font-medium text-white hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
            >
              View Financial Analysis
            </button>
            {onGenerate && (
              <button
                type="button"
                onClick={onGenerate}
                disabled={blocked || generating}
                aria-describedby={blocked ? reasonId : undefined}
                aria-busy={generating || undefined}
                data-action="generate"
                className="border-line text-fg min-h-10 rounded-full border bg-white px-5 text-[14px] font-medium hover:bg-[#f6f6f4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {generating ? "Preparing…" : "Generate Financial Presentation"}
              </button>
            )}
          </div>
          {blocked && (
            <p id={reasonId} className="mt-2 text-[13px] text-[#8b2525]">
              Not available while the assumptions cannot be calculated: {run.error}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
