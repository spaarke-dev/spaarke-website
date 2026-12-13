/**
 * The scenario label and the cover's selections for a print (BP-03 task
 * 050), from the scenario bar's choices and the selections stored with the
 * print. The same rule as the lab's identity line: the chosen options'
 * labels joined, or "Your scenario" when none is chosen.
 */
export type PrintChoice = { axis: string; label: string; options: { id: string; label: string }[] };
export type PrintSelectionIds = Partial<Record<string, string | null>> | null | undefined;

export function printSelections(choices: readonly PrintChoice[], selection: PrintSelectionIds): { scenarioLabel: string; selections: { axis: string; label: string }[] } {
  const chosen = choices
    .map((c) => {
      const id = selection?.[c.axis] ?? null;
      return id === null ? null : { axis: c.label, label: c.options.find((o) => o.id === id)?.label ?? id };
    })
    .filter((s): s is { axis: string; label: string } => s !== null);
  return { scenarioLabel: chosen.map((s) => s.label).join(" · ") || "Your scenario", selections: chosen };
}
