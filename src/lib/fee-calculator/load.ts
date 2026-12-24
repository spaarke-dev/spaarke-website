import { BUNDLED_FEES, checkFees, type FeeSet } from "./fees";

/** Somewhere a set of fees can come from. `load` returns null when it holds none yet. */
export interface FeeSourceReader {
  name: string;
  load: () => Promise<unknown>;
}

export interface LoadedFees extends FeeSet {
  /** The source used, or "bundled" for config.default.json and inhouse.default.json. */
  source: string;
}

/**
 * The first source that loads and passes every check is used; the bundled
 * defaults come last. The public page's sources are in published.ts.
 * `onError` gets the source and what failed. No visitor data reaches this function.
 */
export async function loadFees(sources: FeeSourceReader[], onError: (error: Error, source: string) => void): Promise<LoadedFees> {
  for (const { name, load } of sources) {
    try {
      const raw = await load();
      if (raw === null || raw === undefined) continue;
      const check = checkFees(raw);
      if (check.ok) return { ...check.value, source: name };
      onError(new Error(`Fee configuration failed its checks: ${check.errors.slice(0, 10).join("; ")}`), name);
    } catch (e) {
      onError(e instanceof Error ? e : new Error("Fee configuration did not load"), name);
    }
  }
  const bundled = checkFees(BUNDLED_FEES);
  if (!bundled.ok) throw new Error(`The bundled fee configuration is not valid: ${bundled.errors.join("; ")}`);
  return { ...bundled.value, source: "bundled" };
}
