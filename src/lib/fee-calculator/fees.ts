import { z } from "zod";
import bundledConfig from "./config.default.json";
import { validateConfig, type FeeConfig } from "./engine";
import { BUNDLED_IN_HOUSE, IN_HOUSE_MAX, type InHouseStart } from "./inhouse";
import { checkConfig, feeConfig } from "./schema";

/** Everything the calculator needs: the engine's configuration and the in-house starting figures. */
export interface FeeSet {
  config: FeeConfig;
  inHouse: InHouseStart;
}

/** Where a group of figures came from. Without one, the admin area marks the group "Unverified". */
export interface FeeSource {
  source: string;
  /** yyyy-mm-dd */
  date: string;
}

/** What an admin edits. The sources never reach the public page. */
export interface FeeDoc extends FeeSet {
  /** By sourceKey(). */
  sources: Record<string, FeeSource>;
}

export const sourceKey = {
  provider: (providerId: string) => `provider:${providerId}`,
  type: (typeId: string) => `type:${typeId}`,
  pair: (typeId: string, providerId: string) => `type:${typeId}:${providerId}`,
  inHouse: "in-house",
};

const share = z.number().finite().min(0);
const inHouseShape = z.object({
  costRates: z.object({ senior: share.max(IN_HOUSE_MAX.senior), mid: share.max(IN_HOUSE_MAX.mid), junior: share.max(IN_HOUSE_MAX.junior) }),
  assistiveAiPerHour: share.max(IN_HOUSE_MAX.assistiveAiPerHour),
  hoursPct: share.max(IN_HOUSE_MAX.hoursPct),
  technologyPct: share.max(IN_HOUSE_MAX.technologyPct),
  riskPct: share.max(IN_HOUSE_MAX.riskPct),
  outsideCounselPct: z.record(z.string(), share.max(IN_HOUSE_MAX.outsideCounselPct)),
});
const sourceShape = z.object({ source: z.string().trim().min(1).max(500), date: z.iso.date() });
const docShape = z.object({ config: feeConfig, inHouse: inHouseShape, sources: z.record(z.string(), sourceShape).default({}) });

/** Ids become object keys, link parameters and parts of messages, so they stay plain. */
const ID = /^[A-Za-z0-9][A-Za-z0-9-]{0,59}$/;

type Check<T> = { ok: true; value: T } | { ok: false; errors: string[] };
const issues = (e: z.ZodError) => e.issues.map((i) => `${i.path.join(".") || "The file"}: ${i.message}`);

/** For the public page: the structure, then every rule. */
export function checkFees(raw: unknown): Check<FeeSet> {
  const set = z.object({ config: z.unknown(), inHouse: inHouseShape }).safeParse(raw);
  if (!set.success) return { ok: false, errors: issues(set.error) };
  const config = checkConfig(set.data.config);
  return config.ok ? { ok: true, value: { config: config.config, inHouse: set.data.inHouse } } : { ok: false, errors: config.errors };
}

/** For a draft: the structure only, so unfinished work can be saved. Unknown fields are dropped. */
export function checkDraft(raw: unknown): Check<FeeDoc> {
  const doc = docShape.safeParse(raw);
  if (!doc.success) return { ok: false, errors: issues(doc.error) };
  const { config } = doc.data;
  const ids = [...config.providers.map((p) => p.id), ...config.matterTypes.map((m) => m.id), ...config.complexityLevels.map((c) => c.id)];
  const bad = ids.find((i) => !ID.test(i));
  if (bad !== undefined) return { ok: false, errors: [`"${bad.slice(0, 60)}" cannot be used as an id. Use letters, numbers and hyphens.`] };
  return { ok: true, value: doc.data };
}

/** What stops a draft from being published. Empty when it can be. */
export function publishErrors(doc: FeeDoc, live: FeeSet): string[] {
  const { config } = doc;
  const errors = validateConfig(config);
  if (!config.matterTypes.some((m) => m.active)) errors.push("At least one matter type must be active");
  const levels = config.complexityLevels.map((c) => c.id);
  if (new Set(levels).size !== levels.length) errors.push("Two complexity levels share an id");
  // Saved links and scenarios name these, so anything already published stays, inactive if need be.
  for (const [what, was, now] of [
    ["provider", live.config.providers, config.providers],
    ["matter type", live.config.matterTypes, config.matterTypes],
  ] as const) {
    for (const old of was) if (!now.some((n) => n.id === old.id)) errors.push(`The ${what} "${old.name}" has been published, so it cannot be deleted. Keep it and make it inactive.`);
  }
  return errors;
}

export const BUNDLED_FEES: FeeSet = { config: bundledConfig as unknown as FeeConfig, inHouse: BUNDLED_IN_HOUSE };

/** What reaches the browser: nothing inactive. */
export function publicFees({ config, inHouse }: FeeSet): FeeSet {
  const providers = config.providers.filter((p) => p.active);
  const keep = new Set(providers.map((p) => p.id));
  const matterTypes = config.matterTypes
    .filter((m) => m.active)
    .map((m) => ({ ...m, byProvider: Object.fromEntries(Object.entries(m.byProvider).filter(([id]) => keep.has(id))) }));
  const types = new Set(matterTypes.map((m) => m.id));
  return {
    config: { ...config, providers, matterTypes },
    inHouse: { ...inHouse, outsideCounselPct: Object.fromEntries(Object.entries(inHouse.outsideCounselPct).filter(([id]) => types.has(id))) },
  };
}
