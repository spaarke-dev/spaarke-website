import { z } from "zod";
import { scenarioSchema, type FeeScenario, type ScenarioResults } from "./scenario";

/**
 * Scenarios are kept in the visitor's browser and nowhere else. Each is saved
 * with its results, so it still shows the same figures after new ones are
 * published, until the visitor asks to recalculate.
 */
export interface SavedScenario {
  scenario: FeeScenario;
  results: ScenarioResults;
}
export interface ScenarioStore {
  list(): SavedScenario[];
  /** False when the browser would not keep it. It then lasts until the page closes. */
  save(entry: SavedScenario): boolean;
  remove(id: string): boolean;
  /** Work in progress, so moving between views does not lose it. */
  draft(): FeeScenario | null;
  saveDraft(s: FeeScenario | null): boolean;
}

const SCHEMA = 1;
const LIST = "spaarke.feeCalculator.scenarios";
const DRAFT = "spaarke.feeCalculator.draft";

const sum = z.object({ pays: z.number(), cost: z.number(), margin: z.number(), hours: z.number(), technology: z.number() });
export const savedSchema = z.object({
  scenario: scenarioSchema,
  results: z.object({ providers: z.array(z.object({ id: z.string().max(100), name: z.string().max(200), sum })).max(50), mix: sum }),
});
const envelope = z.object({ schema: z.literal(SCHEMA), items: z.array(z.unknown()) });
const draftSchema = z.object({ schema: z.literal(SCHEMA), scenario: scenarioSchema });

export function browserStore(storage: () => Storage = () => window.localStorage): ScenarioStore {
  /** Used once the browser refuses, for example in a private window or when it is full. */
  let held: SavedScenario[] | null = null;

  const read = (key: string): unknown => {
    try {
      return JSON.parse(storage().getItem(key) ?? "null");
    } catch {
      return null;
    }
  };
  const write = (key: string, value: unknown): boolean => {
    try {
      if (value === null) storage().removeItem(key);
      else storage().setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  };
  const list = (): SavedScenario[] => {
    if (held) return held;
    const all = envelope.safeParse(read(LIST));
    // One damaged entry does not take the others with it.
    return all.success ? all.data.items.flatMap((i) => savedSchema.safeParse(i).data ?? []) : [];
  };
  const put = (items: SavedScenario[]): boolean => {
    // A later version of this page may have written it. Leave that alone.
    const now = read(LIST) as { schema?: unknown } | null;
    const later = typeof now?.schema === "number" && now.schema > SCHEMA;
    const ok = !later && write(LIST, { schema: SCHEMA, items });
    held = ok ? null : items;
    return ok;
  };
  return {
    list,
    save: (entry) => {
      const items = list();
      const at = items.findIndex((i) => i.scenario.id === entry.scenario.id);
      return put(at < 0 ? [...items, entry] : items.map((i, j) => (j === at ? entry : i)));
    },
    remove: (id) => put(list().filter((i) => i.scenario.id !== id)),
    draft: () => draftSchema.safeParse(read(DRAFT)).data?.scenario ?? null,
    saveDraft: (scenario) => write(DRAFT, scenario && { schema: SCHEMA, scenario }),
  };
}

// ---------- Files ----------

const FILE_KIND = "spaarke-fee-scenario";
/** The whole scenario, notes included, with its results when it has been saved. */
export const toFile = (scenario: FeeScenario, results: ScenarioResults | null, illustrative: string, footer: string): string =>
  JSON.stringify({ kind: FILE_KIND, schema: SCHEMA, note: illustrative, footer, scenario, results }, null, 2);

const fileSchema = z.object({ kind: z.literal(FILE_KIND), schema: z.literal(SCHEMA), scenario: scenarioSchema, results: savedSchema.shape.results.nullable() });
export function fromFile(text: string): { scenario: FeeScenario; results: ScenarioResults | null } | null {
  try {
    const file = fileSchema.safeParse(JSON.parse(text));
    return file.success ? { scenario: file.data.scenario, results: file.data.results } : null;
  } catch {
    return null;
  }
}
