"use client";

import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { optionsOf, type AxisSet, type Selection } from "@/lib/scenario/axis-options";
import { BUILDER_STAGES, builderFields, builderWarnings, keysOfError, stageOfKey, type BuilderAudience, type BuilderInputs, type BuilderStageId } from "@/lib/scenario/builder";
import type { CatalogEntry } from "@/lib/scenario/catalog";
import { INVESTOR_V5_KEYS, type InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { humanize, pill, pillOff } from "../chrome";
import { runReport, type ReportRun } from "../investor/report-run";
import type { AxisChoice } from "../investor/shell-state";
import { allInvestorFieldsV5 } from "../investor/views-v5";
import { draftDefaults, generate, MIX_KEYS, mixError, mixSizesAvailable, optionSummary, outcomeStrip, selectionChanges, wizardAxes, type StripItem } from "../investor/wizard-model";
import { BuilderControl, ScheduleControl } from "./BuilderControl";
import { builderReducer, builderStorageKey, builderStore, clearSaved, openBuilder, readSaved, REVIEW_STAGE, stageKeys, writeSaved, type BuilderAction } from "./builder-state";
import { ImpactPanel } from "./ImpactPanel";
import { ReviewStage } from "./ReviewStage";
import { StageRail, stageNumber } from "./StageRail";

/**
 * The Scenario Builder (BP-03 task 111; design.md, "Scenario Builder
 * (revision of 2026-12-13)"), which replaces the six-step Wizard on the v5
 * lab. Seven named stages: six that each explain a business concept
 * (Understand), ask for its decisions and material assumptions (Configure),
 * show the live canonical exhibits (See the impact) and keep the detailed
 * assumptions collapsed (Explore further), then the review (stage 7,
 * ReviewStage).
 *
 * It edits one draft, the Wizard's (inputs plus the scenario bar's
 * selections), and hands it to the lab through the same `onUse` path, so the
 * lab, its reports and the Assumptions views all read the same state. Every
 * input and its placement come from the parameter catalog; every figure from
 * one engine run of the draft (runReport) and the report library's exhibits.
 * Nothing is repaired: an invalid input blocks Continue, an unfavorable one
 * is only warned about. The draft is saved in session storage, per program,
 * so a reload resumes it; Use and Leave clear it.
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
  /** Offer the investment case on stage 1 (only once R6 is released, decision M10). */
  showInvestment?: boolean;
  audience?: BuilderAudience;
  /** The program the draft is saved for; without it nothing is saved. */
  program?: string;
  /** The scenario's name on each exhibit, e.g. "Mix · Premium · Bottom-up". */
  scenarioLabel?: string;
  versionLine?: string;
  /** Applies the draft to the lab (inputs, then selections). */
  onUse: (next: InvestorV5Inputs, selection?: Selection) => void;
  /** Applies the draft and stores a Standard Print Analysis from it; absent where printing is not offered. */
  onPrint?: (next: InvestorV5Inputs, selection?: Selection) => void;
  generating?: boolean;
  onClose: () => void;
  /** The stage to open on (static renders and tests). */
  initialStage?: number;
};

const NO_SELECTION: Selection = { profile: null, scenario: null, investment: null };

/** One line under each stage's question. */
const SUBTITLES: Record<BuilderStageId, string> = {
  market: "The member firms the plan serves, and how its Firm-MSOs split by firm size.",
  commercial: "How the fee is set against what the work costs a member firm today.",
  service: "What it costs to deliver the service, and when productivity savings arrive.",
  growth: "How fast the network grows, and what the central team costs.",
  capital: "How the business is funded, and how much cash it keeps.",
  investment: "What the investment could be worth, as analysis rather than a valuation.",
  analysis: "Every stage brought together, ready to view or to present.",
};

const SUMMARY_LABELS: Record<string, string> = { revenue5: "Year 5 revenue", ebitda5: "Year 5 EBITDA", trough: "Minimum cash" };

/** The Builder's global summary: Year 5 revenue, Year 5 EBITDA and minimum cash, from the draft's run. */
export function builderSummary(run: ReportRun): StripItem[] | null {
  const strip = outcomeStrip(run);
  return strip ? strip.filter((s) => s.id in SUMMARY_LABELS).map((s) => ({ ...s, label: SUMMARY_LABELS[s.id] })) : null;
}

const MIX_LABELS: Record<string, string> = { mixSmall: "Small firms", mixMedium: "Medium firms", mixLarge: "Large firms" };
const FIELD_LABELS = allInvestorFieldsV5.map((f) => ({ key: f.key as string, label: f.label }));
const primary = `${pill} min-h-11 border-black bg-black px-6 text-white hover:bg-[#333] disabled:cursor-not-allowed disabled:opacity-50`;
const secondary = `${pill} ${pillOff} min-h-11`;

export function ScenarioBuilder({
  baseline,
  presets,
  current,
  axes,
  showInvestment = false,
  audience = "investor",
  program,
  scenarioLabel = "Your scenario",
  versionLine = "investor-v5",
  onUse,
  onPrint,
  generating = false,
  onClose,
  initialStage = 1,
}: ScenarioBuilderProps) {
  const uid = useId();
  const set = useMemo<AxisSet>(() => axes?.set ?? ({ inputs: baseline, presets } as unknown as AxisSet), [axes, baseline, presets]);
  const [state, setState] = useState(() => openBuilder(current, axes?.selection ?? NO_SELECTION, initialStage));
  const dispatch = (action: BuilderAction) => setState((s) => builderReducer(set, s, action));
  const [confirm, setConfirm] = useState<null | "leave" | "reset">(null);
  const heading = useRef<HTMLHeadingElement | null>(null);
  const [focus, setFocus] = useState<{ key?: string; n: number } | null>(null);
  const storageKey = program ? builderStorageKey(program) : null;

  const draft = state.draft.inputs;
  const stage = BUILDER_STAGES[state.stage - 1];
  const run = useMemo(() => runReport(draft as unknown as InvestorV5Inputs), [draft]);
  const summary = builderSummary(run);
  const defaults = draftDefaults(set, state.draft);
  const errorKeys = run.error ? keysOfError(run.error) : [];
  const errorText = run.error ? humanize(run.error, FIELD_LABELS) : null;
  const sizes = mixSizesAvailable(draft);
  const offerMix = sizes.small || sizes.large;
  const mixProblem = offerMix ? mixError(draft, sizes) : null;
  const blocked = run.error !== null || mixProblem !== null;
  const warnings = run.result ? builderWarnings(draft as BuilderInputs, run.result).filter((w) => w.stage === state.stage) : [];
  const fields = state.stage <= 6 ? builderFields(state.stage, draft as BuilderInputs, audience) : { decision: [], material: [], detailed: [] };
  const edited =
    INVESTOR_V5_KEYS.some((k) => !Object.is(state.start.inputs[k], draft[k])) || selectionChanges(set, state.start.selection, state.draft.selection).length > 0;
  const inputId = (key: string) => `${uid}-in-${key}`;

  // Resume a saved draft for this program, then save every change (session storage: a reload resumes it).
  const loaded = useRef(false);
  useEffect(() => {
    if (storageKey) {
      const saved = readSaved(builderStore(), storageKey);
      if (saved) setState((s) => builderReducer(set, s, { type: "resume", saved }));
    }
    loaded.current = true;
    // Read once, when the Builder opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (storageKey && loaded.current) writeSaved(builderStore(), storageKey, state);
  }, [state, storageKey]);

  // A stage change focuses its heading, or the input a "Review" link names.
  useEffect(() => {
    if (!focus) return;
    const el = focus.key ? document.getElementById(inputId(focus.key)) : null;
    if (el) {
      const details = el.closest("details");
      if (details) details.open = true;
      el.focus();
      el.scrollIntoView?.({ block: "center" });
    } else heading.current?.focus();
    // inputId depends on uid only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const navigate = (action: BuilderAction, key?: string) => {
    setConfirm(null);
    dispatch(action);
    setFocus((f) => ({ key, n: (f?.n ?? 0) + 1 }));
  };
  const review = (key: string) => navigate({ type: "go", stage: stageOfKey(key) ?? state.stage }, key);

  const finish = () => {
    if (storageKey) clearSaved(builderStore(), storageKey);
  };
  const handOver = (print = false) => {
    if (blocked) return;
    const out = generate(state.draft);
    finish();
    onUse(out.inputs as unknown as InvestorV5Inputs, out.selection);
    if (print) onPrint?.(out.inputs as unknown as InvestorV5Inputs, out.selection);
  };
  const leave = () => {
    if (!edited) {
      finish();
      onClose();
    } else setConfirm("leave");
  };

  const set1 = (key: string, n: number) => dispatch({ type: "edit", patch: { [key]: n } });
  const errorFor = (key: string) => (errorKeys.includes(key as never) ? errorText : null);

  /** Decision or material inputs, with a launch schedule's years in one table. */
  const controls = (entries: CatalogEntry[]) => {
    const blocks: (CatalogEntry | CatalogEntry[])[] = [];
    for (const e of entries) {
      if (state.stage === 1 && (MIX_KEYS as readonly string[]).includes(e.id)) continue;
      const last = blocks[blocks.length - 1];
      if (e.builder.control === "schedule" && Array.isArray(last) && last[0].builder.group === e.builder.group) last.push(e);
      else blocks.push(e.builder.control === "schedule" ? [e] : e);
    }
    return blocks.map((b) =>
      Array.isArray(b) ? (
        <ScheduleControl
          key={b[0].id}
          entries={b}
          values={draft}
          presets={defaults}
          errors={Object.fromEntries(b.map((e) => [e.id, errorFor(e.id) ?? undefined]))}
          inputId={inputId}
          onChange={set1}
          onReset={(keys) => dispatch({ type: "reset", keys })}
        />
      ) : (
        <BuilderControl
          key={b.id}
          entry={b}
          value={draft[b.id]}
          preset={defaults[b.id]}
          error={errorFor(b.id)}
          inputId={inputId(b.id)}
          onChange={(n) => set1(b.id, n)}
          onReset={() => dispatch({ type: "reset", keys: [b.id] })}
        />
      ),
    );
  };

  // The keys this stage shows, so a stage-level message appears only when no input here carries it.
  const shownKeys = new Set<string>([...fields.decision, ...fields.material, ...fields.detailed.flatMap((g) => g.entries)].map((e) => e.id));
  const errorHere = errorKeys.some((k) => shownKeys.has(k)) || (state.stage === 1 && mixProblem !== null);
  const firstErrorKey = mixProblem ? "mixSmall" : errorKeys[0];
  const choices = axes ? wizardAxes(axes.choices, showInvestment) : [];
  const h = (part: string) => `${uid}-${part}`;
  const isReview = state.stage === REVIEW_STAGE;
  const hasInputs = stageKeys(state.stage).length > 0;

  return (
    <section aria-labelledby={h("q")} data-scenario-builder="" className="border-line rounded-2xl border bg-white p-4 md:p-6">
      <div className="flex items-start justify-between gap-4">
        <p className="font-mono-display text-xs tracking-[0.08em] text-[#3d63c4] uppercase">Scenario Builder</p>
        <button
          type="button"
          onClick={leave}
          className="text-fg-mid -mt-2 min-h-11 rounded-full px-3 text-[14px] font-medium hover:bg-black/5 hover:text-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none"
        >
          Leave
        </button>
      </div>

      {/* The global summary: once, sticky on wide screens, recalculated from the draft. */}
      <div role="group" aria-label="Scenario summary" className="mt-3 rounded-2xl border border-[#d6e0f7] bg-[#f5f8ff] px-4 py-3 lg:sticky lg:top-20 lg:z-10">
        {summary ? (
          <dl aria-live="polite" className="grid grid-cols-3 gap-x-4">
            {summary.map((s) => (
              <div key={s.id} className="min-w-0">
                <dt className="text-fg-mid text-[12px] leading-snug">{s.label}</dt>
                <dd className="font-display text-[17px] font-semibold tabular-nums">{s.text}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-[14px] text-[#b42318]">The summary shows once the assumptions can be calculated.</p>
        )}
      </div>

      <div className="mt-5 lg:grid lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-6">
        <div className="lg:sticky lg:top-44 lg:self-start">
          <StageRail uid={uid} stages={BUILDER_STAGES} current={state.stage} visited={state.visited} completed={state.completed} onGo={(n) => navigate({ type: "go", stage: n })} />
        </div>

        <div className="mt-5 min-w-0 lg:mt-0">
          <header>
            <p className="font-mono-display text-fg-mid text-[12px] tracking-[0.08em] uppercase">
              {stageNumber(stage.number)} / {stage.title}
            </p>
            <h2 id={h("q")} ref={heading} tabIndex={-1} className="font-display mt-1 text-[clamp(22px,2.4vw,28px)] leading-tight font-medium tracking-[-0.01em] focus:outline-none">
              {stage.question}
            </h2>
            <p className="text-fg-mid mt-1 text-[15px]">{SUBTITLES[stage.id]}</p>
          </header>

          {isReview ? (
            <div className="mt-5">
              <ReviewStage
                inputs={draft as unknown as InvestorV5Inputs}
                run={run}
                baseline={defaults as unknown as InvestorV5Inputs}
                published={baseline}
                scenarioLabel={scenarioLabel}
                audience={audience}
                onRevise={(n, key) => navigate({ type: "go", stage: n }, key)}
                onViewAnalysis={() => handOver()}
                onGenerate={onPrint ? () => handOver(true) : undefined}
                generating={generating}
                embedded
              />
            </div>
          ) : (
            <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)]">
              <div className="min-w-0 space-y-6">
                <section aria-labelledby={h("understand")}>
                  <h3 id={h("understand")} className="text-fg text-[17px] font-semibold">
                    Understand
                  </h3>
                  <p className="text-fg mt-1.5 text-[15px] leading-relaxed">{stage.understand}</p>
                </section>

                <section aria-labelledby={h("configure")}>
                  <h3 id={h("configure")} className="text-fg text-[17px] font-semibold">
                    Configure
                  </h3>
                  {state.stage === 1 && (
                    <div className="mt-3 space-y-4">
                      {choices.length > 0 ? (
                        <fieldset className="bg-bg rounded-2xl p-4">
                          <legend className="text-fg px-1 text-[15px] font-medium">Starting point</legend>
                          <p className="text-fg-mid text-[13px] leading-snug">Choose the firm mix and the business scenario to start from. Every stage begins at their values.</p>
                          <div className="mt-3 grid gap-4 sm:grid-cols-2">
                            {choices.map((c) => {
                              const chosen = state.draft.selection[c.axis];
                              const option = optionsOf(set, c.axis).find((o) => o.id === chosen);
                              return (
                                <div key={c.axis}>
                                  <label htmlFor={h(`axis-${c.axis}`)} className="text-fg block text-[14px] font-medium">
                                    {c.label}
                                  </label>
                                  <select
                                    id={h(`axis-${c.axis}`)}
                                    aria-describedby={h(`axis-${c.axis}-d`)}
                                    value={chosen ?? ""}
                                    onChange={(e) => dispatch({ type: "axis", axis: c.axis, id: e.target.value === "" ? null : e.target.value })}
                                    className="border-line-strong mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
                                  >
                                    <option value="">Not selected</option>
                                    {c.options.map((o) => (
                                      <option key={o.id} value={o.id}>
                                        {o.label}
                                      </option>
                                    ))}
                                  </select>
                                  <p id={h(`axis-${c.axis}-d`)} className="text-fg-mid mt-1.5 text-[13px] leading-snug">
                                    {optionSummary(option)}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </fieldset>
                      ) : (
                        <p className="text-fg-mid text-[14px]">This lab has one published scenario, so the Builder starts from it.</p>
                      )}
                      {offerMix ? (
                        <fieldset data-builder-key="mixSmall" className="bg-bg rounded-2xl p-4" aria-describedby={mixProblem ? h("mix-e") : h("mix-d")}>
                          <legend className="text-fg px-1 text-[15px] font-medium">
                            Firm mix: the share of Firm-MSOs by member firm size
                            <span className="text-fg-mid ml-2 rounded-full border border-[#d6e0f7] bg-[#f5f8ff] px-2 py-0.5 text-[11px] font-medium">Member portfolio</span>
                          </legend>
                          <div className="mt-2 grid gap-3 sm:grid-cols-3">
                            {MIX_KEYS.map((k) => (
                              <label key={k} className="text-fg block text-[14px]">
                                {MIX_LABELS[k]}, %
                                <input
                                  id={inputId(k)}
                                  type="number"
                                  inputMode="decimal"
                                  min={0}
                                  max={100}
                                  step={1}
                                  value={Number.isFinite(draft[k]) ? draft[k] : ""}
                                  aria-invalid={mixProblem ? true : undefined}
                                  onChange={(e) => set1(k, e.target.value === "" ? NaN : Number(e.target.value))}
                                  className="border-line-strong mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-[15px] tabular-nums focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
                                />
                              </label>
                            ))}
                          </div>
                          {mixProblem ? (
                            <p id={h("mix-e")} role="alert" className="mt-2 text-[13px] text-[#b42318]">
                              {mixProblem}
                            </p>
                          ) : (
                            <p id={h("mix-d")} className="text-fg-mid mt-2 text-[13px]">
                              The three shares add up to 100%. Medium firms run on the base terms; small and large firms on their own terms.
                            </p>
                          )}
                        </fieldset>
                      ) : (
                        <p className="text-fg-mid text-[14px]">This scenario has terms for one firm size, so every Firm-MSO uses the firm profile below.</p>
                      )}
                    </div>
                  )}
                  {stage.staffOnly ? (
                    <p className="text-fg-mid mt-3 rounded-2xl border border-dashed p-4 text-[14px] leading-relaxed">
                      {audience === "investor"
                        ? "Investment economics are not yet available to investors. Continue to see what your assumptions add up to."
                        : "The investment terms are not in the Builder yet: staff enter and review them in the staff tools. Continue to the review."}
                    </p>
                  ) : (
                    <div className="mt-4 grid gap-6 sm:grid-cols-2">
                      {controls(fields.decision)}
                      {controls(fields.material)}
                    </div>
                  )}
                </section>

                {fields.detailed.length > 0 && (
                  <section aria-labelledby={h("explore")}>
                    <h3 id={h("explore")} className="text-fg text-[17px] font-semibold">
                      Explore further
                    </h3>
                    <p className="text-fg-mid mt-1 text-[13px]">Detailed assumptions, by economic purpose. They start at the preset values.</p>
                    <div className="mt-3 space-y-2">
                      {fields.detailed.map((g) => (
                        <details key={g.group} className="border-line rounded-2xl border">
                          <summary className="flex min-h-11 cursor-pointer items-center rounded-2xl px-4 text-[15px] font-medium focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
                            {g.group}
                          </summary>
                          <div className="grid gap-6 px-4 pt-2 pb-4 sm:grid-cols-2">{controls(g.entries)}</div>
                        </details>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              <ImpactPanel uid={uid} stage={stage} run={run} audience={audience} scenarioLabel={scenarioLabel} versionLine={versionLine} warnings={warnings} onReview={review} />
            </div>
          )}

          {blocked && !errorHere && (
            <div role="alert" className="mt-5 rounded-xl border border-[#f1b5ae] bg-[#fdf0ee] px-3 py-2.5 text-[14px] text-[#7a1f14]">
              <p>These assumptions cannot be calculated: {mixProblem ?? errorText}</p>
              {firstErrorKey && (
                <button
                  type="button"
                  onClick={() => review(firstErrorKey)}
                  className="mt-1 min-h-11 rounded font-medium underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none sm:min-h-0"
                >
                  Review the assumption
                </button>
              )}
            </div>
          )}

          {confirm && (
            <div role="alertdialog" aria-labelledby={h("confirm")} className="mt-6 rounded-2xl border border-[#e8c98f] bg-[#fdf6e7] p-4 text-[#6b4a12]">
              <p id={h("confirm")} className="text-[15px] font-medium">
                {confirm === "leave" ? "Keep what you have set so far? It replaces your current scenario in the lab." : "Put every stage back to the preset values? Your changes in the Builder are lost."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {confirm === "leave" ? (
                  <Fragment>
                    <button type="button" disabled={blocked} onClick={() => handOver()} className={primary}>
                      Keep what I have set
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        finish();
                        onClose();
                      }}
                      className={secondary}
                    >
                      Discard and leave
                    </button>
                  </Fragment>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: "resetAll" });
                      setConfirm(null);
                    }}
                    className={primary}
                  >
                    Reset every stage
                  </button>
                )}
                <button type="button" onClick={() => setConfirm(null)} className={secondary}>
                  {confirm === "leave" ? "Stay" : "Cancel"}
                </button>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-2">
            {state.stage > 1 && (
              <button type="button" onClick={() => navigate({ type: "back" })} className={secondary}>
                Back
              </button>
            )}
            {hasInputs && (
              <button type="button" onClick={() => dispatch({ type: "resetStage" })} className={secondary}>
                Reset this stage
              </button>
            )}
            <button type="button" onClick={() => setConfirm("reset")} className={secondary}>
              Reset all
            </button>
            <span className="flex-1" />
            {!isReview && (
              <>
                {hasInputs && (
                  <button
                    type="button"
                    onClick={() => navigate({ type: "skip" })}
                    className="text-fg-mid min-h-11 rounded-full px-3 text-[14px] font-medium underline-offset-4 hover:text-black hover:underline focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none"
                  >
                    Skip this stage
                  </button>
                )}
                <button
                  type="button"
                  data-builder-continue=""
                  disabled={blocked}
                  aria-describedby={blocked ? h("blocked") : undefined}
                  onClick={() => navigate({ type: "continue" })}
                  className={primary}
                >
                  {state.stage === REVIEW_STAGE - 1 ? "Continue to your analysis" : "Continue"}
                </button>
              </>
            )}
          </div>
          {blocked && !isReview && (
            <p id={h("blocked")} className="text-fg-mid mt-2 text-right text-[13px]">
              Correct the highlighted assumption to continue. Skip this stage keeps the values as they are.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
