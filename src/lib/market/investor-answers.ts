import type { Member } from "@/lib/market/campaigns";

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

/*
 * The fit questionnaire (Engagement Method FR-23): six questions and optional
 * comments, answered by each participant for themselves. The first asks which
 * aspects of the opportunity interest them (Ralph, 2026-12-09); from it the
 * save derives the fit answer above (yes, possibly, no), so the activity log,
 * the stages and the pipeline read it as before. Timing keeps the timing
 * answer. The rest are kept privately on the member row (`fitDetail`).
 */

export const FIT_QUESTIONS = ["interests", "stage", "range", "comfort", "timing", "objectives"] as const;
export type FitQuestion = (typeof FIT_QUESTIONS)[number];

export function isFitQuestion(value: unknown): value is FitQuestion {
  return typeof value === "string" && (FIT_QUESTIONS as readonly string[]).includes(value);
}

export const STAGE_ANSWERS = ["pre_seed", "seed", "series_a", "growth", "any"] as const;
export type StageAnswer = (typeof STAGE_ANSWERS)[number];

/** The range bands are fixed (owner decision, 2026-12-08); only the question text is editable. */
export const RANGE_ANSWERS = ["under_50k", "50k_100k", "100k_250k", "over_250k", "prefer_not"] as const;
export type RangeAnswer = (typeof RANGE_ANSWERS)[number];
export const RANGE_LABELS: Record<RangeAnswer, string> = {
  under_50k: "Under $50K",
  "50k_100k": "$50K to $100K",
  "100k_250k": "$100K to $250K",
  over_250k: "Over $250K",
  prefer_not: "Prefer not to say",
};

export const COMFORT_ANSWERS = ["comfortable", "questions", "not_for_us"] as const;
export type ComfortAnswer = (typeof COMFORT_ANSWERS)[number];

export const OBJECTIVE_ITEMS = ["financial", "advice", "board", "network", "customers"] as const;
export type ObjectiveItem = (typeof OBJECTIVE_ITEMS)[number];

/** The aspects of the opportunity. The last two stand alone: choosing one clears the others. */
export const INTEREST_ITEMS = ["ai", "tech_services", "services_transformation", "mso", "legal_market", "exploring", "not_focus"] as const;
export type InterestItem = (typeof INTEREST_ITEMS)[number];
export const EXCLUSIVE_INTERESTS: readonly InterestItem[] = ["exploring", "not_focus"];

/** Several aspects in one save: the standalone ones give way to the aspects, else the first standalone stays. */
export function cleanInterests(value: readonly string[]): InterestItem[] {
  const picked = INTEREST_ITEMS.filter((o) => value.includes(o));
  const aspects = picked.filter((o) => !EXCLUSIVE_INTERESTS.includes(o));
  return aspects.length ? aspects : picked.slice(0, 1);
}

/** The fit answer the pipeline reads, from the interests: any aspect is yes, still exploring possibly, not a focus no. */
export function thesisFromInterests(interests: readonly InterestItem[] | undefined): FitAnswer | undefined {
  if (!interests?.length) return undefined;
  if (interests.some((o) => !EXCLUSIVE_INTERESTS.includes(o))) return "yes";
  return interests.includes("exploring") ? "possibly" : "no";
}

/** Questions that take several answers. */
export const MULTI_QUESTIONS: readonly FitQuestion[] = ["interests", "objectives"];

/** The options of each question, in order. Interests and objectives take several. */
export const FIT_OPTIONS: Record<FitQuestion, readonly string[]> = {
  interests: INTEREST_ITEMS,
  stage: STAGE_ANSWERS,
  range: RANGE_ANSWERS,
  comfort: COMFORT_ANSWERS,
  timing: TIMING_ANSWERS,
  objectives: OBJECTIVE_ITEMS,
};

export const COMMENTS_MAX = 1000;

/** One participant's answers. Any may be missing: partial answers are kept. */
export type FitAnswers = {
  /** Derived from the interests on save, kept as the member's fit answer. */
  thesis?: FitAnswer;
  interests?: InterestItem[];
  stage?: StageAnswer;
  range?: RangeAnswer;
  comfort?: ComfortAnswer;
  timing?: TimingAnswer;
  objectives?: ObjectiveItem[];
  comments?: string;
};

/** The answers kept in `fitDetail`, read back with anything unknown dropped. */
export type FitDetail = Pick<FitAnswers, "interests" | "stage" | "range" | "comfort" | "objectives">;

const oneOf = <T extends string>(list: readonly T[], v: unknown): T | undefined =>
  typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : undefined;

export function parseFitDetail(json: string | undefined): FitDetail {
  if (!json) return {};
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(json) as Record<string, unknown>;
  } catch {
    return {};
  }
  if (!raw || typeof raw !== "object") return {};
  const objectives = Array.isArray(raw.objectives)
    ? OBJECTIVE_ITEMS.filter((o) => (raw.objectives as unknown[]).includes(o))
    : undefined;
  const interests = Array.isArray(raw.interests) ? cleanInterests(raw.interests.filter((x): x is string => typeof x === "string")) : undefined;
  return {
    interests: interests?.length ? interests : undefined,
    stage: oneOf(STAGE_ANSWERS, raw.stage),
    range: oneOf(RANGE_ANSWERS, raw.range),
    comfort: oneOf(COMFORT_ANSWERS, raw.comfort),
    objectives: objectives?.length ? objectives : undefined,
  };
}

/** A participant's answers as stored: thesis and comments on the fit answer, timing, and the private detail. */
export function fitAnswersOf(m: Pick<Member, "fitAnswer" | "fitNote" | "timing" | "fitDetail">): FitAnswers {
  const all: FitAnswers = {
    thesis: isFitAnswer(m.fitAnswer) ? m.fitAnswer : undefined,
    timing: isTimingAnswer(m.timing) ? m.timing : undefined,
    comments: m.fitNote || undefined,
    ...parseFitDetail(m.fitDetail),
  };
  // Only what is answered, so the browser and the server see the same object.
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined)) as FitAnswers;
}

/** Whether every question has an answer (comments are optional). */
export function fitComplete(a: FitAnswers): boolean {
  return Boolean(a.interests?.length && a.stage && a.range && a.comfort && a.timing && a.objectives?.length);
}

/** The first question without an answer, where the questionnaire resumes; null when complete. */
export function firstUnanswered(a: FitAnswers): FitQuestion | null {
  for (const q of FIT_QUESTIONS) {
    const v = a[q];
    if (Array.isArray(v) ? v.length === 0 : !v) return q;
  }
  return null;
}

/**
 * The question and option texts. Ralph edits them as the `fit_questions`
 * material (approved before they show); a key left out keeps the text here.
 * Keys: `<question>` for the question, `<question>.hint` for the line under
 * it, `<question>.<option>` for an option. The range bands are not editable.
 */
export const DEFAULT_FIT_TEXT: Record<string, string> = {
  interests: "Which aspects of the Spaarke opportunity are most relevant to your investment interests?",
  "interests.hint": "Choose any that apply.",
  "interests.ai": "AI and enterprise technology",
  "interests.tech_services": "Technology-enabled services",
  "interests.services_transformation": "Professional services transformation",
  "interests.mso": "MSOs and recurring revenue platforms",
  "interests.legal_market": "The broader legal market opportunity",
  "interests.exploring": "Still exploring the opportunity",
  "interests.not_focus": "Not a current area of focus",
  stage: "Which stage do you usually invest at?",
  "stage.pre_seed": "Pre-seed",
  "stage.seed": "Seed",
  "stage.series_a": "Series A",
  "stage.growth": "Later stages",
  "stage.any": "Any stage",
  range: "What is your typical initial investment?",
  "range.hint": "For information only. This is not an offer of securities, and your answer commits you to nothing.",
  comfort: "How comfortable are you with technology-led managed operations as a business model?",
  "comfort.comfortable": "Comfortable, we back models like this",
  "comfort.questions": "Open to it, with questions",
  "comfort.not_for_us": "Not a model we invest in",
  timing: "When would you expect to decide?",
  "timing.month": TIMING_LABELS.month,
  "timing.quarter": TIMING_LABELS.quarter,
  "timing.later": TIMING_LABELS.later,
  "timing.unsure": TIMING_LABELS.unsure,
  objectives: "What would you want from the relationship?",
  "objectives.hint": "Choose any.",
  "objectives.financial": "A financial investment only",
  "objectives.advice": "To advise on strategy or product",
  "objectives.board": "A board or advisory role",
  "objectives.network": "To open doors in our network",
  "objectives.customers": "Customer introductions",
  comments: "Anything else Ralph should know?",
};

/** The texts with the approved material's lines laid over the defaults. Unknown keys and range bands are ignored. */
export function fitTexts(material: string): Record<string, string> {
  const out = { ...DEFAULT_FIT_TEXT };
  for (const line of material.split(/\r?\n/)) {
    const m = /^\s*([a-z_]+(?:\.[a-z0-9_]+)?)\s*:\s*(.+?)\s*$/.exec(line);
    if (!m || !Object.hasOwn(DEFAULT_FIT_TEXT, m[1]) || /^range\.(?!hint$)/.test(m[1])) continue;
    out[m[1]] = m[2];
  }
  return out;
}

/** An option's label: the fixed band for the range, else the (editable) text. */
export function optionLabel(texts: Record<string, string>, q: FitQuestion, option: string): string {
  if (q === "range") return RANGE_LABELS[option as RangeAnswer] ?? option;
  return texts[`${q}.${option}`] ?? option;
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
