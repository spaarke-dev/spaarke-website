import defaults from "./inhouse.default.json";
import { calculateMatter, type FeeConfig, type Level, type Linear, type MatterInput, type MatterResult, type Provider, type ProviderResult } from "./engine";

/**
 * A technology-enabled legal department doing the work itself. It charges no
 * fee, so it is not one of the engine's priced providers: it goes through the
 * engine in a run of its own, as a provider that is not offered, which works
 * out hours, people, technology and risk and leaves every fee alone. The part
 * the department still sends out is then priced at the traditional firm's fee.
 *
 * The defaults are placeholders approved by the owner on 2026-12-24, not
 * market data. An admin can publish others, and the visitor can change every one.
 */
export interface InHouseAssumptions {
  senior: number;
  mid: number;
  junior: number;
  assistiveAiPerHour: number;
  /** Hours, technology and risk, as a percentage of the tech-led firm's. */
  hoursPct: number;
  technologyPct: number;
  riskPct: number;
  /** The part of this matter still sent to a law firm. */
  outsideCounselPct: number;
}
export type InHouseKey = keyof InHouseAssumptions;
/** What the visitor changed. Anything missing keeps its default. */
export type InHouseChanges = Partial<InHouseAssumptions>;

/** Highest value each assumption accepts, for the form and for links. */
export const IN_HOUSE_MAX: Record<InHouseKey, number> = {
  senior: 10_000,
  mid: 10_000,
  junior: 10_000,
  assistiveAiPerHour: 10_000,
  hoursPct: 1_000,
  technologyPct: 1_000,
  riskPct: 1_000,
  outsideCounselPct: 100,
};
export const IN_HOUSE_KEYS = Object.keys(IN_HOUSE_MAX) as InHouseKey[];

/** The starting figures, as the admin area stores them: one outside counsel share per matter type id. */
export interface InHouseStart {
  costRates: Record<Level, number>;
  assistiveAiPerHour: number;
  hoursPct: number;
  technologyPct: number;
  riskPct: number;
  outsideCounselPct: Record<string, number>;
}
export const BUNDLED_IN_HOUSE: InHouseStart = defaults;

/** A matter type added later keeps everything in-house until an admin or a visitor changes it. */
export function inHouseDefaults(matterTypeId: string, start: InHouseStart = BUNDLED_IN_HOUSE): InHouseAssumptions {
  const { costRates, outsideCounselPct, ...rest } = start;
  return { ...costRates, ...rest, outsideCounselPct: outsideCounselPct[matterTypeId] ?? 0 };
}

export interface InHouseResult {
  assumptions: InHouseAssumptions;
  /** Doing the whole matter, from the engine. */
  whole: ProviderResult;
  /** The part kept in the department, 0 to 1. */
  kept: number;
  hours: number;
  people: number;
  technology: number;
  risk: number;
  /** The firm's fee the outside part is priced at. Null when no firm offers this work. */
  outsideFee: { providerId: string; fee: number } | null;
  outside: number;
  total: number;
  annual: number;
  /** The configuration the engine ran, for writing the working out. */
  config: FeeConfig;
}

/** Not a valid provider id (fees.ts), so it can never be one an admin added. */
export const IN_HOUSE_ID = "(in-house)";
const scale = (l: Linear, pct: number): Linear => ({
  fixed: (l.fixed * pct) / 100,
  perSize: l.perSize.map((r) => (r * pct) / 100),
  ...(l.pctOfValue === undefined ? {} : { pctOfValue: (l.pctOfValue * pct) / 100 }),
});

/** `fees` is the result shown on the page, so a known fee or a lowered margin counts for the outside part too. */
export function calculateInHouse(config: FeeConfig, input: MatterInput, fees: MatterResult, changes: InHouseChanges = {}, start: InHouseStart = BUNDLED_IN_HOUSE): InHouseResult {
  const a = { ...inHouseDefaults(input.matterTypeId, start), ...changes };
  const active = config.providers.filter((p) => p.active);
  const subject = active.find((p) => p.role === "subject")!;
  const baseline = active.find((p) => p.role === "baseline");
  const provider: Provider = {
    ...subject,
    id: IN_HOUSE_ID,
    role: "competitor",
    billingRates: { senior: 0, mid: 0, junior: 0 },
    costRates: { senior: a.senior, mid: a.mid, junior: a.junior },
    assistiveAiPerHour: a.assistiveAiPerHour,
  };
  const own: FeeConfig = {
    ...config,
    providers: [...config.providers, provider],
    matterTypes: config.matterTypes
      .filter((m) => m.id === input.matterTypeId)
      .map((m) => {
        const from = m.byProvider[subject.id];
        return {
          ...m,
          byProvider: {
            ...m.byProvider,
            [IN_HOUSE_ID]: {
              ...from,
              feeMethod: "notOffered" as const,
              hours: scale(from.hours, a.hoursPct),
              platformUnits: scale(from.platformUnits, a.technologyPct),
              tokensThousands: scale(from.tokensThousands, a.technologyPct),
              risk: scale(from.risk, a.riskPct),
            },
          },
        };
      }),
  };
  const whole = calculateMatter(own, input).providers.find((p) => p.providerId === IN_HOUSE_ID)!;

  const priced = [baseline, subject].flatMap((p) => {
    const fee = p && fees.providers.find((r) => r.providerId === p.id)?.fee;
    return p && typeof fee === "number" ? [{ providerId: p.id, fee }] : [];
  });
  const outsideFee = priced[0] ?? null;
  const sent = outsideFee ? a.outsideCounselPct / 100 : 0;
  const kept = 1 - sent;
  const outside = outsideFee ? outsideFee.fee * sent : 0;
  const total = whole.cost * kept + outside;
  return {
    assumptions: a,
    whole,
    kept,
    hours: whole.hours * kept,
    people: whole.people * kept,
    technology: whole.technology * kept,
    risk: whole.risk * kept,
    outsideFee,
    outside,
    total,
    annual: total * input.volumePerYear,
    config: own,
  };
}
