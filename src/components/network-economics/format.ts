/** Dollars shown in millions, e.g. $23.0M or $6.90M. */
export function millions(dollars: number, digits = 2): string {
  return (
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(dollars / 1_000_000) + "M"
  );
}
