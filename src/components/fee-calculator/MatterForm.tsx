"use client";

import { useId } from "react";
import { labels } from "@/content/fee-calculator";
import type { FeeConfig, MatterInput } from "@/lib/fee-calculator/engine";
import { activeTypes, type Estimates } from "@/lib/fee-calculator/explain";
import { hours, money } from "@/lib/fee-calculator/format";
import { FIELD, NumberField } from "./NumberField";

type FactKey = keyof typeof labels.facts;

/** Step 1, the matter, and step 2, the optional facts. Every label for the matter comes from the configuration. */
export function MatterForm({
  config,
  input,
  estimates,
  fieldsKey,
  onType,
  onChange,
}: {
  config: FeeConfig;
  input: MatterInput;
  estimates: Estimates;
  /** Changes when a whole matter is loaded, so half-typed text does not carry over. */
  fieldsKey: string;
  onType: (id: string) => void;
  onChange: (next: Partial<MatterInput>) => void;
}) {
  const id = useId();
  const type = config.matterTypes.find((m) => m.id === input.matterTypeId)!;
  const facts: { key: FactKey; estimate: string; zeroAllowed?: boolean }[] = [
    { key: "currentFee", estimate: estimates.currentFee === null ? "" : money(estimates.currentFee) },
    { key: "quotedRate", estimate: money(estimates.quotedRate) },
    { key: "quotedHours", estimate: hours(estimates.quotedHours) },
    { key: "knownExtraValue", estimate: money(estimates.knownExtraValue) },
    { key: "resultAchievedPct", estimate: "100", zeroAllowed: true },
  ];

  return (
    <div className="border-line bg-surface rounded-3xl border p-5 sm:p-6">
      <h2 className="font-display text-fg text-[22px] font-medium tracking-[-0.01em]">{labels.matter}</h2>
      <div className="mt-5">
        <label htmlFor={`${id}-type`} className="text-fg text-[14px] font-medium">
          {labels.matterType}
        </label>
        <select id={`${id}-type`} value={type.id} onChange={(e) => onType(e.target.value)} aria-describedby={`${id}-about`} className={FIELD}>
          {activeTypes(config).map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <p id={`${id}-about`} className="text-fg-mid mt-1.5 text-[13px] leading-snug">
          {type.description}
        </p>
      </div>

      <div key={fieldsKey}>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 xl:items-end">
          <div className="sm:col-span-2 lg:col-span-1 xl:col-span-2">
            <NumberField label={type.valueLabel} value={input.value} invalid={labels.invalidRequired} onChange={(v) => onChange({ value: v ?? 0 })} />
          </div>
          {type.sizeMeasures.map((m, i) => (
            <NumberField
              key={m.id}
              label={m.label}
              value={input.sizes[i]}
              invalid={labels.invalidRequired}
              onChange={(v) => onChange({ sizes: input.sizes.map((s, j) => (j === i ? (v ?? 0) : s)) })}
            />
          ))}
          <div>
            <label htmlFor={`${id}-complexity`} className="text-fg text-[14px] font-medium">
              {labels.complexity}
            </label>
            <select id={`${id}-complexity`} value={input.complexityId} onChange={(e) => onChange({ complexityId: e.target.value })} className={FIELD}>
              {config.complexityLevels.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <NumberField label={labels.volume} value={input.volumePerYear} invalid={labels.invalidRequired} onChange={(v) => onChange({ volumePerYear: v ?? 0 })} />
        </div>

        <fieldset className="border-line mt-7 border-t pt-5">
          <legend className="sr-only">{labels.optional}</legend>
          <p aria-hidden="true" className="text-fg text-[16px] font-semibold">
            {labels.optional}
          </p>
          <p className="text-fg-mid mt-1 text-[13px] leading-snug">{labels.optionalHint}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 xl:items-end">
            {facts.map((f) => (
              <NumberField
                key={f.key}
                label={labels.facts[f.key]}
                value={input[f.key]}
                estimate={f.estimate}
                optional
                zeroAllowed={f.zeroAllowed}
                invalid={f.zeroAllowed ? labels.invalidResult : labels.invalidOptional}
                onChange={(v) => onChange({ [f.key]: v })}
              />
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  );
}
