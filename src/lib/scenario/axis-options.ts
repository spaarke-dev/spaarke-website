import type { OptionAxis } from "./catalog";
import type { FirmSizeTerms, InvestorV5Inputs } from "./commercial/types";

/**
 * The option lists of an investor-v5 set (BP-03 decision T6), as plain data.
 *
 * Pure and free of storage, so the lab in the browser and the server read
 * options the same way. assumption-sets.ts (server: blob storage) re-exports
 * these; client code imports them from here.
 */

/**
 * One option on an axis: a firm profile, a business scenario or an investment
 * case. Its inputs patch only the fields its axis owns in the parameter
 * catalog, so options on different axes combine freely.
 */
export type AxisOption = {
  id: string;
  label: string;
  version?: string;
  inputs: Partial<InvestorV5Inputs>;
  /** Whether investors see this option (staff see every option). */
  investors?: boolean;
};

/** The parts of a set the axes read: base inputs, presets and the three option lists. */
export type AxisSet = {
  inputs: InvestorV5Inputs;
  presets?: { id: string; label: string; inputs: object; investors?: boolean }[];
  profiles?: AxisOption[];
  scenarios?: AxisOption[];
  investmentCases?: AxisOption[];
  /** Engine 05.04: the Small and Large firm terms; resolveInputs copies them into the inputs. */
  firmSizes?: FirmSizeTerms;
};

export type Viewer = "investor" | "staff";

/**
 * The business scenarios a set offers: its `scenarios` list when it has one,
 * otherwise its presets read as scenarios (same ids, labels, inputs and
 * investor visibility), so sets written before the axes keep working.
 */
export function scenariosOf(set: Pick<AxisSet, "scenarios" | "presets">): AxisOption[] {
  if (set.scenarios) return set.scenarios;
  return (set.presets ?? []).map((p) => ({
    id: p.id,
    label: p.label,
    inputs: p.inputs as Partial<InvestorV5Inputs>,
    ...(p.investors !== undefined ? { investors: p.investors } : {}),
  }));
}

/** The options on one axis. */
export function optionsOf(set: AxisSet, axis: OptionAxis): AxisOption[] {
  if (axis === "scenario") return scenariosOf(set);
  if (axis === "profile") return set.profiles ?? [];
  return set.investmentCases ?? [];
}

/** The options a viewer may choose: staff see all; investors only those not marked hidden from them. */
export function visibleOptions(options: readonly AxisOption[], viewer: Viewer): AxisOption[] {
  return viewer === "staff" ? [...options] : options.filter((o) => o.investors !== false);
}

/**
 * The three option lists as a viewer is served them. Used by the server
 * before anything reaches an investor's browser, so a hidden option never
 * leaves the server.
 */
export function axisListsFor(set: AxisSet, viewer: Viewer): Required<Pick<AxisSet, "profiles" | "scenarios" | "investmentCases">> {
  return {
    profiles: visibleOptions(optionsOf(set, "profile"), viewer),
    scenarios: visibleOptions(optionsOf(set, "scenario"), viewer),
    investmentCases: visibleOptions(optionsOf(set, "investment"), viewer),
  };
}

export type Selection = { profile: string | null; scenario: string | null; investment: string | null };

export const OPTION_AXES: readonly OptionAxis[] = ["profile", "scenario", "investment"];

/**
 * A stored or sent selection, kept only where it names an option the viewer
 * may choose; anything else reads as no selection. Never an error.
 */
export function sanitizeSelection(raw: unknown, set: AxisSet, viewer: Viewer): Selection {
  const r = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const pick = (axis: OptionAxis): string | null => {
    const id = r[axis];
    return typeof id === "string" && visibleOptions(optionsOf(set, axis), viewer).some((o) => o.id === id) ? id : null;
  };
  return { profile: pick("profile"), scenario: pick("scenario"), investment: pick("investment") };
}
