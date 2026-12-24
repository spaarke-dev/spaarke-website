import bundled from "./config.default.json";
import type { FeeConfig } from "./engine";
import { checkConfig } from "./schema";

/** Somewhere a configuration can come from. `load` returns null when it holds none yet. */
export interface ConfigSource {
  name: string;
  load: () => Promise<unknown>;
}

export interface LoadedConfig {
  config: FeeConfig;
  /** The source used, or "bundled" for config.default.json. */
  source: string;
}

/**
 * Where the public page looks for its configuration, in order. The first one
 * that loads and passes every check is used; the bundled defaults come last.
 * Empty until the admin area can publish (build phase 6). Then it holds two:
 * the published configuration, and the last good published one (owner,
 * 2026-12-24: a failed load shows the last good fees before the defaults).
 */
export const PUBLISHED_SOURCES: ConfigSource[] = [];

const defaults = (): FeeConfig => {
  const check = checkConfig(bundled);
  if (!check.ok) throw new Error(`The bundled fee configuration is not valid: ${check.errors.join("; ")}`);
  return check.config;
};

/** `onError` gets the source and what failed. No visitor data reaches this function. */
export async function loadConfig(sources: ConfigSource[], onError: (error: Error, source: string) => void): Promise<LoadedConfig> {
  for (const { name, load } of sources) {
    try {
      const raw = await load();
      if (raw === null || raw === undefined) continue;
      const check = checkConfig(raw);
      if (check.ok) return { config: check.config, source: name };
      onError(new Error(`Fee configuration failed its checks: ${check.errors.slice(0, 10).join("; ")}`), name);
    } catch (e) {
      onError(e instanceof Error ? e : new Error("Fee configuration did not load"), name);
    }
  }
  return { config: defaults(), source: "bundled" };
}
