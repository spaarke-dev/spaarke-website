import { applyLevers, calculatePortfolio, exampleInput, type FeeConfig, type MatterInput, type MatterResult, type MatterType, type Provider, type ProviderResult } from "./engine";
import { activeTypes } from "./explain";
import { BUNDLED_IN_HOUSE, calculateInHouse, IN_HOUSE_ID, type InHouseChanges, type InHouseResult, type InHouseStart } from "./inhouse";
import { applyMargins } from "./margin";
import type { FeeScenario } from "./scenario";

/**
 * What the Dashboard shows, arranged from the engine's portfolio. Different
 * matter types run from hundreds of dollars to millions, so types are compared
 * by index or share, never by dollars on one scale.
 */
export interface Filters {
  /** Matter type ids left out. An added type is therefore included without a change here. */
  hidden: string[];
  /** Matters a year by type id, where the visitor changed it. */
  volumes: Record<string, number>;
}
export const NO_FILTERS: Filters = { hidden: [], volumes: {} };

/** The work shown: the scenario's own, or each active type's saved example. */
const workOf = (config: FeeConfig, scenario?: FeeScenario): { type: MatterType; input: MatterInput }[] =>
  activeTypes(config).flatMap((type) => {
    const input = scenario ? scenario.inputs.find((i) => i.matterTypeId === type.id) : exampleInput(type);
    return input ? [{ type, input }] : [];
  });

/** Every type that can be filtered, with its volume after the filters. */
export const filterable = (config: FeeConfig, filters: Filters, scenario?: FeeScenario): { type: MatterType; volume: number }[] =>
  workOf(config, scenario).map(({ type, input }) => ({ type, volume: filters.volumes[type.id] ?? input.volumePerYear }));

/** One provider, or the in-house department, on one matter type. */
export interface Entry {
  id: string;
  /** Null for in-house. */
  provider: Provider | null;
  offered: boolean;
  /** Null for in-house, which has a cost and no fee. */
  fee: number | null;
  /** What the client pays: the fee, or the in-house total. Null when not offered. */
  pays: number | null;
  /** `pays` with the baseline fee as 100. Null when there is nothing to compare. */
  index: number | null;
  hours: number;
  /** Hours with the baseline's as 100. */
  hoursIndex: number | null;
  cost: number;
  margin: number | null;
  technologySharePct: number;
  /** The parts add to `pays`. With a loss the margin is negative. */
  parts: { people: number; technology: number; risk: number; margin: number; outside: number };
}

export interface TypeView {
  type: MatterType;
  input: MatterInput;
  matter: MatterResult;
  inHouse: InHouseResult;
  baseline: ProviderResult | null;
  subject: ProviderResult;
  entries: Entry[];
}

export interface Totals {
  annualFee: number;
  annualHours: number;
  technologySharePct: number | null;
  profitPerHour: number | null;
}

export interface DashboardView {
  baseline: Provider | null;
  subject: Provider;
  types: TypeView[];
  /** The types behind the totals: those every active provider offers. */
  counted: TypeView[];
  /** Matters a year behind the totals. */
  volume: number;
  totals: { baseline: Totals | null; subject: Totals; inHouse: { annualCost: number; annualHours: number } };
  /** Types left out of the totals, because a provider does not offer them. */
  excluded: MatterType[];
}

/** The in-house assumptions a scenario changes for one matter type. */
export const inHouseFor = (scenario: FeeScenario, typeId: string): InHouseChanges => ({
  ...scenario.inHouse,
  ...(scenario.outside[typeId] === undefined ? {} : { outsideCounselPct: scenario.outside[typeId] }),
});

/** A year of work: what the client pays, and what stands behind it. In-house adds no margin. */
export interface Sum {
  pays: number;
  cost: number;
  margin: number;
  hours: number;
  technology: number;
}
/** Adds up a year of the types given, each done by the provider `who` names. */
export const sumOf = (types: TypeView[], who: (v: TypeView) => string): Sum =>
  types.reduce(
    (t, v) => {
      const e = v.entries.find((x) => x.id === who(v))!;
      const n = v.input.volumePerYear;
      return { pays: t.pays + (e.pays ?? 0) * n, cost: t.cost + e.cost * n, margin: t.margin + (e.margin ?? 0) * n, hours: t.hours + e.hours * n, technology: t.technology + e.parts.technology * n };
    },
    { pays: 0, cost: 0, margin: 0, hours: 0, technology: 0 },
  );

const share = (part: number, whole: number): number | null => (whole ? (part / whole) * 100 : null);

export function dashboardView(published: FeeConfig, filters: Filters = NO_FILTERS, start: InHouseStart = BUNDLED_IN_HOUSE, scenario?: FeeScenario): DashboardView {
  const config = scenario?.levers.length ? applyLevers(published, scenario.levers) : published;
  const work = workOf(config, scenario).filter(({ type }) => !filters.hidden.includes(type.id));
  const inputs = work.map(({ type, input }) => ({ ...input, volumePerYear: filters.volumes[type.id] ?? input.volumePerYear }));
  const portfolio = calculatePortfolio(config, inputs);
  const active = config.providers.filter((p) => p.active);
  const baseline = active.find((p) => p.role === "baseline") ?? null;
  const subject = active.find((p) => p.role === "subject")!;

  const types = work.map(({ type }, i): TypeView => {
    const matter = applyMargins(portfolio.matters[i], scenario?.margins ?? {}, subject.id);
    const inHouse = calculateInHouse(config, inputs[i], matter, scenario ? inHouseFor(scenario, type.id) : {}, start);
    const result = (id: string | undefined) => matter.providers.find((r) => r.providerId === id);
    const base = result(baseline?.id);
    const feeBase = base?.fee ? base.fee : null;
    const hoursBase = base?.offered && base.hours ? base.hours : null;
    const index = (v: number | null, of: number | null) => (v === null || of === null ? null : (v / of) * 100);
    const entries: Entry[] = matter.providers.map((r) => ({
      id: r.providerId,
      provider: active.find((p) => p.id === r.providerId)!,
      offered: r.offered,
      fee: r.fee,
      pays: r.fee,
      index: index(r.fee, feeBase),
      hours: r.hours,
      hoursIndex: r.offered ? index(r.hours, hoursBase) : null,
      cost: r.cost,
      margin: r.margin,
      technologySharePct: r.technologySharePct,
      parts: { people: r.people, technology: r.technology, risk: r.risk, margin: r.margin ?? 0, outside: 0 },
    }));
    entries.push({
      id: IN_HOUSE_ID,
      provider: null,
      offered: true,
      fee: null,
      pays: inHouse.total,
      index: index(inHouse.total, feeBase),
      hours: inHouse.hours,
      hoursIndex: index(inHouse.hours, hoursBase),
      cost: inHouse.total,
      margin: null,
      technologySharePct: share(inHouse.technology, inHouse.total) ?? 0,
      parts: { people: inHouse.people, technology: inHouse.technology, risk: inHouse.risk, margin: 0, outside: inHouse.outside },
    });
    return { type, input: inputs[i], matter, inHouse, baseline: base ?? null, subject: result(subject.id)!, entries };
  });

  const counted = types.filter((t) => !portfolio.excludedMatterTypeIds.includes(t.type.id));
  const totalsOf = (id: string): Totals => {
    const t = sumOf(counted, () => id);
    return {
      annualFee: t.pays,
      annualHours: t.hours,
      technologySharePct: share(t.technology, t.cost),
      profitPerHour: t.hours ? t.margin / t.hours : null,
    };
  };
  const sum = (f: (t: TypeView) => number) => counted.reduce((s, t) => s + f(t), 0);
  return {
    baseline,
    subject,
    types,
    counted,
    volume: sum((t) => t.input.volumePerYear),
    totals: {
      baseline: baseline ? totalsOf(baseline.id) : null,
      subject: totalsOf(subject.id),
      inHouse: { annualCost: sum((t) => t.inHouse.annual), annualHours: sum((t) => t.inHouse.hours * t.input.volumePerYear) },
    },
    excluded: types.filter((t) => !counted.includes(t)).map((t) => t.type),
  };
}
