import { z } from "zod";
import { validateConfig, type FeeConfig } from "./engine";

/**
 * Structure check for a fee configuration that comes from outside the bundle.
 * The engine's validateConfig checks the rules between fields, but assumes the
 * right shape: it throws on a missing list and lets text through where a
 * number belongs. This runs first, so both can be trusted together.
 */
const num = z.number().finite().min(0);
const id = z.string().min(1);
const linear = z.object({ fixed: num, perSize: z.array(num), pctOfValue: num.optional() });
const levels = z.object({ senior: num, mid: num, junior: num });
const capability = z.object({ expertise: num, knowledge: num, success: num, technology: num });

const provider = z.object({
  id,
  name: id,
  shortName: id,
  order: z.number().finite(),
  active: z.boolean(),
  role: z.enum(["baseline", "subject", "competitor"]),
  billingRates: levels,
  costRates: levels,
  assistiveAiPerHour: num,
  tokenPricePerMillion: num,
  platform: z.object({ annualSpend: num, serviceSharePct: num, unitsPerYear: num }),
});

const assumptions = z.object({
  feeMethod: z.enum(["hourly", "list", "model", "notOffered"]),
  hours: linear,
  mix: levels,
  tokensThousands: linear,
  platformUnits: linear,
  risk: linear,
  listPrice: linear,
  capability,
  valueDeliveredPct: num,
});

const matterType = z.object({
  id,
  name: id,
  description: z.string(),
  order: z.number().finite(),
  active: z.boolean(),
  valueLabel: id,
  sizeMeasures: z.array(z.object({ id, label: id })),
  example: z.object({ value: num, sizes: z.array(num), complexityId: id, volumePerYear: num }),
  referenceSource: z.enum(["market", "cost"]),
  referencePrice: linear,
  targetMarginPct: num,
  alternative: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("provider"), providerId: id }),
    z.object({ kind: z.literal("other") }),
    z.object({ kind: z.literal("none") }),
  ]),
  otherProviderPrice: linear,
  value: z.object({
    gainPct: num,
    lossAvoidedPct: num,
    timePct: num,
    certaintyPct: num,
    attributionPct: num,
    confidencePct: num,
    sharePct: num,
    taper: z.object({ enabled: z.boolean(), startsAt: num, exponent: num }),
  }),
  terms: z.object({ method: z.enum(["combined", "value", "capability"]), valueParticipationPct: num, atRiskPct: num }),
  capabilityWeights: capability,
  byProvider: z.record(z.string(), assumptions),
});

export const feeConfig = z.object({
  schemaVersion: z.literal(1),
  version: id,
  currency: z.literal("USD"),
  complexityLevels: z.array(z.object({ id, label: id, factor: num })).min(1),
  providers: z.array(provider).min(1),
  matterTypes: z.array(matterType).min(1),
});

export type ConfigCheck = { ok: true; config: FeeConfig } | { ok: false; errors: string[] };

export function checkConfig(raw: unknown): ConfigCheck {
  const shape = feeConfig.safeParse(raw);
  if (!shape.success) return { ok: false, errors: shape.error.issues.map((i) => `${i.path.join(".") || "config"}: ${i.message}`) };
  const config: FeeConfig = shape.data;
  const errors = validateConfig(config);
  if (!config.matterTypes.some((m) => m.active)) errors.push("At least one matter type must be active");
  return errors.length ? { ok: false, errors } : { ok: true, config };
}
