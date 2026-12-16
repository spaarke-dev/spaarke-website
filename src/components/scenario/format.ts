/** Display formats for the lab. Model values are USD thousands unless noted. */

const kFmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 1 });
const dollarFmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });

/** $K, e.g. 1234 -> "$1,234K", 567.89 -> "$567.9K". */
export const money = (k: number) => `${kFmt.format(k)}K`;

/** $K shown as millions, e.g. 4321.5 -> "$4.32M". */
/** Money in millions from $K, at most one decimal (owner, 2026-12-16: more decimals suggest precision a forecast does not have). */
export const millions = (k: number) => `${k <= -50 ? "-" : ""}$${(Math.abs(k) / 1000).toFixed(1)}M`;

/** Plain dollars, for workflow unit costs. */
export const dollars = (n: number) => dollarFmt.format(n);

export const pct = (n: number | null) => (n === null ? "N/A" : `${n.toFixed(1)}%`);

export const num = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

/** Rounded for CSV: numbers stay numbers, two decimals. */
export const round2 = (n: number) => Math.round(n * 100) / 100;

/** A compact axis label for $K values: "$20M", "$500K". */
export function axisMoney(k: number): string {
  if (k === 0) return "$0";
  const abs = Math.abs(k);
  const sign = k < 0 ? "-" : "";
  if (abs >= 1000) return `${sign}$${Number((abs / 1000).toFixed(abs >= 10000 ? 0 : 1))}M`;
  return `${sign}$${Math.round(abs)}K`;
}

export type Cell = string | number;

/** Builds CSV text: every cell quoted, CRLF rows. */
export function toCsv(headers: string[], rows: Cell[][]): string {
  return [headers, ...rows].map((row) => row.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(",")).join("\r\n");
}

/** Saves CSV in the browser. Nothing is sent anywhere. */
export function downloadCsv(filename: string, headers: string[], rows: Cell[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(headers, rows)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** Saves JSON in the browser. Nothing is sent anywhere. */
export function downloadJson(filename: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
