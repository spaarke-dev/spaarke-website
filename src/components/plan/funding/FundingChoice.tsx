"use client";

import { useId, useState } from "react";
import { applyEdits } from "@/lib/plan/edit";
import { AUTO_EVENT_ID, SEED_EVENT_ID, type FundingEvent, type PlanInputs, type PlanInputsV2 } from "@/lib/plan/types";
import { card } from "@/components/scenario/parts";
import { pill, pillOff } from "@/components/scenario/chrome";
import { AssumptionFields, type AssumptionsContext } from "../assumptions/AssumptionsView";

/**
 * The commercial funding choice (BP-02 FR-74, task 085): a fixed seed or the
 * auto-sized raise. The switch decides which proposed event enters cash; the
 * seed amount and month are entered once and drive the seed event. The
 * auto-sized raise is set from the plan's own 24-month funding requirement
 * when staff ask, never silently.
 */

type Mode = PlanInputsV2["commercial"]["funding"]["mode"];

/** The auto-sized raise in whole $K. */
const sized = (requirement24: number) => Math.max(0, Math.round(requirement24));

const proposed = (id: string, label: string, month: number, proceeds: number): FundingEvent => ({ id, label, month, instrument: "equity", proceeds, issuanceCosts: 0, status: "proposed", included: true });

/** The events after switching to a mode: the chosen event enters cash, the other leaves it. */
export function eventsFor(inputs: PlanInputsV2, mode: Mode, requirement24: number | null): FundingEvent[] {
  const f = inputs.commercial.funding;
  let events = inputs.financing.events.map((e) => (e.id === SEED_EVENT_ID || e.id === AUTO_EVENT_ID ? { ...e, included: false } : e));
  if (mode === "fixedSeed") {
    const i = events.findIndex((e) => e.id === SEED_EVENT_ID);
    if (i < 0) events = [...events, proposed(SEED_EVENT_ID, "Seed (proposed)", f.seedMonth, f.seedAmount)];
    else events[i] = { ...events[i], proceeds: f.seedAmount, month: f.seedMonth, included: true };
  } else {
    const i = events.findIndex((e) => e.id === AUTO_EVENT_ID);
    if (i < 0) events = [...events, proposed(AUTO_EVENT_ID, "Initial equity (proposed)", 1, sized(requirement24 ?? 0))];
    else events[i] = { ...events[i], included: true, ...(requirement24 === null ? {} : { proceeds: sized(requirement24) }) };
  }
  return events;
}

export function FundingChoice({ inputs, requirement24, context, onChange }: { inputs: PlanInputsV2; requirement24: number | null; context: AssumptionsContext; onChange: (next: PlanInputs) => void }) {
  const id = useId();
  const [error, setError] = useState<string | null>(null);
  const mode = inputs.commercial.funding.mode;
  const auto = inputs.financing.events.find((e) => e.id === AUTO_EVENT_ID);
  const commit = (edits: [string, unknown][]) => {
    const result = applyEdits(inputs, edits);
    if (result.ok) {
      setError(null);
      onChange(result.inputs);
    } else setError(result.error);
  };
  const switchTo = (next: Mode) => commit([["commercial.funding.mode", next], ["financing.events", eventsFor(inputs, next, requirement24)]]);
  const autoIndex = inputs.financing.events.findIndex((e) => e.id === AUTO_EVENT_ID);
  const resizable = mode === "autoSized" && auto && requirement24 !== null && auto.proceeds !== sized(requirement24);

  return (
    <section className={`${card} min-w-0 p-4 md:p-5`} aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className="text-[15px] font-medium">
        Funding choice
      </h3>
      <p className="mt-0.5 text-[13px] text-fg-mid">A fixed seed, or a raise sized to the plan&apos;s own 24-month funding requirement. The choice decides which proposed event enters cash.</p>
      <fieldset className="mt-3">
        <legend className="sr-only">Funding</legend>
        <div className="flex flex-wrap gap-4 text-[14px]">
          {(
            [
              ["fixedSeed", "Fixed seed"],
              ["autoSized", "Auto-sized raise"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2">
              <input type="radio" name={`${id}-mode`} className="h-4 w-4 accent-[#3d63c4]" checked={mode === value} disabled={context.readOnly} onChange={() => switchTo(value)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {error ? (
        <p role="alert" className="mt-2 text-[13px] text-[#8b2525]">
          {error}. Not applied.
        </p>
      ) : null}
      <div className="mt-3">
        <AssumptionFields groupId="funding-choice" paths={["commercial.funding.seedAmount", "commercial.funding.seedMonth", "commercial.funding.minimumLiquidity"]} inputs={inputs} context={context} onChange={onChange} />
      </div>
      {mode === "autoSized" ? (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-[13px]">
          {requirement24 === null ? (
            <span className="text-fg-mid">Choose the standard scenario to size the raise from the plan&apos;s requirement.</span>
          ) : resizable && !context.readOnly ? (
            <button type="button" className={`${pill} ${pillOff} min-h-9 px-3.5 text-[13px]`} onClick={() => commit([[`financing.events.${autoIndex}.proceeds`, sized(requirement24)]])}>
              Set the initial equity to the 24-month requirement
            </button>
          ) : (
            <span className="text-fg-mid">The initial equity equals the plan&apos;s 24-month funding requirement, in whole $K.</span>
          )}
        </div>
      ) : null}
    </section>
  );
}
