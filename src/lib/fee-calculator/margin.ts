import type { MatterResult, ProviderResult } from "./engine";

/**
 * Lowering a firm's margin to pass savings to the client. A layer over the
 * engine's result: the engine still sets every starting fee and cost, and this
 * only replaces a fee with cost ÷ (1 − margin).
 *
 * Each firm's margin is its own. Lowering one does not move another firm's
 * fee, and the rate check keeps the engine's prices.
 */
export type Margins = Record<string, number>;

/** The margin a firm starts from, or null when there is none to lower. */
export const startingMargin = (r: ProviderResult): number | null => (r.fee !== null && r.cost > 0 && r.marginPct !== null && r.marginPct > 0 ? r.marginPct : null);

/** The same object comes back when nothing is lowered. A margin at or above the starting one changes nothing. */
export function lowerMargin(r: ProviderResult, marginPct: number | undefined): ProviderResult {
  const start = startingMargin(r);
  if (marginPct === undefined || start === null || marginPct >= start) return r;
  const fee = r.cost / (1 - Math.max(0, marginPct) / 100);
  const margin = fee - r.cost;
  return {
    ...r,
    fee,
    margin,
    marginPct: (margin / fee) * 100,
    feePerHour: r.hours ? fee / r.hours : null,
    profitPerHour: r.hours ? margin / r.hours : null,
    annualFee: r.annualFee === null ? null : (r.annualFee / r.fee!) * fee,
  };
}

export function applyMargins(result: MatterResult, margins: Margins, subjectId: string): MatterResult {
  const providers = result.providers.map((r) => lowerMargin(r, margins[r.providerId]));
  if (providers.every((r, i) => r === result.providers[i])) return result;
  const i = providers.findIndex((r) => r.providerId === subjectId);
  const before = result.providers[i];
  const after = providers[i];
  if (!result.subject || after === before) return { ...result, providers };

  // The fixed and outcome parts keep their proportions of the smaller fee.
  const scale = after.fee! / before.fee!;
  const s = result.subject;
  const subject = { ...s, fixedFee: s.fixedFee * scale, outcomeFeeAtTarget: s.outcomeFeeAtTarget * scale, totalAtResult: s.totalAtResult * scale };
  // A cent's tolerance: at 0% margin the fee equals the cost, give or take floating point.
  const short = subject.fixedFee < after.cost - 0.005;
  const flags = short && !result.flags.includes("fixedBelowCost") ? [...result.flags, "fixedBelowCost" as const] : result.flags;
  return { ...result, providers, subject, flags };
}

/** How a provider's lower cost is shared between the client and the firm, against the baseline. */
export type Sharing =
  | { kind: "costsMore" }
  | { kind: "firmKeepsAll"; saved: number }
  | { kind: "shared"; saved: number; client: number; firm: number }
  | { kind: "clientGetsAll"; saved: number; client: number };

export function shareSavings(baseline: ProviderResult, r: ProviderResult): Sharing | null {
  if (baseline.fee === null || r.fee === null) return null;
  const saved = baseline.cost - r.cost;
  const client = baseline.fee - r.fee;
  if (saved <= 0) return { kind: "costsMore" };
  if (client <= 0) return { kind: "firmKeepsAll", saved };
  if (client < saved) return { kind: "shared", saved, client, firm: saved - client };
  return { kind: "clientGetsAll", saved, client };
}
