/**
 * The firm mix in the member-level exhibits (engine release 05.04).
 *
 * When every cohort is Medium (the default, and every result before 05.04)
 * these helpers add nothing, so the exhibits read exactly as before. With a
 * mix, the single-firm figures the exhibits show are the mix-weighted firm
 * (the engine's top-level `bridge`, `member`, `maturity`, `workflow` and
 * `alternatives`), and these helpers add one row per size present, read from
 * `sizes.bySize`. Pure selection: no arithmetic on financial quantities.
 */
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { FirmSize, SizeOutputsV5 } from "@/lib/scenario/commercial/types";
import type { Unit } from "../types";

type R = Pick<InvestorV5Outputs, "sizes">;

export const SIZE_LABEL: Record<FirmSize, string> = { small: "Small", medium: "Medium", large: "Large" };

/** True when the result has a firm mix with more than Medium firms (a result before 05.04 has none). */
export const hasMix = (r: Partial<R>): boolean => !!r.sizes && !r.sizes.allMedium;

/** The sizes present in the mix, with their outputs, in size order; empty when every cohort is Medium. */
export function sizesIn(r: Partial<R>): { size: FirmSize; label: string; weight: number; out: SizeOutputsV5 }[] {
  if (!r.sizes || r.sizes.allMedium) return [];
  const s = r.sizes;
  return s.present.flatMap((size) => {
    const out = s.bySize[size];
    return out ? [{ size, label: SIZE_LABEL[size], weight: s.weights[size], out }] : [];
  });
}

/** "70% Small, 25% Medium and 5% Large". */
export function mixText(r: Partial<R>): string {
  const parts = sizesIn(r).map((x) => `${Number(x.weight.toFixed(2))}% ${x.label}`);
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** One table row per size present: `label` and the size name, the cells `read` selects. None without a mix. */
export function sizeRows(r: Partial<R>, label: string, unit: Unit, read: (o: SizeOutputsV5) => (number | string | null)[]) {
  return sizesIn(r).map((x) => ({ label: `${label}: ${x.label} firms (${Number(x.weight.toFixed(2))}% of the mix)`, cells: read(x.out), unit }));
}

/** The note that the figures above are the mix-weighted firm; empty without a mix. */
export function weightedNote(r: Partial<R>): string {
  return hasMix(r) ? ` With a firm mix of ${mixText(r)}, the figures above are the mix-weighted average; the rows by size show each size on its own terms.` : "";
}

export const MIX_METHODOLOGY =
  " With a firm mix (engine 05.04), each Firm-MSO runs on the terms of its size: Medium on the base terms, Small and Large on their own terms. The headline figures are the mix-weighted average firm, weighted by the mix shares, with each margin and percentage taken from the weighted amounts; with every firm Medium they are the base terms, as before. Rows by size show each size on its own.";

/** Lists "Small and Large". */
export function listOf(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
