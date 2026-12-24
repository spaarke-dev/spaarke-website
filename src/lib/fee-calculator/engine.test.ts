import { describe, expect, it } from 'vitest';
import config from './config.default.json';
import golden from './golden-results.json';
import { applyLevers, calculateMatter, calculatePortfolio, calculateScenario, exampleInput, validateConfig, type FeeConfig, type MatterInput } from './engine';

const cfg = config as unknown as FeeConfig;
const clone = (): FeeConfig => JSON.parse(JSON.stringify(cfg));
const type = (id: string, c = cfg) => c.matterTypes.find((m) => m.id === id)!;
const input = (id: string, over: Partial<MatterInput> = {}): MatterInput => ({ ...exampleInput(type(id)), ...over });
const get = (id: string, provider: string, over: Partial<MatterInput> = {}, c = cfg) => calculateMatter(c, input(id, over)).providers.find((p) => p.providerId === provider)!;
const deepClose = (actual: unknown, expected: unknown, path = ''): void => {
  if (typeof expected === 'number') expect(actual as number, path).toBeCloseTo(expected, 4);
  else if (expected && typeof expected === 'object') for (const [k, v] of Object.entries(expected)) deepClose((actual as Record<string, unknown>)[k], v, `${path}.${k}`);
  else expect(actual, path).toEqual(expected);
};

describe('golden results', () => {
  for (const g of golden.matters) it(`${g.name}`, () => deepClose(calculateMatter(cfg, g.input as MatterInput), g.result, g.name));
  it('portfolio of the six active matter types', () => deepClose(calculatePortfolio(cfg, cfg.matterTypes.filter((m) => m.active).map(exampleInput)), golden.portfolio));
});

describe('rules', () => {
  it('the parts of cost add up, and fee = cost + margin', () => {
    for (const m of cfg.matterTypes) for (const p of calculateMatter(cfg, exampleInput(m)).providers) {
      expect(p.people + p.technology + p.risk).toBeCloseTo(p.cost, 6);
      if (p.fee !== null) expect(p.cost + p.margin!).toBeCloseTo(p.fee, 6);
    }
  });
  it('subject cost never changes a market-referenced model fee', () => {
    const c = applyLevers(cfg, [{ kind: 'attorneyHours', providerId: 'techLed', changePct: 50 }, { kind: 'tokenPrice', providerId: 'techLed', changePct: 400 }]);
    expect(get('mna', 'techLed', {}, c).fee).toBeCloseTo(get('mna', 'techLed').fee!, 6);
    expect(get('mna', 'techLed', {}, c).cost).toBeGreaterThan(get('mna', 'techLed').cost);
  });
  it('caps the fee at value when value is below capability', () => {
    const r = calculateMatter(cfg, input('contract-review', { sizes: [60, 1] })), p = r.providers.find((q) => q.providerId === 'techLed')!;
    expect(r.flags).toContain('cappedAtValue'); expect(p.fee).toBeCloseTo(p.valuePrice!, 6); expect(p.valuePrice!).toBeLessThan(p.capabilityPrice);
  });
  it('quotes replace estimates for the baseline only', () => {
    const p = get('nda', 'traditional', { quotedRate: 800, quotedHours: 2 });
    expect(p.fee).toBe(1600); expect(p.hours).toBe(2);
    expect(get('nda', 'traditional', { currentFee: 999 }).fee).toBe(999);
    expect(get('nda', 'techLed', { quotedHours: 2 }).hours).toBeCloseTo(get('nda', 'techLed').hours, 9);
  });
  it('complexity scales hours but not tokens', () => {
    const a = get('mna', 'techLed'), b = get('mna', 'techLed', { complexityId: 'high' });
    expect(b.hours).toBeCloseTo(a.hours * 1.3, 6); expect(b.tokens).toBeCloseTo(a.tokens, 6);
  });
  it('an alternative priced by the model does not loop', () => {
    const c = clone(); type('nda', c).byProvider.aiNative.feeMethod = 'model';
    const r = calculateMatter(c, input('nda')), ai = r.providers.find((p) => p.providerId === 'aiNative')!;
    expect(ai.fee).toBeCloseTo(ai.capabilityPrice, 6); expect(r.alternativePrice).toBeCloseTo(ai.capabilityPrice, 6);
  });
  it('taper lowers extra value only above its start', () => {
    const c = clone(), t = type('mna', c).value.taper; t.enabled = true;
    expect(calculateMatter(c, input('mna')).extraValue).toBeCloseTo(calculateMatter(cfg, input('mna')).extraValue, 6);
    expect(calculateMatter(c, input('mna', { value: 120_000_000 })).extraValue).toBeCloseTo(1_050_000 * Math.pow(2, 0.6), 4);
  });
  it('outcome fee moves with the result and stops at 1.5', () => {
    const at = (resultAchievedPct: number) => calculateMatter(cfg, input('litigation', { resultAchievedPct })).subject!;
    expect(at(0).totalAtResult).toBeCloseTo(at(0).fixedFee, 6); expect(at(300).outcomeMultiple).toBe(1.5);
  });
  it('a provider that does not offer a matter is left out of totals', () => {
    const p = calculatePortfolio(cfg, [input('nda'), input('portfolio-monitoring')]);
    expect(p.excludedMatterTypeIds).toEqual(['portfolio-monitoring']);
    expect(p.totals[0].annualFee).toBeCloseTo(get('nda', 'traditional').annualFee!, 6);
  });
  it('blank and negative inputs never produce NaN', () => {
    const r = calculateMatter(cfg, { matterTypeId: 'nda', value: NaN, sizes: [-1], complexityId: 'none', volumePerYear: NaN });
    for (const p of r.providers) for (const v of Object.values(p)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
  });
  it('works with a fourth provider and three size measures', () => {
    const c = clone(); c.providers.push({ ...JSON.parse(JSON.stringify(c.providers[2])), id: 'alsp', name: 'ALSP', order: 4 });
    for (const m of c.matterTypes) m.byProvider.alsp = JSON.parse(JSON.stringify(m.byProvider.aiNative));
    const m = type('nda', c); m.sizeMeasures.push({ id: 'x', label: 'Exhibits' }); m.example.sizes.push(2); m.referencePrice.perSize.push(10); m.otherProviderPrice.perSize.push(10);
    for (const a of Object.values(m.byProvider)) for (const k of ['hours', 'tokensThousands', 'platformUnits', 'risk', 'listPrice'] as const) a[k].perSize.push(1);
    expect(validateConfig(c)).toEqual([]); expect(calculateMatter(c, exampleInput(m)).providers).toHaveLength(4);
  });
});

describe('scenarios and validation', () => {
  it('levers change results without changing the config', () => {
    const before = JSON.stringify(cfg);
    const s = calculateScenario(cfg, { id: 's', name: 's', createdAt: '', updatedAt: '', configVersion: cfg.version, inputs: [input('nda')], levers: [{ kind: 'listPrice', providerId: 'aiNative', changePct: -50 }] });
    expect(s.matters[0].alternativePrice).toBeCloseTo(100, 6); expect(JSON.stringify(cfg)).toBe(before);
  });
  it('the default config is valid', () => expect(validateConfig(cfg)).toEqual([]));
  it('reports bad configs', () => {
    const c = clone(); c.matterTypes[0].capabilityWeights.technology = 90; c.providers[0].role = 'subject'; c.matterTypes[1].byProvider.techLed.mix.senior = 99; delete c.matterTypes[2].byProvider.aiNative;
    const e = validateConfig(c).join('\n');
    for (const s of ['weights must add to 100', 'role baseline', 'role subject', 'mix must add to 100', 'no assumptions for aiNative']) expect(e).toContain(s);
  });
});
