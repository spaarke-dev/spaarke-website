/**
 * Assurance and productivity in a commercial-mode plan (BP-02 task 092): the
 * one figure set the Operating plan, the reports and the workbook all read.
 *
 * Until operations supply service records, the plan has one delivery service
 * derived from its readiness and retirement lags (Ralph, 2026-12-11), so the
 * costs are those the cost lines already give; the readiness schedule shows
 * which live cohorts are past each gate. The ledger reads the workflow
 * inputs and is analysis: nothing in it reaches the statements. Pure.
 */
import { assuranceBlockers, proxyService, readinessCounts, type ServiceAssurance } from "@/lib/scenario/commercial/assurance";
import { workflowLedger, type WorkflowLedger } from "@/lib/scenario/commercial/productivity";
import type { OperatingMonth, PlanInputsV2 } from "./types";

export type PlanAssurance = {
  service: ServiceAssurance;
  /** Live cohorts by readiness, each month. */
  notReady: number[];
  accepted: number[];
  retired: number[];
  /** Resource-floor top-up and assurance cost in delivery cost, each month (already in the statements). */
  floorAndAssurance: number[];
  blockers: string[];
  ledger: WorkflowLedger;
};

export function planAssurance(inputs: PlanInputsV2, operating: readonly OperatingMonth[]): PlanAssurance {
  const service = proxyService(inputs.commercial.floors, inputs.commercial.assurance);
  const counts = readinessCounts(
    operating.map((m) => m.launched),
    service,
  );
  return {
    service,
    ...counts,
    floorAndAssurance: operating.map((m) => m.commercial?.costs.assurance ?? 0),
    blockers: assuranceBlockers([service]),
    ledger: workflowLedger(inputs.operating.drivers),
  };
}
