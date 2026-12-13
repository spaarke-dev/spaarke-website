/**
 * The Scenario Lab shell's pure logic (BP-03 task 034): which reports a
 * viewer may open, how a link selects a report and a model, the scenario bar's
 * axes, and the axis-change flow that asks before replacing overrides.
 *
 * No React, no storage, no figures: the lab workspace calls these and renders
 * the result. Tested in shell-state.test.ts.
 */
import { INVESTOR_REPORTS, reportForModel } from "@/lib/reports/reports";
import type { ReportDef } from "@/lib/reports/types";
import { OPTION_AXES, optionsOf, visibleOptions, type AxisOption, type AxisSet, type Selection, type Viewer } from "@/lib/scenario/axis-options";
import { catalogEntry, type OptionAxis } from "@/lib/scenario/catalog";
import type { InvestorV5Inputs, InvestorV5Key } from "@/lib/scenario/commercial/types";
import { applyAxisChange, axisChangeDiff, resolveInputs, stateFromInputs, type ScenarioState } from "@/lib/scenario/state";
import { INVESTOR_VIEW_IDS } from "./views";

export type { Selection, Viewer };

/** The report the lab opens on (design: the summary is the default). */
export const DEFAULT_REPORT = "summary";

// ----- Reports -----

/** The reports a viewer may open, in display order: R0 to R5 for investors; R6 too for staff (decision M6). */
export function reportsFor(viewer: Viewer): ReportDef[] {
  return INVESTOR_REPORTS.filter((r) => r.audiences.includes(viewer));
}

export function reportById(id: string | null | undefined, viewer: Viewer): ReportDef | null {
  return reportsFor(viewer).find((r) => r.reportId === id) ?? null;
}

const isModel = (id: string | null | undefined): id is string => !!id && (INVESTOR_VIEW_IDS as readonly string[]).includes(id);

/** What a link selects: a report, and the evidence model to show expanded (null: the report's first). */
export type LabLink = { report: string; model: string | null };

type Params = { get(name: string): string | null };

/**
 * Reads `?report=`, the legacy `?view=<model>` and `?exhibit=<id>`.
 * - `report` names a report the viewer may open; with a `view` that is one of
 *   its evidence models, that model opens expanded.
 * - `view` alone (every lab link before reports) opens the report that owns
 *   the model as evidence, with the model expanded; all eleven ids keep working.
 * - `exhibit` opens the report that lists the exhibit.
 * Anything unknown or not the viewer's falls back to the summary, never an error.
 */
export function parseLabLink(params: Params, viewer: Viewer): LabLink {
  const view = params.get("view");
  const model = isModel(view) ? view : null;
  const named = reportById(params.get("report"), viewer);
  if (named) return { report: named.reportId, model: model && named.evidence.includes(model) ? model : null };
  if (model) {
    const owner = reportById(reportForModel(model), viewer);
    if (owner) return { report: owner.reportId, model };
  }
  const exhibit = params.get("exhibit");
  if (exhibit) {
    const owner = reportsFor(viewer).find((r) => r.exhibits.includes(exhibit));
    if (owner) return { report: owner.reportId, model: null };
  }
  return { report: DEFAULT_REPORT, model: null };
}

/**
 * The query string for a report and model: `report` set (left out for the
 * summary), `view` set only when the model is not the report's first, any
 * `exhibit` dropped and other parameters kept. Reading it back with
 * parseLabLink gives the same report and model.
 */
export function labLinkSearch(current: string, report: string, model: string | null = null): string {
  const p = new URLSearchParams(current);
  p.delete("view");
  p.delete("exhibit");
  p.delete("report");
  if (report !== DEFAULT_REPORT) p.set("report", report);
  const def = INVESTOR_REPORTS.find((r) => r.reportId === report);
  if (model && def && def.evidence.includes(model) && def.evidence[0] !== model) p.set("view", model);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** The evidence model to show for a report: the requested one when it is evidence, otherwise the first (or none). */
export function modelFor(report: ReportDef, requested: string | null): string | null {
  if (requested && report.evidence.includes(requested)) return requested;
  return report.evidence[0] ?? null;
}

/** The report tabs row; a summary link scrolls it to the top of the screen (Ralph's UAT, 2026-12-13). */
export const REPORT_TABS_ID = "lab-report-tabs";

// ----- The scenario bar -----

export const AXIS_LABELS: Record<OptionAxis, string> = {
  profile: "Firm mix",
  scenario: "Business scenario",
  investment: "Investment case",
};

export type AxisChoice = { axis: OptionAxis; label: string; options: AxisOption[] };

/** The bar's selects: each axis with options the viewer may choose; an axis with none is left out. */
export function axisChoices(set: AxisSet, viewer: Viewer): AxisChoice[] {
  return OPTION_AXES.map((axis) => ({ axis, label: AXIS_LABELS[axis], options: visibleOptions(optionsOf(set, axis), viewer) })).filter((c) => c.options.length > 0);
}

export const NO_SELECTION: Selection = { profile: null, scenario: null, investment: null };

const selectionOf = (s: Selection): Selection => ({ profile: s.profile, scenario: s.scenario, investment: s.investment });

/** The scenario state the lab's inputs and selections amount to (overrides: what differs from the selections' defaults). */
export function stateOf(set: AxisSet, inputs: Record<string, number> | InvestorV5Inputs, selection: Selection): ScenarioState {
  return stateFromInputs(set, inputs as unknown as InvestorV5Inputs, selectionOf(selection));
}

/**
 * The selections that best explain a set of inputs, for a scenario opened
 * without them (a preset, a shared scenario, a save from before the axes):
 * on each axis, the option leaving the fewest overrides on that axis, the
 * current selection winning ties. Only options the viewer may choose.
 */
export function inferSelection(set: AxisSet, inputs: Record<string, number>, current: Selection, viewer: Viewer): Selection {
  const out = selectionOf(current);
  for (const axis of OPTION_AXES) {
    const visible = visibleOptions(optionsOf(set, axis), viewer);
    if (current[axis] !== null && !visible.some((o) => o.id === current[axis])) out[axis] = null;
    if (!visible.length) continue;
    const left = (id: string | null) => axisChangeDiff(stateOf(set, inputs, { ...out, [axis]: id }), axis).length;
    let best = out[axis];
    let bestLeft = left(best);
    for (const o of [null, ...visible.map((v) => v.id)]) {
      if (bestLeft === 0) break;
      const n = left(o);
      if (n < bestLeft) {
        best = o;
        bestLeft = n;
      }
    }
    out[axis] = best;
  }
  return out;
}

/** An axis change waiting for the investor to keep or replace their overrides on that axis. */
export type PendingAxisChange = { axis: OptionAxis; next: string | null; keys: InvestorV5Key[]; names: string[] };

export type AxisChangeStep = { kind: "apply"; state: ScenarioState; inputs: InvestorV5Inputs } | { kind: "confirm"; pending: PendingAxisChange };

/**
 * Choosing `next` on `axis`. Without overrides on that axis it applies at
 * once; with some it returns them (by catalog name) for the investor to keep
 * or replace, and changes nothing yet.
 */
export function requestAxisChange(set: AxisSet, inputs: Record<string, number> | InvestorV5Inputs, selection: Selection, axis: OptionAxis, next: string | null): AxisChangeStep {
  const state = stateOf(set, inputs, selection);
  const keys = axisChangeDiff(state, axis);
  if (keys.length === 0) {
    const after = applyAxisChange(set, state, axis, next, true);
    return { kind: "apply", state: after, inputs: resolveInputs(set, after) };
  }
  return { kind: "confirm", pending: { axis, next, keys, names: keys.map((k) => catalogEntry(k)?.name ?? k) } };
}

/** The investor's answer: keep their overrides (they still win over the new option) or replace them with its values. */
export function resolveAxisChange(set: AxisSet, inputs: Record<string, number>, selection: Selection, pending: PendingAxisChange, choice: "keep" | "replace"): { state: ScenarioState; inputs: InvestorV5Inputs } {
  const after = applyAxisChange(set, stateOf(set, inputs, selection), pending.axis, pending.next, choice === "replace");
  return { state: after, inputs: resolveInputs(set, after) };
}
