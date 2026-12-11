/**
 * JSON in Azure Table properties: string properties hold 32K UTF-16
 * characters, so longer JSON goes in numbered parts. Pure, with no store or
 * access logic, so any store can use it: the scenario store (Engagement
 * Method task 008) and the plan store (BP-01 task 043).
 */

const PART = 30_000;
const MAX_PARTS = 24;

/** The value is too large to store in one entity. */
export class PackTooLarge extends Error {
  constructor() {
    super("The value is too large to store");
    this.name = "PackTooLarge";
  }
}

export function packJson(name: string, value: unknown): Record<string, string | number> {
  const s = JSON.stringify(value);
  const parts = Math.ceil(s.length / PART) || 1;
  if (parts > MAX_PARTS) throw new PackTooLarge();
  const out: Record<string, string | number> = { [`${name}Parts`]: parts };
  for (let i = 0; i < parts; i++) out[`${name}${i}`] = s.slice(i * PART, (i + 1) * PART);
  return out;
}

export function unpackJson(name: string, e: Record<string, unknown>): unknown {
  const parts = typeof e[`${name}Parts`] === "number" ? (e[`${name}Parts`] as number) : 0;
  let s = "";
  for (let i = 0; i < parts; i++) s += typeof e[`${name}${i}`] === "string" ? (e[`${name}${i}`] as string) : "";
  try {
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}
