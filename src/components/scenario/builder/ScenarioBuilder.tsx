"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { optionsOf, type AxisOption, type AxisSet, type Selection } from "@/lib/scenario/axis-options";
import { catalogEntry, FIRM_SIZES_INPUT } from "@/lib/scenario/catalog";
import { keysOfError, type BuilderAudience, type BuilderInputs } from "@/lib/scenario/builder";
import { executionConditions, JOURNEY, JOURNEY_REVIEW, LEVERS, leversOf, stageLeverKeys } from "@/lib/scenario/builder-journey";
import { INVESTOR_V5_KEYS, MIX_KEYS, type InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { humanize, pill, pillOff, ViewTitleMenu } from "../chrome";
import { runReport } from "../investor/report-run";
import type { AxisChoice } from "../investor/shell-state";
import { allInvestorFieldsV5 } from "../investor/views-v5";
import { draftDefaults, generate, mixError, mixSizesAvailable, selectionChanges, wizardAxes } from "../investor/wizard-model";
import { builderReducer, builderStorageKey, builderStore, clearSaved, openBuilder, readSaved, stageKeys, writeSaved, type BuilderAction } from "./builder-state";
import { Conditions } from "./Conditions";
import { LeverControl, leverText } from "./LeverControl";
import { ReportTools, ReviewStage } from "./ReviewStage";
import { listNamedScenarios, type NamedScenario } from "./save-scenario";
import { MarketProfiles, MemberPortfolio, StageExhibit, type FundingCase } from "./StageExhibit";
import { resolveInputs } from "@/lib/scenario/state";

/**
 * The Scenario Builder as an interactive pitch (design addendum v02,
 * 2026-12-14; it revises the seven-stage Builder of BP-03 task 111). Six
 * stages on one working surface: a business question and a short
 * explanation, two or three value levers, and one canonical exhibit at full
 * width, then Your Investment Case (ReviewStage). No side pane, no repeated
 * enterprise KPIs, no detailed parameter editing: those stay in the reports'
 * Assumptions views and the Business Planning Lab.
 *
 * It edits one draft (inputs plus the scenario bar's selections) that starts
 * as a copy of the lab's scenario, so an unchanged Builder is the starting
 * case exactly. Levers write engine inputs through the explicit mappings in
 * builder-journey.ts; every other input keeps the starting case's value.
 * Every figure comes from one engine run of the draft and the report
 * library's exhibits. Nothing is repaired: an invalid value blocks Continue,
 * an unfavorable one is only explained. The draft is saved in session
 * storage, per program, so a reload resumes it; Use and Leave clear it.
 */

/** The scenario bar as the Builder reads it: the set's options, the axes the viewer may choose and the lab's selections. */
export type BuilderAxes = { set: AxisSet; choices: AxisChoice[]; selection: Selection };

export type ScenarioBuilderProps = {
  /** The approved set: the published scenario, and the base the presets apply to. */
  baseline: InvestorV5Inputs;
  presets?: { id: string; label: string; inputs: Partial<InvestorV5Inputs> }[];
  /** The lab's working copy: where the Builder starts. */
  current: InvestorV5Inputs;
  /** The scenario bar's options and selections; without it the set's presets are read as business scenarios. */
  axes?: BuilderAxes;
  /** Offer the investment case among the starting choices (only once R6 is released, decision M10). */
  showInvestment?: boolean;
  audience?: BuilderAudience;
  /** The program the draft is saved for; without it nothing is saved. */
  program?: string;
  /** The starting case's name, e.g. "Plan Case (Used in Pitch Deck)". */
  scenarioLabel?: string;
  /** Kept for the host; the guided surface shows no technical metadata. */
  versionLine?: string;
  /** Applies the draft to the lab (inputs, then selections). */
  onUse: (next: InvestorV5Inputs, selection?: Selection) => void;
  /** Applies the draft and stores a Standard Print Analysis from it; absent where printing is not offered. */
  onPrint?: (next: InvestorV5Inputs, selection?: Selection) => void;
  /** Saves the draft as a named scenario; resolves to an error message, or null when saved. Absent where saving is not offered. */
  onSave?: (next: InvestorV5Inputs, name: string) => Promise<string | null>;
  /** Shares the draft with colleagues in the workspace; absent where sharing is not offered. */
  onShare?: (next: InvestorV5Inputs) => void;
  generating?: boolean;
  /** Kept for callers; the lab closes the Builder from its own toolbar (the case menu) or Back. */
  onClose?: () => void;
  /** Above the Builder Walkthrough menu, e.g. About Scenario Lab. */
  lead?: ReactNode;
  /** The stage to open on (static renders and tests). */
  initialStage?: number;
};

const NO_SELECTION: Selection = { profile: null, scenario: null, investment: null };
const MIX_LABELS: Record<string, string> = { mixSmall: "Small", mixMedium: "Medium", mixLarge: "Large" };
const AXIS_LABELS: Record<string, string> = { scenario: "Starting scenario", profile: "Firm profile", investment: "Investment case" };

/** The page's sticky bars (site header, engagement bar): what a scroll to an anchor must clear. */
function stickyBottom(): number {
  let bottom = 0;
  for (const el of document.querySelectorAll<HTMLElement>("header, .sticky, .fixed")) {
    const pos = getComputedStyle(el).position;
    const r = el.getBoundingClientRect();
    if ((pos === "sticky" || pos === "fixed") && r.top <= 1 && r.height > 0 && r.height < window.innerHeight / 2) bottom = Math.max(bottom, r.bottom);
  }
  return bottom;
}

/**
 * The Builder's anchor (Ralph's review, 2026-12-16): the lab's title row and
 * toolbar with the Walkthrough row below them, so the lab panel's top (its own
 * padding included); the Walkthrough row alone outside the lab.
 */
function anchorOf(walkRow: HTMLElement | null): HTMLElement | null {
  return walkRow?.closest<HTMLElement>('[data-tone="light"]') ?? walkRow;
}

/** Scroll so `el` sits just below the sticky bars. */
export function scrollBelowBars(el: HTMLElement | null) {
  if (!el || typeof window === "undefined") return;
  const top = el.getBoundingClientRect().top + window.scrollY - stickyBottom() - 12;
  window.scrollTo({ top: Math.max(0, top) });
}

const SAVED = "saved:";

/** Step 5's comparison of the investor's funding across the Downside, Plan and Upside cases: off (Ralph, 2026-12-16). */
export const SHOW_FUNDING_CASES = false;

/**
 * A starting case in a short sentence (Round 2 revision brief, 2026-12-16: a
 * short scenario description in place of the list of changed inputs): what
 * kind of case it is, by its name, and how many assumptions differ from the
 * published values.
 */
export function caseSummary(option: AxisOption | undefined, base?: object): string {
  if (!option) return "The published values, with no case applied.";
  // Only what the case actually changes: a key it repeats at the published value is no change.
  const own = base as Record<string, unknown> | undefined;
  const changed = Object.entries(option.inputs).filter(([k, v]) => !own || !sameValue(own[k], v));
  // A case may carry its own Small and Large firm terms (PR 349); they lead the list.
  const firms = changed.some(([k]) => k === FIRM_SIZES_INPUT.id);
  const names = [...(firms ? [FIRM_SIZES_INPUT.name] : []), ...changed.filter(([k]) => k !== FIRM_SIZES_INPUT.id).map(([k]) => catalogEntry(k)?.name ?? k)];
  if (!names.length) return "The published case, as modeled.";
  const kind = /downside/i.test(option.label)
    ? "The published plan under more conservative assumptions"
    : /upside/i.test(option.label)
      ? "The published plan under more favorable assumptions"
      : "A variation on the published plan";
  return `${kind} (${names.length} assumption${names.length === 1 ? "" : "s"} differ${names.length === 1 ? "s" : ""}).${firms ? " Its Small and Large firms differ too." : ""}`;
}

/** Equal values; the firm terms are an object, compared by content. */
const sameValue = (a: unknown, b: unknown) => Object.is(a, b) || (typeof a === "object" && typeof b === "object" && JSON.stringify(a) === JSON.stringify(b));

/** Whether any case carries Small and Large firm terms of its own. */
export function casesVaryFirms(set: AxisSet): boolean {
  const base = JSON.stringify((set.inputs as Record<string, unknown>)[FIRM_SIZES_INPUT.id]);
  return optionsOf(set, "scenario").some((o) => {
    const own = (o.inputs as Record<string, unknown>)[FIRM_SIZES_INPUT.id];
    return own !== undefined && JSON.stringify(own) !== base;
  });
}
const FIELD_LABELS = allInvestorFieldsV5.map((f) => ({ key: f.key as string, label: f.label }));
const primary = `${pill} min-h-11 border-[#3d63c4] bg-[#3d63c4] px-6 text-white hover:bg-[#2f4fa8] disabled:cursor-not-allowed disabled:opacity-50`;
const secondary = `${pill} ${pillOff} min-h-11`;
const quiet =
  "min-h-11 rounded-full px-3 text-[14px] font-medium text-[#2f4fa8] underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none";

export function ScenarioBuilder({
  baseline,
  presets,
  current,
  axes,
  showInvestment = false,
  audience = "investor",
  program,
  scenarioLabel = "Your scenario",
  onUse,
  onPrint,
  onSave,
  onShare,
  generating = false,
  lead,
  initialStage = 1,
}: ScenarioBuilderProps) {
  const uid = useId();
  // A saved scenario chosen as the start becomes the base a reset returns to.
  const [savedBase, setSavedBase] = useState<{ id: string; inputs: InvestorV5Inputs } | null>(null);
  const ownSet = useMemo<AxisSet>(() => axes?.set ?? ({ inputs: baseline, presets } as unknown as AxisSet), [axes, baseline, presets]);
  const set = useMemo<AxisSet>(() => (savedBase ? ({ ...ownSet, inputs: savedBase.inputs } as unknown as AxisSet) : ownSet), [ownSet, savedBase]);
  // The investor's saved scenarios ("Your scenarios"), offered as starting points where saving is offered.
  const [named, setNamed] = useState<NamedScenario[]>([]);
  // The investor page logs the Builder as a view (VisitTracker); elsewhere nothing listens.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("spaarke:investor-view", { detail: "builder" }));
  }, []);
  useEffect(() => {
    if (!onSave) return;
    let live = true;
    void listNamedScenarios("investor-v5").then((list) => live && setNamed(list));
    return () => {
      live = false;
    };
    // Read once, when the Builder opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const walk = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState(() => openBuilder(current, axes?.selection ?? NO_SELECTION, initialStage));
  const dispatch = (action: BuilderAction) => setState((s) => builderReducer(set, s, action));
  const [confirm, setConfirm] = useState<null | "reset">(null);
  // Report tools, Save: the save form shows at the top of Your Investment Case.
  const [saveOpen, setSaveOpen] = useState(false);
  // The detailed settings groups the investor opened (a group with an error is open too, and stays open once fixed).
  const [openGroups, setOpenGroups] = useState<string[]>([]);
  const heading = useRef<HTMLHeadingElement | null>(null);
  const [focus, setFocus] = useState(0);
  const storageKey = program ? builderStorageKey(program) : null;

  const draft = state.draft.inputs;
  const stage = JOURNEY[state.stage - 1];
  const isReview = state.stage === JOURNEY_REVIEW;
  const run = useMemo(() => runReport(draft as unknown as InvestorV5Inputs), [draft]);
  const start = draftDefaults(set, state.draft);
  const errorKeys = run.error ? keysOfError(run.error) : [];
  const errorText = run.error ? humanize(run.error, FIELD_LABELS) : null;
  const sizes = mixSizesAvailable(draft);
  const mixLever = LEVERS.find((l) => l.id === "mix")!;
  const offerMix = (sizes.small || sizes.large) && mixLever.applies(draft);
  const mixProblem = offerMix ? mixError(draft, sizes) : null;
  const blocked = run.error !== null || mixProblem !== null;
  const levers = isReview ? [] : leversOf(state.stage, draft).filter((l) => l.id !== "mix");
  const mainLevers = levers.filter((l) => !l.group);
  const leverGroups = [...new Set(levers.flatMap((l) => (l.group ? [l.group] : [])))].map((g) => [g, levers.filter((l) => l.group === g)] as const);
  // Step 5 can test the investor's capital across the set's cases (Downside, Plan, Upside): each case's own values with this capital.
  // Hidden for now (Ralph, 2026-12-16), so the cases are not run; set SHOW_FUNDING_CASES to bring the comparison back.
  const caseOptions = axes?.choices.find((c) => c.axis === "scenario")?.options;
  const fundingCases = useMemo<FundingCase[] | undefined>(() => {
    if (!SHOW_FUNDING_CASES || state.stage !== 5 || !run.result || !caseOptions || caseOptions.length === 0) return undefined;
    const capital = Object.fromEntries(stageLeverKeys(5).map((k) => [k, draft[k]]).filter(([, v]) => v !== undefined));
    const rank = (label: string) => (/downside/i.test(label) ? 0 : /plan/i.test(label) ? 1 : /upside/i.test(label) ? 2 : 3);
    const same = (a: Record<string, unknown>) => INVESTOR_V5_KEYS.every((k) => Object.is(a[k], draft[k])) && JSON.stringify(a.firmSizes ?? null) === JSON.stringify(draft.firmSizes ?? null);
    const out: FundingCase[] = [];
    let matched = false;
    for (const o of [...caseOptions].sort((a, b) => rank(a.label) - rank(b.label))) {
      const inputs = { ...resolveInputs(set as never, { ...state.draft.selection, scenario: o.id, overrides: {} }), ...capital } as InvestorV5Inputs;
      const label = o.label.replace(/\s*\(.*\)\s*$/, "");
      // A case the draft equals is the investor's scenario: one row, marked as theirs, not two lines on top of each other.
      if (!matched && same(inputs as unknown as Record<string, unknown>)) {
        matched = true;
        out.push({ id: o.id, label: `${label} (your scenario)`, result: run.result, own: true });
        continue;
      }
      const r = runReport(inputs);
      if (r.result) out.push({ id: o.id, label, result: r.result });
    }
    if (!matched) out.unshift({ id: "own", label: "Your scenario", result: run.result, own: true });
    return out;
  }, [state.stage, run.result, caseOptions, draft, set, state.draft.selection]);
  // The capital assessment is the Financial Sustainability exhibit itself, so its warning is not repeated below it.
  const conditions = run.result ? executionConditions(draft as BuilderInputs, run.result).filter((w) => w.stage === state.stage && w.id !== "funding") : [];
  const edited =
    INVESTOR_V5_KEYS.some((k) => !Object.is(state.start.inputs[k], draft[k])) || selectionChanges(set, state.start.selection, state.draft.selection).length > 0;
  const h = (part: string) => `${uid}-${part}`;

  // Resume a saved draft for this program, then save every change (session storage: a reload resumes it).
  const loaded = useRef(false);
  useEffect(() => {
    if (storageKey) {
      const saved = readSaved(builderStore(), storageKey);
      if (saved) setState((s) => builderReducer(set, s, { type: "resume", saved }));
    }
    loaded.current = true;
    // The Builder opens at its Walkthrough row, not the lab's title row.
    requestAnimationFrame(() => scrollBelowBars(anchorOf(walk.current)));
    // Read once, when the Builder opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (storageKey && loaded.current) writeSaved(builderStore(), storageKey, state);
  }, [state, storageKey]);

  // A stage change moves focus to its heading.
  useEffect(() => {
    if (focus > 0) {
      heading.current?.focus({ preventScroll: true });
      scrollBelowBars(anchorOf(walk.current));
    }
  }, [focus]);

  const navigate = (action: BuilderAction) => {
    setConfirm(null);
    dispatch(action);
    setFocus((n) => n + 1);
  };

  const finish = () => {
    if (storageKey) clearSaved(builderStore(), storageKey);
  };
  const handOver = () => {
    if (blocked) return;
    const out = generate(state.draft);
    finish();
    onUse(out.inputs as unknown as InvestorV5Inputs, out.selection);
  };
  // Print opens the stored analysis in a new tab and leaves the Builder where it is, so closing the print
  // returns to this step (Ralph, 2026-12-16). The lab's scenario is not changed by printing.
  const printDraft = () => {
    if (blocked) return;
    const out = generate(state.draft);
    onPrint?.(out.inputs as unknown as InvestorV5Inputs, out.selection);
  };
  const set1 = (key: string, n: number) => dispatch({ type: "edit", patch: { [key]: n } });
  const leverError = (keys: readonly string[]) => (keys.some((k) => errorKeys.includes(k as never)) ? errorText : null);
  const control = (l: (typeof levers)[number]) => (
    <LeverControl
      key={l.id}
      lever={l}
      value={l.read(draft, start)}
      start={l.read(start, start)}
      error={leverError(l.keys)}
      inputId={h(`lever-${l.id}`)}
      onChange={(v) => dispatch({ type: "edit", patch: l.write(v, draft, start) as Record<string, number> })}
    />
  );
  // A group with an error opens, and stays open once the error is fixed.
  const wrongGroups = levers.filter((l) => l.group && leverError(l.keys) !== null).map((l) => l.group!).join("|");
  useEffect(() => {
    if (wrongGroups) setOpenGroups((g) => [...new Set([...g, ...wrongGroups.split("|")])]);
  }, [wrongGroups]);
  const errorHere = levers.some((l) => leverError(l.keys) !== null) || mixProblem !== null;
  const choices = axes ? wizardAxes(axes.choices, showInvestment) : [];
  // The starting scenario's name: a saved scenario, a case, or the lab's own scenario.
  const startingScenario = (() => {
    if (savedBase) return named.find((n) => n.id === savedBase.id)?.name ?? scenarioLabel;
    const chosen = state.draft.selection.scenario;
    if (chosen) return optionsOf(set, "scenario").find((o) => o.id === chosen)?.label ?? scenarioLabel;
    return choices.some((c) => c.axis === "scenario") ? "Your lab scenario" : scenarioLabel;
  })();

  return (
    <div data-builder-root="">
      {lead}
      {/* The Builder Walkthrough (Ralph's review, 2026-12-14): a menu in the report title's place, its steps as the values. */}
      <div ref={walk} data-builder-walkthrough="">
      <ViewTitleMenu
        label="Builder Walkthrough"
        buttonText="Builder Walkthrough"
        items={JOURNEY.map((s) => ({ id: String(s.number), title: s.title, description: s.question }))}
        active={String(state.stage)}
        onSelect={(id) => navigate({ type: "go", stage: Number(id) })}
        // The scenario the walkthrough started from, from step 2 on (Ralph, 2026-12-16).
        actions={
          state.stage >= 2 ? (
            <span className="text-[15px] font-bold text-[#2f4bc0]" data-builder-scenario="">
              {startingScenario}
            </span>
          ) : undefined
        }
        aside={
          <span className="text-fg-mid text-[15px]" data-builder-step="">
            Step {state.stage} of {JOURNEY.length}: <span className="text-fg font-medium">{stage.title}</span>
          </span>
        }
      />
      </div>
    <section aria-labelledby={h("q")} data-scenario-builder="" data-builder-stage={state.stage} data-builder-edited={edited ? "" : undefined} className="border-line mt-4 rounded-2xl border bg-white p-4 md:p-6">
      <header>
        <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id={h("q")} ref={heading} tabIndex={-1} className="font-display scroll-mt-48 text-[clamp(26px,2.6vw,30px)] leading-tight font-semibold tracking-[-0.01em] focus:outline-none">
          {stage.question}
        </h2>
        {isReview && (
          <ReportTools
            onPrint={onPrint ? printDraft : undefined}
            onShare={onShare ? () => onShare(generate(state.draft).inputs as unknown as InvestorV5Inputs) : undefined}
            canSave={Boolean(onSave)}
            onSaveRequest={() => setSaveOpen(true)}
            onAnalysis={() => handOver()}
            disabled={run.error !== null}
          />
        )}
        </div>
        <p className="text-fg-mid mt-2 max-w-3xl text-[15px] leading-relaxed">{stage.lead}</p>
      </header>

      {isReview ? (
        <div className="mt-5">
          <ReviewStage
            inputs={draft as unknown as InvestorV5Inputs}
            start={start as unknown as InvestorV5Inputs}
            run={run}
            published={baseline}
            scenarioLabel={scenarioLabel}
            audience={audience}
            onRevise={(n) => navigate({ type: "go", stage: n })}
            onViewAnalysis={() => handOver()}
            onGenerate={onPrint ? printDraft : undefined}
            onSave={onSave ? (name) => onSave(generate(state.draft).inputs as unknown as InvestorV5Inputs, name) : undefined}
            generating={generating}
            saveOpen={saveOpen}
            onSaveClose={() => setSaveOpen(false)}
          />
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-5 [&>*]:min-w-0">
          {state.stage === 1 && (
            <>
              {choices.length > 0 && (
                // Round 2 (2026-12-16): kept, but quieter than the market evidence below it.
                <div data-plan-chooser="" className={`mb-1 grid gap-4 rounded-2xl bg-[#f3f6fd] px-4 py-3 ${choices.length > 1 ? "sm:grid-cols-2" : ""}`}>
                  {choices.map((c) => {
                    const chosen = state.draft.selection[c.axis];
                    const option = optionsOf(set, c.axis).find((o) => o.id === chosen);
                    // The starting Scenario also offers the investor's saved scenarios, and the lab's own scenario when it is not a case.
                    const isScenario = c.axis === "scenario";
                    const fromSaved = isScenario && savedBase && chosen === null ? named.find((n) => n.id === savedBase.id) : undefined;
                    const labOwn = isScenario && state.start.selection.scenario === null;
                    const value = fromSaved ? SAVED + fromSaved.id : (chosen ?? "");
                    const summary = fromSaved
                      ? `Your saved scenario “${fromSaved.name}”, as you saved it. Reset returns to it.`
                      : isScenario && chosen === null
                        ? "The scenario in the lab when you opened the Builder, with any changes you made there."
                        : caseSummary(option, ownSet.inputs);
                    return (
                      <div key={c.axis}>
                        <label htmlFor={h(`axis-${c.axis}`)} className="text-fg block text-[15px] leading-snug font-semibold">
                          {AXIS_LABELS[c.axis] ?? c.label}
                        </label>
                        <select
                          id={h(`axis-${c.axis}`)}
                          aria-describedby={h(`axis-${c.axis}-d`)}
                          value={value}
                          onChange={(e) => {
                            const v = e.target.value;
                            const saved = v.startsWith(SAVED) ? named.find((n) => SAVED + n.id === v) : undefined;
                            if (saved?.inputs) {
                              setSavedBase({ id: saved.id, inputs: saved.inputs as unknown as InvestorV5Inputs });
                              dispatch({ type: "open", inputs: saved.inputs as unknown as Record<string, number>, selection: NO_SELECTION });
                            } else if (isScenario && v === "") {
                              setSavedBase(null);
                              dispatch({ type: "open", inputs: state.start.inputs, selection: state.start.selection });
                            } else if (savedBase) {
                              // From a saved scenario to a case: the case's own values, not the saved scenario's.
                              const selection = { ...state.draft.selection, [c.axis]: v === "" ? null : v };
                              setSavedBase(null);
                              dispatch({ type: "open", inputs: draftDefaults(ownSet, { inputs: draft, selection }), selection });
                            } else {
                              dispatch({ type: "axis", axis: c.axis, id: v === "" ? null : v });
                            }
                          }}
                          className="mt-1.5 min-h-11 w-full max-w-md rounded-xl border border-[#c9d3ea] bg-white px-3 text-[16px] font-medium text-[#1f3f99] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
                        >
                          {(!isScenario || labOwn) && <option value="">{isScenario ? "Your lab scenario" : "Published values"}</option>}
                          {isScenario && named.some((n) => n.inputs) ? (
                            <>
                              <optgroup label="Cases">
                                {c.options.map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {o.label}
                                  </option>
                                ))}
                              </optgroup>
                              <optgroup label="Your scenarios">
                                {named
                                  .filter((n) => n.inputs)
                                  .map((n) => (
                                    <option key={n.id} value={SAVED + n.id}>
                                      {n.name}
                                    </option>
                                  ))}
                              </optgroup>
                            </>
                          ) : (
                            c.options.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.label}
                              </option>
                            ))
                          )}
                        </select>
                        <p id={h(`axis-${c.axis}-d`)} className="text-fg-mid mt-2 text-[13px] leading-snug">
                          {summary}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
              <MarketProfiles inputs={draft as unknown as InvestorV5Inputs} result={run.result} firmsVary={casesVaryFirms(ownSet)} />
              {run.result && <MemberPortfolio result={run.result} bySigning={!mixLever.applies(draft)} inputs={draft as unknown as InvestorV5Inputs} />}
              {offerMix && (
              <div className="rounded-2xl bg-[#eef2fb] px-4 py-3" data-lever="mix">
                <h3 className="text-fg text-[14px] font-semibold">{mixLever.label}</h3>
                <p className="text-fg-mid mt-0.5 text-[13px] leading-snug">{mixLever.help}</p>
                {offerMix && (
                  <fieldset className="mt-3" aria-describedby={mixProblem ? h("mix-e") : undefined}>
                    <legend className="sr-only">Portfolio mix by firm size, percent</legend>
                    <div className="grid grid-cols-3 gap-2">
                      {MIX_KEYS.map((k) => (
                        <label key={k} className="text-fg-mid block text-[13px]">
                          {MIX_LABELS[k]}, %
                          <input
                            id={h(`in-${k}`)}
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={100}
                            step={5}
                            value={Number.isFinite(draft[k]) ? draft[k] : ""}
                            aria-invalid={mixProblem ? true : undefined}
                            onChange={(e) => set1(k, e.target.value === "" ? NaN : Number(e.target.value))}
                            className="mt-1 min-h-11 w-full rounded-xl border border-[#c9d3ea] bg-white px-3 text-[16px] font-semibold text-[#1f3f99] tabular-nums focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
                          />
                        </label>
                      ))}
                    </div>
                    {mixProblem && (
                      <p id={h("mix-e")} role="alert" className="mt-2 text-[13px] text-[#b42318]">
                        {mixProblem}
                      </p>
                    )}
                  </fieldset>
                )}
              </div>
              )}
            </>
          )}

          {mainLevers.length > 0 && (
            <div className={`grid gap-3 ${mainLevers.length >= 3 ? "md:grid-cols-3" : "sm:grid-cols-2"}`}>
              {mainLevers.map(control)}
            </div>
          )}
          {/* Engine 05.19: the detailed settings, in collapsed groups (open when one is in use or has an error). */}
          {leverGroups.map(([group, ls]) => {
            // An optional feature reads In use or Off; a policy group (no "off" value) shows its settings.
            const optionalGroup = ls.some((l) => l.zeroText);
            const used = ls.some((l) => l.read(draft, start) !== 0);
            const status = optionalGroup ? (used ? "In use" : "Off") : ls.map((l) => leverText(l, l.read(draft, start))).join(", ");
            const wrong = ls.some((l) => leverError(l.keys) !== null);
            return (
              <details
                key={group}
                open={wrong || openGroups.includes(group)}
                onToggle={(e) => {
                  const now = (e.currentTarget as HTMLDetailsElement).open;
                  setOpenGroups((g) => (now ? (g.includes(group) ? g : [...g, group]) : g.filter((x) => x !== group)));
                }}
                className="border-line rounded-2xl border bg-white"
                data-lever-group={group}
              >
                <summary className="text-fg flex min-h-11 cursor-pointer items-center justify-between gap-2 px-4 py-2 text-[14px] font-semibold focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
                  <span>{group}</span>
                  <span className="text-fg-mid text-[13px] font-normal">{status}</span>
                </summary>
                <div className={`grid gap-3 px-3 pb-3 ${ls.length >= 3 ? "md:grid-cols-3" : "sm:grid-cols-2"}`}>{ls.map(control)}</div>
              </details>
            );
          })}

          {run.result ? (
            <StageExhibit stage={stage.id} result={run.result} inputs={draft as unknown as InvestorV5Inputs} cases={fundingCases} />
          ) : (
            <p role="status" className="text-[14px] text-[#b42318]">
              The figures show again once the assumptions can be calculated.
            </p>
          )}

          <Conditions warnings={conditions} id={h("conditions")} />
        </div>
      )}

      {blocked && !errorHere && !isReview && (
        <div role="alert" className="mt-5 rounded-xl border border-[#f1b5ae] bg-[#fdf0ee] px-3 py-2.5 text-[14px] text-[#7a1f14]">
          <p>These assumptions cannot be calculated: {errorText}</p>
          <p className="mt-1">The value that needs attention is not one of the Builder&apos;s levers. Reset to the starting values, or correct it in the report&apos;s Assumptions view.</p>
        </div>
      )}

      {confirm && (
        <div role="alertdialog" aria-labelledby={h("confirm")} className="mt-6 rounded-2xl border border-[#e8c98f] bg-[#fdf6e7] p-4 text-[#6b4a12]">
          <p id={h("confirm")} className="text-[15px] font-medium">
            Put every lever back to the starting case? Your changes in the Builder are lost.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  dispatch({ type: "resetAll" });
                  setConfirm(null);
                }}
                className={primary}
              >
                Reset to the starting case
              </button>
            <button type="button" onClick={() => setConfirm(null)} className={secondary}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="border-line mt-6 flex flex-wrap items-center gap-2 border-t pt-4">
        {state.stage > 1 ? (
          <button type="button" onClick={() => navigate({ type: "back" })} className={secondary}>
            Back
          </button>
        ) : null}
        {!isReview && stageKeys(state.stage).length > 0 && (
          <button type="button" onClick={() => dispatch({ type: "resetStage" })} className={quiet}>
            Reset this stage
          </button>
        )}
        <button type="button" onClick={() => setConfirm("reset")} className={quiet}>
          Reset to starting values
        </button>
        <span className="flex-1" />
        {!isReview && (
          <button
            type="button"
            data-builder-continue=""
            disabled={blocked}
            aria-describedby={blocked ? h("blocked") : undefined}
            onClick={() => navigate({ type: "continue" })}
            className={primary}
          >
            {state.stage === JOURNEY_REVIEW - 1 ? "See your investment case" : "Continue"}
          </button>
        )}
      </div>
      {blocked && !isReview && (
        <p id={h("blocked")} className="text-fg-mid mt-2 text-right text-[13px]">
          Correct the highlighted value to continue.
        </p>
      )}
    </section>
    </div>
  );
}
