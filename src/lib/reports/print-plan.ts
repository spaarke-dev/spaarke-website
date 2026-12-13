/**
 * Print Analysis: which exhibits print, in what order, for each mode (BP-03
 * task 050, design "Print Analysis", decision M11).
 *
 * Pure and figure-free. The plan only names registry exhibits and the variant
 * each prints in; the renderer (components/reports/print) reads every figure
 * from the engine result through the exhibit's own selections.
 *
 *   Executive  cover, the summary, member value, capital and cash (4 pages)
 *   Standard   cover and the eleven analysis pages of the design
 *   Detailed   Standard, the supporting exhibits, every printed exhibit's
 *              detailed schedule, the methodology and the assumptions register
 *
 * Enterprise and Investment Value (R6) is staff-only until its terms are
 * approved and counsel has reviewed it (decision M6). Its exhibits live in
 * the staff registry (staff-exhibits.ts), which only staff routes import, so
 * this module never imports it: a staff host passes the R6 exhibits in
 * (`staffExhibits`, see app/admin/reports/print/staff-print.ts) and the plan prints them for staff
 * only. Investor prints ignore them.
 */
import { exhibitById, reportById } from "./registry";
import { INVESTOR_REPORTS } from "./reports";
import type { ExhibitDef } from "./types";
import { isPrintMode, type PrintMode } from "./print-modes";

export { isPrintMode, printAddress, PRINT_MODES, PRINT_MODE_LABELS, PRINT_MODE_NOTES, PRINT_TITLE, type PrintMode } from "./print-modes";

/** Who the analysis is printed for. Only staff see R6 (M6). */
export type PrintViewer = "investor" | "staff";

export const INVESTMENT_REPORT_ID = "investment-value";

/** An exhibit id and the version a print pinned. */
export type PrintPin = { exhibitId: string; version: number };

export type PrintSection = "main" | "supporting" | "schedules";

export type PrintEntry =
  | { kind: "cover"; key: "cover" }
  | {
      kind: "exhibit";
      key: string;
      exhibitId: string;
      version: number;
      variant: "exhibit" | "detailed";
      reportId: string;
      /** The page's heading (the design's page names). */
      heading: string;
      section: PrintSection;
      /** Printed as a target, not a result (Technology-Led Margin Expansion). */
      target?: boolean;
      /** R6: printed for staff only. */
      staffOnly?: boolean;
    }
  | { kind: "methodology"; key: "methodology" }
  | { kind: "assumptions"; key: "assumptions" };

export type PrintExhibitEntry = Extract<PrintEntry, { kind: "exhibit" }>;

type Slot = { exhibitId: string; heading: string; target?: boolean };

const EXECUTIVE: Slot[] = [
  { exhibitId: "summary.headlines", heading: "Executive Financial Summary" },
  { exhibitId: "member.fee-bridge", heading: "Member Value" },
  { exhibitId: "capital.monthly-cash", heading: "Capital and Cash" },
];

/** The design's Standard pages, in order; R6 follows Risk and Sensitivities for staff. */
const STANDARD: Slot[] = [
  { exhibitId: "summary.headlines", heading: "Executive Financial Summary" },
  { exhibitId: "member.fee-bridge", heading: "Member Value Proposition" },
  { exhibitId: "member.value-capture", heading: "The Capability Dividend" },
  { exhibitId: "mso.unit-economics", heading: "Firm-MSO Unit Economics" },
  { exhibitId: "mso.maturity", heading: "Technology-Led Margin Expansion", target: true },
  { exhibitId: "network.annual-revenue", heading: "Network and Revenue Growth" },
  { exhibitId: "scale.operating-leverage", heading: "Enterprise Operating Leverage" },
  { exhibitId: "finance.five-year-summary", heading: "Consolidated Financial Performance" },
  { exhibitId: "capital.monthly-cash", heading: "Capital and Cash Requirements" },
  { exhibitId: "capital.tornado", heading: "Risk and Sensitivities" },
];

/** Detailed adds these supporting exhibits (no diligence-class material). */
const SUPPORTING: Slot[] = [
  { exhibitId: "member.alternatives", heading: "Supporting: member alternatives" },
  { exhibitId: "mso.released-hours", heading: "Supporting: released hours and cash savings" },
  { exhibitId: "scale.launch-feasibility", heading: "Supporting: launch feasibility" },
  { exhibitId: "finance.revenue-to-cash", heading: "Supporting: revenue to cash" },
  { exhibitId: "capital.funding-summary", heading: "Supporting: funding summary" },
];

/** The investor report that lists an exhibit, or the R6 report for its exhibits. */
export function reportOfExhibit(exhibitId: string): string | null {
  return INVESTOR_REPORTS.find((r) => r.exhibits.includes(exhibitId))?.reportId ?? (exhibitId.startsWith("investment.") ? INVESTMENT_REPORT_ID : null);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyExhibit = ExhibitDef<any>;

/**
 * The staff-only R6 hook: of the exhibits a staff host passes in, those of
 * the investment-value report, in the report's order. Draft exhibits print
 * (R6 is draft until M6); retired ones do not.
 */
export function investmentExhibits(staffExhibits: readonly AnyExhibit[]): AnyExhibit[] {
  const order = reportById(INVESTMENT_REPORT_ID)?.exhibits ?? [];
  const latest = new Map<string, AnyExhibit>();
  for (const e of staffExhibits) {
    if (e.status === "retired" || reportOfExhibit(e.exhibitId) !== INVESTMENT_REPORT_ID) continue;
    const had = latest.get(e.exhibitId);
    if (!had || e.version > had.version) latest.set(e.exhibitId, e);
  }
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  return [...latest.values()].sort((a, b) => rank(a.exhibitId) - rank(b.exhibitId));
}

/** An exhibit from the shared registry or, for staff, the exhibits the host passed in. */
export function resolvePrintExhibit(exhibitId: string, version: number | undefined, staffExhibits: readonly AnyExhibit[] = []): AnyExhibit | null {
  const shared = version !== undefined ? exhibitById(exhibitId, version) : exhibitById(exhibitId);
  if (shared) return shared;
  const own = staffExhibits.filter((e) => e.exhibitId === exhibitId && (version === undefined ? e.status !== "retired" : e.version === version));
  return own.sort((a, b) => b.version - a.version)[0] ?? null;
}

function mayPrint(e: AnyExhibit, reportId: string, viewer: PrintViewer, variant: "exhibit" | "detailed"): boolean {
  if (!e.variants.includes(variant)) return false;
  if (viewer === "staff") return true;
  const report = reportById(reportId);
  return reportId !== INVESTMENT_REPORT_ID && e.audiences.includes("investor") && (report?.audiences.includes("investor") ?? false);
}

/**
 * The ordered pages of one print. `pins` (from a stored print) fixes the
 * exhibit versions and the set of exhibits, so a reprint renders what was
 * printed and nothing registered since. Exhibits that are
 * not registered, not offered in the variant, or not for the viewer are left
 * out, never replaced.
 */
export function printPlan(mode: PrintMode, viewer: PrintViewer, pins: readonly PrintPin[] = [], staffExhibits: readonly AnyExhibit[] = []): PrintEntry[] {
  const pinMap = new Map(pins.map((p) => [p.exhibitId, p.version]));
  // Investors never print staff exhibits, whatever a host passes.
  const staffOwn = viewer === "staff" ? staffExhibits : [];
  const resolve = (id: string, pinned: Map<string, number>) => resolvePrintExhibit(id, pinned.get(id), staffOwn);
  const out: PrintEntry[] = [{ kind: "cover", key: "cover" }];
  const add = (slot: Slot, section: PrintSection, variant: "exhibit" | "detailed", staffOnly = false) => {
    // A stored print reprints exactly what it printed: nothing it did not pin.
    if (pinMap.size > 0 && !pinMap.has(slot.exhibitId)) return;
    const reportId = reportOfExhibit(slot.exhibitId);
    const e = resolve(slot.exhibitId, pinMap);
    if (!reportId || !e || !mayPrint(e, reportId, viewer, variant)) return;
    out.push({
      kind: "exhibit",
      key: `${section}:${e.exhibitId}`,
      exhibitId: e.exhibitId,
      version: e.version,
      variant,
      reportId,
      heading: slot.heading,
      section,
      ...(slot.target ? { target: true } : {}),
      ...(staffOnly ? { staffOnly: true } : {}),
    });
  };

  const r6: Slot[] =
    viewer === "staff" && mode !== "executive"
      ? investmentExhibits(staffOwn).map((e) => ({ exhibitId: e.exhibitId, heading: `Enterprise and Investment Value: ${e.title}` }))
      : [];

  if (mode === "executive") {
    for (const s of EXECUTIVE) add(s, "main", "exhibit");
    return out;
  }
  for (const s of STANDARD) add(s, "main", "exhibit");
  for (const s of r6) add(s, "main", "exhibit", true);
  if (mode === "standard") return out;

  for (const s of SUPPORTING) add(s, "supporting", "exhibit");
  // Every exhibit printed above, again as its detailed schedule with methodology.
  const printed = out.filter((e): e is PrintExhibitEntry => e.kind === "exhibit");
  for (const e of printed) add({ exhibitId: e.exhibitId, heading: `Schedule: ${resolve(e.exhibitId, pinMap)?.title ?? e.exhibitId}` }, "schedules", "detailed", e.staffOnly === true);
  out.push({ kind: "methodology", key: "methodology" });
  out.push({ kind: "assumptions", key: "assumptions" });
  return out;
}

/** The exhibits a print shows, each once, with the versions to pin. */
export function printPins(entries: readonly PrintEntry[]): PrintPin[] {
  const seen = new Map<string, number>();
  for (const e of entries) if (e.kind === "exhibit" && !seen.has(e.exhibitId)) seen.set(e.exhibitId, e.version);
  return [...seen].map(([exhibitId, version]) => ({ exhibitId, version }));
}

/** What a stored print records besides its snapshot: the mode, the pinned exhibits and the renderer version. */
export type PrintRecord = { mode: PrintMode; exhibits: PrintPin[]; rendererVersion: string };

export function printRecord(mode: PrintMode, viewer: PrintViewer, rendererVersion: string): PrintRecord {
  return { mode, exhibits: printPins(printPlan(mode, viewer)), rendererVersion };
}

/** A stored print record read back, or null when it is not one. */
export function readPrintRecord(raw: unknown): PrintRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!isPrintMode(r.mode) || typeof r.rendererVersion !== "string" || !Array.isArray(r.exhibits)) return null;
  const exhibits: PrintPin[] = [];
  for (const p of r.exhibits) {
    const x = p as Record<string, unknown> | null;
    if (!x || typeof x.exhibitId !== "string" || !Number.isInteger(x.version)) return null;
    exhibits.push({ exhibitId: x.exhibitId, version: x.version as number });
  }
  return { mode: r.mode, exhibits, rendererVersion: r.rendererVersion };
}
