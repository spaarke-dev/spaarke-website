/**
 * Unit-aware display formats for the report renderers (BP-03 contract L3).
 *
 * Wraps the lab's formats (`scenario/format.ts`) by unit so a table cell or a
 * chart axis formats the same way on every surface. Presentation only: these
 * functions round for display and never change a figure.
 *
 * Model money is USD thousands ($K) throughout the engines: `usd` values are
 * shown as millions ("$4.32M"), `usd-k` values as thousands ("$1,234K").
 */
import { axisMoney, millions, money, num, pct } from "@/components/scenario/format";
import type { Period, Unit } from "@/lib/reports/types";

/** The lab's chart series colors (`SERIES` in scenario/parts.tsx), kept server-safe here; a test keeps them equal. */
export const SERIES_COLORS = ["#3d63c4", "#c08a2e", "#0f8a7a"] as const;

export const NOT_AVAILABLE = "N/A";

/** A value in its unit, or N/A when the engine reports none. */
export function formatUnit(unit: Unit, n: number | null): string {
  if (n === null || !Number.isFinite(n)) return NOT_AVAILABLE;
  switch (unit) {
    case "usd":
      return millions(n);
    case "usd-k":
      return money(n);
    case "percent":
      return pct(n);
    case "months":
      return `${num(n)} months`;
    case "hours":
      return `${num(n)} hours`;
    case "multiple":
      return `${num(n)}x`;
    default:
      return num(n);
  }
}

/** A compact axis tick label in the unit. */
export function axisUnit(unit: Unit, n: number): string {
  if (unit === "usd" || unit === "usd-k") return axisMoney(n);
  if (unit === "percent") return `${num(n)}%`;
  if (unit === "multiple") return `${num(n)}x`;
  return num(n);
}

/**
 * A compact data label in the unit, short enough to sit at a bar or a line
 * point: "$101.8M", "$450K", "33.3%", "40". Money values are $K, as everywhere.
 */
export function labelUnit(unit: Unit, n: number): string {
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  switch (unit) {
    case "usd":
    case "usd-k": {
      if (abs >= 999_950) return `${sign}$${(abs / 1_000_000).toFixed(1)}B`;
      if (abs >= 999.5) return `${sign}$${(abs / 1000).toFixed(1)}M`;
      const k = Math.round(abs);
      return k === 0 ? "$0K" : `${sign}$${k}K`;
    }
    case "percent":
      return `${n.toFixed(1)}%`;
    case "multiple":
      return `${num(Math.round(n * 10) / 10)}x`;
    default:
      return num(Math.round(n * 10) / 10);
  }
}

/** What a unit is, in words, for cards and captions. */
export const UNIT_LABELS: Record<Unit, string> = {
  usd: "US dollars",
  "usd-k": "US dollars",
  percent: "Percent",
  count: "Count",
  months: "Months",
  hours: "Hours",
  multiple: "Multiple",
  text: "Text",
};

/** What a period is, in words. */
export const PERIOD_LABELS: Record<Period, string> = {
  year: "Annual",
  month: "Monthly",
  "steady-state": "Steady state",
  point: "Point in time",
};
