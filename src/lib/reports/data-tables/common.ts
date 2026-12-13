/**
 * Shared pieces of the supporting data tables (BP-03 task 102).
 *
 * Units follow the engines: model money is USD thousands ($K) throughout.
 * Network and portfolio amounts carry unit `usd` (rendered in millions, as
 * the R3 to R5 exhibits do); one firm's or one Firm-MSO's amounts carry
 * `usd-k` (rendered in thousands, as the R1 and R2 exhibits do).
 *
 * Pure: selection and labels only. The one helper that divides, `derivedPercent`,
 * exists for ratios the table labels as derived.
 */
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { Audience, DataRow, DataTableDef } from "../types";

export type R = InvestorV5Outputs;
export type InvestorDataTable = DataTableDef<R>;

export const ENGINE = "investor-v5";
export const VERSION = 1;

/** Investor tables: every investor audience and staff, as the investor exhibits. */
export const INVESTOR_TABLE_AUDIENCES: Audience[] = ["investor", "investor-plan", "staff"];

export const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];
export const CONTRACT_YEARS = ["Contract year 1", "Contract year 2", "Contract year 3", "Contract year 4", "Contract year 5"];
export const MONTHS = Array.from({ length: 60 }, (_, i) => `M${i + 1}`);

export const NOT_MODELED = "Not modeled";
export const NOT_ENTERED = "Not entered";
export const NOT_MEANINGFUL = "Not meaningful";
export const NOT_DEFINED = "Not defined";

export const ILLUSTRATIVE = "Illustrative scenario, not a forecast.";
export const NETWORK_UNITS = "Amounts in US dollars, shown in millions; the engine works in thousands.";
export const FIRM_UNITS = "Amounts in US dollars thousands, for one firm or one Firm-MSO.";

/** A ratio as a percent, labeled "derived" by the row that uses it; null when the base is zero. */
export const derivedPercent = (n: number, d: number): number | null => (d === 0 ? null : (n / d) * 100);

/** A month number as text, or the given wording when there is none. */
export const monthText = (m: number | null, none: string): string => (m === null ? none : `Month ${m}`);

/** One row. */
export const row = (label: string, unit: DataRow["unit"], cells: DataRow["cells"], extra: Pick<DataRow, "emphasis" | "note"> = {}): DataRow => ({ label, unit, cells, ...extra });
