import { z } from "zod";
import { dashboardView, NO_FILTERS, sumOf, type DashboardView, type Entry, type Sum, type TypeView } from "./dashboard";
import { applyLevers, calculateMatter, exampleInput, type FeeConfig, type Lever, type LeverKind, type MatterInput, type Provider, type Scenario } from "./engine";
import { activeTypes } from "./explain";
import { BUNDLED_IN_HOUSE, IN_HOUSE_ID, IN_HOUSE_KEYS, IN_HOUSE_MAX, type InHouseChanges, type InHouseStart } from "./inhouse";
import { applyMargins, type Margins } from "./margin";

/**
 * A scenario: a year of work, the assumptions changed for it, and who does each
 * type. The brief's scenario is the engine's own (inputs and levers). The
 * provider mix, the margins and the in-house figures were added by the owner
 * on 2026-12-24 and sit beside it. One entry per matter type.
 */
export interface FeeScenario extends Scenario {
  notes: string;
  /** Who does the work, by matter type id: a provider id or IN_HOUSE_ID. */
  mix: Record<string, string>;
  /** Highest margin by provider id, on every matter type. */
  margins: Margins;
  /** In-house assumptions for every type. The outside counsel share is set per type, in `outside`. */
  inHouse: InHouseChanges;
  outside: Record<string, number>;
}

export const LEVER_MIN = -90;
export const LEVER_MAX = 200;
export const LEVER_KINDS: LeverKind[] = ["attorneyHours", "billingRates", "costRates", "platformSpend", "tokenPrice", "listPrice"];
/** The levers that can be set for one matter type. The others apply to all. */
export const PER_TYPE: LeverKind[] = ["attorneyHours", "listPrice"];
export const NAME_MAX = 80;
export const NOTES_MAX = 2_000;

/** A provider's levers. One whose starting figure is zero everywhere is left out, because no percentage can move it. */
export function leversFor(config: FeeConfig, p: Provider): LeverKind[] {
  const some = (l: { fixed: number; perSize: number[]; pctOfValue?: number }) => l.fixed > 0 || l.perSize.some((r) => r > 0) || (l.pctOfValue ?? 0) > 0;
  const on = activeTypes(config).map((m) => m.byProvider[p.id]);
  const has: Record<LeverKind, boolean> = {
    attorneyHours: on.some((a) => some(a.hours)),
    billingRates: Object.values(p.billingRates).some((r) => r > 0),
    costRates: Object.values(p.costRates).some((r) => r > 0),
    platformSpend: p.platform.annualSpend > 0,
    tokenPrice: p.tokenPricePerMillion > 0,
    listPrice: on.some((a) => a.feeMethod === "list" && some(a.listPrice)),
  };
  return LEVER_KINDS.filter((k) => has[k]);
}

const sameLever = (a: Omit<Lever, "changePct">, b: Omit<Lever, "changePct">) => a.kind === b.kind && a.providerId === b.providerId && a.matterTypeId === b.matterTypeId;
export const leverValue = (levers: Lever[], at: Omit<Lever, "changePct">): number => levers.find((l) => sameLever(l, at))?.changePct ?? 0;
/** Zero takes the lever out. */
export const setLever = (levers: Lever[], next: Lever): Lever[] => {
  const rest = levers.filter((l) => !sameLever(l, next));
  return next.changePct === 0 ? rest : [...rest, next];
};

export function newScenario(config: FeeConfig, name: string, inputs: MatterInput[] = activeTypes(config).map(exampleInput), id = crypto.randomUUID(), now = new Date()): FeeScenario {
  const at = now.toISOString();
  return { id, name, notes: "", createdAt: at, updatedAt: at, configVersion: config.version, inputs, levers: [], mix: {}, margins: {}, inHouse: {}, outside: {} };
}

export const copyScenario = (s: FeeScenario, name: string, id = crypto.randomUUID(), now = new Date()): FeeScenario => ({ ...structuredClone(s), id, name: name.slice(0, NAME_MAX), createdAt: now.toISOString(), updatedAt: now.toISOString() });

/** The brief's three. One is left out if its provider is no longer active. */
export function readyMade(config: FeeConfig): FeeScenario[] {
  const active = config.providers.filter((p) => p.active);
  const subject = active.find((p) => p.role === "subject")!.id;
  const make = (key: string, name: string, levers: Lever[]) => ({ ...newScenario(config, name, undefined, `ready-${key}`, new Date(0)), levers });
  return [
    ...(active.some((p) => p.id === "aiNative") ? [make("ai-price", "AI-native prices fall by half", [{ kind: "listPrice", providerId: "aiNative", changePct: -50 }])] : []),
    make("technology", "Technology costs double", [
      { kind: "platformSpend", providerId: subject, changePct: 100 },
      { kind: "tokenPrice", providerId: subject, changePct: 100 },
    ]),
    make("automation", "More automation", [{ kind: "attorneyHours", providerId: subject, changePct: -40 }]),
  ];
}

// ---------- Results ----------

/** Who does this type: the scenario's choice while it is offered, else the traditional firm, else the first that offers it. */
export function doneBy(s: FeeScenario, v: TypeView, baselineId: string | undefined): Entry {
  const offered = v.entries.filter((e) => e.offered);
  return offered.find((e) => e.id === s.mix[v.type.id]) ?? offered.find((e) => e.id === baselineId) ?? offered[0];
}
export const lowest = (v: TypeView): Entry => v.entries.filter((e) => e.offered).reduce((a, b) => (b.pays! < a.pays! ? b : a));

export interface ScenarioResults {
  /** Everything sent to one provider, in the configured order, in-house last. */
  providers: { id: string; name: string; sum: Sum }[];
  mix: Sum;
}
export interface ScenarioView extends ScenarioResults {
  view: DashboardView;
}

/** The totals use only the types that every active provider offers, as the engine's portfolio does, so every line covers the same work. */
export function scenarioView(config: FeeConfig, s: FeeScenario, start: InHouseStart = BUNDLED_IN_HOUSE, inHouseName = "In-house"): ScenarioView {
  const view = dashboardView(config, NO_FILTERS, start, s);
  const active = config.providers.filter((p) => p.active).sort((a, b) => a.order - b.order);
  return {
    view,
    providers: [...active.map((p) => ({ id: p.id, name: p.shortName })), { id: IN_HOUSE_ID, name: inHouseName }].map((p) => ({ ...p, sum: sumOf(view.counted, () => p.id) })),
    mix: sumOf(view.counted, (v) => doneBy(s, v, view.baseline?.id).id),
  };
}

/** The same work on the published figures, all done by the traditional firm. */
export const baselineOf = (s: FeeScenario, config: FeeConfig): FeeScenario => ({ ...s, configVersion: config.version, levers: [], mix: {}, margins: {}, inHouse: {}, outside: {} });

const workKey = (s: FeeScenario) =>
  JSON.stringify(
    [...s.inputs]
      .sort((a, b) => a.matterTypeId.localeCompare(b.matterTypeId))
      .map((i) => [i.matterTypeId, i.value, i.sizes, i.complexityId, i.volumePerYear, i.currentFee, i.quotedRate, i.quotedHours, i.knownExtraValue]),
  );
export const sameWork = (a: FeeScenario, b: FeeScenario): boolean => workKey(a) === workKey(b);

export const SENSITIVITY_PCT = 25;
type Move = { lower: number; higher: number };
export interface Sensitivity {
  fee: number;
  margin: number;
  /** The change in the tech-led fee and margin for one matter, in dollars. */
  rows: { provider: Provider; kind: LeverKind; fee: Move; margin: Move }[];
}

/** One matter, one lever at a time, 25% lower and 25% higher. Null when the tech-led firm does not offer it. */
export function sensitivity(config: FeeConfig, s: FeeScenario, typeId: string): Sensitivity | null {
  const input = s.inputs.find((i) => i.matterTypeId === typeId);
  if (!input) return null;
  const own = applyLevers(config, s.levers);
  const active = own.providers.filter((p) => p.active).sort((a, b) => a.order - b.order);
  const subject = active.find((p) => p.role === "subject")!.id;
  const run = (levers: Lever[]) => {
    const c = levers.length ? applyLevers(own, levers) : own;
    const r = applyMargins(calculateMatter(c, input), s.margins, subject).providers.find((p) => p.providerId === subject)!;
    return r.fee === null ? null : { fee: r.fee, margin: r.margin! };
  };
  const base = run([]);
  if (!base) return null;
  return {
    ...base,
    rows: active.flatMap((provider) =>
      leversFor(own, provider).map((kind) => {
        const [low, high] = [-SENSITIVITY_PCT, SENSITIVITY_PCT].map((changePct) => run([{ kind, providerId: provider.id, changePct }])!);
        const move = (k: "fee" | "margin"): Move => ({ lower: low[k] - base[k], higher: high[k] - base[k] });
        return { provider, kind, fee: move("fee"), margin: move("margin") };
      }),
    ),
  };
}

// ---------- Checking what comes from a file, a link or storage ----------

const amount = z.number().min(0).max(1e15);
const id = z.string().min(1).max(100);
const inputSchema = z.object({
  matterTypeId: id,
  value: amount,
  sizes: z.array(amount).min(1).max(4),
  complexityId: id,
  volumePerYear: amount,
  currentFee: amount.optional(),
  quotedRate: amount.optional(),
  quotedHours: amount.optional(),
  knownExtraValue: amount.optional(),
  resultAchievedPct: amount.optional(),
});
const leverSchema = z.object({
  kind: z.enum(LEVER_KINDS as [LeverKind, ...LeverKind[]]),
  providerId: id,
  changePct: z.number().min(LEVER_MIN).max(LEVER_MAX),
  matterTypeId: id.optional(),
});
const inHouseSchema = z.object(Object.fromEntries(IN_HOUSE_KEYS.filter((k) => k !== "outsideCounselPct").map((k) => [k, amount.max(IN_HOUSE_MAX[k]).optional()])));

/** What the numbers depend on, and the name. Links carry exactly this. */
export const coreSchema = z.object({
  name: z.string().trim().min(1).max(NAME_MAX),
  configVersion: z.string().min(1).max(100),
  inputs: z.array(inputSchema).max(200),
  levers: z.array(leverSchema).max(2_000),
  mix: z.record(id, id),
  margins: z.record(id, z.number().min(0).max(99.99)),
  inHouse: inHouseSchema,
  outside: z.record(id, z.number().min(0).max(100)),
});
export const scenarioSchema = coreSchema.extend({
  id,
  notes: z.string().max(NOTES_MAX),
  createdAt: z.string().max(40),
  updatedAt: z.string().max(40),
});

/**
 * Fits a scenario to the published figures. Whatever no longer has a place is
 * taken out and listed, so nothing goes missing without a word. Null when no
 * work is left.
 */
export function fit(config: FeeConfig, s: FeeScenario): { scenario: FeeScenario; dropped: string[] } | null {
  const types = activeTypes(config);
  const providers = config.providers.filter((p) => p.active);
  const dropped = new Set<string>();
  const seen = new Set<string>();
  const inputs = s.inputs.filter((i) => {
    const type = types.find((m) => m.id === i.matterTypeId);
    const ok = !!type && !seen.has(type.id) && i.sizes.length === type.sizeMeasures.length && config.complexityLevels.some((c) => c.id === i.complexityId);
    if (ok) seen.add(type.id);
    else dropped.add(config.matterTypes.find((m) => m.id === i.matterTypeId)?.name ?? i.matterTypeId);
    return ok;
  });
  if (!inputs.length) return null;
  const isType = (typeId: string) => types.some((m) => m.id === typeId);
  const isProvider = (providerId: string) => {
    const ok = providers.some((p) => p.id === providerId);
    if (!ok) dropped.add(config.providers.find((p) => p.id === providerId)?.name ?? providerId);
    return ok;
  };
  const kept = <T,>(o: Record<string, T>, ok: (key: string, v: T) => boolean) => Object.fromEntries(Object.entries(o).filter(([k, v]) => ok(k, v)));
  const levers = s.levers.reduce<Lever[]>((all, l) => (isProvider(l.providerId) && (l.matterTypeId === undefined || (PER_TYPE.includes(l.kind) && isType(l.matterTypeId))) ? setLever(all, l) : all), []);
  return {
    scenario: {
      ...s,
      configVersion: config.version,
      inputs,
      levers,
      mix: kept(s.mix, (typeId, who) => isType(typeId) && (who === IN_HOUSE_ID || isProvider(who))),
      margins: kept(s.margins, (p) => isProvider(p)),
      outside: kept(s.outside, isType),
    },
    dropped: [...dropped],
  };
}
