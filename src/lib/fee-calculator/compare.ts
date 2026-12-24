import { calculateMatter, exampleInput, type FeeConfig } from "./engine";
import { calculateInHouse } from "./inhouse";
import { inOrder } from "./edit";
import type { FeeDoc, FeeSet } from "./fees";
import { fieldLabel } from "./fields";

/** What a draft changes: the figures, and what they do to each active matter type's fees. */
export interface Change {
  where: string;
  field: string;
  from: string;
  to: string;
}

type Leaf = string | number | boolean;
/** One map per named group, such as "NDA review, Traditional", of field to value. */
type Groups = Map<string, { where: string; fields: Map<string, Leaf> }>;

function groups(doc: FeeDoc): Groups {
  const out: Groups = new Map();
  const { config, inHouse } = doc;
  const providerName = (id: string) => config.providers.find((p) => p.id === id)?.name ?? id;
  const walk = (fields: Map<string, Leaf>, v: unknown, path: string, sizes: string[]) => {
    if (v === null || v === undefined) return;
    if (Array.isArray(v)) {
      v.forEach((x, i) => walk(fields, x, /(perSize|sizes)$/.test(path) ? `${path}: ${sizes[i] ?? i + 1}` : `${path} ${i + 1}`, sizes));
    } else if (typeof v === "object") {
      for (const [k, x] of Object.entries(v)) walk(fields, x, path ? `${path}.${k}` : k, sizes);
    } else fields.set(path, v as Leaf);
  };
  const add = (key: string, where: string, v: unknown, sizes: string[] = []) => {
    const fields = new Map<string, Leaf>();
    walk(fields, v, "", sizes);
    out.set(key, { where, fields });
  };
  for (const p of config.providers) add(`p:${p.id}`, p.name, { ...p, id: undefined });
  for (const { byProvider, ...m } of config.matterTypes) {
    const sizes = m.sizeMeasures.map((s) => s.label);
    add(`t:${m.id}`, m.name, { ...m, id: undefined, sizeMeasures: sizes }, sizes);
    for (const [id, a] of Object.entries(byProvider)) add(`t:${m.id}:${id}`, `${m.name}, ${providerName(id)}`, a, sizes);
  }
  for (const l of config.complexityLevels) add(`c:${l.id}`, `Complexity: ${l.label}`, { ...l, id: undefined });
  const { outsideCounselPct, ...rest } = inHouse;
  add("in-house", "In-house", rest);
  for (const m of config.matterTypes) add(`i:${m.id}`, `In-house, ${m.name}`, { outsideCounselPct: outsideCounselPct[m.id] ?? 0 });
  return out;
}

const show = (v: Leaf | undefined): string =>
  v === undefined ? "none" : typeof v === "boolean" ? (v ? "yes" : "no") : typeof v === "number" ? v.toLocaleString("en-US", { maximumFractionDigits: 6 }) : v || "blank";

export function changes(before: FeeDoc, after: FeeDoc): Change[] {
  const a = groups(before);
  const b = groups(after);
  const out: Change[] = [];
  for (const [key, now] of b) {
    const was = a.get(key);
    if (!was) {
      out.push({ where: now.where, field: "", from: "", to: "added" });
      continue;
    }
    for (const field of new Set([...was.fields.keys(), ...now.fields.keys()])) {
      const [x, y] = [was.fields.get(field), now.fields.get(field)];
      if (x !== y) out.push({ where: now.where, field: fieldLabel(field), from: show(x), to: show(y) });
    }
  }
  for (const [key, was] of a) if (!b.has(key)) out.push({ where: was.where, field: "", from: "", to: "removed" });
  const sources = new Set([...Object.keys(before.sources), ...Object.keys(after.sources)]);
  const moved = [...sources].filter((k) => JSON.stringify(before.sources[k]) !== JSON.stringify(after.sources[k])).length;
  if (moved) out.push({ where: "Sources", field: "", from: "", to: `${moved} changed` });
  return out;
}

export interface TypeFees {
  id: string;
  name: string;
  /** By provider id. Null when the provider does not offer the work. */
  fees: Record<string, number | null>;
  inHouse: number;
}

/** Fees for one matter type at its saved example, by the same engine as the public page. Null when the draft cannot be worked out. */
export function typeFees({ config, inHouse }: FeeSet, typeId: string): TypeFees | null {
  const type = config.matterTypes.find((m) => m.id === typeId);
  if (!type) return null;
  try {
    const input = exampleInput(type);
    const result = calculateMatter(config, input);
    return {
      id: type.id,
      name: type.name,
      fees: Object.fromEntries(result.providers.map((p) => [p.providerId, p.fee])),
      inHouse: calculateInHouse(config, input, result, {}, inHouse).total,
    };
  } catch {
    return null;
  }
}

export interface FeeMove {
  id: string;
  name: string;
  before: TypeFees | null;
  after: TypeFees | null;
}

/** Every matter type active in either, in the draft's order. */
export function feeMoves(before: FeeSet, after: FeeSet): FeeMove[] {
  const active = (c: FeeConfig, id: string) => c.matterTypes.some((m) => m.id === id && m.active);
  const all = [...inOrder(after.config.matterTypes), ...before.config.matterTypes.filter((m) => !after.config.matterTypes.some((x) => x.id === m.id))];
  return all
    .filter((m) => active(before.config, m.id) || active(after.config, m.id))
    .map((m) => ({
      id: m.id,
      name: m.name,
      before: active(before.config, m.id) ? typeFees(before, m.id) : null,
      after: active(after.config, m.id) ? typeFees(after, m.id) : null,
    }));
}

export interface Problem {
  text: string;
  /** The matter type it belongs to, when it names one. */
  typeId?: string;
  providerId?: string;
}

/** An engine message, such as "nda.techLed: the lawyer mix must add to 100", with names in place of ids. */
export function problem(message: string, { providers, matterTypes }: FeeConfig): Problem {
  const m = /^([A-Za-z0-9-]+)(?:\.([A-Za-z0-9.-]+))?(:? )(.+)$/.exec(message);
  if (!m) return { text: message };
  const [, first, path = "", , rest] = m;
  const type = matterTypes.find((t) => t.id === first);
  const own = type ? undefined : providers.find((p) => p.id === first);
  if (!type && !own) return { text: message };
  const parts = path.split(".").filter((s) => s && s !== "byProvider");
  const pair = type && providers.find((p) => p.id === parts[0]);
  if (pair) parts.shift();
  const missing = /^no assumptions for (.+)$/.exec(rest);
  const said = missing ? `no assumptions for ${providers.find((p) => p.id === missing[1])?.name ?? missing[1]}` : rest;
  const where = [type?.name ?? own?.name, pair?.name].filter(Boolean).join(", ");
  return { text: `${where}: ${parts.length ? `${fieldLabel(parts.join("."))} ` : ""}${said}`, typeId: type?.id, providerId: (pair ?? own)?.id };
}
