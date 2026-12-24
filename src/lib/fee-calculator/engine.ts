/**
 * Legal fee calculator: pure calculation engine. No React, no I/O, no rounding.
 * All percentages are 0 to 100. All money is in the config currency.
 * Providers, matter types and size measures are data: nothing here names one.
 */
export type Level = 'senior' | 'mid' | 'junior';
export type CapabilityKey = 'expertise' | 'knowledge' | 'success' | 'technology';
export const LEVELS: Level[] = ['senior', 'mid', 'junior'];
export const CAPABILITIES: CapabilityKey[] = ['expertise', 'knowledge', 'success', 'technology'];

/** fixed + sum(perSize[i] * size[i]) + pctOfValue% of the matter value */
export interface Linear { fixed: number; perSize: number[]; pctOfValue?: number }

export interface Provider {
  id: string; name: string; shortName: string; order: number; active: boolean;
  /** baseline = today's fee, subject = the fee being designed, competitor = any other. One baseline and one subject. */
  role: 'baseline' | 'subject' | 'competitor';
  billingRates: Record<Level, number>;
  costRates: Record<Level, number>;
  assistiveAiPerHour: number;
  tokenPricePerMillion: number;
  /** annualSpend excludes metered tokens, or they are counted twice */
  platform: { annualSpend: number; serviceSharePct: number; unitsPerYear: number };
}
export type FeeMethod = 'hourly' | 'list' | 'model' | 'notOffered';
export interface ProviderAssumptions {
  feeMethod: FeeMethod;
  hours: Linear; mix: Record<Level, number>;
  tokensThousands: Linear; platformUnits: Linear; risk: Linear; listPrice: Linear;
  capability: Record<CapabilityKey, number>;
  valueDeliveredPct: number;
}
export interface MatterType {
  id: string; name: string; description: string; order: number; active: boolean;
  valueLabel: string; sizeMeasures: { id: string; label: string }[];
  example: { value: number; sizes: number[]; complexityId: string; volumePerYear: number };
  /** market = referencePrice below. cost = subject's cost to deliver plus targetMarginPct. */
  referenceSource: 'market' | 'cost';
  referencePrice: Linear; targetMarginPct: number;
  alternative: { kind: 'provider'; providerId: string } | { kind: 'other' } | { kind: 'none' };
  otherProviderPrice: Linear;
  value: {
    gainPct: number; lossAvoidedPct: number; timePct: number; certaintyPct: number;
    attributionPct: number; confidencePct: number; sharePct: number;
    /** Above startsAt, value counted grows as startsAt * (value/startsAt)^exponent */
    taper: { enabled: boolean; startsAt: number; exponent: number };
  };
  terms: { method: 'combined' | 'value' | 'capability'; valueParticipationPct: number; atRiskPct: number };
  capabilityWeights: Record<CapabilityKey, number>;
  byProvider: Record<string, ProviderAssumptions>;
}
export interface FeeConfig {
  schemaVersion: 1; version: string; currency: string;
  complexityLevels: { id: string; label: string; factor: number }[];
  providers: Provider[]; matterTypes: MatterType[];
}
export interface MatterInput {
  matterTypeId: string; value: number; sizes: number[]; complexityId: string; volumePerYear: number;
  /** Optional facts about the baseline provider. They replace the estimate. */
  currentFee?: number; quotedRate?: number; quotedHours?: number;
  /** Optional: replaces the estimated extra value in full */
  knownExtraValue?: number;
  /** Result achieved against target. Default 100. */
  resultAchievedPct?: number;
}
export type Flag = 'cappedAtValue' | 'fixedBelowCost' | 'losesMoney' | 'referenceFromCost' | 'noComparable' | 'costNotEstimated';
export interface ProviderResult {
  providerId: string; offered: boolean; feeMethod: FeeMethod;
  hours: number; estimatedHours: number; billingRate: number; costRate: number; hourlyTotal: number;
  people: number; platformUnits: number; platformUnitCost: number; platform: number; tokensThousands: number; tokens: number;
  technology: number; risk: number; cost: number;
  capabilityIndex: number; capabilityPrice: number; valuePrice: number | null; modelFee: number;
  fee: number | null; margin: number | null; marginPct: number | null;
  feePerHour: number | null; profitPerHour: number | null; technologySharePct: number; annualFee: number | null;
  /** Range of hourly rates the subject's model prices support for this provider's hours */
  supportedRate: { low: number; high: number } | null;
}
export interface MatterResult {
  matterTypeId: string; complexityFactor: number; referencePrice: number; alternativePrice: number;
  extraValue: number; extraValueShare: number;
  providers: ProviderResult[];
  subject: { fixedFee: number; outcomeFeeAtTarget: number; outcomeMultiple: number; totalAtResult: number } | null;
  /** baseline hourly total / highest fee the models support. Above 1 = not supported. */
  hourlyQuoteRatio: number | null;
  flags: Flag[];
}

const n = (v: number | undefined | null): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
const pct = (v: number | undefined): number => n(v) / 100;
export const linear = (l: Linear, sizes: number[], value: number): number =>
  n(l.fixed) + l.perSize.reduce((sum, rate, i) => sum + n(rate) * n(sizes[i]), 0) + pct(l.pctOfValue) * value;

export function calculateMatter(config: FeeConfig, input: MatterInput): MatterResult {
  const type = config.matterTypes.find((m) => m.id === input.matterTypeId);
  if (!type) throw new Error(`Unknown matter type: ${input.matterTypeId}`);
  const providers = config.providers.filter((p) => p.active).sort((a, b) => a.order - b.order);
  const baseline = providers.find((p) => p.role === 'baseline');
  const subject = providers.find((p) => p.role === 'subject');
  if (!subject) throw new Error('The config needs one active subject provider');
  const value = n(input.value), sizes = input.sizes;
  const x = config.complexityLevels.find((c) => c.id === input.complexityId)?.factor ?? 1;

  // 1. Cost to deliver
  const base = new Map(providers.map((p) => {
    const a = type.byProvider[p.id];
    if (!a) throw new Error(`${type.id} has no assumptions for provider ${p.id}`);
    const isBase = p.id === baseline?.id;
    const mixTotal = LEVELS.reduce((s, l) => s + n(a.mix[l]), 0) || 1;
    const blend = (r: Record<Level, number>) => LEVELS.reduce((s, l) => s + (n(a.mix[l]) / mixTotal) * n(r[l]), 0);
    const estimatedHours = linear(a.hours, sizes, 0) * x;
    const hours = isBase && n(input.quotedHours) ? n(input.quotedHours) : estimatedHours;
    const billingRate = isBase && n(input.quotedRate) ? n(input.quotedRate) : blend(p.billingRates);
    const costRate = blend(p.costRates);
    const people = hours * (costRate + n(p.assistiveAiPerHour));
    const units = linear(a.platformUnits, sizes, 0);
    const unitCost = n(p.platform.unitsPerYear) ? (n(p.platform.annualSpend) * pct(p.platform.serviceSharePct)) / p.platform.unitsPerYear : 0;
    const platform = units * unitCost;
    const tokensThousands = linear(a.tokensThousands, sizes, 0);
    const tokens = (tokensThousands / 1000) * n(p.tokenPricePerMillion);
    const risk = linear(a.risk, sizes, value);
    return [p.id, { a, isBase, hours, estimatedHours, billingRate, costRate, people, units, unitCost, platform, tokensThousands, tokens, risk,
      cost: people + platform + tokens + risk, hourlyTotal: hours * billingRate, listPrice: linear(a.listPrice, sizes, value) * x }] as const;
  }));

  // 2. Reference price and extra value
  const fromCost = type.referenceSource === 'cost';
  const referencePrice = fromCost
    ? base.get(subject.id)!.cost / (1 - Math.min(pct(type.targetMarginPct), 0.95))
    : linear(type.referencePrice, sizes, value);
  const referenceComplexity = fromCost ? 1 : x; // cost already includes complexity
  const v = type.value, t = v.taper;
  const counted = t.enabled && n(t.startsAt) && value > t.startsAt ? t.startsAt * Math.pow(value / t.startsAt, n(t.exponent)) : value;
  const extraValue = n(input.knownExtraValue) || counted * (pct(v.gainPct) + pct(v.lossAvoidedPct) + pct(v.timePct) + pct(v.certaintyPct));
  const extraValueShare = extraValue * pct(v.attributionPct) * pct(v.confidencePct) * pct(v.sharePct);

  // 3. Model prices
  const weightTotal = CAPABILITIES.reduce((s, k) => s + n(type.capabilityWeights[k]), 0);
  const { method } = type.terms;
  const price = (id: string, alternative: number | null) => {
    const a = base.get(id)!.a;
    const capabilityIndex = weightTotal ? CAPABILITIES.reduce((s, k) => s + n(type.capabilityWeights[k]) * n(a.capability[k]), 0) / weightTotal : 0;
    const capabilityPrice = referencePrice * referenceComplexity * capabilityIndex;
    const valuePrice = alternative === null ? null : alternative + extraValueShare * pct(a.valueDeliveredPct);
    const capped = method === 'combined' && valuePrice !== null && valuePrice < capabilityPrice;
    const modelFee = method === 'capability' || valuePrice === null ? capabilityPrice
      : method === 'value' || capped ? valuePrice
      : capabilityPrice + Math.min(pct(type.terms.valueParticipationPct), 1) * (valuePrice - capabilityPrice);
    return { capabilityIndex, capabilityPrice, valuePrice, capped, modelFee };
  };
  /** A fee that does not need the model: a known fee, an hourly total or a price list */
  const direct = (id: string): number | null => {
    const b = base.get(id)!;
    if (b.isBase && n(input.currentFee)) return n(input.currentFee);
    if (b.a.feeMethod === 'hourly') return b.hourlyTotal;
    if (b.a.feeMethod === 'list') return b.listPrice;
    return null;
  };
  // If the alternative is one of the providers and it uses the model, price it on capability alone. This avoids a circular reference.
  const altId = type.alternative.kind === 'provider' && base.has(type.alternative.providerId) ? type.alternative.providerId : null;
  const alternativePrice = altId ? direct(altId) ?? price(altId, null).capabilityPrice
    : type.alternative.kind === 'other' ? linear(type.otherProviderPrice, sizes, value) * x : 0;

  const subjectPrice = price(subject.id, subject.id === altId ? null : alternativePrice);
  const vp = subjectPrice.valuePrice, cp = subjectPrice.capabilityPrice;
  const low = method === 'capability' || vp === null ? cp : method === 'value' ? vp : Math.min(cp, vp);
  const high = method === 'capability' || vp === null ? cp : method === 'value' || subjectPrice.capped ? vp : Math.max(cp, vp);

  // 4. Results by provider
  const results: ProviderResult[] = providers.map((p) => {
    const b = base.get(p.id)!, m = price(p.id, p.id === altId ? null : alternativePrice), d = direct(p.id);
    const fee = b.a.feeMethod === 'notOffered' && d === null ? null : d ?? m.modelFee;
    const technology = b.platform + b.tokens, margin = fee === null ? null : fee - b.cost;
    return {
      providerId: p.id, offered: fee !== null, feeMethod: b.a.feeMethod,
      hours: b.hours, estimatedHours: b.estimatedHours, billingRate: b.billingRate, costRate: b.costRate, hourlyTotal: b.hourlyTotal,
      people: b.people, platformUnits: b.units, platformUnitCost: b.unitCost, platform: b.platform, tokensThousands: b.tokensThousands, tokens: b.tokens,
      technology, risk: b.risk, cost: b.cost,
      capabilityIndex: m.capabilityIndex, capabilityPrice: m.capabilityPrice, valuePrice: m.valuePrice, modelFee: m.modelFee,
      fee, margin, marginPct: fee ? (margin! / fee) * 100 : null,
      feePerHour: fee !== null && b.hours ? fee / b.hours : null, profitPerHour: margin !== null && b.hours ? margin / b.hours : null,
      technologySharePct: b.cost ? (technology / b.cost) * 100 : 0, annualFee: fee === null ? null : fee * n(input.volumePerYear),
      supportedRate: fee !== null && b.hours && b.billingRate ? { low: low / b.hours, high: high / b.hours } : null,
    };
  });

  // 5. Fixed and outcome split, and flags
  const s = results.find((r) => r.providerId === subject.id)!, bl = results.find((r) => r.providerId === baseline?.id);
  const atRisk = method === 'capability' || s.feeMethod !== 'model' ? 0 : Math.min(pct(type.terms.atRiskPct), 1);
  const outcomeMultiple = Math.min(1.5, pct(input.resultAchievedPct ?? 100));
  const split = s.fee === null ? null : {
    fixedFee: s.fee * (1 - atRisk), outcomeFeeAtTarget: s.fee * atRisk, outcomeMultiple,
    totalAtResult: s.fee * (1 - atRisk) + s.fee * atRisk * outcomeMultiple };
  const flags: Flag[] = [];
  if (subjectPrice.capped) flags.push('cappedAtValue');
  if (split && split.fixedFee < s.cost) flags.push('fixedBelowCost');
  if (results.some((r) => r.margin !== null && r.margin < 0)) flags.push('losesMoney');
  if (fromCost) flags.push('referenceFromCost');
  if (type.alternative.kind === 'none') flags.push('noComparable');
  if (results.some((r) => r.offered && r.cost === 0)) flags.push('costNotEstimated');
  return { matterTypeId: type.id, complexityFactor: x, referencePrice, alternativePrice, extraValue, extraValueShare, providers: results,
    subject: split, hourlyQuoteRatio: bl?.offered && bl.hourlyTotal && high ? bl.hourlyTotal / high : null, flags };
}

/** The saved example for a matter type, ready to calculate */
export const exampleInput = (m: MatterType): MatterInput => ({ matterTypeId: m.id, ...m.example, sizes: [...m.example.sizes] });

// ---------- Portfolio (dashboard) ----------
export interface PortfolioResult {
  matters: MatterResult[];
  /** Totals use only matters that every active provider offers, so providers are compared on the same work */
  totals: { providerId: string; annualFee: number; annualCost: number; annualHours: number; annualTechnology: number; annualMargin: number }[];
  excludedMatterTypeIds: string[];
}
export function calculatePortfolio(config: FeeConfig, inputs: MatterInput[]): PortfolioResult {
  const matters = inputs.map((i) => calculateMatter(config, i));
  const shared = matters.map((m, i) => ({ m, vol: n(inputs[i].volumePerYear) })).filter(({ m }) => m.providers.every((p) => p.offered));
  const ids = config.providers.filter((p) => p.active).sort((a, b) => a.order - b.order).map((p) => p.id);
  const totals = ids.map((providerId) => shared.reduce((t, { m, vol }) => {
    const r = m.providers.find((p) => p.providerId === providerId)!;
    return { providerId, annualFee: t.annualFee + r.fee! * vol, annualCost: t.annualCost + r.cost * vol, annualHours: t.annualHours + r.hours * vol,
      annualTechnology: t.annualTechnology + r.technology * vol, annualMargin: t.annualMargin + r.margin! * vol };
  }, { providerId, annualFee: 0, annualCost: 0, annualHours: 0, annualTechnology: 0, annualMargin: 0 }));
  return { matters, totals, excludedMatterTypeIds: matters.filter((m) => m.providers.some((p) => !p.offered)).map((m) => m.matterTypeId) };
}

// ---------- Scenarios ----------
export type LeverKind = 'attorneyHours' | 'billingRates' | 'costRates' | 'platformSpend' | 'tokenPrice' | 'listPrice';
/** changePct: -25 means 25% lower. Scenario levers never change the stored config. */
export interface Lever { kind: LeverKind; providerId: string; changePct: number; matterTypeId?: string }
export interface Scenario {
  id: string; name: string; notes?: string; createdAt: string; updatedAt: string;
  configVersion: string; inputs: MatterInput[]; levers: Lever[];
}
const scale = (l: Linear, f: number): Linear => ({ fixed: l.fixed * f, perSize: l.perSize.map((r) => r * f), pctOfValue: n(l.pctOfValue) * f });
export function applyLevers(config: FeeConfig, levers: Lever[]): FeeConfig {
  const c: FeeConfig = JSON.parse(JSON.stringify(config));
  for (const lv of levers) {
    const f = Math.max(0, 1 + lv.changePct / 100), p = c.providers.find((q) => q.id === lv.providerId);
    if (!p) continue;
    if (lv.kind === 'billingRates' || lv.kind === 'costRates') LEVELS.forEach((l) => { p[lv.kind as 'billingRates' | 'costRates'][l] *= f; });
    else if (lv.kind === 'platformSpend') p.platform.annualSpend *= f;
    else if (lv.kind === 'tokenPrice') p.tokenPricePerMillion *= f;
    else for (const m of c.matterTypes) {
      if (lv.matterTypeId && m.id !== lv.matterTypeId) continue;
      const a = m.byProvider[p.id];
      if (lv.kind === 'attorneyHours') a.hours = scale(a.hours, f); else a.listPrice = scale(a.listPrice, f);
    }
  }
  return c;
}
export const calculateScenario = (config: FeeConfig, s: Scenario): PortfolioResult => calculatePortfolio(applyLevers(config, s.levers), s.inputs);

// ---------- Validation (admin publish gate and config load) ----------
export function validateConfig(c: FeeConfig): string[] {
  const e: string[] = [], active = c.providers.filter((p) => p.active);
  const dup = (ids: string[], what: string) => { if (new Set(ids).size !== ids.length) e.push(`Two ${what} share an id`); };
  dup(c.providers.map((p) => p.id), 'providers'); dup(c.matterTypes.map((m) => m.id), 'matter types');
  for (const role of ['baseline', 'subject'] as const) if (active.filter((p) => p.role === role).length !== 1) e.push(`Exactly one active provider must have the role ${role}`);
  if (!c.complexityLevels.some((l) => l.factor === 1)) e.push('One complexity level must have a factor of 1');
  const bad = (v: unknown) => typeof v !== 'number' || !Number.isFinite(v) || v < 0;
  const walk = (o: unknown, path: string): void => {
    if (typeof o === 'number') { if (bad(o)) e.push(`${path} must be zero or more`); if (/Pct$/.test(path) && o > 100) e.push(`${path} must be 100 or less`); }
    else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`);
  };
  c.providers.forEach((p) => walk(p, p.id));
  for (const m of c.matterTypes) {
    walk(m, m.id);
    const size = m.sizeMeasures.length, w = CAPABILITIES.reduce((s, k) => s + m.capabilityWeights[k], 0);
    if (size < 1 || size > 4) e.push(`${m.id}: use one to four size measures`);
    if (Math.abs(w - 100) > 0.01) e.push(`${m.id}: capability weights must add to 100`);
    if (m.example.sizes.length !== size) e.push(`${m.id}: the example needs ${size} sizes`);
    if (!c.complexityLevels.some((l) => l.id === m.example.complexityId)) e.push(`${m.id}: unknown complexity level in the example`);
    if (m.alternative.kind === 'provider') { const id = m.alternative.providerId; if (!active.some((p) => p.id === id)) e.push(`${m.id}: the alternative provider is missing or inactive`); }
    for (const [k, l] of [['referencePrice', m.referencePrice], ['otherProviderPrice', m.otherProviderPrice]] as const) if (l.perSize.length !== size) e.push(`${m.id}.${k}: needs ${size} size rates`);
    for (const p of c.providers) {
      const a = m.byProvider[p.id];
      if (!a) { e.push(`${m.id}: no assumptions for ${p.id}`); continue; }
      if (Math.abs(LEVELS.reduce((s, l) => s + a.mix[l], 0) - 100) > 0.01) e.push(`${m.id}.${p.id}: the lawyer mix must add to 100`);
      for (const k of ['hours', 'tokensThousands', 'platformUnits', 'risk', 'listPrice'] as const) if (a[k].perSize.length !== size) e.push(`${m.id}.${p.id}.${k}: needs ${size} size rates`);
      for (const k of CAPABILITIES) if (a.capability[k] < 0.5 || a.capability[k] > 2) e.push(`${m.id}.${p.id}: capability scores run from 0.5 to 2.0`);
    }
  }
  return e;
}
