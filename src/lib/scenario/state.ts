/**
 * Scenario state for the investor lab (BP-03 task 005, decision T7).
 *
 * A scenario is the approved set plus three independent selections (firm
 * profile, business scenario, investment case) plus the investor's own
 * overrides. The axes own disjoint inputs (catalog.ts), so the selections
 * combine freely; overrides apply last. Changing an axis replaces only that
 * axis's inputs, and any override on those inputs is listed first so the
 * investor can confirm before it is replaced.
 *
 * Pure: no storage, no figures.
 */
import { optionsOf as axisOptionsOf, type AxisOption, type AxisSet } from "./axis-options";
import { axisOf, type OptionAxis } from "./catalog";
import type { InvestorV5Inputs, InvestorV5Key } from "./commercial/types";

export type ScenarioState = {
  profile: string | null;
  scenario: string | null;
  investment: string | null;
  overrides: Partial<InvestorV5Inputs>;
};

export const EMPTY_STATE: ScenarioState = { profile: null, scenario: null, investment: null, overrides: {} };

export class ScenarioStateError extends Error {}

/** Any set with investor-v5 inputs and its option lists (a full AssumptionSet, or the lab's copy in the browser). */
type V5Set = AxisSet;

export function optionsOf(set: V5Set, axis: OptionAxis): AxisOption[] {
  return axisOptionsOf(set, axis);
}

function option(set: V5Set, axis: OptionAxis, id: string | null): AxisOption | null {
  if (id === null) return null;
  const o = optionsOf(set, axis).find((x) => x.id === id);
  if (!o) throw new ScenarioStateError(`Unknown ${axis} option: ${id}`);
  return o;
}

/** The inputs with the axis selections applied and no overrides: what "reset" returns to. */
export function axisDefaults(set: V5Set, state: Pick<ScenarioState, "profile" | "scenario" | "investment">): InvestorV5Inputs {
  return {
    ...set.inputs,
    // Engine 05.04: the set's Small and Large firm terms travel with the inputs.
    ...(set.firmSizes ? { firmSizes: set.firmSizes } : {}),
    ...(option(set, "profile", state.profile)?.inputs ?? {}),
    ...(option(set, "scenario", state.scenario)?.inputs ?? {}),
    ...(option(set, "investment", state.investment)?.inputs ?? {}),
  } as InvestorV5Inputs;
}

/** The engine inputs for a state: set, then the three axes, then the overrides. */
export function resolveInputs(set: V5Set, state: ScenarioState): InvestorV5Inputs {
  return { ...axisDefaults(set, state), ...state.overrides } as InvestorV5Inputs;
}

/** Overrides that changing `axis` would replace: the overridden keys the axis owns. */
export function axisChangeDiff(state: ScenarioState, axis: OptionAxis): InvestorV5Key[] {
  return (Object.keys(state.overrides) as InvestorV5Key[]).filter((k) => axisOf(k) === axis);
}

/**
 * The state after choosing `next` on `axis`. With `replaceOverrides` the
 * overrides that axis owns are dropped (after the investor confirmed the
 * diff); without it they are kept and still win over the new option.
 */
export function applyAxisChange(set: V5Set, state: ScenarioState, axis: OptionAxis, next: string | null, replaceOverrides: boolean): ScenarioState {
  option(set, axis, next); // validates the id
  const overrides = { ...state.overrides };
  if (replaceOverrides) for (const k of axisChangeDiff(state, axis)) delete overrides[k];
  return { ...state, [axis]: next, overrides };
}

/** Records one input change as an override; a value equal to the axis default clears it. */
export function setOverride(set: V5Set, state: ScenarioState, key: InvestorV5Key, value: number): ScenarioState {
  const overrides = { ...state.overrides };
  if (axisDefaults(set, state)[key] === value) delete overrides[key];
  else overrides[key] = value;
  return { ...state, overrides };
}

/** Derives a state from plain inputs (a saved scenario from before axes existed). */
export function stateFromInputs(set: V5Set, inputs: InvestorV5Inputs, selection: Pick<ScenarioState, "profile" | "scenario" | "investment"> = EMPTY_STATE): ScenarioState {
  const base = axisDefaults(set, selection);
  const overrides: Partial<InvestorV5Inputs> = {};
  for (const k of Object.keys(inputs) as InvestorV5Key[]) if (k !== ("firmSizes" as string) && inputs[k] !== base[k]) overrides[k] = inputs[k];
  // Engine 05.04: the firm terms are an object; an equal copy (a saved scenario read back) is not an override,
  // and inputs without them take the set's.
  const sizes = (inputs as Partial<InvestorV5Inputs>).firmSizes;
  if (sizes !== undefined && JSON.stringify(sizes) !== JSON.stringify(base.firmSizes)) overrides.firmSizes = sizes;
  return { ...selection, overrides };
}
