"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { INVESTOR_KEYS, INVESTOR_INTEGER_KEYS, type InvestorInputs } from "@/lib/scenario/investor";
import { headlines, type HeadlineKey } from "@/lib/scenario/headlines";
import { CENTRAL_BUDGET_RANGE, centralBudgetPct, firmsBy, NETWORK_MAX, setCentralBudget, setNetworkSize, type LeverInputs } from "@/lib/scenario/levers";
import { optionsOf, type AxisSet, type Selection } from "@/lib/scenario/axis-options";
import { FieldControl, Metrics, type FieldSpec } from "../parts";
import { humanize, pill, pillOff } from "../chrome";
import { millions, money, num } from "../format";
import type { ReportRun } from "./report-run";
import type { AxisChoice } from "./shell-state";
import { investorViews } from "./views";
import { APPROACH_INTRO, APPROACHES, HEADLINE_LABELS, PART_RESULTS, STEPS } from "./walkthrough-steps";
import {
  canGenerate,
  draftDefaults,
  formatValue,
  generate,
  LAUNCH_KEYS,
  MIX_KEYS,
  mixError,
  mixSizesAvailable,
  openDraft,
  optionSummary,
  ownChanges,
  selectionChanges,
  wizardAxes,
  wizardChanges,
  wizardReducer,
  type StripItem,
  type WizardAction,
  type WizardDraft,
} from "./wizard-model";

/**
 * The Scenario Walkthrough (FR-44) and, on the v5 lab, the six-step Wizard
 * that replaces it (BP-03 tasks 040 to 042, decision M10). One component over
 * a list of screens: a starting point, N steps, and either a result per part
 * (the v4 walkthrough) or a review of every change (the Wizard). A step's
 * inputs are catalog fields, the network-size and central-budget levers, or
 * the scenario bar's axes; its other catalog inputs sit under "More
 * assumptions".
 *
 * It works on a draft: nothing in the lab changes until "Use this scenario"
 * (or leaving and keeping) hands the draft to the lab, with the Wizard's axis
 * selections, which saves it as the working copy (FR-12). Every figure comes
 * from the engine; the levers set assumptions only. No AI and no second store.
 *
 * The questions, figures and wording come from `content`: the v4 content
 * below by default, or the Wizard (wizard-steps-v5.ts) on the v5 lab.
 */

type Values = Record<string, number>;

/** One input on a step: catalog fields, the two levers, or (Wizard step 1) the scenario bar's axes. */
export type WalkthroughInput = { kind: "fields"; keys: readonly string[] } | { kind: "network" } | { kind: "central" } | { kind: "axes" } | { kind: "mix" };

export type WalkthroughStep = {
  id: string;
  /** The walkthrough's part, or the Wizard's step number. */
  part: number;
  title: string;
  explain: string;
  why: string;
  input: WalkthroughInput;
  /** Several inputs on one step (the Wizard); `input` alone otherwise. */
  inputs?: readonly WalkthroughInput[];
  /** Inputs shown under "More assumptions", collapsed. */
  advanced?: readonly string[];
  /** The headline figures this question moves. */
  effect: readonly string[];
};

export type WalkthroughContent = {
  /** "wizard": a starting point on the scenario bar's axes, the steps, then a review. Default: the v4 walkthrough's parts. */
  kind?: "walkthrough" | "wizard";
  /** Wizard: offer the investment case in step 1 (only once R6 is released). */
  showInvestment?: boolean;
  approaches: { id: string; label: string; description: string }[];
  intro: { title: string; explain: string };
  /** Wizard: the review step's heading and text. */
  review?: { title: string; explain: string };
  steps: WalkthroughStep[];
  partResults: Record<number, { title: string; explain: string; figures: readonly string[] }>;
  labels: Record<string, string>;
  /** The headline figures from the engine, or its message when the assumptions conflict. */
  headlines: (a: Values) => { ok: true; h: Record<string, number | null> } | { ok: false; error: string };
  /** Wizard: one engine run of the draft, for the strip and the flags. */
  run?: (a: Values) => ReportRun;
  /** Wizard: the outcome strip for a run. */
  strip?: (run: ReportRun) => StripItem[] | null;
  /** Wizard: the warnings a step shows (never blocking). */
  flags?: (stepId: string, a: Values, run: ReportRun) => string[];
  format: Record<string, (n: number) => string>;
  fields: Map<string, FieldSpec>;
  integerKeys: readonly string[];
  keys: readonly string[];
};

/** v4-only: the investor-v4 walkthrough (walkthrough-steps.ts). */
const V4_FORMAT: Record<HeadlineKey, (n: number) => string> = {
  fee: millions,
  savings: money,
  partnerProfit: money,
  cumulative: millions,
  msoGross: money,
  firms5: num,
  revenue5: millions,
  financing: millions,
};

export const WALKTHROUGH_V4: WalkthroughContent = {
  approaches: APPROACHES,
  intro: APPROACH_INTRO,
  steps: STEPS,
  partResults: PART_RESULTS,
  labels: HEADLINE_LABELS,
  headlines: (a) => headlines(a as InvestorInputs),
  format: V4_FORMAT,
  fields: new Map<string, FieldSpec>(investorViews.flatMap((v) => v.fields.map((f) => [f.key, f] as const))),
  integerKeys: INVESTOR_INTEGER_KEYS,
  keys: INVESTOR_KEYS,
};

export type WalkthroughScreen = { kind: "start" } | { kind: "step"; step: WalkthroughStep } | { kind: "result"; part: number } | { kind: "review" };

/**
 * The screens in order. The Wizard: the starting point, each step, the
 * review. The walkthrough: the starting point, then each part's questions
 * followed by its result.
 */
export function walkthroughScreens(content: WalkthroughContent): WalkthroughScreen[] {
  if (content.kind === "wizard") return [{ kind: "start" }, ...content.steps.map((step) => ({ kind: "step" as const, step })), { kind: "review" }];
  const parts = [...new Set(content.steps.map((s) => s.part))];
  return [
    { kind: "start" },
    ...parts.flatMap((part): WalkthroughScreen[] => [
      ...content.steps.filter((s) => s.part === part).map((step) => ({ kind: "step" as const, step })),
      ...(content.partResults[part] ? [{ kind: "result" as const, part }] : []),
    ]),
  ];
}

const inputsOf = (step: WalkthroughStep): readonly WalkthroughInput[] => step.inputs ?? [step.input];

const NETWORK_FIELD: FieldSpec = { label: "Member firms by the end of Year 5", min: 1, max: NETWORK_MAX, step: 1, unit: "" };
const CENTRAL_FIELD: FieldSpec = { label: "Central budget against the plan", min: CENTRAL_BUDGET_RANGE.min, max: CENTRAL_BUDGET_RANGE.max, step: 1, unit: "%" };

/** The assumptions a question sets, to put back to their defaults. */
const keysOf = (step: WalkthroughStep): string[] =>
  inputsOf(step).flatMap((i) =>
    i.kind === "fields" ? [...i.keys] : i.kind === "network" ? [...LAUNCH_KEYS] : i.kind === "central" ? ["direct1", "direct2"] : i.kind === "mix" ? [...MIX_KEYS] : [],
  );

export type WalkthroughPreset = { id: string; label: string; inputs: Partial<Values> };

/** The Wizard's view of the scenario bar: the set's options, the axes the viewer may choose and the lab's selections. */
export type WizardAxes = { set: AxisSet; choices: AxisChoice[]; selection: Selection };

const NO_SELECTION: Selection = { profile: null, scenario: null, investment: null };

export function Walkthrough<I extends object>({
  baseline: baselineIn,
  presets,
  current: currentIn,
  onUse,
  onClose,
  content = WALKTHROUGH_V4,
  axes,
  onPrint,
  initialScreen = 0,
}: {
  /** The approved set: the Standard approach and the plan the central budget is measured against. */
  baseline: I;
  /** The set's presets; the approaches other than Standard. */
  presets?: { id: string; label: string; inputs: Partial<I> }[];
  /** The investor's working copy: the Wizard's starting point, and the walkthrough's warning before replacing changes. */
  current: I;
  /** The draft, with the Wizard's axis selections. */
  onUse: (next: I, selection?: Selection) => void;
  onClose: () => void;
  content?: WalkthroughContent;
  /** Wizard: the scenario bar's options and selections. */
  axes?: WizardAxes;
  /** Wizard: "Use and print" on the review uses the scenario, then prints its Standard analysis (task 042, FR-16). */
  onPrint?: (next: I, selection?: Selection) => void;
  /** The screen to open on (static renders and tests). */
  initialScreen?: number;
}) {
  const uid = useId();
  const baseline = baselineIn as unknown as Values & LeverInputs;
  const current = currentIn as unknown as Values;
  const { approaches, intro, partResults, labels, format, fields } = content;
  const wizard = content.kind === "wizard";
  const screens = useMemo(() => walkthroughScreens(content), [content]);
  const LAST = screens.length - 1;
  const isInteger = (key: string) => content.integerKeys.includes(key);
  const same = (x: Values, y: Values) => content.keys.every((k) => x[k] === y[k]);

  // The Wizard's set: the host's, or the approved set with its presets read as business scenarios.
  const set = useMemo<AxisSet>(
    () => axes?.set ?? { inputs: baseline as unknown as AxisSet["inputs"], presets: presets as AxisSet["presets"] },
    [axes, baseline, presets],
  );
  const presetFor = (id: string) => (id === "base" ? { inputs: {} } : presets?.find((p) => p.id === id));
  const approachInputs = (id: string): Values & LeverInputs => ({ ...baseline, ...((presetFor(id)?.inputs ?? {}) as Values) });

  const [at, setAt] = useState(Math.max(0, Math.min(LAST, initialScreen)));
  const [approach, setApproach] = useState<string>("base");
  // The Wizard starts from the lab's scenario; the walkthrough from the approved set.
  const [start] = useState<WizardDraft>(() => (wizard ? openDraft(current, axes?.selection ?? NO_SELECTION) : openDraft(baseline, NO_SELECTION)));
  const [draftState, setDraftState] = useState<WizardDraft>(start);
  const draft = draftState.inputs as Values & LeverInputs;
  // The draft as this screen opened: the "before" of its effect.
  const [opened, setOpened] = useState<Values & LeverInputs>(draft);
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState<null | "leave" | "use">(null);
  // Engine 05.04: the custom firm mix on the starting point, open when the scenario already has one of its own.
  const [customMix, setCustomMix] = useState(() => start.inputs.mixMedium !== undefined && start.inputs.mixMedium !== 100);
  const heading = useRef<HTMLHeadingElement | null>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus();
  }, [at]);

  const dispatch = (action: WizardAction) => setDraftState((d) => wizardReducer(set, d, action));
  const set_ = (patch: Partial<Values>) => setDraftState((d) => ({ ...d, inputs: { ...d.inputs, ...(patch as Values) } }));

  const screen = screens[at];
  const now = content.headlines(draft);
  const before = content.headlines(opened);
  // One engine run per draft (the strip, the flags and Generate read it), and one for the starting point.
  const run = useMemo(() => content.run?.(draftState.inputs) ?? null, [content, draftState.inputs]);
  const startRun = useMemo(() => content.run?.(start.inputs) ?? null, [content, start]);
  const strip = run && content.strip ? content.strip(run) : null;
  const startStrip = startRun && content.strip ? content.strip(startRun) : null;
  const defaults: Values = wizard ? draftDefaults(set, draftState) : approachInputs(approach);
  const edited = !same(start.inputs, draft) || (wizard && selectionChanges(set, start.selection, draftState.selection).length > 0);
  const changed = wizard ? edited : !same(current, baseline) && !same(current, draft);
  const valid = now.ok && (!run || canGenerate(run));
  const handOver = (d: Values, print = false) => {
    const out = generate({ inputs: d, selection: draftState.selection });
    if (wizard) onUse(out.inputs as unknown as I, out.selection);
    else onUse(out.inputs as unknown as I);
    if (print && wizard) onPrint?.(out.inputs as unknown as I, out.selection);
  };

  function go(i: number) {
    setOpened(draft);
    setNote("");
    setConfirm(null);
    setAt(Math.max(0, Math.min(LAST, i)));
  }
  function use() {
    if (!wizard && changed && confirm !== "use" && confirm !== "leave") return setConfirm("use");
    handOver(draft);
  }
  function leave() {
    // The walkthrough asks from its first question on; the Wizard whenever the draft has changes.
    if (wizard ? !edited : at === 0) return onClose();
    setConfirm("leave");
  }

  const progress = wizard
    ? `Step ${at + 1} of ${screens.length}`
    : screen.kind === "start"
      ? "Getting started"
      : screen.kind === "result"
        ? `Part ${screen.part} of ${Object.keys(partResults).length} · Result`
        : screen.kind === "step"
          ? (() => {
              const inPart = content.steps.filter((s) => s.part === screen.step.part);
              return `Part ${screen.step.part} of ${Object.keys(partResults).length} · Question ${inPart.indexOf(screen.step) + 1} of ${inPart.length}`;
            })()
          : "";

  const figure = (h: Record<string, number | null>, k: string) => {
    const v = h[k];
    return v === null || v === undefined || !Number.isFinite(v) ? "Not reached" : format[k](v);
  };
  const errorText = (msg: string) => humanize(msg, [...fields.entries()].map(([key, f]) => ({ key, label: f.label })));

  /** One catalog field, with its unit, the default for the selections and a reset (Wizard). */
  const field = (key: string) => {
    const spec = fields.get(key);
    if (!spec) return null;
    const differs = draft[key] !== defaults[key];
    return (
      <div key={key}>
        <FieldControl field={spec} integer={isInteger(key)} value={draft[key]} onChange={(n) => set_({ [key]: n })} />
        {wizard && (
          <p className="text-fg-mid mt-1 flex flex-wrap items-center gap-x-2 text-[13px]">
            <span>Default: {formatValue(spec, defaults[key])}</span>
            {differs && (
              <button
                type="button"
                onClick={() => dispatch({ type: "reset", keys: [key] })}
                aria-label={`Reset ${spec.label} to its default`}
                className="rounded underline underline-offset-2 hover:text-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none"
              >
                Reset
              </button>
            )}
          </p>
        )}
      </div>
    );
  };

  const input = (i: WalkthroughInput, n: number) => {
    if (i.kind === "fields") return i.keys.map(field);
    if (i.kind === "network")
      return (
        <div key={`network-${n}`} className="sm:col-span-2">
          <FieldControl
            field={NETWORK_FIELD}
            integer
            value={firmsBy(draft)}
            onChange={(v) => {
              const r = setNetworkSize(draft, v);
              if (r.ok) {
                set_(r.patch as Partial<Values>);
                setNote("");
              } else setNote(r.reason);
            }}
          />
          <p className="text-fg-mid mt-3 text-[14px] tabular-nums">
            New member firms by year: {LAUNCH_KEYS.map((k, y) => `Year ${y + 1}: ${draft[k]}`).join(" · ")}
          </p>
        </div>
      );
    if (i.kind === "central")
      return (
        <div key={`central-${n}`} className="sm:col-span-2">
          <FieldControl
            field={CENTRAL_FIELD}
            integer
            value={centralBudgetPct(draft, wizard ? (defaults as Values & LeverInputs) : baseline)}
            onChange={(v) => {
              const r = setCentralBudget(wizard ? (defaults as Values & LeverInputs) : baseline, v);
              if (r.ok) set_(r.patch as Partial<Values>);
              else setNote(r.reason);
            }}
          />
        </div>
      );
    return null;
  };

  const flags = (id: string) => (run && content.flags ? content.flags(id, draft, run) : []);
  const own = wizard ? ownChanges(set, draftState) : [];
  const choices = wizard && axes ? wizardAxes(axes.choices, Boolean(content.showInvestment)) : [];
  const sizesAvailable = mixSizesAvailable(draftState.inputs);
  const offerMix = wizard && content.keys.includes("mixSmall") && (sizesAvailable.small || sizesAvailable.large);
  const mixProblem = offerMix && customMix ? mixError(draft, sizesAvailable) : null;
  const MIX_LABELS: Record<string, string> = { mixSmall: "Small firms", mixMedium: "Medium firms", mixLarge: "Large firms" };

  return (
    <section aria-labelledby={`${uid}-h`} className="border-line mx-auto max-w-3xl rounded-2xl border bg-white p-5 md:p-8">
      <div className="flex items-start justify-between gap-4">
        <p className="font-mono-display text-xs tracking-[0.08em] text-[#3d63c4] uppercase">
          {wizard ? "Wizard" : "Guided walkthrough"} · {progress}
        </p>
        <button
          type="button"
          onClick={leave}
          className="text-fg-mid -mt-1 rounded-full px-2 py-1 text-[13px] font-medium hover:bg-black/5 hover:text-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none"
        >
          Leave
        </button>
      </div>
      <div aria-hidden="true" className="mt-3 h-1 overflow-hidden rounded-full bg-black/5">
        <div className="h-full rounded-full bg-[#3d63c4] transition-[width]" style={{ width: `${(at / LAST) * 100}%` }} />
      </div>

      <div className="flex flex-col">
        {/* The outcome strip: on every Wizard step, recalculated from the draft; below the fields on a phone. */}
        {wizard && (
          <div
            role="group"
            aria-label="Outcome of this scenario"
            className="order-last mt-6 rounded-2xl border border-[#d6e0f7] bg-[#f5f8ff] p-3 md:sticky md:top-20 md:z-10 md:order-first md:mt-5"
          >
            {strip ? (
              <dl aria-live="polite" className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4">
                {strip.map((s, i) => (
                  <div key={s.id} className="min-w-0">
                    <dt className="text-fg-mid text-[12px] leading-snug">{s.label}</dt>
                    <dd className="font-display text-[18px] font-semibold tabular-nums">{s.text}</dd>
                    {startStrip && startStrip[i].text !== s.text && <dd className="text-fg-mid text-[12px] tabular-nums">At the start: {startStrip[i].text}</dd>}
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-[14px] text-[#b42318]">The figures will show once the values no longer conflict.</p>
            )}
          </div>
        )}

        <div>
          <h2 id={`${uid}-h`} ref={heading} tabIndex={-1} className="font-display mt-5 text-[clamp(22px,2.4vw,28px)] leading-tight font-medium tracking-[-0.01em] focus:outline-none">
            {screen.kind === "start"
              ? intro.title
              : screen.kind === "result"
                ? partResults[screen.part].title
                : screen.kind === "review"
                  ? (content.review?.title ?? "Review")
                  : screen.step.title}
          </h2>

          {screen.kind === "start" && !wizard && (
            <>
              <p className="text-fg-mid mt-2 text-[16px] leading-relaxed">{intro.explain}</p>
              <fieldset className="mt-5 grid gap-3 sm:grid-cols-3">
                <legend className="sr-only">Starting point</legend>
                {approaches.map((x) => {
                  const available = Boolean(presetFor(x.id));
                  const chosen = approach === x.id;
                  return (
                    <label
                      key={x.id}
                      className={`flex cursor-pointer flex-col rounded-2xl border p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#5078DC] ${
                        chosen ? "border-[#3d63c4] bg-[#3d63c4]/5" : "border-line-strong hover:border-black"
                      } ${available ? "" : "cursor-not-allowed opacity-50"}`}
                    >
                      <input
                        type="radio"
                        name={`${uid}-approach`}
                        className="sr-only"
                        checked={chosen}
                        disabled={!available}
                        onChange={() => {
                          setApproach(x.id);
                          setDraftState({ inputs: approachInputs(x.id), selection: NO_SELECTION });
                          setOpened(approachInputs(x.id));
                        }}
                      />
                      <span className="text-[16px] font-semibold">{x.label}</span>
                      <span className="text-fg-mid mt-1 text-[14px] leading-snug">{available ? x.description : "Not yet available."}</span>
                    </label>
                  );
                })}
              </fieldset>
            </>
          )}

          {screen.kind === "start" && wizard && (
            <>
              <p className="text-fg-mid mt-2 text-[16px] leading-relaxed">{intro.explain}</p>
              {choices.length > 0 ? (
                <div className="bg-bg mt-5 grid gap-5 rounded-2xl p-4 sm:grid-cols-2">
                  {choices.map((c) => {
                    const chosen = draftState.selection[c.axis];
                    const option = optionsOf(set, c.axis).find((o) => o.id === chosen);
                    return (
                      <div key={c.axis}>
                        <label htmlFor={`${uid}-${c.axis}`} className="text-fg block text-[14px] font-medium">
                          {c.label}
                        </label>
                        <select
                          id={`${uid}-${c.axis}`}
                          aria-describedby={`${uid}-${c.axis}-d`}
                          value={chosen ?? ""}
                          onChange={(e) => dispatch({ type: "axis", axis: c.axis, id: e.target.value === "" ? null : e.target.value })}
                          className="border-line-strong mt-1.5 min-h-10 w-full rounded-xl border bg-white px-3 text-[14px] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
                        >
                          <option value="">Not selected</option>
                          {c.options.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                        <p id={`${uid}-${c.axis}-d`} className="text-fg-mid mt-1.5 text-[13px] leading-snug">
                          {optionSummary(option)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-fg-mid mt-4 text-[15px]">This lab has one published scenario, so the Wizard starts from it.</p>
              )}
              {offerMix && (
                <div className="mt-4 text-[14px]">
                  <button type="button" aria-expanded={customMix} onClick={() => setCustomMix((x) => !x)} className={`${pill} ${pillOff}`}>
                    {customMix ? "Hide the custom firm mix" : "Custom firm mix"}
                  </button>
                  {customMix && (
                    <fieldset className="bg-bg mt-3 rounded-2xl p-4" aria-describedby={mixProblem ? `${uid}-mix-e` : undefined}>
                      <legend className="text-fg px-1 text-[14px] font-medium">Custom firm mix: the share of Firm-MSOs by member firm size</legend>
                      <div className="mt-2 grid gap-3 sm:grid-cols-3">
                        {MIX_KEYS.map((k) => (
                          <label key={k} className="text-fg block text-[14px]">
                            {MIX_LABELS[k]}, %
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              max={100}
                              step={1}
                              value={Number.isFinite(draft[k]) ? draft[k] : ""}
                              aria-invalid={mixProblem ? true : undefined}
                              onChange={(e) => set_({ [k]: e.target.value === "" ? NaN : Number(e.target.value) })}
                              className="border-line-strong mt-1.5 min-h-10 w-full rounded-xl border bg-white px-3 text-[14px] tabular-nums focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none"
                            />
                          </label>
                        ))}
                      </div>
                      {mixProblem ? (
                        <p id={`${uid}-mix-e`} role="alert" className="mt-2 text-[13px] text-[#b42318]">
                          {mixProblem}
                        </p>
                      ) : (
                        <p className="text-fg-mid mt-2 text-[13px]">Medium firms run on the base terms; small and large firms on their own terms.</p>
                      )}
                    </fieldset>
                  )}
                </div>
              )}
              {own.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-3 text-[14px]">
                  <p className="text-fg-mid">
                    Your scenario has {own.length === 1 ? "one assumption" : `${own.length} assumptions`} of your own; the steps start from {own.length === 1 ? "it" : "them"}.
                  </p>
                  <button type="button" onClick={() => dispatch({ type: "clear" })} className={`${pill} ${pillOff}`}>
                    Start from the published values
                  </button>
                </div>
              )}
            </>
          )}

          {screen.kind === "step" && (
            <>
              <p className="text-fg mt-2 text-[16px] leading-relaxed">{screen.step.explain}</p>
              {screen.step.why && (
                <p className="text-fg-mid mt-2 text-[15px] leading-relaxed">
                  <strong className="text-fg font-medium">Why it matters: </strong>
                  {screen.step.why}
                </p>
              )}
              <div className="bg-bg mt-5 grid gap-5 rounded-2xl p-4 sm:grid-cols-2">{inputsOf(screen.step).map(input)}</div>
              {screen.step.advanced && screen.step.advanced.some((k) => fields.has(k)) && (
                <details className="border-line mt-4 rounded-2xl border">
                  <summary className="cursor-pointer rounded-2xl px-4 py-3 text-[14px] font-medium focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
                    More assumptions ({screen.step.advanced.filter((k) => fields.has(k)).length})
                  </summary>
                  <div className="grid gap-5 px-4 pb-4 sm:grid-cols-2">{screen.step.advanced.map(field)}</div>
                </details>
              )}
              {note && (
                <p role="status" className="mt-3 text-[14px] text-[#a0671a]">
                  {note}
                </p>
              )}
              {flags(screen.step.id).map((f) => (
                <p key={f} role="note" className="mt-3 rounded-xl border border-[#e8c98f] bg-[#fdf6e7] px-3 py-2 text-[14px] text-[#6b4a12]">
                  {f}
                </p>
              ))}
              <div aria-live="polite" className="mt-5 grid gap-3 sm:grid-cols-2">
                {now.ok && before.ok ? (
                  screen.step.effect.map((k) => (
                    <div key={k} className="border-line rounded-2xl border p-4">
                      <p className="text-fg-mid text-[13px]">{labels[k]}</p>
                      <p className="font-display mt-1 text-[24px] font-semibold tabular-nums">{figure(now.h, k)}</p>
                      <p className="text-fg-mid mt-0.5 text-[13px] tabular-nums">Before this question: {figure(before.h, k)}</p>
                    </div>
                  ))
                ) : !now.ok ? (
                  <p role="alert" className="text-[14px] text-[#b42318] sm:col-span-2">
                    These values conflict with each other ({errorText(now.error).toLowerCase()}). Adjust them, or keep the defaults.
                  </p>
                ) : null}
              </div>
            </>
          )}

          {screen.kind === "result" && (
            <>
              <p className="text-fg-mid mt-2 text-[16px] leading-relaxed">{partResults[screen.part].explain}</p>
              <div className="mt-5">
                {now.ok ? (
                  <Metrics items={partResults[screen.part].figures.map((k) => [labels[k], figure(now.h, k)])} />
                ) : (
                  <p role="alert" className="text-[14px] text-[#b42318]">
                    Some values conflict ({now.error.toLowerCase()}). Go back and adjust them.
                  </p>
                )}
              </div>
              <p className="text-fg-low mt-4 text-[13px]">Illustrative figures from the Spaarke model, not a forecast.</p>
            </>
          )}

          {screen.kind === "review" && (
            <WizardReview
              uid={uid}
              explain={content.review?.explain ?? ""}
              selections={selectionChanges(set, start.selection, draftState.selection)}
              changes={wizardChanges(set, start, draftState, fields)}
              flags={flags("review")}
              error={now.ok ? null : errorText(now.error)}
            />
          )}
        </div>
      </div>

      {confirm && (
        <div role="alertdialog" aria-labelledby={`${uid}-confirm`} className="mt-6 rounded-2xl border border-[#e8c98f] bg-[#fdf6e7] p-4 text-[#6b4a12]">
          <p id={`${uid}-confirm`} className="text-[15px] font-medium">
            {confirm === "leave"
              ? `Keep what you've set so far?${changed ? " It replaces your current scenario in the lab." : ""}`
              : "This replaces your current scenario in the lab."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={!valid} onClick={() => handOver(draft)} className={`${pill} border-black bg-black text-white hover:bg-[#333]`}>
              {confirm === "leave" ? "Keep what I've set" : "Replace it"}
            </button>
            {confirm === "leave" && (
              <button type="button" onClick={onClose} className={`${pill} ${pillOff}`}>
                Discard and leave
              </button>
            )}
            <button type="button" onClick={() => setConfirm(null)} className={`${pill} ${pillOff}`}>
              {confirm === "leave" ? "Stay" : "Cancel"}
            </button>
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {at > 0 && (
          <button type="button" onClick={() => go(at - 1)} className={`${pill} ${pillOff}`}>
            Back
          </button>
        )}
        {screen.kind === "step" && (
          <button
            type="button"
            onClick={() => {
              if (wizard) dispatch({ type: "reset", keys: [...keysOf(screen.step), ...(screen.step.advanced ?? [])] });
              else {
                const base = approachInputs(approach);
                set_(Object.fromEntries(keysOf(screen.step).map((k) => [k, base[k]])));
              }
              setNote("");
            }}
            className={`${pill} ${pillOff}`}
          >
            {wizard ? "Reset this step" : "Keep the default"}
          </button>
        )}
        <span className="flex-1" />
        {screen.kind === "step" && (
          <button type="button" onClick={() => go(LAST)} disabled={!now.ok} className="text-fg-mid rounded-full px-3 py-2 text-[14px] font-medium underline-offset-4 hover:text-black hover:underline disabled:opacity-50">
            {wizard ? "Skip to the review" : "Skip to the result"}
          </button>
        )}
        {at < LAST ? (
          <button type="button" onClick={() => go(at + 1)} disabled={!now.ok} className={`${pill} border-black bg-black px-6 text-white hover:bg-[#333]`}>
            {screen.kind === "result" ? "Continue to Part 2" : at === 0 && !wizard ? "Start" : "Next"}
          </button>
        ) : (
          <>
            {wizard && onPrint && (
              <button type="button" onClick={() => handOver(draft, true)} disabled={!valid} className={`${pill} ${pillOff}`}>
                Use and print
              </button>
            )}
            <button type="button" onClick={use} disabled={!valid} className={`${pill} border-[#3d63c4] bg-[#3d63c4] px-6 text-white hover:bg-[#2f4bc0]`}>
              Use this scenario
            </button>
          </>
        )}
      </div>
    </section>
  );
}

/** The Wizard's review: the selections and every assumption changed against the starting point, the warnings, and what blocks Generate. */
export function WizardReview({
  uid,
  explain,
  selections,
  changes,
  flags,
  error,
}: {
  uid: string;
  explain: string;
  selections: ReturnType<typeof selectionChanges>;
  changes: ReturnType<typeof wizardChanges>;
  flags: string[];
  error: string | null;
}) {
  return (
    <>
      <p className="text-fg-mid mt-2 text-[16px] leading-relaxed">{explain}</p>
      {selections.length === 0 && changes.length === 0 ? (
        <p className="mt-5 text-[15px]">You have not changed anything yet. Using the scenario keeps the lab as it is.</p>
      ) : (
        <>
          {selections.length > 0 && (
            <>
              <h3 id={`${uid}-sel`} className="mt-5 text-[15px] font-semibold">
                Selections
              </h3>
              <table aria-labelledby={`${uid}-sel`} className="mt-2 w-full text-left text-[14px]">
                <thead>
                  <tr className="border-line border-b">
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Choice
                    </th>
                    <th scope="col" className="py-2 pr-3 font-medium">
                      At the start
                    </th>
                    <th scope="col" className="py-2 font-medium">
                      Now
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {selections.map((s) => (
                    <tr key={s.axis} className="border-line border-b">
                      <th scope="row" className="py-2 pr-3 font-normal">
                        {s.label}
                      </th>
                      <td className="py-2 pr-3">{s.before}</td>
                      <td className="py-2 font-medium">{s.after}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {changes.length > 0 && (
            <>
              <h3 id={`${uid}-chg`} className="mt-5 text-[15px] font-semibold">
                {changes.length === 1 ? "One assumption changed" : `${changes.length} assumptions changed`}
              </h3>
              <div role="region" tabIndex={0} aria-labelledby={`${uid}-chg`} className="mt-2 overflow-x-auto rounded focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none">
                <table aria-labelledby={`${uid}-chg`} className="w-full min-w-[20rem] text-left text-[14px]">
                  <thead>
                    <tr className="border-line border-b">
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Assumption
                      </th>
                      <th scope="col" className="py-2 pr-3 font-medium">
                        At the start
                      </th>
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Now
                      </th>
                      <th scope="col" className="py-2 font-medium">
                        Default
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {changes.map((c) => (
                      <tr key={c.key} className="border-line border-b align-top">
                        <th scope="row" className="py-2 pr-3 font-normal">
                          {c.name}
                        </th>
                        <td className="py-2 pr-3 tabular-nums">{c.before}</td>
                        <td className="py-2 pr-3 font-medium tabular-nums">{c.after}</td>
                        <td className="text-fg-mid py-2 tabular-nums">{c.default}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
      {flags.map((f) => (
        <p key={f} role="note" className="mt-3 rounded-xl border border-[#e8c98f] bg-[#fdf6e7] px-3 py-2 text-[14px] text-[#6b4a12]">
          {f}
        </p>
      ))}
      {error ? (
        <p role="alert" className="mt-4 text-[14px] text-[#b42318]">
          These values conflict ({error.toLowerCase()}). Go back and adjust them before you use the scenario.
        </p>
      ) : (
        <p className="text-fg-mid mt-4 text-[14px]">Using it replaces your current scenario in the lab. The reports, the summary and the scenario bar then show it.</p>
      )}
      <p className="text-fg-low mt-3 text-[13px]">Illustrative figures from the Spaarke model, not a forecast.</p>
    </>
  );
}
