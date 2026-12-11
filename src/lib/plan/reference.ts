/**
 * The locked historical reference, `v06-reference / investor-v4` (BP-01
 * FR-50, task 042). Its inputs live in a private package and, once uploaded,
 * in the plans table as the locked plan `reference`; none of its values are
 * in this repository.
 *
 * The reference runs the legacy definitions only: `network()` with its
 * simplified cash and its automatically sized raise, plus the phased
 * activation sensitivity. Its plan form (for cloning) uses the legacy
 * aggregate budget, costs paid in month, and one equity event in month 1 at
 * the legacy raise, labeled as sized by the legacy model.
 */

import { INVESTOR_ENGINE_VERSION, INVESTOR_KEYS, network, type InvestorInputs } from "@/lib/scenario/investor";
import { seedFromSet } from "./seed";
import type { PlanInputs, PlanScenario } from "./types";
import { PlanInputError, validateDriversInput } from "./validate";

export const REFERENCE_ID = "v06-reference";

export type ReferencePackage = {
  id: typeof REFERENCE_ID;
  engineVersion: string;
  version: string;
  /** The phased activation sensitivity: a patch over the inputs. */
  phased: Partial<InvestorInputs>;
  /** The historical planning estimate, for comparison only. */
  legacyEstimate: number;
  inputs: InvestorInputs;
};

export type ExpectedFigure = { id: string; value: number; decimals: number };

const VERSION_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}[a-z0-9-]{0,20}$/;

/** Checks a reference package. Messages name fields, never values. */
export function parseReference(raw: unknown): ReferencePackage {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new PlanInputError("reference", "must be an object");
  const r = raw as Record<string, unknown>;
  if (r.id !== REFERENCE_ID) throw new PlanInputError("reference.id", `must be ${REFERENCE_ID}`);
  if (r.engineVersion !== INVESTOR_ENGINE_VERSION) throw new PlanInputError("reference.engineVersion", `must be ${INVESTOR_ENGINE_VERSION}`);
  if (typeof r.version !== "string" || !VERSION_RE.test(r.version)) throw new PlanInputError("reference.version", "must be a dated version");
  if (typeof r.legacyEstimate !== "number" || !Number.isFinite(r.legacyEstimate) || r.legacyEstimate < 0) throw new PlanInputError("reference.legacyEstimate", "must be a nonnegative number");
  const inputs = validateDriversInput(r.inputs, "reference.inputs");
  if (!r.phased || typeof r.phased !== "object" || Array.isArray(r.phased)) throw new PlanInputError("reference.phased", "must be an object");
  const phased: Partial<InvestorInputs> = {};
  for (const [k, v] of Object.entries(r.phased)) {
    if (!(INVESTOR_KEYS as readonly string[]).includes(k)) throw new PlanInputError(`reference.phased.${k}`, "is not an engine input");
    phased[k as keyof InvestorInputs] = v as number;
  }
  validateDriversInput({ ...inputs, ...phased }, "reference.phased");
  return { id: REFERENCE_ID, engineVersion: r.engineVersion, version: r.version, phased, legacyEstimate: r.legacyEstimate, inputs };
}

const ANNUAL = ["launches", "live", "revenue", "delivery", "gross", "central", "launchExpense", "operating", "cashFlow", "ar", "exitFees"] as const;

/** Every reference figure by id, from the legacy definitions. */
export function referenceFigures(ref: ReferencePackage): Record<string, number> {
  const base = network(ref.inputs);
  const phased = network({ ...ref.inputs, ...ref.phased });
  const out: Record<string, number> = {};
  for (const key of ANNUAL) base.annual.forEach((y, i) => (out[`annual.${key}.y${i + 1}`] = y[key]));
  Object.assign(out, {
    "base.peak": base.peak,
    "base.raise": base.raise,
    "base.raise60": base.raise60,
    "base.cash24": base.cash24,
    "base.annual5.revenue": base.annual[4].revenue,
    "base.annual5.exitFees": base.annual[4].exitFees,
    "base.peak60": base.peak60,
    "base.after24Gap": base.after24Gap,
    "base.troughMonth": base.troughMonth,
    "phased.raise": phased.raise,
    "phased.raise60": phased.raise60,
    "phased.m24.contractedFees": phased.last24.contractedFees,
    "phased.m24.exitFees": phased.last24.exitFees,
    "phased.troughMonth": phased.troughMonth,
  });
  return out;
}

/** How close a figure must be: 1e-6 K, or half the last digit the source shows. */
export const tolerance = (f: ExpectedFigure) => Math.max(1e-6, 0.5 * 10 ** -f.decimals);

/** The reference as a plan, for the locked record and for cloning. */
export function referencePlan(ref: ReferencePackage): { inputs: PlanInputs; scenarios: PlanScenario[] } {
  const { inputs } = seedFromSet({ inputs: ref.inputs });
  const [equity] = inputs.financing.events;
  inputs.financing.events = [{ ...equity, id: "legacy-raise", label: "Initial financing (sized by the legacy model)" }];
  inputs.legacyEstimate = ref.legacyEstimate;
  return {
    inputs,
    scenarios: [
      { id: "base", label: "Reference", kind: "base", drivers: {} },
      { id: "phased", label: "Phased activation", kind: "downside", drivers: { ...ref.phased } },
    ],
  };
}
