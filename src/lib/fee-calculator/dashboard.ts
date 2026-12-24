import { calculatePortfolio, exampleInput, type FeeConfig, type MatterInput, type MatterResult, type MatterType, type Provider, type ProviderResult } from "./engine";
import { activeTypes } from "./explain";
import { BUNDLED_IN_HOUSE, calculateInHouse, type InHouseResult, type InHouseStart } from "./inhouse";

/**
 * What the Dashboard shows, arranged from the engine's portfolio. Different
 * matter types run from hundreds of dollars to millions, so types are compared
 * by index or share, never by dollars on one scale.
 */
export const IN_HOUSE_ID = "in-house";

export interface Filters {
  /** Matter type ids left out. An added type is therefore included without a change here. */
  hidden: string[];
  /** Matters a year by type id, where the visitor changed it. */
  volumes: Record<string, number>;
}
export const NO_FILTERS: Filters = { hidden: [], volumes: {} };

export const volumeOf = (type: MatterType, filters: Filters): number => filters.volumes[type.id] ?? type.example.volumePerYear;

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
  /** Matters a year behind the totals. */
  volume: number;
  totals: { baseline: Totals | null; subject: Totals; inHouse: { annualCost: number; annualHours: number } };
  /** Types left out of the totals, because a provider does not offer them. */
  excluded: MatterType[];
}

const share = (part: number, whole: number): number | null => (whole ? (part / whole) * 100 : null);

export function dashboardView(config: FeeConfig, filters: Filters = NO_FILTERS, start: InHouseStart = BUNDLED_IN_HOUSE): DashboardView {
  const shown = activeTypes(config).filter((m) => !filters.hidden.includes(m.id));
  const inputs = shown.map((m) => ({ ...exampleInput(m), volumePerYear: volumeOf(m, filters) }));
  const portfolio = calculatePortfolio(config, inputs);
  const active = config.providers.filter((p) => p.active);
  const baseline = active.find((p) => p.role === "baseline") ?? null;
  const subject = active.find((p) => p.role === "subject")!;

  const types = shown.map((type, i): TypeView => {
    const matter = portfolio.matters[i];
    const inHouse = calculateInHouse(config, inputs[i], matter, {}, start);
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
    const t = portfolio.totals.find((x) => x.providerId === id)!;
    return {
      annualFee: t.annualFee,
      annualHours: t.annualHours,
      technologySharePct: share(t.annualTechnology, t.annualCost),
      profitPerHour: t.annualHours ? t.annualMargin / t.annualHours : null,
    };
  };
  const sum = (f: (t: TypeView) => number) => counted.reduce((s, t) => s + f(t), 0);
  return {
    baseline,
    subject,
    types,
    volume: sum((t) => t.input.volumePerYear),
    totals: {
      baseline: baseline ? totalsOf(baseline.id) : null,
      subject: totalsOf(subject.id),
      inHouse: { annualCost: sum((t) => t.inHouse.annual), annualHours: sum((t) => t.inHouse.hours * t.input.volumePerYear) },
    },
    excluded: types.filter((t) => !counted.includes(t)).map((t) => t.type),
  };
}
