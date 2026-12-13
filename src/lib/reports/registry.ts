/**
 * The report and exhibit registry (BP-03 contract L1).
 *
 * Exhibits are registered by id and version; old versions stay resolvable so
 * old snapshots and releases re-render identically. Reports list exhibits by
 * id. Additions come through a reviewed change to `EXHIBITS` / `REPORTS`.
 */
import type { ExhibitDef, MetricDef, ReportDef } from "./types";
import { INVESTOR_METRICS } from "./metrics";
import { BUILT_IN_EXHIBITS } from "./exhibits";
import { INVESTOR_REPORTS } from "./reports";

// Exhibits are generic over their engine's result type; the registry stores
// them type-erased and callers narrow by `engine`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyExhibit = ExhibitDef<any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyMetric = MetricDef<any>;

const exhibits: AnyExhibit[] = [];
const reports: ReportDef[] = [];

const key = (id: string, version: number) => `${id}@${version}`;
const exhibitIndex = new Map<string, AnyExhibit>();
const reportIndex = new Map<string, ReportDef>();

/** Registers an exhibit version. Throws on a duplicate id and version. */
export function registerExhibit<R>(e: ExhibitDef<R>): ExhibitDef<R> {
  const k = key(e.exhibitId, e.version);
  if (exhibitIndex.has(k)) throw new Error(`Exhibit ${k} is already registered`);
  if (!/^[a-z]+(\.[a-z0-9-]+)+$/.test(e.exhibitId)) throw new Error(`Exhibit id ${e.exhibitId} must look like domain.name`);
  if (!Number.isInteger(e.version) || e.version < 1) throw new Error(`Exhibit ${e.exhibitId} needs a positive integer version`);
  exhibits.push(e);
  exhibitIndex.set(k, e);
  return e;
}

export function registerReport(r: ReportDef): ReportDef {
  if (reportIndex.has(r.reportId)) throw new Error(`Report ${r.reportId} is already registered`);
  reports.push(r);
  reportIndex.set(r.reportId, r);
  return r;
}

/** The exhibit at `version`, or its latest non-retired version when none is given. */
export function exhibitById(id: string, version?: number): AnyExhibit | null {
  if (version !== undefined) return exhibitIndex.get(key(id, version)) ?? null;
  const all = exhibits.filter((e) => e.exhibitId === id && e.status !== "retired");
  return all.sort((a, b) => b.version - a.version)[0] ?? null;
}

export function exhibitVersions(id: string): number[] {
  return exhibits.filter((e) => e.exhibitId === id).map((e) => e.version).sort((a, b) => a - b);
}

export const reportById = (id: string): ReportDef | null => reportIndex.get(id) ?? null;
export const allReports = (): readonly ReportDef[] => reports;
export const allExhibits = (): readonly AnyExhibit[] => exhibits;

const metricIndex = new Map<string, AnyMetric>(Object.values(INVESTOR_METRICS).map((m) => [m.metricId, m]));
export const metricById = (id: string): AnyMetric | null => metricIndex.get(id) ?? null;

function loadBuiltIns(): void {
  for (const e of BUILT_IN_EXHIBITS) registerExhibit(e);
  for (const r of INVESTOR_REPORTS) registerReport(r);
}
loadBuiltIns();

/** Test hook: drops registrations made by a test and restores the built-ins. Not for application code. */
export function _resetForTests(): void {
  exhibits.length = 0;
  reports.length = 0;
  exhibitIndex.clear();
  reportIndex.clear();
  loadBuiltIns();
}
