"use client";

import { useId, useState } from "react";
import { defaults, fieldValue, labCopy, scenarios, snap, type ScenarioId, type Values } from "./scenarios";

/**
 * The scenario lab: four independent models behind a model switch. Each keeps
 * its own assumptions while the reader moves between them, and reset changes
 * only the model in view. State lives in the component: nothing is sent,
 * stored or tracked. The page and the modal supply the title.
 */
export function ScenarioLab() {
  const id = useId();
  const [active, setActive] = useState<ScenarioId>("portfolio");
  const [state, setState] = useState<Record<ScenarioId, Values>>(defaults);
  const s = scenarios.find((x) => x.id === active)!;
  const v = state[active];
  const changed = s.fields.some((field) => v[field.key] !== field.initial);
  const metrics = s.metrics(v);

  return (
    <div>
      <nav aria-label="Model selection" className="flex flex-wrap gap-2">
        {scenarios.map((x) => {
          const on = x.id === active;
          return (
            <button
              key={x.id}
              type="button"
              aria-pressed={on}
              onClick={() => setActive(x.id)}
              className={`min-h-11 rounded-full border px-4 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 ${
                on ? "border-[#0a0a0a] bg-[#0a0a0a] text-white" : "border-line-strong text-fg bg-white hover:border-black"
              }`}
            >
              {x.title}
            </button>
          );
        })}
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
        {/* Assumptions */}
        <div className="border-line rounded-2xl border bg-white p-5 md:p-8">
          <h3 className="font-display text-fg text-[20px] font-medium">{s.title}</h3>
          <p className="text-fg-mid mt-1 text-[15px]">{s.description}</p>
          <div className="mt-6 space-y-6">
            {s.fields.map((field) => {
              const inputId = `${id}-${s.id}-${field.key}`;
              const shown = fieldValue(field.unit, v[field.key]);
              return (
                <div key={inputId}>
                  <div className="flex items-baseline justify-between gap-4">
                    <label htmlFor={inputId} className="text-fg text-[15px] font-medium">
                      {field.label}
                    </label>
                    <output htmlFor={inputId} className="font-display text-fg whitespace-nowrap text-[18px] font-semibold tabular-nums">
                      {shown}
                    </output>
                  </div>
                  <input
                    id={inputId}
                    type="range"
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    value={v[field.key]}
                    aria-valuetext={shown}
                    onChange={(e) => {
                      const n = snap(field, Number(e.currentTarget.value));
                      setState((prev) => ({ ...prev, [s.id]: { ...prev[s.id], [field.key]: n } }));
                    }}
                    className="mt-2.5 w-full cursor-pointer accent-[#5078DC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2"
                  />
                  <div className="text-fg-low mt-1 flex justify-between text-xs tabular-nums" aria-hidden="true">
                    <span>{fieldValue(field.unit, field.min)}</span>
                    <span>{fieldValue(field.unit, field.max)}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setState((prev) => ({ ...prev, [s.id]: defaults()[s.id] }))}
            disabled={!changed}
            className="border-line-strong text-fg mt-8 inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-medium hover:border-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] disabled:cursor-default disabled:opacity-40"
          >
            {labCopy.reset}
          </button>
        </div>

        {/* Results */}
        <div>
          <div aria-live="polite" aria-atomic="true" className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
            {metrics.map((m, i) => (
              <div
                key={m.label}
                className={`rounded-2xl p-5 ${i === 0 ? "bg-[#0a0a0a] text-white" : "border-line border bg-white"}`}
              >
                <p className={`text-[13px] leading-snug ${i === 0 ? "text-white/70" : "text-fg-mid"}`}>{m.label}</p>
                <p className="font-display mt-2 break-words text-[clamp(24px,2.4vw,32px)] font-semibold tabular-nums tracking-[-0.02em]">
                  {m.value}
                </p>
              </div>
            ))}
          </div>

          <h3 className="font-mono-display mt-10 text-xs uppercase tracking-[0.08em] text-[#3d63c4]">{labCopy.method}</h3>
          <ul className="text-fg-mid mt-3 space-y-2 text-[14px] leading-relaxed">
            {s.method.map((a) => (
              <li key={a} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-[#5078DC]" />
                <span>{a}</span>
              </li>
            ))}
          </ul>
          <p className="text-fg-low mt-6 text-[13px] leading-relaxed">{s.note}</p>
          <p className="text-fg-low mt-3 text-[13px] leading-relaxed">{labCopy.independent}</p>
        </div>
      </div>
    </div>
  );
}
