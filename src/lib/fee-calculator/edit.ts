import { CAPABILITIES, LEVELS, type CapabilityKey, type FeeConfig, type Level, type Linear, type MatterType, type Provider, type ProviderAssumptions } from "./engine";
import { sourceKey, type FeeDoc } from "./fees";

/**
 * Changes the admin area makes to a draft. Pure: each returns a new document.
 * The rules between fields (roles, size rates, ids) are kept here, so the
 * screens cannot leave a document half changed.
 */
type Movable = { id: string; order: number };

const slug = (name: string, taken: string[], fallback: string): string => {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "") || fallback;
  let id = base;
  for (let i = 2; taken.includes(id); i++) id = `${base}-${i}`;
  return id;
};
const nextOrder = (items: Movable[]) => Math.max(0, ...items.map((i) => i.order)) + 1;
export const inOrder = <T extends Movable>(items: T[]): T[] => [...items].sort((a, b) => a.order - b.order);
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const withConfig = (doc: FeeDoc, config: Partial<FeeConfig>): FeeDoc => ({ ...doc, config: { ...doc.config, ...config } });

/** Swap an item with its neighbor and renumber, so the order has no ties. */
function moved<T extends Movable>(items: T[], id: string, by: -1 | 1): T[] {
  const list = inOrder(items);
  const from = list.findIndex((i) => i.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= list.length) return items;
  [list[from], list[to]] = [list[to], list[from]];
  return list.map((i, n) => ({ ...i, order: n + 1 }));
}

export const patchProvider = (doc: FeeDoc, id: string, next: Partial<Provider>): FeeDoc =>
  withConfig(doc, { providers: doc.config.providers.map((p) => (p.id === id ? { ...p, ...next } : p)) });
export const patchType = (doc: FeeDoc, id: string, next: Partial<MatterType>): FeeDoc =>
  withConfig(doc, { matterTypes: doc.config.matterTypes.map((m) => (m.id === id ? { ...m, ...next } : m)) });
export function patchAssumptions(doc: FeeDoc, typeId: string, providerId: string, next: Partial<ProviderAssumptions>): FeeDoc {
  const type = doc.config.matterTypes.find((m) => m.id === typeId)!;
  return patchType(doc, typeId, { byProvider: { ...type.byProvider, [providerId]: { ...type.byProvider[providerId], ...next } } });
}
export const moveProvider = (doc: FeeDoc, id: string, by: -1 | 1) => withConfig(doc, { providers: moved(doc.config.providers, id, by) });
export const moveType = (doc: FeeDoc, id: string, by: -1 | 1) => withConfig(doc, { matterTypes: moved(doc.config.matterTypes, id, by) });

/** There is one baseline and one subject, so giving either role to a provider takes it from the one that had it. */
export function setRole(doc: FeeDoc, id: string, role: Provider["role"]): FeeDoc {
  const providers = doc.config.providers.map((p) => (p.id === id ? { ...p, role } : role !== "competitor" && p.role === role ? { ...p, role: "competitor" as const } : p));
  return withConfig(doc, { providers });
}

/** Its assumptions for every matter type are copied from `fromId`. */
export function addProvider(doc: FeeDoc, name: string, fromId: string): { doc: FeeDoc; id: string } {
  const { providers, matterTypes } = doc.config;
  const from = providers.find((p) => p.id === fromId)!;
  const id = slug(name, providers.map((p) => p.id), "provider");
  const provider: Provider = { ...clone(from), id, name, shortName: name, role: "competitor", order: nextOrder(providers), active: true };
  return {
    id,
    doc: withConfig(doc, {
      providers: [...providers, provider],
      matterTypes: matterTypes.map((m) => ({ ...m, byProvider: { ...m.byProvider, [id]: clone(m.byProvider[fromId]) } })),
    }),
  };
}

const levels = (senior: number, mid: number, junior: number): Record<Level, number> => ({ senior, mid, junior });
const each = (v: number) => Object.fromEntries(CAPABILITIES.map((k) => [k, v])) as Record<CapabilityKey, number>;
const none = (sizes: number): Linear => ({ fixed: 0, perSize: Array.from({ length: sizes }, () => 0) });

function blankType(config: FeeConfig, id: string, name: string): MatterType {
  const assumptions = (p: Provider): ProviderAssumptions => ({
    feeMethod: p.role === "baseline" ? "hourly" : p.role === "subject" ? "model" : "notOffered",
    hours: none(1),
    mix: levels(0, 100, 0),
    tokensThousands: none(1),
    platformUnits: none(1),
    risk: { ...none(1), pctOfValue: 0 },
    listPrice: { ...none(1), pctOfValue: 0 },
    capability: each(1),
    valueDeliveredPct: 100,
  });
  return {
    id,
    name,
    description: "",
    order: nextOrder(config.matterTypes),
    active: false,
    valueLabel: "Value of the matter, $",
    sizeMeasures: [{ id: "documents", label: "Documents" }],
    example: { value: 0, sizes: [1], complexityId: (config.complexityLevels.find((l) => l.factor === 1) ?? config.complexityLevels[0]).id, volumePerYear: 1 },
    referenceSource: "market",
    referencePrice: { ...none(1), pctOfValue: 0 },
    targetMarginPct: 35,
    alternative: { kind: "none" },
    otherProviderPrice: { ...none(1), pctOfValue: 0 },
    value: { gainPct: 0, lossAvoidedPct: 0, timePct: 0, certaintyPct: 0, attributionPct: 0, confidencePct: 0, sharePct: 0, taper: { enabled: false, startsAt: 0, exponent: 1 } },
    terms: { method: "combined", valueParticipationPct: 0, atRiskPct: 0 },
    capabilityWeights: each(25),
    byProvider: Object.fromEntries(config.providers.map((p) => [p.id, assumptions(p)])),
  };
}

/** Blank, or a copy of `fromId`. Starts inactive, so an unfinished type is not published by accident. */
export function addType(doc: FeeDoc, name: string, fromId: string | null): { doc: FeeDoc; id: string } {
  const { config, inHouse } = doc;
  const id = slug(name, config.matterTypes.map((m) => m.id), "matter-type");
  const from = fromId && config.matterTypes.find((m) => m.id === fromId);
  const type: MatterType = from ? { ...clone(from), id, name, order: nextOrder(config.matterTypes), active: false } : blankType(config, id, name);
  const share = from ? (inHouse.outsideCounselPct[from.id] ?? 0) : 0;
  return { id, doc: { ...withConfig(doc, { matterTypes: [...config.matterTypes, type] }), inHouse: { ...inHouse, outsideCounselPct: { ...inHouse.outsideCounselPct, [id]: share } } } };
}

const without = <T,>(o: Record<string, T>, drop: (key: string) => boolean) => Object.fromEntries(Object.entries(o).filter(([k]) => !drop(k)));

/** Only for one that was never published; publishErrors refuses the rest. */
export function removeProvider(doc: FeeDoc, id: string): FeeDoc {
  const matterTypes = doc.config.matterTypes.map((m) => ({ ...m, byProvider: without(m.byProvider, (k) => k === id) }));
  const next = withConfig(doc, { providers: doc.config.providers.filter((p) => p.id !== id), matterTypes });
  return { ...next, sources: without(doc.sources, (k) => k === sourceKey.provider(id) || (k.startsWith("type:") && k.endsWith(`:${id}`))) };
}
export function removeType(doc: FeeDoc, id: string): FeeDoc {
  const next = withConfig(doc, { matterTypes: doc.config.matterTypes.filter((m) => m.id !== id) });
  return {
    ...next,
    inHouse: { ...doc.inHouse, outsideCounselPct: without(doc.inHouse.outsideCounselPct, (k) => k === id) },
    sources: without(doc.sources, (k) => k === sourceKey.type(id) || k.startsWith(`${sourceKey.type(id)}:`)),
  };
}

const RATES = ["hours", "tokensThousands", "platformUnits", "risk", "listPrice"] as const;

/** Change every list of size rates for a type together. */
function resize(type: MatterType, change: (list: number[], added: number) => number[]): MatterType {
  const l = (v: Linear): Linear => ({ ...v, perSize: change(v.perSize, 0) });
  return {
    ...type,
    example: { ...type.example, sizes: change(type.example.sizes, 1) },
    referencePrice: l(type.referencePrice),
    otherProviderPrice: l(type.otherProviderPrice),
    byProvider: Object.fromEntries(Object.entries(type.byProvider).map(([id, a]) => [id, { ...a, ...Object.fromEntries(RATES.map((k) => [k, l(a[k])])) }])),
  };
}
export function addSize(type: MatterType, label: string): MatterType {
  const id = slug(label, type.sizeMeasures.map((s) => s.id), "size");
  return { ...resize(type, (list, added) => [...list, added]), sizeMeasures: [...type.sizeMeasures, { id, label }] };
}
export function removeSize(type: MatterType, index: number): MatterType {
  const drop = <T,>(list: T[]) => list.filter((_, i) => i !== index);
  return { ...resize(type, drop), sizeMeasures: drop(type.sizeMeasures) };
}

export function addLevel(doc: FeeDoc, label: string): FeeDoc {
  const list = doc.config.complexityLevels;
  return withConfig(doc, { complexityLevels: [...list, { id: slug(label, list.map((l) => l.id), "level"), label, factor: 1 }] });
}

/**
 * An old version with anything published since added back as inactive, because
 * published providers and matter types are never deleted.
 */
export function carryForward(old: FeeDoc, live: FeeDoc): FeeDoc {
  const has = (list: { id: string }[], id: string) => list.some((i) => i.id === id);
  const newProviders = live.config.providers.filter((p) => !has(old.config.providers, p.id)).map((p) => ({ ...p, active: false, role: "competitor" as const }));
  const providers = [...old.config.providers, ...newProviders];
  const active = new Set(providers.filter((p) => p.active).map((p) => p.id));
  const kept = old.config.matterTypes.map((m) => {
    const now = live.config.matterTypes.find((t) => t.id === m.id);
    // Size measures may differ between the two, so fit the newer provider's rates to the old ones.
    const added = newProviders.map((p) => [p.id, fit(now?.byProvider[p.id] ?? Object.values(m.byProvider)[0], m.sizeMeasures.length)]);
    return { ...m, byProvider: { ...m.byProvider, ...Object.fromEntries(added) } };
  });
  const levelIds = old.config.complexityLevels.map((l) => l.id);
  const newTypes = live.config.matterTypes
    .filter((m) => !has(old.config.matterTypes, m.id))
    .map((m) => ({
      ...m,
      active: false,
      alternative: m.alternative.kind === "provider" && !active.has(m.alternative.providerId) ? { kind: "none" as const } : m.alternative,
      example: levelIds.includes(m.example.complexityId) ? m.example : { ...m.example, complexityId: levelIds[0] },
    }));
  return {
    config: { ...old.config, providers, matterTypes: [...kept, ...newTypes] },
    inHouse: { ...old.inHouse, outsideCounselPct: { ...without(live.inHouse.outsideCounselPct, (k) => has(old.config.matterTypes, k)), ...old.inHouse.outsideCounselPct } },
    sources: { ...without(live.sources, (k) => ![...newProviders, ...newTypes].some((n) => k.split(":").includes(n.id))), ...old.sources },
  };
}
function fit(a: ProviderAssumptions, sizes: number): ProviderAssumptions {
  const l = (v: Linear): Linear => ({ ...v, perSize: Array.from({ length: sizes }, (_, i) => v.perSize[i] ?? 0) });
  return { ...a, ...Object.fromEntries(RATES.map((k) => [k, l(a[k])])) };
}

export const mixTotal = (mix: Record<Level, number>) => LEVELS.reduce((s, l) => s + mix[l], 0);
export const weightTotal = (w: Record<CapabilityKey, number>) => CAPABILITIES.reduce((s, k) => s + w[k], 0);
