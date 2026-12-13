/**
 * The Scenario Lab Wizard's pure logic (BP-03 tasks 040 to 042): the draft
 * the Wizard edits, the step list's input keys from the parameter catalog,
 * the outcome strip, the step flags and the review of every change.
 *
 * The draft is the inputs plus the scenario bar's selections. Nothing here
 * touches the lab: the Wizard holds the draft until the investor chooses Use,
 * and `generate` returns what the lab then applies (inputs and selections).
 * No React, no storage, no figures of its own: every number is an engine
 * output read through the report library's metric definitions.
 */
import { SUMMARY_HEADLINES } from "@/lib/reports/exhibits/summary";
import { msoReleasedHours } from "@/lib/reports/exhibits/mso-released-hours";
import { scaleLaunchFeasibility } from "@/lib/reports/exhibits/scale-launch-feasibility";
import { OPTION_AXES, optionsOf, type AxisOption, type AxisSet, type Selection } from "@/lib/scenario/axis-options";
import { CATALOG, catalogEntry, type OptionAxis } from "@/lib/scenario/catalog";
import { MIX_KEYS, type InvestorV5Inputs, type InvestorV5Key } from "@/lib/scenario/commercial/types";
import { applyAxisChange, axisDefaults, resolveInputs, stateFromInputs } from "@/lib/scenario/state";
import type { FieldSpec } from "../parts";
import type { ReportRun } from "./report-run";
import { AXIS_LABELS, type AxisChoice } from "./shell-state";

type Values = Record<string, number>;

// ----- The draft -----

/** What the Wizard edits: inputs and the axis selections. The lab is untouched until `generate`. */
export type WizardDraft = { inputs: Values; selection: Selection };

export type WizardAction =
  | { type: "set"; patch: Values }
  | { type: "axis"; axis: OptionAxis; id: string | null }
  | { type: "reset"; keys: readonly string[] }
  | { type: "clear" };

/** The draft a Wizard opens on: a copy of the lab's scenario, so edits never reach the lab's objects. */
export function openDraft(inputs: Values, selection: Selection): WizardDraft {
  return { inputs: { ...inputs }, selection: { profile: selection.profile, scenario: selection.scenario, investment: selection.investment } };
}

/** The selections' values with no changes of the investor's own: what a reset returns to. */
export function draftDefaults(set: AxisSet, draft: WizardDraft): Values {
  return axisDefaults(set, draft.selection) as unknown as Values;
}

/**
 * One edit to the draft. Choosing an option on an axis replaces that axis's
 * inputs with the option's values (the review lists what changed); the other
 * axes and the investor's other changes stay.
 */
export function wizardReducer(set: AxisSet, draft: WizardDraft, action: WizardAction): WizardDraft {
  switch (action.type) {
    case "set":
      return { ...draft, inputs: { ...draft.inputs, ...action.patch } };
    case "axis": {
      const state = stateFromInputs(set, draft.inputs as unknown as InvestorV5Inputs, draft.selection);
      const after = applyAxisChange(set, state, action.axis, action.id, true);
      return {
        selection: { profile: after.profile, scenario: after.scenario, investment: after.investment },
        inputs: resolveInputs(set, after) as unknown as Values,
      };
    }
    case "reset": {
      const d = draftDefaults(set, draft);
      return { ...draft, inputs: { ...draft.inputs, ...Object.fromEntries(action.keys.map((k) => [k, d[k]])) } };
    }
    case "clear":
      return { ...draft, inputs: { ...draftDefaults(set, draft) } };
  }
}

/** What Use hands the lab: the draft's inputs and selections, as new objects. */
export function generate(draft: WizardDraft): { inputs: Values; selection: Selection } {
  return { inputs: { ...draft.inputs }, selection: { ...draft.selection } };
}

/** The inputs that differ from the selections' values: the investor's own changes. */
export function ownChanges(set: AxisSet, draft: WizardDraft): InvestorV5Key[] {
  const d = draftDefaults(set, draft);
  return CATALOG.map((e) => e.id).filter((k) => draft.inputs[k] !== d[k]);
}

// ----- The steps -----

/** One input on a step: catalog fields, the network-size lever, the central-budget lever, the scenario bar's axes, or (step 1) a custom firm mix. */
export type WizardInput = { kind: "fields"; keys: readonly InvestorV5Key[] } | { kind: "network" } | { kind: "central" } | { kind: "axes" } | { kind: "mix" };

export type WizardStepDef = {
  id: "start" | "member" | "delivery" | "scale" | "capital" | "review";
  /** The catalog's `wizardStep`. */
  number: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  /** What the step decides, in one or two sentences. */
  explain: string;
  /** The inputs shown open. */
  primary: readonly WizardInput[];
  /** Catalog inputs marked "advanced" for this step's families, shown when expanded. */
  advancedExtra?: readonly InvestorV5Key[];
};

export const LAUNCH_KEYS = ["launches1", "launches2", "launches3", "launches4", "launches5"] as const;
const CENTRAL_KEYS = ["direct1", "direct2"] as const;

/** The input keys a step's primary inputs set (levers: the keys they write). */
export function primaryKeys(step: WizardStepDef): InvestorV5Key[] {
  return step.primary.flatMap((i): InvestorV5Key[] =>
    i.kind === "fields" ? [...i.keys] : i.kind === "network" ? [...LAUNCH_KEYS] : i.kind === "central" ? [...CENTRAL_KEYS] : i.kind === "mix" ? [...MIX_KEYS] : [],
  );
}

/**
 * The step's collapsed inputs: every catalog input with this step's number
 * that the primary inputs do not show, then the step's "advanced" families,
 * in catalog order.
 */
export function advancedKeys(step: WizardStepDef): InvestorV5Key[] {
  const shown = new Set<string>(step.primary.flatMap((i) => (i.kind === "fields" ? i.keys : [])));
  const own = CATALOG.filter((e) => e.wizardStep === step.number && !shown.has(e.id)).map((e) => e.id);
  return [...own, ...(step.advancedExtra ?? [])];
}

/** Every input key a step can change (primary and advanced). */
export function stepKeys(step: WizardStepDef): InvestorV5Key[] {
  return [...new Set([...primaryKeys(step), ...advancedKeys(step)])];
}

/** The scenario bar's axes the Wizard offers: the investment case only once R6 is released (decision M10). */
export function wizardAxes(choices: readonly AxisChoice[], showInvestment: boolean): AxisChoice[] {
  return choices.filter((c) => c.axis !== "investment" || showInvestment);
}

/** What choosing an option changes: the names of the inputs it sets, for step 1. */
export function optionSummary(option: AxisOption | undefined, max = 4): string {
  if (!option) return "The published values, with no option applied.";
  const names = Object.keys(option.inputs).map((k) => catalogEntry(k)?.name ?? k);
  if (!names.length) return "Keeps the published values.";
  const shown = names.slice(0, max).map((n) => n.charAt(0).toLowerCase() + n.slice(1));
  const more = names.length - shown.length;
  return `Sets ${shown.join(", ")}${more > 0 ? ` and ${more} more` : ""}.`;
}

// ----- The custom firm mix (engine 05.04) -----

export { MIX_KEYS };

/** The sizes the draft has terms for: Medium always (the base terms), Small and Large when the set gives their terms. */
export function mixSizesAvailable(inputs: object): { small: boolean; large: boolean } {
  const fs = (inputs as { firmSizes?: { small?: object; large?: object } }).firmSizes;
  return { small: !!fs?.small && Object.keys(fs.small).length > 0, large: !!fs?.large && Object.keys(fs.large).length > 0 };
}

/**
 * The inline error for a custom firm mix, or null when it is valid: the three
 * shares must add up to 100%, and a size the set has no terms for cannot
 * have a share.
 */
export function mixError(inputs: Values, available = mixSizesAvailable(inputs)): string | null {
  const parts = MIX_KEYS.map((k) => inputs[k]);
  if (parts.some((n) => typeof n !== "number" || !Number.isFinite(n) || n < 0 || n > 100)) return "Enter each share as a percentage from 0 to 100.";
  const sum = parts.reduce((s, n) => s + n, 0);
  if (Math.abs(sum - 100) > 1e-9) return `The three shares must add up to 100%; they add up to ${Number(sum.toFixed(2))}%.`;
  if (inputs.mixSmall > 0 && !available.small) return "This scenario has no small firm terms, so small firms cannot have a share.";
  if (inputs.mixLarge > 0 && !available.large) return "This scenario has no large firm terms, so large firms cannot have a share.";
  return null;
}

// ----- The outcome strip -----

/** The strip's figures (design: year-5 revenue, EBITDA, cash trough and required capital), from R0's headline metrics. */
export const STRIP_METRICS = ["revenue5", "ebitda5", "trough", "raise"] as const;

export type StripItem = { id: string; label: string; text: string };

const metric = (id: string) => SUMMARY_HEADLINES.find((h) => h.metric.metricId === id)!.metric;

/** The strip for one engine run, or null when the inputs cannot be calculated. */
export function outcomeStrip(run: ReportRun): StripItem[] | null {
  if (!run.result) return null;
  const r = run.result;
  return STRIP_METRICS.map((id) => {
    const m = metric(id);
    const v = m.read(r);
    return { id, label: m.label, text: v === null || !Number.isFinite(v) ? (m.empty ?? "Not available") : m.format(v) };
  });
}

// ----- Flags -----

/**
 * Warnings a step shows. They never block: unsupported savings (delivery),
 * a funnel that cannot fill the launch plan (scale) and negative cash
 * (capital) are shown, not hidden or plugged. The wording is the exhibits'
 * own conclusions where one exists.
 */
export function stepFlags(stepId: WizardStepDef["id"], inputs: Values, run: ReportRun): string[] {
  if (!run.result) return [];
  const r = run.result;
  const out: string[] = [];
  // Unsupported savings: delivery cost is planned to fall with productivity while the productivity example realizes no cash.
  if ((stepId === "delivery" || stepId === "review") && inputs.costDecline > 0 && r.workflow.realized <= 0)
    out.push(`Savings not supported: delivery cost is planned to fall with productivity, but the productivity example realizes no cash savings. ${msoReleasedHours.conclusion(r)}`);
  if ((stepId === "scale" || stepId === "review") && r.acquisition.launchFeasibility.anyShortfall) out.push(scaleLaunchFeasibility.conclusion(r));
  if ((stepId === "capital" || stepId === "review") && r.network.funding.troughCash < 0)
    out.push(
      `Cash falls below zero: the lowest balance is ${metric("trough").format(r.network.funding.troughCash)}. You can still use this scenario; the reports show the shortfall.`,
    );
  return out;
}

// ----- The review -----

export type ChangeRow = { key: InvestorV5Key; name: string; axis: string; before: string; after: string; default: string };
export type SelectionRow = { axis: OptionAxis; label: string; before: string; after: string };

const AXIS_NAMES: Record<string, string> = { profile: "Firm mix", scenario: "Business scenario", investment: "Investment case", base: "Approved set" };

/** A value with its field's unit, e.g. "$1,200K", "8%", "6 months". */
export function formatValue(field: FieldSpec | undefined, n: number): string {
  if (n === undefined || n === null || !Number.isFinite(n)) return "Not set";
  const u = field?.unit ?? "";
  const s = n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return u === "$K" ? `$${s}K` : u === "$" ? `$${s}` : u === "%" ? `${s}%` : u ? `${s} ${u}` : s;
}

/**
 * Every input the Wizard changed against the scenario it started from, by
 * catalog name and in catalog order, with the default for the draft's
 * selections beside it.
 */
export function wizardChanges(set: AxisSet, start: WizardDraft, draft: WizardDraft, fields: Map<string, FieldSpec>): ChangeRow[] {
  const d = draftDefaults(set, draft);
  return CATALOG.filter((e) => draft.inputs[e.id] !== start.inputs[e.id]).map((e) => ({
    key: e.id,
    name: e.name,
    axis: AXIS_NAMES[e.axis],
    before: formatValue(fields.get(e.id), start.inputs[e.id]),
    after: formatValue(fields.get(e.id), draft.inputs[e.id]),
    default: formatValue(fields.get(e.id), d[e.id]),
  }));
}

/** The scenario bar selections the Wizard changed, by label. */
export function selectionChanges(set: AxisSet, start: Selection, next: Selection): SelectionRow[] {
  const label = (axis: OptionAxis, id: string | null) => (id === null ? "Not selected" : (optionsOf(set, axis).find((o) => o.id === id)?.label ?? id));
  return OPTION_AXES.filter((a) => start[a] !== next[a]).map((axis) => ({ axis, label: AXIS_LABELS[axis], before: label(axis, start[axis]), after: label(axis, next[axis]) }));
}

/** Whether Generate may run: only on inputs the engine accepts. Negative cash is allowed (a warning). */
export const canGenerate = (run: ReportRun): boolean => run.error === null;
