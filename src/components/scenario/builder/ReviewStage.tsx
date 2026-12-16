"use client";
/**
 * Stage 6 of the Scenario Builder, "Your Investment Case" (design addendum
 * v02; it replaces the seven-stage Builder's review of BP-03 task 112). Round
 * 2 revision brief (2026-12-16): a personalized investment presentation, not
 * a recap of controls. Six headline metrics grouped by scale, profitability
 * and capital, the capital result, then the Steps 2 to 5 charts themselves
 * (the same components, the same run), each with a visible takeaway and why
 * it matters; the key assumptions stay collapsed. The actions are in Report
 * tools in the title row (Print, Share, Save, Full Analysis); the foot of the
 * review (comparison, action buttons, report readiness) was removed at
 * Ralph's review.
 *
 * Every figure is a canonical exhibit selection (`summary.kpis`) or the
 * deterministic capital assessment, from the draft's run and, for the
 * comparison, the published case's run; nothing is calculated here. Invalid
 * inputs show the engine's reason and block the actions; an unfavorable or
 * operationally infeasible scenario never does, but it is never presented as
 * an achievable plan while conditions are unresolved.
 */
import { useEffect, useId, useRef, useState } from "react";
import type { InvestorV5Inputs, InvestorV5Key } from "@/lib/scenario/commercial/types";
import type { Audience } from "@/lib/reports/types";
import type { ReportRun } from "@/components/scenario/investor/report-run";
import { catalogEntry, type CatalogEntry } from "@/lib/scenario/catalog";
import type { InvestmentTermsState } from "@/lib/scenario/builder";
import { executionConditions, LEVERS } from "@/lib/scenario/builder-journey";
import { capitalAssessment, summaryKpis } from "@/lib/reports/exhibits/summary-dashboard";
import type { FundingStatus } from "@/lib/reports/funding-assessment";
import { readExhibit } from "@/components/reports/ExhibitView";
import { formatValue } from "@/components/scenario/investor/wizard-model";
import { allInvestorFieldsV5 } from "@/components/scenario/investor/views-v5";
import type { FieldSpec } from "../parts";
import { Conditions } from "./Conditions";
import { leverText } from "./LeverControl";
import { CapitalCharts, capitalStatement, MemberCharts, memberTakeaway, roughMoney, ScaleCharts, scaleStatement, ServiceCharts, serviceStatement } from "./StageExhibit";

/**
 * The report's tools in the title row of Your Investment Case (Ralph,
 * 2026-12-16): Print, Share, Save and Full Analysis, each only where the host
 * offers it. Save goes to the scenario name field at the foot of the report.
 */
export function ReportTools({
  onPrint,
  onShare,
  canSave,
  onSaveRequest,
  onAnalysis,
  disabled,
}: {
  onPrint?: () => void;
  onShare?: () => void;
  canSave: boolean;
  /** Shows the save form (Your Investment Case holds it). */
  onSaveRequest?: () => void;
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
    onSaveRequest?.();
    // The form shows on the next render; then its name field takes focus.
    requestAnimationFrame(() => {
      const field = document.querySelector<HTMLInputElement>("[data-save-name]");
      field?.scrollIntoView({ block: "center", behavior: "smooth" });
      field?.focus({ preventScroll: true });
    });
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
  /** Whether the save form is showing (Report tools, Save). */
  saveOpen?: boolean;
  onSaveClose?: () => void;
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


const STATUS_STYLE: Record<FundingStatus, string> = {
  funded: "border-[#1f7a4d]/35 bg-[#eef7f1]",
  "additional-funding": "border-[#b45309]/40 bg-[#fdf6e7]",
  "not-sustainable": "border-[#8b2525]/35 bg-[#fdf3f3]",
};

type Tile = { id: string; label: string; text: string; note?: string };

/**
 * The headline metrics in three groups (Round 2 revision brief): scale,
 * profitability and capital. Each figure is the Executive Financial Summary's
 * own selection, or the run's Year 5 recurring revenue; nothing is calculated
 * here but the signed total, a sum of the run's yearly signings.
 */
function headlineGroups(metrics: { id: string; text: string }[], result: NonNullable<ReportRun["result"]>): { title: string; tiles: Tile[] }[] {
  const m = (id: string) => metrics.find((x) => x.id === id);
  const signed = result.metrics?.years?.reduce((t, y) => t + (y.signed ?? 0), 0) ?? null;
  const y5 = result.metrics?.years?.[4];
  const tile = (id: string, label: string, note?: string): Tile[] => {
    const x = m(id);
    return x ? [{ id, label, text: x.text, note }] : [];
  };
  const margin = m("ebitdaMargin5");
  const cash = m("cashPositive");
  const sustained = result.network.funding.firstSustainedPositiveMonth;
  return [
    { title: "Scale", tiles: [...tile("firms5", "Year 5 operating members", signed !== null ? `${signed} signed` : undefined), ...tile("revenue5", "Year 5 revenue", "Recognized")] },
    {
      title: "Profitability",
      tiles: [
        ...tile("ebitda5", "Year 5 EBITDA", margin ? `${margin.text} margin` : undefined),
        ...(y5 ? [{ id: "crrArr5", label: "Year 5 CRR / ARR", text: `${roughMoney(y5.crr)} / ${roughMoney(y5.arr)}`, note: "Contracted / in force" }] : []),
      ],
    },
    {
      title: "Capital",
      tiles: [
        ...(Number.isFinite(result.network.funding.minimumCapitalization ?? NaN)
          ? [{ id: "minimumCapitalization", label: "Minimum capitalization", text: roughMoney(result.network.funding.minimumCapitalization!), note: "Operating capital plus reserves" }]
          : tile("capitalNeeded", "Required operating capital", "Before reserves")),
        ...(y5?.investmentProductivity?.arr !== null && y5?.investmentProductivity?.arr !== undefined
          ? [{ id: "investmentProductivity", label: "Capital productivity", text: `${y5.investmentProductivity.arr.toFixed(1)}x capital raised`, note: "Year 5 ARR, not an investment return" }]
          : []),
        ...(cash ? [{ id: "cashPositive", label: "Operating cash flow", text: cash.text, note: sustained !== null && sustained !== undefined ? "Positive from, sustained to month 60" : undefined }] : []),
      ],
    },
  ].filter((g) => g.tiles.length > 0);
}

/** The case in charts: the Steps 2 to 5 components, each with why it matters (Ralph's Builder brief, 2026-12-16). */
const CASE_CHARTS: { id: string; stage: number; title: string; why: string }[] = [
  {
    id: "member",
    stage: 2,
    title: "Member value",
    why: "A firm becomes a member because the relationship beats both of its alternatives. Keeping today's operations means carrying a cost base that grows with every new matter, and building enterprise technology, AI and operating capability alone costs more than today and takes years to deliver. As a member, the firm pays less for its existing operations, pays a clear fee for new capabilities, and gains an operating model whose cost grows far more slowly than its workload. That advantage is why members sign, renew and expand, and every other step of the case depends on it.",
  },
  {
    id: "service",
    stage: 3,
    title: "Firm-MSO economics",
    why: "Each Firm-MSO starts at a loss: it takes over the firm's operations at today's cost while charging a lower fee. Technology, AI and engineered workflows then lower the cost of delivering that work, so the margin builds over the transformation and every year after. The upfront investment in each member is repaid within the contract, after which the relationship contributes recurring margin. Because the same method repeats for every member, member savings and Spaarke's profit come from the same source: delivery cost that actually falls.",
  },
  {
    id: "scale",
    stage: 4,
    title: "Enterprise scale",
    why: "Delivery cost sits inside each Firm-MSO and grows with its own workload, while Spaarke's platform, engineering and operating expertise are built once and shared across the network. As members join, revenue grows with every relationship and central cost grows far more slowly, so operating leverage rises year by year. Growth comes from recurring contracts that expand in scope, not only from signing new members. That is how positive member economics become enterprise EBITDA.",
  },
  {
    id: "cash",
    stage: 5,
    title: "Capital productivity",
    why: "Capital pays for the foundation: the platform, the operating team and the investment in each new member before its contract pays back. The cash path shows the lowest point the plan reaches and the month operating cash flow turns positive and stays positive. A plan is funded when cash stays above the minimum liquidity reserve throughout. Capital beyond that adds value only when it enables a credible faster plan; the right raise delivers the plan with a margin of safety, not the largest amount available.",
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
  const { inputs, start, run, onSave, saveOpen = false, onSaveClose } = props;
  const uid = useId();
  const blocked = run.error !== null;
  const result = run.result;
  const kpis = result ? readExhibit(summaryKpis, result) : null;
  // Six headline metrics in three groups (the Round 2 brief); the selected funding is in Capital productivity.
  const groups = kpis && result ? headlineGroups(kpis.metrics, result) : [];
  const assessment = result ? capitalAssessment(result) : null;
  // The capital result has its own line, so the funding warning is not repeated among the conditions.
  const conditions = result ? executionConditions(inputs, result).filter((w) => w.id !== "funding") : [];
  const assumptions = keyAssumptions(inputs, start, run);

  return (
    <div data-builder-review="" className="grid grid-cols-1 gap-5">
      {blocked && (
        <div role="alert" className="rounded-2xl border border-[#8b2525]/40 bg-[#fdf3f3] p-4" data-review-error="">
          <p className="text-[15px] font-semibold text-[#8b2525]">These assumptions cannot be calculated</p>
          <p className="text-fg mt-1 text-[14px] leading-relaxed">{run.error}</p>
        </div>
      )}

      {/* Save, from Report tools (Ralph, 2026-12-16: the actions at the foot of the review are gone). */}
      {saveOpen && onSave && (
        <section aria-label="Save this scenario" className={`${frame} p-4`} data-save-panel="">
          <SaveScenario onSave={onSave} disabled={blocked} />
          {onSaveClose && (
            <button type="button" onClick={onSaveClose} className="text-fg-mid mt-2 min-h-9 text-[13px] underline underline-offset-2 hover:text-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
              Close
            </button>
          )}
        </section>
      )}

      {kpis && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3" data-exhibit={summaryKpis.exhibitId}>
          {groups.map((g) => (
            <section key={g.title} aria-label={g.title} className="grid content-start gap-2" data-metric-group={g.title.toLowerCase()}>
              <h3 className="text-fg-mid text-[13px] font-semibold tracking-wide uppercase">{g.title}</h3>
              <dl className="m-0 grid grid-cols-2 gap-3 md:grid-cols-1">
                {g.tiles.map((t) => (
                  <div key={t.id} data-metric={t.id} className="rounded-2xl bg-[#eef2fb] px-4 py-3">
                    <dt className="text-fg-mid text-[14px] leading-snug">{t.label}</dt>
                    <dd className="font-display m-0 mt-1 text-[clamp(22px,2.4vw,28px)] font-semibold tabular-nums tracking-[-0.02em] text-[#1f3f99]">{t.text}</dd>
                    {t.note && <dd className="text-fg-mid m-0 mt-0.5 text-[13px]">{t.note}</dd>}
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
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
              <h4 className="text-fg text-[18px] font-semibold">{c.title}</h4>
              <p className="text-[15px] font-medium text-[#1f3f99]" data-takeaway={c.id}>
                {c.id === "member" ? memberTakeaway(result) : c.id === "service" ? serviceStatement(result) : c.id === "scale" ? scaleStatement(result) : capitalStatement(result)}
              </p>
              {c.id === "member" ? <MemberCharts result={result} /> : c.id === "service" ? <ServiceCharts result={result} /> : c.id === "scale" ? <ScaleCharts result={result} inputs={inputs} /> : <CapitalCharts result={result} />}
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
            The model flags no execution conditions for this scenario. That is not validated feasibility: the signing plan, onboarding capacity and the funnel are assumptions to test.
          </p>
        ))}

    </div>
  );
}
