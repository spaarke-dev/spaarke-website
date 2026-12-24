/** Display only. The engine never rounds, and nothing here feeds back into it. */

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const two = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const exact = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });

/** Whole dollars from $10, cents below it. */
export const money = (v: number): string => {
  const a = Math.abs(v);
  // Compare the rounded amount, so $9.999 reads "$10" and not "$10.00".
  const text = a === 0 || Math.round(a * 100) / 100 >= 10 ? whole.format(a) : cents.format(a);
  return `${v < 0 && /[1-9]/.test(text) ? "-" : ""}$${text}`;
};

/** For the small-screen fee bar, which has no room for six figures: $489K, $1.62M. */
export const moneyShort = (v: number): string => {
  const a = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (a >= 999_500) return `${sign}$${two.format(a / 1_000_000)}M`;
  return a >= 99_999.5 ? `${sign}$${whole.format(a / 1000)}K` : money(v);
};

export const hours = (v: number): string => two.format(v);
export const percent = (v: number): string => `${whole.format(v)}%`;
/** An assumption as it was entered, such as 0.002. */
export const plain = (v: number): string => exact.format(v);

/** Reads "$1,250.50" as 1250.5. Null for blank, undefined for anything that is not zero or more. */
export function parseAmount(text: string): number | null | undefined {
  const t = text.replace(/[$,%\s]/g, "");
  if (!t) return null;
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return undefined;
  const v = Number(t);
  return Number.isFinite(v) && v <= 1e15 ? v : undefined;
}
