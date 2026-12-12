/**
 * Editing plan inputs by path (BP-01 FR-61, task 051). A path names one input,
 * such as "tax.ratePct" or "financing.events.0.proceeds". An edit is applied
 * to a copy and kept only if the whole plan still passes the server's
 * validator, so the browser refuses exactly what a save would refuse.
 * Messages name rules, never figures.
 */

import { PlanInputError, validatePlanInputs } from "./validate";
import { isCommercial, REQUIRED_FOR_APPROVAL, type PlanInputs } from "./types";

export type EditResult = { ok: true; inputs: PlanInputs } | { ok: false; error: string };

/** The value at a path, or undefined when any step is missing (a null opening balance, a removed event). */
export function getAt(inputs: PlanInputs, path: string): unknown {
  let v: unknown = inputs;
  for (const key of path.split(".")) {
    if (v === null || typeof v !== "object") return undefined;
    v = (v as Record<string, unknown>)[key];
  }
  return v;
}

/** A copy with the value at a path replaced; every step but the last must exist. */
export function setAt(inputs: PlanInputs, path: string, value: unknown): PlanInputs {
  const copy = structuredClone(inputs);
  const keys = path.split(".");
  let v: unknown = copy;
  for (const key of keys.slice(0, -1)) {
    v = (v as Record<string, unknown>)[key];
    if (v === null || typeof v !== "object") throw new Error(`No input at ${path}`);
  }
  (v as Record<string, unknown>)[keys[keys.length - 1]] = value;
  return copy;
}

function ruleOf(err: unknown): string {
  if (err instanceof PlanInputError) {
    const prefix = `${err.path}: `;
    const rule = err.message.startsWith(prefix) ? err.message.slice(prefix.length) : err.message;
    return rule.charAt(0).toUpperCase() + rule.slice(1);
  }
  return (err as Error).message;
}

/** Check a whole plan; null when it is valid. */
export function checkInputs(inputs: PlanInputs): string | null {
  try {
    validatePlanInputs(inputs);
    return null;
  } catch (err) {
    return ruleOf(err);
  }
}

/**
 * Apply several path edits together (a share and the share that balances it,
 * say), or refuse them all with the validator's rule.
 */
export function applyEdits(inputs: PlanInputs, edits: [path: string, value: unknown][]): EditResult {
  let next = inputs;
  try {
    for (const [path, value] of edits) next = setAt(next, path, value);
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
  const error = checkInputs(next);
  return error ? { ok: false, error } : { ok: true, inputs: next };
}

/** Parse a typed number; empty or non-numeric text is refused. */
export function parseNumber(text: string): number | null {
  const t = text.replace(/,/g, "").trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The paths, of those given, whose values differ between two versions. */
export function changedPaths(paths: string[], a: PlanInputs, b: PlanInputs): string[] {
  return paths.filter((p) => !same(getAt(a, p), getAt(b, p)));
}

/** What blocks approval: a required input, or (commercial mode) the inputs flagged illustrative. */
export type Requirement = { path: (typeof REQUIRED_FOR_APPROVAL)[number] | "illustrative"; message: string; anchor: string };

const REQUIREMENT_TEXT: Record<(typeof REQUIRED_FOR_APPROVAL)[number], string> = {
  fiscalStart: "Set the fiscal start month.",
  openingBalances: "Enter the opening balances.",
  "tax.reviewed": "Finance must review the tax approach, on or off.",
  "policies.revenueBasis": "Decide whether revenue is reported gross or net.",
};

const ANCHOR: Record<(typeof REQUIRED_FOR_APPROVAL)[number], string> = {
  fiscalStart: "fiscalStart",
  openingBalances: "openingBalances.cash",
  "tax.reviewed": "tax.reviewed",
  "policies.revenueBasis": "policies.revenueBasis",
};

/** What still blocks approval (FR-59), in the order the plan's contract lists it. */
export function missingForApproval(inputs: PlanInputs): Requirement[] {
  const missing = (path: (typeof REQUIRED_FOR_APPROVAL)[number]): boolean => {
    switch (path) {
      case "fiscalStart":
        return inputs.fiscalStart === null;
      case "openingBalances":
        return inputs.openingBalances === null;
      case "tax.reviewed":
        return !inputs.tax.reviewed;
      case "policies.revenueBasis":
        return inputs.policies.revenueBasis === "unresolved";
    }
  };
  const out: Requirement[] = REQUIRED_FOR_APPROVAL.filter(missing).map((path) => ({ path, message: REQUIREMENT_TEXT[path], anchor: ANCHOR[path] }));
  // Material inputs flagged illustrative block approval until each is confirmed (BP-02 task 085).
  if (isCommercial(inputs) && inputs.illustrative.length) {
    const n = inputs.illustrative.length;
    out.push({ path: "illustrative", message: `Confirm ${n === 1 ? "the input" : `the ${n} inputs`} flagged illustrative, or replace ${n === 1 ? "it" : "them"} with confirmed figures.`, anchor: inputs.illustrative[0] });
  }
  return out;
}
