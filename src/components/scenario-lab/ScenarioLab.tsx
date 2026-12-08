"use client";

import { useId, useMemo, useState } from "react";
import { applyPreset, defaults, INTEGER_KEYS, validate, type Inputs, type Preset } from "./model";
import { downloadCsv } from "./format";
import { Results } from "./Results";
import { labCopy, views, type Field, type ViewId } from "./views";

/**
 * The investor scenario lab v2: eight views over one set of shared
 * assumptions, with presets, local CSV exports and an explicit error when the
 * assumptions conflict. State lives in the component: nothing is sent, stored
 * or tracked. The page and the modal supply the title.
 */

const pill =
  "min-h-10 rounded-full border px-4 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2";
const pillOff = "border-line-strong text-fg bg-white hover:border-black";
const pillOn = "border-[#0a0a0a] bg-[#0a0a0a] text-white";

function snap(field: Field, raw: number): number {
  const clamped = Math.min(field.max, Math.max(field.min, raw));
  if (INTEGER_KEYS.includes(field.key)) return Math.round(clamped);
  return Number(clamped.toFixed(4));
}

/** Typed text that is a number inside the field's range. */
const inRange = (field: Field, text: string) => {
  const n = Number(text);
  return text.trim() !== "" && Number.isFinite(n) && n >= field.min && n <= field.max;
};

const unitLabel =(field: Field, n: number) =>
  field.unit === "$K" ? `$${n.toLocaleString("en-US")}K` : field.unit === "$" ? `$${n}` : field.unit === "%" ? `${n}%` : field.unit ? `${n} ${field.unit}` : n.toLocaleString("en-US");

function FieldControl({ field, value, onChange }: { field: Field; value: number; onChange: (n: number) => void }) {
  const id = useId();
  // While typing, keep the text as entered; commit when it parses inside the range, clamp on blur.
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (text: string) => {
    const n = Number(text);
    if (text.trim() !== "" && Number.isFinite(n)) onChange(snap(field, n));
    setDraft(null);
  };
  return (
    <div>
      <label htmlFor={`${id}-n`} className="text-fg block text-[14px] font-medium leading-snug">
        {field.label}
      </label>
      <div className="mt-1.5 flex items-center gap-2">
        <input
          id={`${id}-n`}
          type="number"
          inputMode="decimal"
          min={field.min}
          max={field.max}
          step="any"
          value={draft !== null && (Number(draft) === value || !inRange(field, draft)) ? draft : String(value)}
          onChange={(e) => {
            const text = e.currentTarget.value;
            setDraft(text);
            if (inRange(field, text)) onChange(snap(field, Number(text)));
          }}
          onBlur={(e) => commit(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit(e.currentTarget.value);
          }}
          className="border-line-strong text-fg w-[112px] rounded-lg border bg-white px-2.5 py-1.5 text-[14px] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]"
        />
        {field.unit && <span className="text-fg-low text-[13px]">{field.unit}</span>}
      </div>
      <input
        type="range"
        aria-label={`${field.label} slider`}
        aria-valuetext={unitLabel(field, value)}
        min={field.min}
        max={field.max}
        step={field.step}
        value={value}
        onChange={(e) => onChange(snap(field, Number(e.currentTarget.value)))}
        className="mt-2 w-full cursor-pointer accent-[#5078DC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2"
      />
      <div className="text-fg-low mt-0.5 flex justify-between text-[12px] tabular-nums" aria-hidden="true">
        <span>{unitLabel(field, field.min)}</span>
        <span>{unitLabel(field, field.max)}</span>
      </div>
    </div>
  );
}

export function ScenarioLab() {
  const [active, setActive] = useState<ViewId>("member");
  const [a, setA] = useState<Inputs>({ ...defaults });
  const [preset, setPreset] = useState<Preset | null>("base");
  const [showFields, setShowFields] = useState(false);
  const fieldsId = useId();
  const view = views.find((v) => v.id === active)!;
  const error = useMemo(() => {
    try {
      validate(a);
      return "";
    } catch (e) {
      return e instanceof Error ? e.message : "Invalid assumptions";
    }
  }, [a]);

  const set = (patch: Partial<Inputs>) => {
    setA((prev) => ({ ...prev, ...patch }));
    setPreset(null);
  };

  return (
    <div>
      {/* Presets and exports */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-fg-mid mr-1 text-[13px] font-medium">{labCopy.presets}</span>
        {(Object.keys(labCopy.presetNames) as Preset[]).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={preset === p}
            onClick={() => {
              setA(applyPreset(p));
              setPreset(p);
            }}
            className={`${pill} ${preset === p ? "border-[#3d63c4] bg-[#3d63c4] text-white" : pillOff}`}
          >
            {labCopy.presetNames[p]}
          </button>
        ))}
        <span className="mx-1 hidden h-6 w-px bg-[rgba(10,10,10,0.12)] sm:inline-block" aria-hidden="true" />
        <button
          type="button"
          onClick={() => {
            setA({ ...defaults });
            setPreset("base");
          }}
          className={`${pill} ${pillOff}`}
        >
          {labCopy.resetAll}
        </button>
        <button
          type="button"
          onClick={() => downloadCsv("scenario-assumptions.csv", ["Assumption", "Value"], Object.entries(a))}
          className={`${pill} ${pillOff}`}
        >
          {labCopy.exportAssumptions}
        </button>
      </div>

      {/* Views */}
      <nav aria-label="Model views" className="border-line mt-5 flex flex-wrap gap-2 border-y py-4">
        {views.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-pressed={active === v.id}
            onClick={() => setActive(v.id)}
            className={`${pill} ${active === v.id ? pillOn : pillOff}`}
          >
            {v.title}
          </button>
        ))}
      </nav>

      <div className="mt-6 max-w-3xl">
        <h3 className="font-display text-fg text-[clamp(22px,2.2vw,28px)] font-medium tracking-[-0.01em]">{view.title}</h3>
        <p className="text-fg-mid mt-1 text-[16px] leading-relaxed">{view.description}</p>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* Assumptions */}
        <aside
          aria-label={labCopy.assumptions}
          className="border-line rounded-2xl border bg-white p-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-120px)] lg:overflow-y-auto"
        >
          <div className="flex items-center justify-between gap-3">
            <h4 className="font-mono-display text-xs uppercase tracking-[0.08em] text-[#3d63c4]">{labCopy.assumptions}</h4>
            {/* Below desktop width the list folds away, so the results are not a long scroll down. */}
            <button
              type="button"
              aria-expanded={showFields}
              aria-controls={fieldsId}
              onClick={() => setShowFields((s) => !s)}
              className={`${pill} ${pillOff} min-h-9 px-3.5 text-[13px] lg:hidden`}
            >
              {showFields ? "Hide" : `Show ${view.fields.length}`}
            </button>
          </div>
          <div id={fieldsId} className={`${showFields ? "" : "hidden"} lg:block`}>
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
              {view.fields.map((field) => (
                <FieldControl key={field.key} field={field} value={a[field.key]} onChange={(n) => set({ [field.key]: n })} />
              ))}
            </div>
            <button
              type="button"
              onClick={() => set(Object.fromEntries(view.fields.map((fl) => [fl.key, defaults[fl.key]])))}
              className={`${pill} ${pillOff} mt-6`}
            >
              {labCopy.resetVisible}
            </button>
            <p className="text-fg-low mt-3 text-[12px] leading-relaxed">{labCopy.shared}</p>
          </div>
        </aside>

        {/* Outputs */}
        <div className="grid min-w-0 gap-4">
          {error ? (
            <p role="alert" className="rounded-2xl border border-[#e5aaaa] bg-[#fff0ef] px-4 py-3 text-[15px] text-[#8b2525]">
              {error}. {labCopy.invalid}
            </p>
          ) : (
            <Results view={active} a={a} />
          )}
        </div>
      </div>

      <p className="text-fg-low border-line mt-8 border-t pt-4 text-[13px] leading-relaxed">{labCopy.footer}</p>
    </div>
  );
}
