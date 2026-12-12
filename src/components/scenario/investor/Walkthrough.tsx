"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { INVESTOR_KEYS, INVESTOR_INTEGER_KEYS, type InvestorInputs } from "@/lib/scenario/investor";
import { headlines, type HeadlineKey } from "@/lib/scenario/headlines";
import { CENTRAL_BUDGET_RANGE, centralBudgetPct, firmsBy, NETWORK_MAX, setCentralBudget, setNetworkSize, type LeverInputs } from "@/lib/scenario/levers";
import { FieldControl, Metrics, type FieldSpec } from "../parts";
import { pill, pillOff } from "../chrome";
import { millions, money, num } from "../format";
import { investorViews } from "./views";
import { APPROACH_INTRO, APPROACHES, HEADLINE_LABELS, PART_RESULTS, STEPS } from "./walkthrough-steps";

/**
 * The Scenario Walkthrough (FR-44): an approach question, then the
 * assumptions with a core effect on the model, one at a time, each explained,
 * each starting at the approach's value, each showing its effect on a headline
 * figure. It works on a draft: "Use this scenario", or leaving and keeping,
 * hands the draft to the lab, which saves it as the working copy (FR-12).
 * Every figure comes from the engine; the levers set assumptions only. No AI
 * and no second store.
 *
 * The questions, figures and wording come from `content`: the v4 content
 * below by default, or the commercial-v2 content (walkthrough-steps-v5.ts,
 * BP-02 FR-81) on the v5 lab.
 */

type Values = Record<string, number>;

export type WalkthroughStep = {
  id: string;
  part: 1 | 2;
  title: string;
  explain: string;
  why: string;
  input: { kind: "fields"; keys: readonly string[] } | { kind: "network" } | { kind: "central" };
  /** The headline figures this question moves. */
  effect: readonly string[];
};

export type WalkthroughContent = {
  approaches: { id: string; label: string; description: string }[];
  intro: { title: string; explain: string };
  steps: WalkthroughStep[];
  partResults: Record<1 | 2, { title: string; explain: string; figures: readonly string[] }>;
  labels: Record<string, string>;
  /** The headline figures from the engine, or its message when the assumptions conflict. */
  headlines: (a: Values) => { ok: true; h: Record<string, number | null> } | { ok: false; error: string };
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

type Screen = { kind: "approach" } | { kind: "step"; step: WalkthroughStep } | { kind: "result"; part: 1 | 2 };

const LAUNCH_KEYS = ["launches1", "launches2", "launches3", "launches4", "launches5"] as const;
const NETWORK_FIELD: FieldSpec = { label: "Member firms by the end of Year 5", min: 1, max: NETWORK_MAX, step: 1, unit: "" };
const CENTRAL_FIELD: FieldSpec = { label: "Central budget against the plan", min: CENTRAL_BUDGET_RANGE.min, max: CENTRAL_BUDGET_RANGE.max, step: 1, unit: "%" };

/** The assumptions a question sets, to put back to the approach's values. */
const keysOf = (step: WalkthroughStep): readonly string[] =>
  step.input.kind === "fields" ? step.input.keys : step.input.kind === "network" ? LAUNCH_KEYS : ["direct1", "direct2"];

export type WalkthroughPreset = { id: string; label: string; inputs: Partial<Values> };

export function Walkthrough<I extends object>({
  baseline: baselineIn,
  presets,
  current: currentIn,
  onUse,
  onClose,
  content = WALKTHROUGH_V4,
}: {
  /** The approved set: the Standard approach and the plan the central budget is measured against. */
  baseline: I;
  /** The set's presets; the approaches other than Standard. */
  presets?: { id: string; label: string; inputs: Partial<I> }[];
  /** The investor's working copy, to warn before replacing changes. */
  current: I;
  onUse: (next: I) => void;
  onClose: () => void;
  content?: WalkthroughContent;
}) {
  const baseline = baselineIn as unknown as Values & LeverInputs;
  const current = currentIn as unknown as Values;
  const { approaches, intro, steps, partResults, labels, format, fields } = content;
  const screens = useMemo<Screen[]>(
    () => [
      { kind: "approach" },
      ...steps.filter((s) => s.part === 1).map((step) => ({ kind: "step" as const, step })),
      { kind: "result", part: 1 },
      ...steps.filter((s) => s.part === 2).map((step) => ({ kind: "step" as const, step })),
      { kind: "result", part: 2 },
    ],
    [steps],
  );
  const LAST = screens.length - 1;
  const isInteger = (key: string) => content.integerKeys.includes(key);
  const same = (x: Values, y: Values) => content.keys.every((k) => x[k] === y[k]);

  const presetFor = (id: string) => (id === "base" ? { inputs: {} } : presets?.find((p) => p.id === id));
  const approachInputs = (id: string): Values & LeverInputs => ({ ...baseline, ...((presetFor(id)?.inputs ?? {}) as Values) });

  const [at, setAt] = useState(0);
  const [approach, setApproach] = useState<string>("base");
  const [draft, setDraft] = useState<Values & LeverInputs>(baseline);
  // The draft as this screen opened: the "before" of its effect.
  const [opened, setOpened] = useState<Values & LeverInputs>(baseline);
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState<null | "leave" | "use">(null);
  const heading = useRef<HTMLHeadingElement | null>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus();
  }, [at]);

  const screen = screens[at];
  const now = content.headlines(draft);
  const before = content.headlines(opened);
  const changed = !same(current, baseline) && !same(current, draft);
  const handOver = (d: Values) => onUse(d as unknown as I);

  function go(i: number) {
    setOpened(draft);
    setNote("");
    setConfirm(null);
    setAt(Math.max(0, Math.min(LAST, i)));
  }
  const set = (patch: Partial<Values>) => setDraft((d) => ({ ...d, ...(patch as Values) }));
  function use() {
    if (changed && confirm !== "use" && confirm !== "leave") return setConfirm("use");
    handOver(draft);
  }

  const progress =
    screen.kind === "approach"
      ? "Getting started"
      : screen.kind === "result"
        ? `Part ${screen.part} of 2 · Result`
        : (() => {
            const inPart = steps.filter((s) => s.part === screen.step.part);
            return `Part ${screen.step.part} of 2 · Question ${inPart.indexOf(screen.step) + 1} of ${inPart.length}`;
          })();

  const figure = (h: Record<string, number | null>, k: string) => {
    const v = h[k];
    return v === null || v === undefined || !Number.isFinite(v) ? "Not reached" : format[k](v);
  };

  return (
    <section aria-labelledby="wt-h" className="border-line mx-auto max-w-3xl rounded-2xl border bg-white p-5 md:p-8">
      <div className="flex items-start justify-between gap-4">
        <p className="font-mono-display text-xs tracking-[0.08em] text-[#3d63c4] uppercase">Guided walkthrough · {progress}</p>
        <button
          type="button"
          onClick={() => (at === 0 ? onClose() : setConfirm("leave"))}
          className="text-fg-mid -mt-1 rounded-full px-2 py-1 text-[13px] font-medium hover:bg-black/5 hover:text-black focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none"
        >
          Leave
        </button>
      </div>
      <div aria-hidden="true" className="mt-3 h-1 overflow-hidden rounded-full bg-black/5">
        <div className="h-full rounded-full bg-[#3d63c4] transition-[width]" style={{ width: `${(at / LAST) * 100}%` }} />
      </div>

      <h3 id="wt-h" ref={heading} tabIndex={-1} className="font-display mt-5 text-[clamp(22px,2.4vw,28px)] leading-tight font-medium tracking-[-0.01em] focus:outline-none">
        {screen.kind === "approach" ? intro.title : screen.kind === "result" ? partResults[screen.part].title : screen.step.title}
      </h3>

      {screen.kind === "approach" && (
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
                    name="wt-approach"
                    className="sr-only"
                    checked={chosen}
                    disabled={!available}
                    onChange={() => {
                      setApproach(x.id);
                      setDraft(approachInputs(x.id));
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

      {screen.kind === "step" && (
        <>
          <p className="text-fg mt-2 text-[16px] leading-relaxed">{screen.step.explain}</p>
          <p className="text-fg-mid mt-2 text-[15px] leading-relaxed">
            <strong className="text-fg font-medium">Why it matters: </strong>
            {screen.step.why}
          </p>
          <div className="bg-bg mt-5 grid gap-5 rounded-2xl p-4 sm:grid-cols-2">
            {screen.step.input.kind === "fields" &&
              screen.step.input.keys.map((key) => (
                <FieldControl key={key} field={fields.get(key)!} integer={isInteger(key)} value={draft[key]} onChange={(n) => set({ [key]: n })} />
              ))}
            {screen.step.input.kind === "network" && (
              <div className="sm:col-span-2">
                <FieldControl
                  field={NETWORK_FIELD}
                  integer
                  value={firmsBy(draft)}
                  onChange={(n) => {
                    const r = setNetworkSize(draft, n);
                    if (r.ok) {
                      set(r.patch as Partial<Values>);
                      setNote("");
                    } else setNote(r.reason);
                  }}
                />
                <p className="text-fg-mid mt-3 text-[14px] tabular-nums">
                  New member firms by year: {LAUNCH_KEYS.map((k, i) => `Year ${i + 1}: ${draft[k]}`).join(" · ")}
                </p>
              </div>
            )}
            {screen.step.input.kind === "central" && (
              <div className="sm:col-span-2">
                <FieldControl
                  field={CENTRAL_FIELD}
                  integer
                  value={centralBudgetPct(draft, baseline)}
                  onChange={(n) => {
                    const r = setCentralBudget(baseline, n);
                    if (r.ok) set(r.patch as Partial<Values>);
                    else setNote(r.reason);
                  }}
                />
              </div>
            )}
          </div>
          {note && (
            <p role="status" className="mt-3 text-[14px] text-[#a0671a]">
              {note}
            </p>
          )}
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
                These values conflict with each other ({now.error.toLowerCase()}). Adjust them, or keep the defaults.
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

      {confirm && (
        <div role="alertdialog" aria-labelledby="wt-confirm" className="mt-6 rounded-2xl border border-[#e8c98f] bg-[#fdf6e7] p-4 text-[#6b4a12]">
          <p id="wt-confirm" className="text-[15px] font-medium">
            {confirm === "leave"
              ? `Keep what you've set so far?${changed ? " It replaces your current scenario in the lab." : ""}`
              : "This replaces your current scenario in the lab."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => handOver(draft)} className={`${pill} border-black bg-black text-white hover:bg-[#333]`}>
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
              const base = approachInputs(approach);
              set(Object.fromEntries(keysOf(screen.step).map((k) => [k, base[k]])));
              setNote("");
            }}
            className={`${pill} ${pillOff}`}
          >
            Keep the default
          </button>
        )}
        <span className="flex-1" />
        {screen.kind === "step" && (
          <button type="button" onClick={() => go(LAST)} disabled={!now.ok} className="text-fg-mid rounded-full px-3 py-2 text-[14px] font-medium underline-offset-4 hover:text-black hover:underline disabled:opacity-50">
            Skip to the result
          </button>
        )}
        {at < LAST ? (
          <button type="button" onClick={() => go(at + 1)} disabled={!now.ok} className={`${pill} border-black bg-black px-6 text-white hover:bg-[#333]`}>
            {screen.kind === "result" ? "Continue to Part 2" : at === 0 ? "Start" : "Next"}
          </button>
        ) : (
          <button type="button" onClick={use} disabled={!now.ok} className={`${pill} border-[#3d63c4] bg-[#3d63c4] px-6 text-white hover:bg-[#2f4bc0]`}>
            Use this scenario
          </button>
        )}
      </div>
    </section>
  );
}
