/**
 * The Scenario Builder's navigation and draft state (BP-03 task 111): a pure
 * reducer over the stage, the stages visited and completed, and the draft the
 * Builder edits (the Wizard's draft: inputs plus the scenario bar's
 * selections, edited through `wizardReducer`). Save and resume read and write
 * this state as JSON; the storage itself is the component's.
 *
 * Nothing here calculates a figure or changes an input on its own: Skip keeps
 * the stage's values as they are, and a reset returns inputs to the
 * selections' values (the preset), never to a figure of its own.
 */
import type { AxisSet, Selection } from "@/lib/scenario/axis-options";
import { JOURNEY, stageLeverKeys } from "@/lib/scenario/builder-journey";
import { openDraft, wizardReducer, type WizardDraft } from "../investor/wizard-model";

type Values = Record<string, number>;

export const STAGE_COUNT = JOURNEY.length;
/** The review stage (stage 6, Your Investment Case). */
export const REVIEW_STAGE = STAGE_COUNT;

export type BuilderState = {
  /** The open stage, 1 to 6. */
  stage: number;
  /** Stages opened at least once. */
  visited: number[];
  /** Stages left with Continue. */
  completed: number[];
  /** The draft as the Builder opened: what Leave compares against. */
  start: WizardDraft;
  draft: WizardDraft;
};

export type BuilderAction =
  | { type: "go"; stage: number }
  | { type: "continue" }
  | { type: "back" }
  | { type: "skip" }
  | { type: "edit"; patch: Values }
  | { type: "axis"; axis: "profile" | "scenario" | "investment"; id: string | null }
  | { type: "reset"; keys: readonly string[] }
  | { type: "resetStage" }
  | { type: "resetAll" }
  | { type: "resume"; saved: SavedBuilder }
  /** Start the draft again from other values: a saved scenario, or the lab's scenario as the Builder opened. */
  | { type: "open"; inputs: Values; selection: Selection };

const clamp = (n: number) => Math.max(1, Math.min(STAGE_COUNT, Math.round(n)));
const add = (list: number[], n: number) => (list.includes(n) ? list : [...list, n].sort((a, b) => a - b));

/** The engine inputs a stage's value levers write (Reset this stage); none for the review. */
export function stageKeys(stage: number): string[] {
  return stageLeverKeys(stage);
}

/** The Builder as it opens on the lab's scenario: a copy, so edits never reach the lab. */
export function openBuilder(current: object, selection: Selection, stage = 1): BuilderState {
  const draft = openDraft(current as Values, selection);
  const at = clamp(stage);
  return { stage: at, visited: [at], completed: [], start: openDraft(current as Values, selection), draft };
}

function goTo(state: BuilderState, stage: number): BuilderState {
  const at = clamp(stage);
  return { ...state, stage: at, visited: add(state.visited, at) };
}

export function builderReducer(set: AxisSet, state: BuilderState, action: BuilderAction): BuilderState {
  switch (action.type) {
    case "go":
      return goTo(state, action.stage);
    case "continue":
      return goTo({ ...state, completed: add(state.completed, state.stage) }, state.stage + 1);
    case "back":
      return goTo(state, state.stage - 1);
    case "skip":
      // The stage's values stay as they are (the preset's, unless changed); it is not marked complete.
      return goTo(state, state.stage + 1);
    case "edit":
      return { ...state, draft: wizardReducer(set, state.draft, { type: "set", patch: action.patch }) };
    case "axis":
      return { ...state, draft: wizardReducer(set, state.draft, { type: "axis", axis: action.axis, id: action.id }) };
    case "reset":
      return { ...state, draft: wizardReducer(set, state.draft, { type: "reset", keys: action.keys }) };
    case "resetStage":
      return { ...state, draft: wizardReducer(set, state.draft, { type: "reset", keys: stageKeys(state.stage) }) };
    case "resetAll":
      return { ...state, draft: wizardReducer(set, state.draft, { type: "clear" }) };
    case "open":
      return { ...state, draft: openDraft(action.inputs, action.selection) };
    case "resume":
      return {
        stage: clamp(action.saved.stage),
        visited: add(action.saved.visited.map(clamp), clamp(action.saved.stage)),
        completed: action.saved.completed.map(clamp),
        start: action.saved.start,
        draft: action.saved.draft,
      };
  }
}

// ----- Save and resume -----

// 2: the six-stage journey (addendum v02); a draft saved by the seven-stage Builder is not resumed.
export const SAVED_VERSION = 2;

export type SavedBuilder = { v: typeof SAVED_VERSION; stage: number; visited: number[]; completed: number[]; start: WizardDraft; draft: WizardDraft };

/** The storage key for one program's Builder draft. */
export const builderStorageKey = (program: string) => `spaarke.scenario-builder.${program}`;

export function toSaved(state: BuilderState): SavedBuilder {
  return { v: SAVED_VERSION, stage: state.stage, visited: state.visited, completed: state.completed, start: state.start, draft: state.draft };
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isStageList = (x: unknown): x is number[] => Array.isArray(x) && x.every((n) => typeof n === "number" && Number.isFinite(n));

function parseDraft(x: unknown): WizardDraft | null {
  if (!isObject(x) || !isObject(x.inputs) || !isObject(x.selection)) return null;
  const sel = x.selection;
  const id = (v: unknown) => (typeof v === "string" ? v : null);
  // JSON writes a value that is not a number (an entry left empty) as null: it comes back as NaN, still invalid.
  const inputs = Object.fromEntries(Object.entries(x.inputs).map(([k, v]) => [k, v === null ? NaN : v])) as Values;
  return { inputs, selection: { profile: id(sel.profile), scenario: id(sel.scenario), investment: id(sel.investment) } };
}

/** A saved Builder from storage, or null when there is none or it is not one this version reads. */
export function parseSaved(text: string | null | undefined): SavedBuilder | null {
  if (!text) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(raw) || raw.v !== SAVED_VERSION || typeof raw.stage !== "number" || !isStageList(raw.visited) || !isStageList(raw.completed)) return null;
  const start = parseDraft(raw.start);
  const draft = parseDraft(raw.draft);
  if (!start || !draft) return null;
  return { v: SAVED_VERSION, stage: raw.stage, visited: raw.visited, completed: raw.completed, start, draft };
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** The browser's session storage, or null where there is none (server render, blocked storage). */
export function builderStore(): Store | null {
  try {
    return typeof window !== "undefined" && window.sessionStorage ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function readSaved(store: Store | null, key: string): SavedBuilder | null {
  try {
    return parseSaved(store?.getItem(key));
  } catch {
    return null;
  }
}

export function writeSaved(store: Store | null, key: string, state: BuilderState): void {
  try {
    store?.setItem(key, JSON.stringify(toSaved(state)));
  } catch {
    // Storage full or blocked: the Builder still works, it just will not resume.
  }
}

export function clearSaved(store: Store | null, key: string): void {
  try {
    store?.removeItem(key);
  } catch {
    // Nothing to clear.
  }
}

/** Whether a Builder draft is waiting for this program (the lab reopens the Builder on reload). */
export const hasSavedBuilder = (key: string) => readSaved(builderStore(), key) !== null;
