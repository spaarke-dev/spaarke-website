/**
 * The answers on the investor page's fit card (investor raise FR-11, FR-12).
 * Pure data, so the card in the browser and the server share one list.
 */

export const FIT_ANSWERS = ["yes", "possibly", "no"] as const;
export type FitAnswer = (typeof FIT_ANSWERS)[number];
export const FIT_LABELS: Record<FitAnswer, string> = {
  yes: "Yes, it fits",
  possibly: "Possibly, I'd like to talk it through",
  no: "Not at this level",
};

export function isFitAnswer(value: unknown): value is FitAnswer {
  return typeof value === "string" && (FIT_ANSWERS as readonly string[]).includes(value);
}

/** Step 2 of the fit card: when they expect to decide. */
export const TIMING_ANSWERS = ["month", "quarter", "later", "unsure"] as const;
export type TimingAnswer = (typeof TIMING_ANSWERS)[number];
export const TIMING_LABELS: Record<TimingAnswer, string> = {
  month: "Within a month",
  quarter: "This quarter",
  later: "Later than that",
  unsure: "Not sure yet",
};

export function isTimingAnswer(value: unknown): value is TimingAnswer {
  return typeof value === "string" && (TIMING_ANSWERS as readonly string[]).includes(value);
}

/** Step 3 of the fit card: what would help them decide. Sent as a "more information" request. */
export const HELP_ITEMS = ["call", "financials", "data_room", "references", "demo"] as const;
export type HelpItem = (typeof HELP_ITEMS)[number];
export const HELP_LABELS: Record<HelpItem, string> = {
  call: "A call with Ralph",
  financials: "Financials",
  data_room: "The data room",
  references: "Customer references",
  demo: "A product demo",
};

export function isHelpItem(value: unknown): value is HelpItem {
  return typeof value === "string" && (HELP_ITEMS as readonly string[]).includes(value);
}
