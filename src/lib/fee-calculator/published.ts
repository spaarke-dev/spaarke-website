import type { FeeSet } from "./fees";
import { publicFees } from "./fees";
import { loadFees, type LoadedFees } from "./load";
import { getPublished } from "./store";

/**
 * The public page's fees, in the order the owner chose (2026-12-24): the
 * published version, then the last good published version this server holds,
 * then the bundled defaults.
 */
const FRESH_MS = 60_000;
/** After a failure, so visitors do not each wait on storage that is down. */
const RETRY_MS = 30_000;
const TIMEOUT_MS = 1_500;
/** With nothing held to fall back on, wait longer before showing placeholder figures. */
const FIRST_TIMEOUT_MS = 6_000;

let lastGood: FeeSet | null = null;
let held: { until: number; value: Promise<LoadedFees> } | null = null;

function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Fee storage took too long")), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

export function readPublishedFees(onError: (error: Error, source: string) => void, now = Date.now(), read: () => Promise<unknown> = async () => (await getPublished())?.doc ?? null): Promise<LoadedFees> {
  if (held && now < held.until) return held.value;
  let failed = false;
  const value = loadFees(
    [
      { name: "published", load: () => within(lastGood ? TIMEOUT_MS : FIRST_TIMEOUT_MS, read()) },
      { name: "last-good", load: async () => (failed ? lastGood : null) },
    ],
    (error, source) => {
      failed = true;
      onError(error, source);
    },
  ).then((fees) => {
    if (fees.source === "published") lastGood = { config: fees.config, inHouse: fees.inHouse };
    if (failed && held === entry) entry.until = now + RETRY_MS;
    return { ...publicFees(fees), source: fees.source };
  });
  const entry = { until: now + FRESH_MS, value };
  held = entry;
  value.catch(() => {
    if (held === entry) held = null;
  });
  return value;
}

/** After a publish on this server. Others catch up within a minute. */
export function dropPublishedFees(): void {
  held = null;
}
