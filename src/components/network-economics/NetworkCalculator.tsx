"use client";

import { useId, useState } from "react";
import { BOUNDS, DEFAULTS, calculateNetwork, type NetworkInputs } from "./model";
import { millions } from "./format";
import { networkEconomics as copy } from "./content";

const BLUE = "#5078DC";

const CONTROLS: { key: keyof NetworkInputs; format: (v: number) => string }[] = [
  { key: "members", format: (v) => String(v) },
  { key: "annualRevenuePerMember", format: (v) => millions(v, 1) },
  { key: "grossMarginPercent", format: (v) => `${v}%` },
];

/**
 * The calculator itself: three native range inputs, three live results, the
 * gross profit and delivery cost bar, reset, the assumptions and the
 * disclaimer. The page and the modal supply the title. Ids come from useId,
 * so more than one can sit on a page.
 */
export function NetworkCalculator() {
  const id = useId();
  const [inputs, setInputs] = useState<NetworkInputs>(DEFAULTS);
  const result = calculateNetwork(inputs);
  const margin = inputs.grossMarginPercent;
  const changed = (Object.keys(DEFAULTS) as (keyof NetworkInputs)[]).some((k) => inputs[k] !== DEFAULTS[k]);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
      {/* Assumptions */}
      <div className="border-line rounded-2xl border bg-white p-6 md:p-8">
        <h3 className="font-mono-display text-xs uppercase tracking-[0.08em] text-[#3d63c4]">Assumptions</h3>
        <div className="mt-6 space-y-7">
          {CONTROLS.map((c) => {
            const b = BOUNDS[c.key];
            const inputId = `${id}-${c.key}`;
            return (
              <div key={c.key}>
                <div className="flex items-baseline justify-between gap-4">
                  <label htmlFor={inputId} className="text-fg text-[15px] font-medium">
                    {copy.labels[c.key]}
                  </label>
                  <output htmlFor={inputId} className="font-display text-fg text-[20px] font-semibold tabular-nums">
                    {c.format(inputs[c.key])}
                  </output>
                </div>
                <input
                  id={inputId}
                  type="range"
                  min={b.min}
                  max={b.max}
                  step={b.step}
                  value={inputs[c.key]}
                  aria-valuetext={c.format(inputs[c.key])}
                  onChange={(e) => {
                    const value = Number(e.currentTarget.value);
                    setInputs((prev) => ({ ...prev, [c.key]: value }));
                  }}
                  className="mt-3 w-full cursor-pointer accent-[#5078DC]"
                />
                <div className="text-fg-low mt-1 flex justify-between text-xs tabular-nums" aria-hidden="true">
                  <span>{c.format(b.min)}</span>
                  <span>{c.format(b.max)}</span>
                </div>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setInputs(DEFAULTS)}
          disabled={!changed}
          className="border-line-strong text-fg mt-8 inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-medium hover:border-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] disabled:cursor-default disabled:opacity-40"
        >
          {copy.reset}
        </button>
      </div>

      {/* Results */}
      <div>
        <div aria-live="polite" aria-atomic="true" className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
          {(["revenue", "grossProfit", "deliveryCost"] as const).map((k) => (
            <div key={k} className={`rounded-2xl p-5 ${k === "revenue" ? "bg-[#0a0a0a] text-white" : "border-line border bg-white"}`}>
              <p className={`text-[13px] ${k === "revenue" ? "text-white/70" : "text-fg-mid"}`}>{copy.results[k]}</p>
              <p className="font-display mt-2 text-[clamp(26px,2.6vw,34px)] font-semibold tabular-nums tracking-[-0.02em]">
                {millions(result[k], k === "revenue" ? 1 : 2)}
              </p>
            </div>
          ))}
        </div>

        <div
          role="img"
          aria-label={`Revenue composition: gross profit ${margin} percent, delivery cost ${100 - margin} percent`}
          className="mt-6 flex h-4 overflow-hidden rounded-full bg-[rgba(10,10,10,0.08)]"
        >
          <div style={{ width: `${margin}%`, background: BLUE }} className="transition-[width] duration-200" />
          <div style={{ width: `${100 - margin}%` }} className="bg-[rgba(10,10,10,0.22)]" />
        </div>
        <div className="text-fg-mid mt-2 flex justify-between text-[13px] tabular-nums" aria-hidden="true">
          <span>
            <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: BLUE }} />
            Gross profit {margin}%
          </span>
          <span>
            <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-[rgba(10,10,10,0.22)] align-middle" />
            Delivery cost {100 - margin}%
          </span>
        </div>

        <h3 className="font-mono-display mt-10 text-xs uppercase tracking-[0.08em] text-[#3d63c4]">How it is calculated</h3>
        <ul className="text-fg-mid mt-3 space-y-2 text-[14px] leading-relaxed">
          {copy.assumptions.map((a) => (
            <li key={a} className="flex gap-2.5">
              <span aria-hidden="true" className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-[#5078DC]" />
              <span>{a}</span>
            </li>
          ))}
        </ul>
        <p className="text-fg-low mt-6 text-[13px] leading-relaxed">{copy.disclaimer}</p>
      </div>
    </div>
  );
}
