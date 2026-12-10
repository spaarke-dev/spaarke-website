/**
 * Stable input hash (NFR-41): the same plan inputs give the same hash
 * whatever the key order. Server only (node:crypto); the client never
 * computes a hash it is trusted with.
 */
import { createHash } from "node:crypto";

/** JSON with object keys sorted at every level; arrays keep their order. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    if (typeof value === "number" && !Number.isFinite(value)) throw new Error("plan inputs must be finite numbers");
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(",")}}`;
}

/** sha256 of the engine version and the stable inputs, hex. */
export function inputHash(engineVersion: string, inputs: unknown): string {
  return createHash("sha256").update(`${engineVersion}\n${stableStringify(inputs)}`).digest("hex");
}
