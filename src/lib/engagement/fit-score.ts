import { answered, FIT_QUESTIONS, type FitAnswers, type FitQuestion } from "@/lib/market/investor-answers";

/**
 * The Investment Fit assessment, ruleset v2 (Ralph's brief, 2026-12-16).
 * Deterministic and pure: the same answers always give the same result, and
 * the rules live here, versioned, never in storage (Ralph, 2026-12-16: a
 * change is a pull request). The weights and thresholds are proposed
 * management policy, not validated predictors.
 *
 * It is a guide, never a decision: nothing reads it to grant, limit or
 * remove access, and the disposition stays Ralph's. The participant sees
 * only the outcome in words that `fit-outcome.ts` draws from the result,
 * never a number.
 *
 * Overall = sum(weight x score) / sum(answered weights); coverage = the
 * answered weights, out of 100. Unanswered, skipped and prefer-not-to-say
 * answers stay unscored; explicit negatives score zero. Nothing is inferred
 * from free text or the profile.
 */

export const FIT_RULESET = "fit-v2";

/** Weight per question, out of 100: strategic alignment 70, readiness 30. */
export const FIT_WEIGHTS: Record<FitQuestion, number> = {
  interests: 20,
  model: 30,
  stage: 10,
  size: 5,
  growth: 20,
  contribution: 10,
  next: 5,
};
export const STRATEGIC: readonly FitQuestion[] = ["interests", "model", "growth"];
export const READINESS: readonly FitQuestion[] = ["stage", "size", "contribution", "next"];

/** Score per option, 0 to 100. An option left out (multiple stages, prefer not to say) is unscored. */
export const FIT_SCORES: Record<FitQuestion, Record<string, number>> = {
  interests: {
    ai_transformation: 100,
    services_as_software: 100,
    mso_recurring: 100,
    capital_efficient: 100,
    enterprise_ip: 90,
    business_of_law: 90,
    evaluating: 50,
    outside_focus: 0,
  },
  model: { strong: 100, interested: 85, open: 65, pure_play: 30, outside_mandate: 0 },
  stage: { seed: 100, strategic: 90, pre_seed: 75, series_a: 60, growth: 20 },
  size: { under_100k: 60, "100k_250k": 75, "250k_500k": 85, "500k_1m": 95, "1m_3m": 100, "3m_plus": 100, flexible: 85 },
  growth: { capital_efficient: 100, balanced: 100, milestone: 95, opportunity: 85, accelerated: 80 },
  contribution: {
    legal_markets: 100,
    mso_models: 100,
    scaling: 100,
    member_intros: 100,
    tech_ai: 95,
    commercial_growth: 95,
    advisory: 90,
    investor_relations: 85,
    financial_only: 75,
  },
  next: { lead_participate: 100, terms: 100, conversation: 95, financial_model: 85, technology: 85, follow: 60, not_now: 0 },
};

/** The investor-facing result thresholds, on the unrounded overall score. */
export const FIT_THRESHOLDS = { strong: 85, promising: 70, explore: 50 } as const;
/** Below this coverage, or without the business model or growth answers, the result is neutral. */
export const MIN_COVERAGE = 60;
/** A model score at or below this caps the result at further exploration. */
export const MODEL_CAP = 65;
/** The internal matrix: each axis high at or above this, and classified only when at least 60% of its weight is answered. */
export const MATRIX_HIGH = 70;
export const MATRIX_MIN_ANSWERED = 0.6;

export const BAND_IDS = ["strong", "promising", "explore", "different", "insufficient"] as const;
export type BandId = (typeof BAND_IDS)[number];
export const BAND_NAMES: Record<BandId, string> = {
  strong: "Strong foundation",
  promising: "Promising fit",
  explore: "Worth exploring",
  different: "Different opportunity or time",
  insufficient: "Not enough information",
};

export const MATRIX_IDS = ["priority", "cultivate", "differences", "connected"] as const;
export type MatrixId = (typeof MATRIX_IDS)[number];
export const MATRIX_NAMES: Record<MatrixId, string> = {
  priority: "Priority conversation",
  cultivate: "Cultivate relationship",
  differences: "Explore differences",
  connected: "Stay connected",
};

/** Why the result is what it is; the investor-facing text explains only the stated reason. */
export type FitReason = "outside_mandate" | "outside_focus" | "not_now" | "later_stage" | "low_coverage" | "missing_core" | "model_cap";

export type FitResult = {
  ruleset: typeof FIT_RULESET;
  /** Overall, 0 to 100, rounded to one decimal for display. Staff only. */
  score: number;
  /** Answered weight, out of 100. */
  coverage: number;
  /** Strategic alignment and readiness, each on its answered weight; null when none is answered. */
  strategic: number | null;
  readiness: number | null;
  band: BandId;
  name: string;
  /** For the later-stage-only override: the same result, with timing copy. */
  timing: boolean;
  reasons: FitReason[];
  /** The internal matrix; null when either axis is unscored or under 60% answered. */
  matrix: MatrixId | null;
};

/** A question's score, or null when it is unanswered or unscored. Multi-select takes the best chosen; "not now" scores zero. */
export function questionScore(a: FitAnswers, q: FitQuestion): number | null {
  if (!answered(a, q)) return null;
  const v = a[q];
  const table = FIT_SCORES[q];
  if (q === "next" && Array.isArray(v) && v.includes("not_now" as never)) return 0;
  const scores = (Array.isArray(v) ? (v as string[]) : [v as string]).map((o) => table[o]).filter((s): s is number => typeof s === "number");
  return scores.length ? Math.max(...scores) : null;
}

function weighted(a: FitAnswers, qs: readonly FitQuestion[]): { value: number | null; answeredWeight: number; totalWeight: number } {
  let sum = 0;
  let w = 0;
  let total = 0;
  for (const q of qs) {
    total += FIT_WEIGHTS[q];
    const s = questionScore(a, q);
    if (s === null) continue;
    sum += FIT_WEIGHTS[q] * s;
    w += FIT_WEIGHTS[q];
  }
  return { value: w > 0 ? sum / w : null, answeredWeight: w, totalWeight: total };
}

/**
 * The assessment, or null before any scored answer. Precedence, first that
 * applies: an explicit outside-model mandate, outside thesis focus or no
 * current interest; a later-stage-only mandate; low coverage or a missing
 * model or growth answer (neutral); a pure-play focus or model score at or
 * below 65 (capped at further exploration); else the thresholds. The
 * explicit overrides apply even to partial answers.
 */
export function scoreFit(a: FitAnswers): FitResult | null {
  const all = weighted(a, FIT_QUESTIONS);
  if (all.value === null) return null;
  const strategic = weighted(a, STRATEGIC);
  const readiness = weighted(a, READINESS);
  const overall = all.value;
  const coverage = all.answeredWeight;
  const reasons: FitReason[] = [];
  let band: BandId;
  let timing = false;

  const stages = a.stage ?? [];
  // Later stage only: growth chosen alone. "Multiple stages" beside it may include earlier ones, so it does not count.
  const laterOnly = stages.length === 1 && stages[0] === "growth";
  if (a.model === "outside_mandate") reasons.push("outside_mandate");
  if (a.interests?.includes("outside_focus")) reasons.push("outside_focus");
  if (a.next?.includes("not_now")) reasons.push("not_now");

  if (reasons.length) band = "different";
  else if (laterOnly) {
    band = "different";
    timing = true;
    reasons.push("later_stage");
  } else if (coverage < MIN_COVERAGE || !answered(a, "model") || !answered(a, "growth")) {
    band = "insufficient";
    reasons.push(coverage < MIN_COVERAGE ? "low_coverage" : "missing_core");
  } else {
    band = overall >= FIT_THRESHOLDS.strong ? "strong" : overall >= FIT_THRESHOLDS.promising ? "promising" : overall >= FIT_THRESHOLDS.explore ? "explore" : "different";
    const model = questionScore(a, "model");
    if ((a.model === "pure_play" || (model !== null && model <= MODEL_CAP)) && (band === "strong" || band === "promising")) {
      band = "explore";
      reasons.push("model_cap");
    }
  }

  const classified = (x: ReturnType<typeof weighted>) => x.value !== null && x.answeredWeight >= x.totalWeight * MATRIX_MIN_ANSWERED;
  let matrix: MatrixId | null = null;
  if (classified(strategic) && classified(readiness)) {
    const s = strategic.value! >= MATRIX_HIGH;
    const r = readiness.value! >= MATRIX_HIGH;
    matrix = s ? (r ? "priority" : "cultivate") : r ? "differences" : "connected";
  }

  const round1 = (v: number) => Math.round(v * 10) / 10;
  return {
    ruleset: FIT_RULESET,
    score: round1(overall),
    coverage,
    strategic: strategic.value === null ? null : round1(strategic.value),
    readiness: readiness.value === null ? null : round1(readiness.value),
    band,
    name: BAND_NAMES[band],
    timing,
    reasons,
    matrix,
  };
}
