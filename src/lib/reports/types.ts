/**
 * Shared financial report library: definitions (BP-03 contract L1).
 *
 * A report groups exhibits around one business question. An exhibit is a
 * versioned, pure selection of engine outputs with its chart, table,
 * methodology and qualifications. A metric is one named figure read from an
 * engine result. Every surface (Scenario Lab, Our Pitch, decks, Business
 * Plan, member labs, website) renders these same definitions; none of them
 * computes a financial figure (commercial-v2 NFR-50).
 *
 * Pure and figure-free: no React, no providers, no assumption values.
 */

/** Display variants (L3). `performance` is defined now, rendered later. */
export type Variant = "card" | "exhibit" | "interactive" | "detailed" | "performance";

/** Audiences (L5). The server decides who belongs to which. */
export type Audience = "public" | "investor" | "investor-plan" | "member" | "corporate" | "staff";

export type Unit = "usd" | "usd-k" | "percent" | "count" | "months" | "hours" | "multiple" | "text";

/** Where a figure's period sits: a year of the five, a month of the sixty, or steady state. */
export type Period = "year" | "month" | "steady-state" | "point";

export type ExhibitStatus = "draft" | "approved" | "retired";

/** A named figure read from an engine result. */
export type MetricDef<R> = {
  metricId: string;
  label: string;
  unit: Unit;
  period: Period;
  /** Selects the figure; returns null when it is not reached or not defined. Never computes. */
  read: (result: R) => number | null;
  format: (n: number) => string;
  /** Marks analytical figures that are never revenue (VCP, Capability Dividend). */
  analysis?: boolean;
  /** Shown when `read` returns null, for example "Not meaningful"; renderers default to N/A. */
  empty?: string;
};

/** One chart series: values by period, in display order. */
export type SeriesSpec<R> = {
  seriesId: string;
  label: string;
  unit: Unit;
  kind: "bar" | "line" | "area";
  values: (result: R) => (number | null)[];
};

export type TableSpec<R> = {
  columns: string[];
  /** A cell is a selected figure, null when not defined, or fixed text such as "Not modeled" (never a zero standing in for a missing figure). */
  rows: (result: R) => { label: string; cells: (number | string | null)[]; unit: Unit }[];
};

/** Engine outputs and input parameters an exhibit depends on (for the dependency index, L4). */
export type Dependencies = { outputs: string[]; parameters: string[] };

export type ExhibitDef<R> = {
  exhibitId: string;
  version: number;
  title: string;
  /** The question the exhibit answers, shared by every surface. */
  question: string;
  /** The computed conclusion; changes with the result, unfavorable outcomes included. */
  conclusion: (result: R) => string;
  metrics: MetricDef<R>[];
  series: SeriesSpec<R>[];
  /** Labels for the series' periods, in order (for example Year 1 to Year 5). */
  periods: string[];
  table: TableSpec<R>;
  dependsOn: Dependencies;
  methodology: string;
  qualifications: string[];
  variants: Variant[];
  audiences: Audience[];
  status: ExhibitStatus;
  /** Engine this exhibit reads, for example "investor-v5". */
  engine: string;
};

export type ReportDef = {
  reportId: string;
  version: number;
  title: string;
  question: string;
  description: string;
  /** Exhibit ids in display order. */
  exhibits: string[];
  /** Existing lab model ids shown as expandable evidence (link-stable `?view=` ids). */
  evidence: string[];
  methodology: string;
  disclosures: string[];
  audiences: Audience[];
};

/**
 * The three standard views of every report (executive summary design v02,
 * 2026-12-13). Analysis is the default; Data and Assumptions drill down.
 */
export type ReportTab = "analysis" | "data" | "assumptions";
export const REPORT_TABS: readonly ReportTab[] = ["analysis", "data", "assumptions"];

/** A drill-down destination: a report, its view, and an exhibit or data table to bring into view. */
export type ReportTarget = { report: string; tab?: ReportTab; exhibit?: string; table?: string };

/** One row of a supporting data table. `emphasis` marks totals and subtotals; cells follow the table's columns. */
export type DataRow = { label: string; cells: (number | string | null)[]; unit: Unit; emphasis?: "total" | "subtotal"; note?: string };

/**
 * A supporting financial data table (level 3 of the drill-down): annual or
 * monthly schedules selected from engine outputs, never calculated here
 * beyond sums and ratios the engine already defines. The Data view, the CSV
 * and XLSX exports and Print Analysis's Detailed mode all render these.
 */
export type DataTableDef<R> = {
  tableId: string;
  version: number;
  /** The canonical report that owns it. */
  reportId: string;
  title: string;
  /** The period of each column: years, months 1 to 60, or a single point. */
  period: "year" | "month" | "point";
  columns: (result: R) => string[];
  rows: (result: R) => DataRow[];
  /** Engine outputs and parameters it reads (for the Assumptions view and the dependency index). */
  dependsOn: Dependencies;
  /** Qualifications shown under the table, for example "Medium terms only". */
  notes: string[];
  audiences: Audience[];
  engine: string;
};

/** Identity printed with every rendered exhibit (L3). */
export type ExhibitIdentity = {
  scenarioLabel: string;
  snapshotId?: string;
  exhibitId: string;
  exhibitVersion: number;
  rendererVersion: string;
  asOf: string;
  versionLine: string;
};
