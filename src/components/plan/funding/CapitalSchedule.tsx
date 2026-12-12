"use client";

import { applyEdits, parseNumber } from "@/lib/plan/edit";
import { isCommercial, SEED_EVENT_ID, type FundingEvent, type PlanInputs } from "@/lib/plan/types";
import { pill, pillOff } from "@/components/scenario/chrome";
import { AssumptionFields, type AssumptionsContext } from "../assumptions/AssumptionsView";
import { Inline } from "../operating/Inline";
import { cellClass, headClass, tableClass, unique } from "../operating/shared";
import { FundingChoice } from "./FundingChoice";

/**
 * Capital schedule (FR-55, FR-61 U5): funding events with their status and
 * whether they enter cash, plus distributions and the reserve policy. A new
 * event starts proposed and left out of cash: including it is a decision.
 */

const STATUS: [FundingEvent["status"], string][] = [
  ["proposed", "Proposed"],
  ["committed", "Committed"],
  ["received", "Received"],
];

const parseRepayments = (text: string): { month: number; amount: number }[] | null => {
  const parts = text.split(",").map((t) => t.trim()).filter(Boolean);
  const out = parts.map((p) => {
    const [m, a] = p.split(":").map((x) => parseNumber(x ?? ""));
    return m === null || a === null || a === undefined ? null : { month: m, amount: a };
  });
  return out.some((x) => x === null) ? null : (out as { month: number; amount: number }[]);
};

export function CapitalSchedule({ inputs, context, onChange, requirement24 = null }: { inputs: PlanInputs; context: AssumptionsContext; onChange: (next: PlanInputs) => void; requirement24?: number | null }) {
  const events = inputs.financing.events;
  const distributions = inputs.financing.distributions;
  const ro = context.readOnly;

  const commit = (edits: [string, unknown][]): string | null => {
    const result = applyEdits(inputs, edits);
    if (!result.ok) return result.error;
    onChange(result.inputs);
    return null;
  };
  const at = (i: number, key: string) => `financing.events.${i}.${key}`;
  // Commercial mode with a fixed seed: the seed event's amount and month are the funding choice's, entered once.
  const shared = (i: number) => isCommercial(inputs) && inputs.commercial.funding.mode === "fixedSeed" && events[i].id === SEED_EVENT_ID;
  const numberAt = (i: number, key: string) => (text: string) => {
    const n = parseNumber(text);
    if (n === null) return "Enter a number";
    const also: [string, unknown][] = shared(i) && key === "proceeds" ? [["commercial.funding.seedAmount", n]] : shared(i) && key === "month" ? [["commercial.funding.seedMonth", n]] : [];
    return commit([[at(i, key), n], ...also]);
  };
  const setInstrument = (i: number, instrument: FundingEvent["instrument"]) => {
    const e = events[i];
    const base = { id: e.id, label: e.label, month: e.month, instrument, proceeds: e.proceeds, issuanceCosts: e.issuanceCosts, status: e.status, included: e.included };
    return commit([[`financing.events.${i}`, instrument === "debt" ? { ...base, ratePct: 0, interestLag: 0, repayments: [] } : base]]);
  };
  const addEvent = (instrument: FundingEvent["instrument"]) => {
    const e: FundingEvent = {
      id: unique(instrument, events.map((x) => x.id)),
      label: instrument === "debt" ? "New debt" : "New equity",
      month: 1,
      instrument,
      proceeds: 0,
      issuanceCosts: 0,
      status: "proposed",
      included: false,
      ...(instrument === "debt" ? { ratePct: 0, interestLag: 0, repayments: [] } : {}),
    };
    commit([["financing.events", [...events, e]]]);
  };
  const removeEvent = (i: number) => {
    if (!window.confirm(`Remove ${events[i].label}?`)) return;
    commit([["financing.events", events.filter((_, k) => k !== i)]]);
  };

  const select = "rounded-md border border-line-strong bg-white px-2 py-1 text-[13px] disabled:bg-[#f6f6f4]";
  return (
    <div className="space-y-5">
      {isCommercial(inputs) ? <FundingChoice inputs={inputs} requirement24={requirement24} context={context} onChange={onChange} /> : null}
      <div className="-mx-1 overflow-x-auto px-1">
        <table className={`${tableClass} min-w-[1120px]`}>
          <caption className="sr-only">Funding events</caption>
          <thead>
            <tr>
              {["Event", "Instrument", "Month", "Proceeds, $K", "Issuance costs, $K", "Status", "In cash", "Rate, %", "Interest paid after, months", "Repayments (month: $K)", ""].map((h, i) => (
                <th key={i} scope="col" className={h ? headClass : `${headClass} relative`}>
                  {h || <span className="sr-only">Remove</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {events.map((e, i) => (
              <tr key={e.id}>
                <td className={cellClass}>
                  <Inline value={e.label} label={`Funding event ${i + 1} name`} width="w-44" disabled={ro} onCommit={(t) => commit([[at(i, "label"), t]])} />
                </td>
                <td className={cellClass}>
                  <select aria-label={`${e.label}: instrument`} className={select} value={e.instrument} disabled={ro} onChange={(ev) => setInstrument(i, ev.currentTarget.value as FundingEvent["instrument"])}>
                    <option value="equity">Equity</option>
                    <option value="debt">Debt</option>
                  </select>
                </td>
                <td className={cellClass}>
                  <Inline value={String(e.month)} label={`${e.label}: month`} width="w-14" numeric disabled={ro} onCommit={numberAt(i, "month")} />
                </td>
                <td className={cellClass}>
                  <Inline value={String(e.proceeds)} label={`${e.label}: proceeds`} width="w-24" numeric disabled={ro} onCommit={numberAt(i, "proceeds")} />
                </td>
                <td className={cellClass}>
                  <Inline value={String(e.issuanceCosts)} label={`${e.label}: issuance costs`} width="w-20" numeric disabled={ro} onCommit={numberAt(i, "issuanceCosts")} />
                </td>
                <td className={cellClass}>
                  <select aria-label={`${e.label}: status`} className={select} value={e.status} disabled={ro} onChange={(ev) => commit([[at(i, "status"), ev.currentTarget.value]])}>
                    {STATUS.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </td>
                <td className={cellClass}>
                  <input type="checkbox" aria-label={`${e.label}: included in cash`} className="mt-1.5 h-4 w-4 accent-[#3d63c4]" checked={e.included} disabled={ro} onChange={(ev) => commit([[at(i, "included"), ev.currentTarget.checked]])} />
                </td>
                {e.instrument === "debt" ? (
                  <>
                    <td className={cellClass}>
                      <Inline value={String(e.ratePct ?? 0)} label={`${e.label}: interest rate`} width="w-14" numeric disabled={ro} onCommit={numberAt(i, "ratePct")} />
                    </td>
                    <td className={cellClass}>
                      <Inline value={String(e.interestLag ?? 0)} label={`${e.label}: months until interest is paid`} width="w-14" numeric disabled={ro} onCommit={numberAt(i, "interestLag")} />
                    </td>
                    <td className={cellClass}>
                      <Inline
                        value={(e.repayments ?? []).map((r) => `${r.month}: ${r.amount}`).join(", ")}
                        label={`${e.label}: repayments as month: amount, separated by commas`}
                        placeholder="36: 100, 48: 100"
                        width="w-44"
                        disabled={ro}
                        onCommit={(t) => {
                          const r = parseRepayments(t);
                          return r === null ? "Enter month: amount pairs, separated by commas" : commit([[at(i, "repayments"), r]]);
                        }}
                      />
                    </td>
                  </>
                ) : (
                  <td colSpan={3} className={`${cellClass} text-fg-mid`}>
                    Equity
                  </td>
                )}
                <td className={cellClass}>
                  {!ro ? (
                    <button type="button" className="text-[13px] underline" aria-label={`Remove ${e.label}`} onClick={() => removeEvent(i)}>
                      Remove
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {events.length === 0 ? <p className="text-[13px] text-fg-mid">No funding events. The Liquidity view shows what the plan needs without them.</p> : null}
      {!ro ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`${pill} ${pillOff} min-h-9 px-3.5 text-[13px]`} onClick={() => addEvent("equity")}>
            Add equity
          </button>
          <button type="button" className={`${pill} ${pillOff} min-h-9 px-3.5 text-[13px]`} onClick={() => addEvent("debt")}>
            Add debt
          </button>
        </div>
      ) : null}
      <p className="text-[13px] text-fg-mid">
        Only events marked In cash enter the statements. A new event starts proposed and outside cash. Issuance costs {inputs.policies.issuanceCosts === "expense" ? "are expensed" : "reduce paid-in capital"} under the plan&apos;s policy.
      </p>

      <div>
        <h3 className="text-[14px] font-medium">Distributions</h3>
        {distributions.length ? (
          <table className={`${tableClass} mt-2 max-w-md`}>
            <caption className="sr-only">Distributions</caption>
            <thead>
              <tr>
                {["Month", "Amount, $K", ""].map((h, i) => (
                  <th key={i} scope="col" className={h ? headClass : `${headClass} relative`}>
                    {h || <span className="sr-only">Remove</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {distributions.map((d, i) => (
                <tr key={i}>
                  <td className={cellClass}>
                    <Inline value={String(d.month)} label={`Distribution ${i + 1}: month`} width="w-14" numeric disabled={ro} onCommit={(t) => (parseNumber(t) === null ? "Enter a number" : commit([[`financing.distributions.${i}.month`, parseNumber(t)]]))} />
                  </td>
                  <td className={cellClass}>
                    <Inline value={String(d.amount)} label={`Distribution ${i + 1}: amount`} width="w-24" numeric disabled={ro} onCommit={(t) => (parseNumber(t) === null ? "Enter a number" : commit([[`financing.distributions.${i}.amount`, parseNumber(t)]]))} />
                  </td>
                  <td className={cellClass}>
                    {!ro ? (
                      <button type="button" className="text-[13px] underline" aria-label={`Remove distribution ${i + 1}`} onClick={() => commit([["financing.distributions", distributions.filter((_, k) => k !== i)]])}>
                        Remove
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-1 text-[13px] text-fg-mid">None planned.</p>
        )}
        {!ro ? (
          <button type="button" className="mt-2 text-[13px] underline" onClick={() => commit([["financing.distributions", [...distributions, { month: 60, amount: 0 }]]])}>
            Add a distribution
          </button>
        ) : null}
      </div>

      <div>
        <h3 className="mb-2 text-[14px] font-medium">Cash reserve</h3>
        <AssumptionFields groupId="financing" paths={["reserve.kind", "reserve.pct", "reserve.amount"]} inputs={inputs} context={context} onChange={onChange} />
      </div>
    </div>
  );
}
