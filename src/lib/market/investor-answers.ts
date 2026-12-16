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
 * The Investment Fit questionnaire, ruleset v2 (Ralph's brief, 2026-12-16):
 * six steps, strategic alignment first. Each person answers for themselves;
 * every answer is optional and saves the moment it is given. The thesis
 * question also sets the fit answer above (yes, possibly, no), so the
 * activity log, the stages and the pipeline read it as before. The answers
 * are kept privately on the member row (`fitDetail`, marked `v: 2`); answers
 * to the earlier question set are not carried over (Ralph, 2026-12-16).
 * Option IDs are stable: the scoring in `fit-score.ts` reads them, never
 * the display text.
 */

export const FIT_VERSION = 2;

/** The stored questions, in order. The profile step holds two: stage and size. */
export const FIT_QUESTIONS = ["interests", "model", "stage", "size", "growth", "contribution", "next"] as const;
export type FitQuestion = (typeof FIT_QUESTIONS)[number];

export function isFitQuestion(value: unknown): value is FitQuestion {
  return typeof value === "string" && (FIT_QUESTIONS as readonly string[]).includes(value);
}

/** The six steps, and the questions on each. */
export const FIT_STEPS = ["thesis", "model", "profile", "growth", "contribution", "next"] as const;
export type FitStep = (typeof FIT_STEPS)[number];
export const STEP_QUESTIONS: Record<FitStep, readonly FitQuestion[]> = {
  thesis: ["interests"],
  model: ["model"],
  profile: ["stage", "size"],
  growth: ["growth"],
  contribution: ["contribution"],
  next: ["next"],
};
export const STEP_NAMES: Record<FitStep, string> = {
  thesis: "Thesis",
  model: "Business model",
  profile: "Profile",
  growth: "Growth",
  contribution: "Contribution",
  next: "Next steps",
};

/** 01 Investment thesis. "Outside my current investment focus" stands alone; "still evaluating" may sit with the rest. */
export const INTEREST_ITEMS = [
  "ai_transformation",
  "enterprise_ip",
  "services_as_software",
  "mso_recurring",
  "business_of_law",
  "capital_efficient",
  "evaluating",
  "outside_focus",
] as const;
export type InterestItem = (typeof INTEREST_ITEMS)[number];

/** 02 Business model. */
export const MODEL_ANSWERS = ["strong", "interested", "open", "pure_play", "outside_mandate"] as const;
export type ModelAnswer = (typeof MODEL_ANSWERS)[number];

/** 03 Investment profile: the stages (several) and the typical initial investment (one). */
export const STAGE_ITEMS = ["pre_seed", "seed", "series_a", "growth", "strategic", "multiple"] as const;
export type StageItem = (typeof STAGE_ITEMS)[number];

/** The size bands do not overlap and are fixed; only the question text is editable. */
export const SIZE_ANSWERS = ["under_100k", "100k_250k", "250k_500k", "500k_1m", "1m_3m", "3m_plus", "flexible", "prefer_not"] as const;
export type SizeAnswer = (typeof SIZE_ANSWERS)[number];
export const SIZE_LABELS: Record<SizeAnswer, string> = {
  under_100k: "Under $100K",
  "100k_250k": "$100K to under $250K",
  "250k_500k": "$250K to under $500K",
  "500k_1m": "$500K to under $1M",
  "1m_3m": "$1M to under $3M",
  "3m_plus": "$3M or more",
  flexible: "Flexible / opportunity dependent",
  prefer_not: "Prefer not to say",
};

/** 04 Growth philosophy. Every answer is a legitimate perspective. */
export const GROWTH_ANSWERS = ["capital_efficient", "accelerated", "balanced", "milestone", "opportunity"] as const;
export type GrowthAnswer = (typeof GROWTH_ANSWERS)[number];

/** 05 Strategic contribution. "Primarily a financial investor" stands alone. */
export const CONTRIBUTION_ITEMS = [
  "tech_ai",
  "legal_markets",
  "mso_models",
  "commercial_growth",
  "scaling",
  "member_intros",
  "investor_relations",
  "advisory",
  "financial_only",
] as const;
export type ContributionItem = (typeof CONTRIBUTION_ITEMS)[number];

/** 06 Next steps. "Not at this time" may sit with following progress, never with the round or its terms. */
export const NEXT_ITEMS = ["conversation", "financial_model", "technology", "terms", "lead_participate", "follow", "not_now"] as const;
export type NextItem = (typeof NEXT_ITEMS)[number];

/** Questions that take several answers. */
export const MULTI_QUESTIONS: readonly FitQuestion[] = ["interests", "stage", "contribution", "next"];

/** The options of each question, in order. */
export const FIT_OPTIONS: Record<FitQuestion, readonly string[]> = {
  interests: INTEREST_ITEMS,
  model: MODEL_ANSWERS,
  stage: STAGE_ITEMS,
  size: SIZE_ANSWERS,
  growth: GROWTH_ANSWERS,
  contribution: CONTRIBUTION_ITEMS,
  next: NEXT_ITEMS,
};

/**
 * Options that cannot sit together: choosing the first clears the others.
 * The newest choice wins in the browser; a stored or sent mix keeps the
 * substantive answers (`cleanMulti`).
 */
const EXCLUSIONS: Partial<Record<FitQuestion, { option: string; clears: readonly string[] | "all" }[]>> = {
  interests: [{ option: "outside_focus", clears: "all" }],
  contribution: [{ option: "financial_only", clears: "all" }],
  next: [{ option: "not_now", clears: ["terms", "lead_participate"] }],
};

/** What a choice clears: the options it excludes, and those that exclude it. */
export function cleared(q: FitQuestion, option: string): string[] {
  const out = new Set<string>();
  for (const r of EXCLUSIONS[q] ?? []) {
    const group = r.clears === "all" ? FIT_OPTIONS[q].filter((o) => o !== r.option) : r.clears;
    if (r.option === option) group.forEach((o) => out.add(o));
    else if (group.includes(option)) out.add(r.option);
  }
  return [...out];
}

/** The answer after choosing (or unchoosing) one option of a multi-select question. */
export function toggleMulti(q: FitQuestion, now: readonly string[], option: string): string[] {
  if (now.includes(option)) return now.filter((o) => o !== option);
  const drop = cleared(q, option);
  return FIT_OPTIONS[q].filter((o) => o === option || (now.includes(o) && !drop.includes(o)));
}

/** A multi-select answer as stored: known options in order, and where two exclude each other, the substantive one kept. */
export function cleanMulti(q: FitQuestion, value: readonly string[]): string[] {
  let picked = FIT_OPTIONS[q].filter((o) => value.includes(o));
  for (const r of EXCLUSIONS[q] ?? []) {
    if (!picked.includes(r.option)) continue;
    const group = r.clears === "all" ? FIT_OPTIONS[q].filter((o) => o !== r.option) : r.clears;
    if (picked.some((o) => group.includes(o))) picked = picked.filter((o) => o !== r.option);
  }
  return picked;
}

/** The fit answer the pipeline reads, from the thesis: any substantive interest is yes, still evaluating possibly, outside focus no. */
export function thesisFromInterests(interests: readonly InterestItem[] | undefined): FitAnswer | undefined {
  if (!interests?.length) return undefined;
  if (interests.some((o) => o !== "evaluating" && o !== "outside_focus")) return "yes";
  return interests.includes("evaluating") ? "possibly" : "no";
}

export const COMMENTS_MAX = 1000;

/** One participant's answers. Any may be missing: partial answers are kept. */
export type FitAnswers = {
  /** Derived from the thesis on save, kept as the member's fit answer. */
  thesis?: FitAnswer;
  interests?: InterestItem[];
  model?: ModelAnswer;
  stage?: StageItem[];
  size?: SizeAnswer;
  growth?: GrowthAnswer;
  contribution?: ContributionItem[];
  next?: NextItem[];
  comments?: string;
};

/** The answers kept in `fitDetail`, read back with anything unknown dropped. */
export type FitDetail = Pick<FitAnswers, FitQuestion>;

const oneOf = <T extends string>(list: readonly T[], v: unknown): T | undefined =>
  typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : undefined;

function manyOf<T extends string>(q: FitQuestion, v: unknown): T[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out = cleanMulti(q, v.filter((x): x is string => typeof x === "string"));
  return out.length ? (out as T[]) : undefined;
}

/** The stored detail. Detail from the earlier question set (no `v: 2`) reads as unanswered. */
export function parseFitDetail(json: string | undefined): FitDetail {
  if (!json) return {};
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(json) as Record<string, unknown>;
  } catch {
    return {};
  }
  if (!raw || typeof raw !== "object" || raw.v !== FIT_VERSION) return {};
  return {
    interests: manyOf("interests", raw.interests),
    model: oneOf(MODEL_ANSWERS, raw.model),
    stage: manyOf("stage", raw.stage),
    size: oneOf(SIZE_ANSWERS, raw.size),
    growth: oneOf(GROWTH_ANSWERS, raw.growth),
    contribution: manyOf("contribution", raw.contribution),
    next: manyOf("next", raw.next),
  };
}

/** The detail as stored, marked with the question set's version. */
export function fitDetailJson(d: FitDetail): string {
  return JSON.stringify({ v: FIT_VERSION, ...d });
}

/**
 * A participant's answers as stored: the derived fit answer and the comments
 * from the member row, the rest from the private detail. Before the first v2
 * answer the earlier set's fit answer does not count, so nothing reads as
 * answered that this question set did not ask.
 */
export function fitAnswersOf(m: Pick<Member, "fitAnswer" | "fitNote" | "fitDetail">): FitAnswers {
  const detail = parseFitDetail(m.fitDetail);
  const all: FitAnswers = {
    thesis: detail.interests && isFitAnswer(m.fitAnswer) ? m.fitAnswer : undefined,
    comments: m.fitNote || undefined,
    ...detail,
  };
  // Only what is answered, so the browser and the server see the same object.
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined)) as FitAnswers;
}

export function answered(a: FitAnswers, q: FitQuestion): boolean {
  const v = a[q];
  return Array.isArray(v) ? v.length > 0 : Boolean(v);
}

/** A step counts as answered when any of its questions is. */
export function stepAnswered(a: FitAnswers, s: FitStep): boolean {
  return STEP_QUESTIONS[s].some((q) => answered(a, q));
}

/** The first step without an answer, where the questionnaire resumes; null when every step has one. */
export function firstUnanswered(a: FitAnswers): FitStep | null {
  return FIT_STEPS.find((s) => !stepAnswered(a, s)) ?? null;
}

/**
 * The question and option texts. Ralph edits them as the `fit_questions`
 * material (approved before they show); a key left out keeps the text here.
 * Keys: `<question>` for the question, `<question>.hint` for the line under
 * it, `<question>.<option>` for an option, plus `profile` and `profile.hint`
 * for the profile step and `comments`. The size bands are not editable.
 */
export const DEFAULT_FIT_TEXT: Record<string, string> = {
  interests: "Which aspects of the Spaarke investment thesis are most compelling to you?",
  "interests.hint": "Select all that apply.",
  "interests.ai_transformation": "AI-led transformation of professional services",
  "interests.enterprise_ip": "Enterprise technology and reusable intellectual property",
  "interests.services_as_software": "Services as Software: technology-led operating leverage",
  "interests.mso_recurring": "MSOs and long-duration recurring revenue relationships",
  "interests.business_of_law": "Transformation of the business of law",
  "interests.capital_efficient": "Capital-efficient growth and financial sustainability",
  "interests.evaluating": "Still evaluating the opportunity",
  "interests.outside_focus": "Outside my current investment focus",
  model: "How does Spaarke's business model align with your investment approach?",
  "model.hint":
    "Spaarke combines proprietary technology with long-term managed operating relationships, creating recurring revenue and the potential for technology-driven margin expansion.",
  "model.strong": "Strong alignment: I invest in technology-led operating businesses",
  "model.interested": "Interested: I see potential in combining technology and managed operations",
  "model.open": "Open to the model: I would like to understand the economics further",
  "model.pure_play": "My investment focus is primarily pure-play software",
  "model.outside_mandate": "This model is outside my investment mandate",
  profile: "What is your typical investment profile?",
  "profile.hint": "For discussion purposes only. Your response does not represent an investment commitment.",
  stage: "Investment stage",
  "stage.hint": "Select all that apply.",
  "stage.pre_seed": "Pre-seed",
  "stage.seed": "Seed",
  "stage.series_a": "Series A",
  "stage.growth": "Growth / later stage",
  "stage.strategic": "Strategic investments",
  "stage.multiple": "Multiple stages",
  size: "Typical initial investment",
  "size.hint": "Select one.",
  growth: "Which approach to building enterprise value best aligns with your investment philosophy?",
  "growth.hint": "Spaarke is evaluating how to balance market expansion, capital productivity and financial sustainability.",
  "growth.capital_efficient": "Capital-efficient growth: establish repeatable economics and sustainability before accelerating expansion",
  "growth.accelerated": "Accelerated market expansion: deploy additional capital to capture market opportunity more rapidly",
  "growth.balanced": "Balanced growth: pursue substantial growth with disciplined capital deployment and a clear path to sustainability",
  "growth.milestone": "Milestone-driven investment: deploy capital progressively as commercial and operating milestones are achieved",
  "growth.opportunity": "Opportunity dependent: determine the strategy based on market conditions and financial performance",
  contribution: "Beyond capital, where might you contribute to Spaarke's growth?",
  "contribution.hint": "Select any areas where you have relevant experience, expertise or relationships.",
  "contribution.tech_ai": "Enterprise technology and AI",
  "contribution.legal_markets": "Legal and professional services markets",
  "contribution.mso_models": "MSO and technology-enabled operating models",
  "contribution.commercial_growth": "Commercial growth and market expansion",
  "contribution.scaling": "Building and scaling operating businesses",
  "contribution.member_intros": "Introductions to prospective members",
  "contribution.investor_relations": "Investor relationships and future financing",
  "contribution.advisory": "Strategic advisory or governance experience",
  "contribution.financial_only": "Primarily a financial investor",
  next: "Where are you in your evaluation of Spaarke?",
  "next.hint": "Select all that apply.",
  "next.conversation": "Interested in an initial conversation with the founding team",
  "next.financial_model": "Would like to explore the financial model and investment economics",
  "next.technology": "Would like to understand the technology and operating model further",
  "next.terms": "Interested in discussing the proposed investment terms",
  "next.lead_participate": "Potential interest in leading or participating in the round",
  "next.follow": "Interested in following Spaarke's progress",
  "next.not_now": "Not an investment opportunity for me at this time",
  comments: "Anything else you would like us to know?",
  "comments.hint": "Optional comments, questions or areas of interest.",
};

/** The texts with the approved material's lines laid over the defaults. Unknown keys and size bands are ignored. */
export function fitTexts(material: string): Record<string, string> {
  const out = { ...DEFAULT_FIT_TEXT };
  for (const line of material.split(/\r?\n/)) {
    const m = /^\s*([a-z_]+(?:\.[a-z0-9_]+)?)\s*:\s*(.+?)\s*$/.exec(line);
    if (!m || !Object.hasOwn(DEFAULT_FIT_TEXT, m[1]) || /^size\.(?!hint$)/.test(m[1])) continue;
    out[m[1]] = m[2];
  }
  return out;
}

/** An option's label: the fixed band for the size, else the (editable) text. */
export function optionLabel(texts: Record<string, string>, q: FitQuestion, option: string): string {
  if (q === "size") return SIZE_LABELS[option as SizeAnswer] ?? option;
  return texts[`${q}.${option}`] ?? option;
}

/** Short names for the stored questions, for the review list and the admin. */
export const QUESTION_NAMES: Record<FitQuestion, string> = {
  interests: "Thesis",
  model: "Business model",
  stage: "Stage",
  size: "Initial investment",
  growth: "Growth",
  contribution: "Contribution",
  next: "Next steps",
};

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
