"use client";
/**
 * Stage 7 of the Scenario Builder, "Your Investment Analysis" (task 112).
 * The props are the contract between the Builder shell (task 111) and this
 * stage; task 112 replaces the body.
 */
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import type { Audience } from "@/lib/reports/types";
import type { ReportRun } from "@/components/scenario/investor/report-run";

export type ReviewStageProps = {
  /** The Builder's draft scenario and its engine run (the one state). */
  inputs: InvestorV5Inputs;
  run: ReportRun;
  /** What the selections set (presets plus the segment's launch plan): changes are measured against it. */
  baseline: InvestorV5Inputs;
  /** The published (approved set) inputs, for "differences from the published scenario". */
  published: InvestorV5Inputs;
  /** The scenario's name, e.g. "Mix · Premium · Bottom-up". */
  scenarioLabel: string;
  audience: Audience;
  /** Opens a stage, optionally with one input focused. */
  onRevise: (stage: number, key?: string) => void;
  /** Applies the draft and opens the Executive Financial Summary. */
  onViewAnalysis: () => void;
  /** Applies the draft and stores a Standard Print Analysis from the same snapshot; absent when printing is not offered. */
  onGenerate?: () => void;
  generating?: boolean;
};

export function ReviewStage(props: ReviewStageProps) {
  return (
    <div data-builder-review="">
      <button type="button" onClick={props.onViewAnalysis}>
        View Financial Analysis
      </button>
      {props.onGenerate && (
        <button type="button" onClick={props.onGenerate} disabled={props.generating}>
          Generate Financial Presentation
        </button>
      )}
    </div>
  );
}
