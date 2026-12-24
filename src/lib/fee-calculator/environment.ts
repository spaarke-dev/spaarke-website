/**
 * Which build this is, for keeping preview fees away from live ones.
 *
 * The deploy workflow sets FEE_CONFIG_ENV when it builds ("live" for main,
 * "pr-<number>" for a pull request) and next.config.ts writes the value into
 * the bundle. The check fails safe: any other value, or none, is "local" and
 * can never reach the live table.
 */
export type FeeEnvironment = { live: true; name: "live" } | { live: false; name: string };

export function feeEnvironment(raw: string | undefined = process.env.FEE_CONFIG_ENV): FeeEnvironment {
  if (raw === "live") return { live: true, name: "live" };
  return { live: false, name: raw && /^pr-\d{1,9}$/.test(raw) ? raw : "local" };
}
