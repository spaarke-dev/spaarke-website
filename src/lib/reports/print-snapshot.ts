/**
 * Opening a stored Print Analysis (BP-03 task 051). Server-only: it verifies
 * the snapshot with the snapshot module (node:crypto).
 *
 * A stored print reprints only when it can be reproduced exactly: it was
 * printed on this engine version (a snapshot is never recalculated on a newer
 * engine silently, commercial-v2 C1), its inputs hash to the stored input
 * hash, and recalculating them gives the stored output hash. The result it
 * returns is that recalculation, proven equal to the stored outputs.
 */
import { calculate, INVESTOR_V5_ENGINE_VERSION, type InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { verifySnapshot } from "./snapshot";

export type StoredPrint = { engineVersion: string; inputs: unknown; inputHash: string; outputHash: string };

export type OpenedPrint = { ok: true; inputs: InvestorV5Inputs; result: InvestorV5Outputs } | { ok: false; reason: "engine" | "verify"; message: string };

export const PRINT_REFUSALS = {
  missing: "This printed analysis was not found. Print it again from the Scenario Lab.",
  engine: "This analysis was printed under an earlier version of the model, so it cannot be reproduced exactly. Print it again from the Scenario Lab.",
  verify: "This printed analysis could not be verified, so its figures are not shown. Print it again from the Scenario Lab.",
} as const;

export function openPrintSnapshot(stored: StoredPrint, engineVersion = INVESTOR_V5_ENGINE_VERSION, recalc: (i: InvestorV5Inputs) => InvestorV5Outputs = calculate): OpenedPrint {
  if (stored.engineVersion !== engineVersion) return { ok: false, reason: "engine", message: PRINT_REFUSALS.engine };
  const inputs = stored.inputs as InvestorV5Inputs;
  let verified = false;
  try {
    verified = !!inputs && typeof inputs === "object" && verifySnapshot({ inputs, inputHash: stored.inputHash, outputHash: stored.outputHash }, recalc);
  } catch {
    verified = false;
  }
  if (!verified) return { ok: false, reason: "verify", message: PRINT_REFUSALS.verify };
  return { ok: true, inputs, result: recalc(inputs) };
}
