"use client";
/**
 * Stage 6 of the Scenario Builder, "Your Investment Case" (design addendum
 * v02; it replaces the seven-stage Builder's review of BP-03 task 112). The
 * payoff: the Executive Financial Summary's headline metrics, the key
 * assumptions as the levers set them, the capital result, the execution
 * conditions, and three actions (Explore Full Financial Analysis, Generate
 * Financial Presentation, Save Scenario). Ralph's Builder brief (2026-12-16):
 * six headline metrics, then the Steps 2 to 5 charts themselves (the same
 * components, the same run), each with why it matters, then the comparison
 * with the published case before the actions.
 *
 * Every figure is a canonical exhibit selection (`summary.kpis`) or the
 * deterministic capital assessment, from the draft's run and, for the
 * comparison, the published case's run; nothing is calculated here. Invalid
 * inputs show the engine's reason and block the actions; an unfavorable or
 * operationally infeasible scenario never does, but it is never presented as
 * an achievable plan while conditions are unresolved.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { InvestorV5Inputs, InvestorV5Key } from "@/lib/scenario/commercial/types";
import type { Audience } from "@/lib/reports/types";
import { runReport, type ReportRun } from "@/components/scenario/investor/report-run";
import { CATALOG, catalogEntry, type CatalogEntry } from "@/lib/scenario/catalog";
import { reportReadiness, type BuilderAudience, type InvestmentTermsState } from "@/lib/scenario/builder";
import { executionConditions, JOURNEY, LEVERS } from "@/lib/scenario/builder-journey";
import { capitalAssessment, summaryKpis } from "@/lib/reports/exhibits/summary-dashboard";
import type { FundingStatus } from "@/lib/reports/funding-assessment";
import { readExhibit } from "@/components/reports/ExhibitView";
import { formatValue } from "@/components/scenario/investor/wizard-model";
import { allInvestorFieldsV5 } from "@/components/scenario/investor/views-v5";
import type { FieldSpec } from "../parts";
import { Conditions } from "./Conditions";
import { leverText } from "./LeverControl";
import { Readiness, reviseLinkClass } from "./Readiness";
import { CashChart, MemberCharts, ScaleCharts, ServiceCharts } from "./StageExhibit";

/**
 * The report's tools in the title row of Your Investment Case (Ralph,
 * 2026-12-16): Print, Share, Save and Full Analysis, each only where the host
 * offers it. Save goes to the scenario name field at the foot of the report.
 */
export function ReportTools({
  onPrint,
  onShare,
  canSave,
  onAnalysis,
  disabled,
}: {
  onPrint?: () => void;
  onShare?: () => void;
  canSave: boolean;
  onAnalysis: () => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  const save = () => {
    const field = document.querySelector<HTMLInputElement>("[data-save-name]");
    field?.scrollIntoView({ block: "center", behavior: "smooth" });
    field?.focus({ preventScroll: true });
  };
  const items = [
    onPrint ? { id: "print", label: "Print", run: onPrint } : null,
    onShare ? { id: "share", label: "Share", run: onShare } : null,
    canSave ? { id: "save", label: "Save", run: save } : null,
    { id: "analysis", label: "Full Analysis", run: onAnalysis },
  ].filter((x): x is { id: string; label: string; run: () => void } => x !== null);
  return (
    <div ref={box} className="relative shrink-0" data-report-tools="">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-menu`}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#3d63c4] px-5 text-[15px] font-medium text-white hover:bg-[#2f4fa8] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        Report tools
        <svg viewBox="0 0 20 20" className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="m5 8 5 5 5-5" />
        </svg>
      </button>
      {open && (
        <ul id={`${id}-menu`} className="border-line absolute right-0 z-20 mt-2 min-w-48 rounded-2xl border bg-white p-1.5 shadow-lg">
          {items.map((it) => (
            <li key={it.id}>
              <button
                type="button"
                data-tool={it.id}
                disabled={disabled && it.id !== "save"}
                onClick={() => {
                  setOpen(false);
                  it.run();
                }}
                className="text-fg w-full rounded-xl px-3 py-2.5 text-left text-[15px] hover:bg-[#eef2fb] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none disabled:text-[#9aa3b5] disabled:hover:bg-transparent"
              >
                {it.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export type ReviewStageProps = {
  /** The Builder's draft scenario and its engine run (the one state). */
  inputs: InvestorV5Inputs;
  /** The starting case (the selections' values): the levers read against it. */
  start: InvestorV5Inputs;
  run: ReportRun;
  /** The published (approved set) inputs, for the comparison. */
  published: InvestorV5Inputs;
  /** The starting case's name. */
  scenarioLabel: string;
  audience: Audience;
  /** Opens a stage. */
  onRevise: (stage: number, key?: string) => void;
  /** Applies the draft and opens the Executive Financial Summary. */
  onViewAnalysis: () => void;
  /** Applies the draft and stores a Standard Print Analysis from the same snapshot; absent when printing is not offered. */
  onGenerate?: () => void;
  /** Saves the draft under a name; resolves to an error message, or null when saved. Absent when saving is not offered. */
  onSave?: (name: string) => Promise<string | null>;
  generating?: boolean;
  /** Staff only: whether investment terms are held, for R6's readiness. Default "absent" (Terms required). */
  investmentTerms?: InvestmentTermsState;
};

const frame = "border-line rounded-2xl border bg-white";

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

const STATUS_STYLE: Record<FundingStatus, string> = {
  funded: "border-[#1f7a4d]/35 bg-[#eef7f1]",
  "additional-funding": "border-[#b45309]/40 bg-[#fdf6e7]",
  "not-sustainable": "border-[#8b2525]/35 bg-[#fdf3f3]",
};

/** Shorter tile labels for the Executive Financial Summary's headline metrics, by metric id. */
const KPI_LABELS: Record<string, string> = {
  firms5: "Operating Firm-MSOs, Year 5",
  revenue5: "Year 5 revenue",
  ebitda5: "Year 5 EBITDA",
  ebitdaMargin5: "Year 5 EBITDA margin",
  capitalNeeded: "Capital needed, before reserve",
  cashPositive: "Operating cash flow positive from",
};
const HIDDEN_KPIS = new Set(["fundingSelected"]);

/** The case in charts: the Steps 2 to 5 components, each with why it matters (Ralph's Builder brief, 2026-12-16). */
const CASE_CHARTS: { id: string; stage: number; title: string; why: string }[] = [
  {
    id: "member",
    stage: 2,
    title: "Member Value",
    why: "A firm becomes a member because the relationship beats both of its alternatives. Keeping today's operations means carrying a cost base that grows with every new matter, and building enterprise technology, AI and operating capability alone costs more than today and takes years to deliver. As a member, the firm pays less for its existing operations, pays a clear fee for new capabilities, and gains an operating model whose cost grows far more slowly than its workload. That advantage is why members sign, renew and expand, and every other step of the case depends on it.",
  },
  {
    id: "service",
    stage: 3,
    title: "Firm-MSO Economics",
    why: "Each Firm-MSO starts at a loss: it takes over the firm's operations at today's cost while charging a lower fee. Technology, AI and engineered workflows then lower the cost of delivering that work, so the margin builds over the transformation and every year after. The upfront investment in each member is repaid within the contract, after which the relationship contributes recurring margin. Because the same method repeats for every member, member savings and Spaarke's profit come from the same source: delivery cost that actually falls.",
  },
  {
    id: "scale",
    stage: 4,
    title: "Enterprise Scale",
    why: "Delivery cost sits inside each Firm-MSO and grows with its own workload, while Spaarke's platform, engineering and operating expertise are built once and shared across the network. As members join, revenue grows with every relationship and central cost grows far more slowly, so operating leverage rises year by year. Growth comes from recurring contracts that expand in scope, not only from signing new members. That is how positive member economics become enterprise EBITDA.",
  },
  {
    id: "cash",
    stage: 5,
    title: "Financial Sustainability",
    why: "Capital pays for the foundation: the platform, the operating team and the investment in each new member before its contract pays back. The cash path shows the lowest point the plan reaches and the month operating cash flow turns positive and stays positive. A plan is funded when cash stays above the minimum reserve throughout, without depending on successive funding rounds. The right raise is the amount that delivers the plan with that margin of safety, not the largest amount available.",
  },
];

type Assumption = { id: string; name: string; text: string; stage: number };

/** The key assumptions: each applicable lever's value, the portfolio mix as the engine applied it. */
function keyAssumptions(inputs: InvestorV5Inputs, start: InvestorV5Inputs, run: ReportRun): Assumption[] {
  const v = inputs as unknown as Record<InvestorV5Key, number>;
  const s = start as unknown as Record<InvestorV5Key, number>;
  const out: Assumption[] = [];
  for (const l of LEVERS) {
    if (l.id === "mix") {
      const w = run.result?.sizes?.weights;
      if (w) out.push({ id: "mix", name: "Portfolio", text: `Small ${Number(w.small.toFixed(1))}%, Medium ${Number(w.medium.toFixed(1))}%, Large ${Number(w.large.toFixed(1))}%`, stage: 1 });
      continue;
    }
    if (!l.applies(v)) continue;
    // A detailed 05.19 setting is listed only when it is in use.
    if (l.group && l.read(v, s) === 0) continue;
    out.push({ id: l.id, name: l.label, text: leverText(l, l.read(v, s)), stage: l.stage });
  }
  return out;
}

type Diff = { key: InvestorV5Key; name: string; published: string; yours: string };

function differences(inputs: InvestorV5Inputs, published: InvestorV5Inputs): Diff[] {
  return CATALOG.filter((e) => !same(valueOf(inputs, e.id), valueOf(published, e.id))).map((e) => ({
    key: e.id,
    name: e.name,
    published: formatInput(e.id, valueOf(published, e.id)),
    yours: formatInput(e.id, valueOf(inputs, e.id)),
  }));
}

const button =
  "min-h-11 rounded-full px-5 text-[14px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40";

function SaveScenario({ onSave, disabled }: { onSave: (name: string) => Promise<string | null>; disabled: boolean }) {
  const id = useId();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const save = async () => {
    const n = name.trim();
    if (!n) {
      setNote({ ok: false, text: "Give the scenario a name first." });
      return;
    }
    setBusy(true);
    setNote(null);
    const error = await onSave(n);
    setBusy(false);
    setNote(error ? { ok: false, text: error } : { ok: true, text: `Saved “${n}”. It is under Your scenarios in the lab's case menu.` });
  };
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="min-w-0 flex-1">
        <label htmlFor={`${id}-name`} className="text-fg block text-[13px] font-medium">
          Scenario name
        </label>
        <input
          id={`${id}-name`}
          value={name}
          maxLength={60}
          data-save-name=""
          onChange={(e) => setName(e.target.value)}
          aria-describedby={note ? `${id}-note` : undefined}
          className="border-line-strong mt-1 min-h-11 w-full rounded-xl border bg-white px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
        />
      </div>
      <button type="submit" disabled={disabled || busy} aria-busy={busy || undefined} data-action="save" className={`${button} border-line text-fg border bg-white hover:bg-[#f6f6f4]`}>
        {busy ? "Saving…" : "Save Scenario"}
      </button>
      {note && (
        <p id={`${id}-note`} role="status" className={`w-full text-[13px] ${note.ok ? "text-[#14573a]" : "text-[#8b2525]"}`}>
          {note.text}
        </p>
      )}
    </form>
  );
}

export function ReviewStage(props: ReviewStageProps) {
  const { inputs, start, run, published, onRevise, onViewAnalysis, onGenerate, onSave, generating = false } = props;
  const uid = useId();
  const audience: BuilderAudience = props.audience === "staff" ? "staff" : "investor";
  const blocked = run.error !== null;
  const result = run.result;
  const publishedRun = useMemo(() => runReport(published), [published]);
  const kpis = result ? readExhibit(summaryKpis, result) : null;
  // Six headline metrics (the brief); the selected funding is in the financial result and the comparison.
  const headline = kpis ? kpis.metrics.filter((m) => !HIDDEN_KPIS.has(m.id)) : [];
  const publishedKpis = publishedRun.result ? readExhibit(summaryKpis, publishedRun.result) : null;
  const assessment = result ? capitalAssessment(result) : null;
  // The capital result has its own line, so the funding warning is not repeated among the conditions.
  const conditions = result ? executionConditions(inputs, result).filter((w) => w.id !== "funding") : [];
  const assumptions = keyAssumptions(inputs, start, run);
  const diffs = differences(inputs, published);
  const readiness = reportReadiness(inputs, audience, { investmentTerms: props.investmentTerms });
  const reasonId = `${uid}-reason`;

  return (
    <div data-builder-review="" className="grid grid-cols-1 gap-5">
      {blocked && (
        <div role="alert" className="rounded-2xl border border-[#8b2525]/40 bg-[#fdf3f3] p-4" data-review-error="">
          <p className="text-[15px] font-semibold text-[#8b2525]">These assumptions cannot be calculated</p>
          <p className="text-fg mt-1 text-[14px] leading-relaxed">{run.error}</p>
        </div>
      )}

      {kpis && (
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-3" data-exhibit={summaryKpis.exhibitId}>
          {headline.map((m) => (
            <div key={m.id} data-metric={m.id} className="rounded-2xl bg-[#eef2fb] px-4 py-3">
              <dt className="text-fg-mid text-[13px] leading-snug">{KPI_LABELS[m.id] ?? m.label}</dt>
              <dd className="font-display m-0 mt-1 text-[clamp(22px,2.6vw,30px)] font-semibold tabular-nums tracking-[-0.02em]">{m.text}</dd>
            </div>
          ))}
        </dl>
      )}

      {/* Collapsed by default, and read-only: the steps are revised through the walkthrough menu (Ralph, 2026-12-16). */}
      <details className={`${frame} px-4 py-3`} data-assumptions-section="">
        <summary className="text-fg min-h-8 cursor-pointer py-1 text-[17px] font-semibold focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
          Your key assumptions
        </summary>
        <ul className="mt-2 flex flex-wrap gap-2" data-assumptions={assumptions.length}>
          {assumptions.map((a) => (
            <li key={a.id} data-assumption={a.id} className="border-line rounded-full border bg-white px-3.5 py-1.5 text-[14px]">
              <span className="text-fg-mid">{a.name}:</span> <span className="text-fg font-medium">{a.text}</span>
            </li>
          ))}
        </ul>
      </details>

      {assessment && (
        <p className={`rounded-2xl border px-4 py-3 text-[14px] leading-relaxed ${STATUS_STYLE[assessment.status]}`} data-assessment={assessment.status}>
          <span className="font-semibold">Financial result: {assessment.headline}.</span> {assessment.detail}
        </p>
      )}

      {result && (
        <section aria-labelledby={`${uid}-charts`} className="grid grid-cols-1 gap-5" data-case-charts="">
          <h3 id={`${uid}-charts`} className="text-fg text-[17px] font-semibold">
            The case, step by step
          </h3>
          {CASE_CHARTS.filter((c) => c.id === "scale" || c.id === "cash" || result.levers).map((c) => (
            <div key={c.id} className={`${frame} grid grid-cols-1 gap-3 p-4 md:p-5`} data-case-chart={c.id}>
              <h4 className="text-fg text-[16px] font-semibold">{c.title}</h4>
              {c.id === "member" ? <MemberCharts result={result} /> : c.id === "service" ? <ServiceCharts result={result} /> : c.id === "scale" ? <ScaleCharts result={result} /> : <CashChart result={result} />}
              <details className="rounded-xl bg-[#f6f6f4] px-4 py-2" data-why="">
                <summary className="text-fg min-h-9 cursor-pointer py-1.5 text-[15px] font-semibold hover:text-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">Why this matters</summary>
                <p className="text-fg mt-1 pb-2 text-[16px] leading-relaxed">{c.why}</p>
              </details>
            </div>
          ))}
        </section>
      )}

      {result &&
        (conditions.length > 0 ? (
          <Conditions warnings={conditions} id={`${uid}-conditions`} />
        ) : (
          <p className="text-fg text-[14px]" data-conditions="none">
            No execution conditions were flagged for the method this scenario uses.
          </p>
        ))}

      <details className={`${frame} px-4 py-3`} data-compare="">
        <summary className="text-fg min-h-8 cursor-pointer py-1 text-[15px] font-medium focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
          Compare with the published case
        </summary>
        <div className="mt-3 grid grid-cols-1 gap-4">
          {kpis && publishedKpis && (
            <div role="region" aria-label="Outcomes against the published case, scrolls sideways" tabIndex={0} className="overflow-x-auto focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
              <table className="w-full border-collapse text-[13px] tabular-nums" data-outcome-compare="">
                <caption className="text-fg pb-1 text-left text-[13px] font-semibold">Outcomes</caption>
                <thead>
                  <tr className="bg-[#f6f6f4]">
                    <th scope="col" className="text-fg-mid px-2 py-1.5 text-left font-medium">
                      Measure
                    </th>
                    <th scope="col" className="text-fg-mid px-2 py-1.5 text-right font-medium">
                      Published
                    </th>
                    <th scope="col" className="text-fg-mid px-2 py-1.5 text-right font-medium">
                      Yours
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {kpis.metrics.map((m, i) => (
                    <tr key={m.id} className="border-line border-b last:border-b-0">
                      <th scope="row" className="text-fg px-2 py-1.5 text-left font-normal">
                        {KPI_LABELS[m.id] ?? m.label}
                      </th>
                      <td className="text-fg-mid px-2 py-1.5 text-right">{publishedKpis.metrics[i]?.text}</td>
                      <td className="text-fg px-2 py-1.5 text-right font-medium">{m.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {diffs.length === 0 ? (
            <p className="text-fg text-[14px]" data-differences="none">
              Every assumption matches the published case.
            </p>
          ) : (
            <div role="region" aria-label="Assumptions that differ from the published case, scrolls sideways" tabIndex={0} className="overflow-x-auto focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
              <table className="w-full border-collapse text-[13px]" data-differences={diffs.length}>
                <caption className="text-fg pb-1 text-left text-[13px] font-semibold">
                  {diffs.length} assumption{diffs.length === 1 ? " differs" : "s differ"} from the published case
                </caption>
                <thead>
                  <tr className="bg-[#f6f6f4]">
                    <th scope="col" className="text-fg-mid px-2 py-1.5 text-left font-medium">
                      Assumption
                    </th>
                    <th scope="col" className="text-fg-mid px-2 py-1.5 text-right font-medium">
                      Published
                    </th>
                    <th scope="col" className="text-fg-mid px-2 py-1.5 text-right font-medium">
                      Yours
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {diffs.map((d) => (
                    <tr key={d.key} data-difference={d.key} className="border-line border-b last:border-b-0">
                      <th scope="row" className="text-fg px-2 py-1.5 text-left font-normal">
                        {d.name}
                      </th>
                      <td className="text-fg-mid px-2 py-1.5 text-right tabular-nums">{d.published}</td>
                      <td className="text-fg px-2 py-1.5 text-right font-medium tabular-nums">{d.yours}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </details>

      <section aria-labelledby={`${uid}-actions`} className={`${frame} p-4 md:p-5`} data-review-actions="">
        <h3 id={`${uid}-actions`} className="text-fg text-[16px] font-semibold">
          Use this scenario
        </h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onViewAnalysis}
            disabled={blocked}
            aria-describedby={blocked ? reasonId : undefined}
            data-action="view-analysis"
            className={`${button} bg-[#3d63c4] text-white hover:bg-[#2f4fa8]`}
          >
            Explore Full Financial Analysis
          </button>
          {onGenerate && (
            <button
              type="button"
              onClick={onGenerate}
              disabled={blocked || generating}
              aria-describedby={blocked ? reasonId : undefined}
              aria-busy={generating || undefined}
              data-action="generate"
              className={`${button} border-line text-fg border bg-white hover:bg-[#f6f6f4]`}
            >
              {generating ? "Preparing…" : "Generate Financial Presentation"}
            </button>
          )}
        </div>
        {onSave && (
          <div className="border-line mt-4 border-t pt-4">
            <SaveScenario onSave={onSave} disabled={blocked} />
          </div>
        )}
        {blocked && (
          <p id={reasonId} className="mt-2 text-[13px] text-[#8b2525]">
            Not available while the assumptions cannot be calculated.
          </p>
        )}
      </section>

      <details className={`${frame} px-4 py-3`}>
        <summary className="text-fg min-h-8 cursor-pointer py-1 text-[15px] font-medium focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
          Report readiness
        </summary>
        <div className="mt-3">
          <Readiness
            rows={readiness}
            onRevise={(stage) => onRevise(Math.min(stage, JOURNEY.length - 1))}
            headingLevel={3}
            intro="A report is ready when every input it needs is present and valid. Inputs outside the Builder's levers are revised in each report's Assumptions view."
          />
        </div>
      </details>

      <p className="text-fg-mid text-[13px] leading-relaxed">
        Every other assumption keeps the starting case&apos;s value. The detailed assumptions, data and methodology are in the Financial Analysis.{" "}
        <button type="button" className={`${reviseLinkClass} text-[13px]`} onClick={() => onRevise(1)}>
          Start again at The Market
        </button>
      </p>
    </div>
  );
}
