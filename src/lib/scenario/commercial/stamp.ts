/**
 * Result stamps for investor-v5 (contract C1): engine version, schema, a
 * SHA-256 of the canonical inputs, the assumption set and its approval.
 * Server-side only (node:crypto); the engine itself stays pure.
 */
import { createHash } from "node:crypto";
import { COMMERCIAL_SCHEMA, INVESTOR_V5_ENGINE_VERSION, type ResultStamp } from "./types";

/** JSON with object keys sorted at every level, so equal inputs hash equally. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .filter((k) => o[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export const inputHash = (inputs: unknown) => createHash("sha256").update(canonicalJson(inputs)).digest("hex");

export function stamp(inputs: unknown, set: { id: string | null; approved: boolean }, scenarioId?: string): ResultStamp {
  return {
    engineVersion: INVESTOR_V5_ENGINE_VERSION,
    schema: COMMERCIAL_SCHEMA,
    inputHash: inputHash(inputs),
    assumptionSetId: set.id,
    approval: set.approved ? "approved" : "illustrative",
    ...(scenarioId ? { scenarioId } : {}),
  };
}
