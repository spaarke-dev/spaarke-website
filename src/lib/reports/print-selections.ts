/**
 * The scenario label and the cover's selections for a print (BP-03 task
 * 050), from the scenario bar's choices and the selections stored with the
 * print. The same rule as the lab's identity line: the chosen options'
 * labels joined, or "Your scenario" when none is chosen.
 */
export type PrintChoice = { axis: string; label: string; options: { id: string; label: string }[] };
export type PrintSelectionIds = Partial<Record<string, string | null>> | null | undefined;

/** The lab's method labels by launch driver (BaselineChips's METHODS). */
const METHOD_LABELS: Record<number, string> = { 0: "Bottom-up", 1: "Bottom-up (funnel)", 2: "Top-down" };

/**
 * With segments (2026-12-13), a profile that is a segment's prints as the
 * Segment with the segment's label, and the launch driver prints as the
 * Method, as the lab's Segment and Method buttons show them.
 */
export type PrintSegmentContext = { segments?: readonly { label: string; profile: string }[]; launchDriver?: number };

export function printSelections(
  choices: readonly PrintChoice[],
  selection: PrintSelectionIds,
  context: PrintSegmentContext = {},
): { scenarioLabel: string; selections: { axis: string; label: string }[] } {
  const chosen = choices
    .map((c) => {
      const id = selection?.[c.axis] ?? null;
      if (id === null) return null;
      const segment = c.axis === "profile" ? context.segments?.find((s) => s.profile === id) : undefined;
      if (segment) return { axis: "Segment", label: segment.label };
      return { axis: c.label, label: c.options.find((o) => o.id === id)?.label ?? id };
    })
    .filter((s): s is { axis: string; label: string } => s !== null);
  if (context.segments?.length && context.launchDriver !== undefined) chosen.push({ axis: "Method", label: METHOD_LABELS[context.launchDriver] ?? "Bottom-up" });
  return { scenarioLabel: chosen.map((s) => s.label).join(" · ") || "Your scenario", selections: chosen };
}
