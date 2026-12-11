"use client";

import { useState } from "react";
import type { PlanView } from "@/lib/plan/overview";
import type { PlanInputs, PlanScenario } from "@/lib/plan/types";
import { ErrorAlert, pill, pillOff, pillOn } from "@/components/scenario/chrome";
import type { AssumptionsContext } from "../assumptions/AssumptionsView";
import { CapitalSchedule } from "./CapitalSchedule";
import { Liquidity } from "./Liquidity";
import { Sensitivities } from "./Sensitivities";

/**
 * The Funding view (BP-01 FR-55, FR-57, FR-61 U5): the capital schedule,
 * liquidity and sensitivities. The capital schedule edits the plan; the
 * other two read the result for the chosen scenario.
 */

const SUBVIEWS = [
  { id: "capital", title: "Capital schedule" },
  { id: "liquidity", title: "Liquidity" },
  { id: "sensitivities", title: "Sensitivities" },
] as const;
type SubviewId = (typeof SUBVIEWS)[number]["id"];

export function FundingView({
  inputs,
  result,
  error,
  scenario,
  context,
  onChange,
}: {
  inputs: PlanInputs;
  result: PlanView | null;
  error: string | null;
  scenario: PlanScenario | undefined;
  context: AssumptionsContext;
  onChange: (next: PlanInputs) => void;
}) {
  const [sub, setSub] = useState<SubviewId>("liquidity");
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Funding" className="flex flex-wrap gap-2">
        {SUBVIEWS.map((v) => (
          <button key={v.id} type="button" role="tab" id={`fd-tab-${v.id}`} aria-selected={sub === v.id} aria-controls={`fd-panel-${v.id}`} className={`${pill} ${sub === v.id ? pillOn : pillOff} min-h-9 px-3.5 text-[13px]`} onClick={() => setSub(v.id)}>
            {v.title}
          </button>
        ))}
      </div>
      <section role="tabpanel" id={`fd-panel-${sub}`} aria-labelledby={`fd-tab-${sub}`} className="min-w-0">
        {sub === "capital" ? (
          <CapitalSchedule inputs={inputs} context={context} onChange={onChange} requirement24={scenario || !result ? null : result.funding.requirement24} />
        ) : !result ? (
          <ErrorAlert message="This scenario cannot be calculated" hint={error ?? "Check its inputs."} />
        ) : sub === "liquidity" ? (
          <Liquidity inputs={inputs} result={result} />
        ) : (
          <Sensitivities inputs={inputs} result={result} scenario={scenario} />
        )}
      </section>
    </div>
  );
}
