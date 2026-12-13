/**
 * Print Analysis modes (BP-03 task 050): names and notes only. Kept apart
 * from print-plan.ts, which reaches the registry and the engine, so the
 * shared lab chrome can offer the choice without importing either.
 */
export type PrintMode = "executive" | "standard" | "detailed";
export const PRINT_MODES: readonly PrintMode[] = ["executive", "standard", "detailed"];
export const PRINT_MODE_LABELS: Record<PrintMode, string> = { executive: "Executive", standard: "Standard", detailed: "Detailed" };
export const PRINT_MODE_NOTES: Record<PrintMode, string> = {
  executive: "The executive dashboard and member value.",
  standard: "The dashboard, then each report's main exhibits and one key data table.",
  detailed: "Standard, plus supporting exhibits, schedules, every data table, methodology, the assumptions register, and dependencies and qualifications.",
};
export const isPrintMode = (x: unknown): x is PrintMode => typeof x === "string" && (PRINT_MODES as readonly string[]).includes(x);
export const PRINT_TITLE = "Spaarke Investment Economics: Scenario Analysis";

/** Where a stored analysis prints (task 051). The link carries the snapshot id only. */
export const printAddress = (snapshotId: string): string => `/investor/lab/print?snapshot=${encodeURIComponent(snapshotId)}`;
