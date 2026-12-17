/**
 * A short in-memory cache for reads that are the same for every visitor of a
 * campaign (its texts, stages, file details, release), so a tab switch does
 * not wait on storage for them each time (investor tab speed, 2026-12-16).
 *
 * Per server instance. A change made on this instance drops its entries at
 * once (`dropCached`); other instances catch up within the TTL. Concurrent
 * callers share one load, and a failed load is not kept.
 */
type Entry = { at: number; value: Promise<unknown> };

const entries = new Map<string, Entry>();

/** The value cached under `key`, loading it with `load` when absent or older than `ttlMs`. */
export function cachedFor<T>(key: string, ttlMs: number, load: () => Promise<T>, now = Date.now()): Promise<T> {
  const hit = entries.get(key);
  if (hit && now - hit.at < ttlMs) return hit.value as Promise<T>;
  const value = load();
  entries.set(key, { at: now, value });
  value.catch(() => {
    if (entries.get(key)?.value === value) entries.delete(key);
  });
  return value;
}

/** Drop every entry whose key starts with `prefix` (all of them with no prefix). */
export function dropCached(prefix = ""): void {
  for (const k of [...entries.keys()]) if (k.startsWith(prefix)) entries.delete(k);
}

/** How long campaign-wide reads are kept: a minute, so staff edits show on every instance within one. */
export const CAMPAIGN_TTL_MS = 60_000;
