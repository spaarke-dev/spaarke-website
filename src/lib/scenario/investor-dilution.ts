/**
 * The equity dilution illustration (investor-v4), kept apart from the investor
 * engine so it never ships with it. Spaarke staff only (contract C4, spec
 * FR-32): imported only by internal code, never by an investor route bundle.
 *
 * A single new issuance, as a percentage of fully diluted post-issuance
 * equity, with nothing else changing. No valuation, securities terms, option
 * pool, vesting or later rounds. Its inputs are not part of the investor
 * assumption set.
 */

export const DILUTION_KEYS = ["investorOwnership", "memberEquityPool"] as const;
export type DilutionKey = (typeof DILUTION_KEYS)[number];
export type DilutionInputs = Record<DilutionKey, number>;

export function validateDilution(d: DilutionInputs): void {
  for (const key of DILUTION_KEYS) {
    const v = d[key];
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) throw new Error(`Invalid input: ${key}`);
    if (v > 100) throw new Error(`${key} exceeds 100%`);
  }
}

export function dilution(d: DilutionInputs) {
  validateDilution(d);
  return { before: d.investorOwnership, after: d.investorOwnership * (1 - d.memberEquityPool / 100), pool: d.memberEquityPool };
}
