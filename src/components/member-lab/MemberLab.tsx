"use client";

import { useId, useMemo, useState } from "react";
import { FieldControl } from "../scenario-lab/parts";
import { downloadCsv } from "../scenario-lab/format";
import {
  defaults,
  INTEGER_KEYS,
  LAW_ONLY,
  model,
  reconciledProfit,
  validate,
  validateWorkflow,
  WORKFLOW_KEYS,
  type Audience,
  type InputKey,
  type Inputs,
} from "./model";
import { monthlyHeaders, monthlyRaw, Results } from "./Results";
import { allFields, fieldsFor, labCopy, views, type ViewId } from "./views";

/**
 * The member scenario lab: five views over one set of shared assumptions,
 * for a law firm or a corporate legal department, with local CSV exports and
 * an explicit error when the assumptions conflict. State lives in the
 * component: nothing is sent, stored or tracked. The page and the modal
 * supply the title.
 */

const pill =
  "min-h-10 rounded-full border px-4 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const pillOff = "border-line-strong text-fg bg-white hover:border-black";
const pillOn = "border-[#0a0a0a] bg-[#0a0a0a] text-white";

const message = (fn: () => void) => {
  try {
    fn();
    return "";
  } catch (e) {
    return e instanceof Error ? e.message : "Invalid assumptions";
  }
};

export function MemberLab() {
  const [audience, setAudience] = useState<Audience>("law");
  const [active, setActive] = useState<ViewId>("summary");
  const [a, setA] = useState<Inputs>({ ...defaults.law });
  const [showFields, setShowFields] = useState(false);
  const fieldsId = useId();
  const view = views.find((v) => v.id === active)!;
  const fields = fieldsFor(view, audience);

  const memberError = useMemo(() => message(() => validate(a, audience)), [a, audience]);
  const workflowError = useMemo(() => message(() => validateWorkflow(a)), [a]);
  const error = active === "workflow" ? workflowError : memberError;
  const reconcile = audience === "law" && /partner profit/.test(memberError) ? reconciledProfit(a) : null;

  const set = (patch: Partial<Inputs>) => setA((prev) => ({ ...prev, ...patch }));

  // Switching member type loads that type's example and keeps the workflow inputs.
  const switchTo = (next: Audience) => {
    setAudience(next);
    setA((prev) => ({ ...defaults[next], ...Object.fromEntries(WORKFLOW_KEYS.map((k) => [k, prev[k]])) }));
  };

  const exportAssumptions = () =>
    downloadCsv(`member-assumptions-${audience}.csv`, ["Assumption", "Value", "Unit"], [
      ["Member type", labCopy.audienceNames[audience], ""],
      ...allFields
        .filter((fl) => audience === "law" || !(LAW_ONLY as InputKey[]).includes(fl.key))
        .map((fl) => [fl.label, a[fl.key], fl.unit]),
    ]);

  const exportMonthly = () => downloadCsv(`member-monthly-${audience}-usd-thousands.csv`, monthlyHeaders, monthlyRaw(model(a).rows));

  return (
    <div>
      {/* Member type and exports */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-fg-mid mr-1 text-[13px] font-medium">{labCopy.audience}</span>
        {(Object.keys(labCopy.audienceNames) as Audience[]).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={audience === m}
            onClick={() => switchTo(m)}
            className={`${pill} ${audience === m ? "border-[#3d63c4] bg-[#3d63c4] text-white" : pillOff}`}
          >
            {labCopy.audienceNames[m]}
          </button>
        ))}
        <span className="mx-1 hidden h-6 w-px bg-[rgba(10,10,10,0.12)] sm:inline-block" aria-hidden="true" />
        <button type="button" onClick={() => setA({ ...defaults[audience] })} className={`${pill} ${pillOff}`}>
          {labCopy.resetAll}
        </button>
        <button type="button" onClick={exportAssumptions} className={`${pill} ${pillOff}`}>
          {labCopy.exportAssumptions}
        </button>
        <button type="button" onClick={exportMonthly} disabled={memberError !== ""} className={`${pill} ${pillOff}`}>
          {labCopy.exportMonthly}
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
              {showFields ? "Hide" : `Show ${fields.length}`}
            </button>
          </div>
          <div id={fieldsId} className={`${showFields ? "" : "hidden"} lg:block`}>
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
              {fields.map((field) => (
                <FieldControl
                  key={field.key}
                  field={field}
                  integer={INTEGER_KEYS.includes(field.key)}
                  value={a[field.key]}
                  onChange={(n) => set({ [field.key]: n })}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => set(Object.fromEntries(fields.map((fl) => [fl.key, defaults[audience][fl.key]])))}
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
            <div role="alert" className="rounded-2xl border border-[#e5aaaa] bg-[#fff0ef] px-4 py-3 text-[15px] text-[#8b2525]">
              <p>
                {error}. {labCopy.invalid}
              </p>
              {reconcile !== null && (
                <button
                  type="button"
                  onClick={() => set({ profit: reconcile })}
                  className="mt-3 min-h-9 rounded-full border border-[#8b2525] bg-white px-3.5 text-[13px] font-medium text-[#8b2525] hover:bg-[#fff7f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]"
                >
                  Set partner profit to revenue minus expenses (${reconcile.toLocaleString("en-US")}K)
                </button>
              )}
            </div>
          ) : (
            <Results view={active} a={a} audience={audience} />
          )}
        </div>
      </div>

      <p className="text-fg-low border-line mt-8 border-t pt-4 text-[13px] leading-relaxed">{labCopy.footer}</p>
    </div>
  );
}
