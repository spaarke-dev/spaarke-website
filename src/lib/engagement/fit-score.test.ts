import { test } from "node:test";
import assert from "node:assert/strict";
import { FIT_SCORES, FIT_WEIGHTS, questionScore, scoreFit } from "@/lib/engagement/fit-score";
import { fitOutcome } from "@/lib/engagement/fit-outcome";
import {
  cleanMulti,
  fitAnswersOf,
  fitDetailJson,
  firstUnanswered,
  parseFitDetail,
  thesisFromInterests,
  toggleMulti,
  type FitAnswers,
} from "@/lib/market/investor-answers";

/** The brief's worked example: thesis 100, model 85, stage 100, size 75, growth 100, contribution 95, next 85. */
const EXAMPLE: FitAnswers = {
  interests: ["ai_transformation", "evaluating"],
  model: "interested",
  stage: ["seed"],
  size: "100k_250k",
  growth: "capital_efficient",
  contribution: ["tech_ai"],
  next: ["financial_model"],
};

test("the weights sum to 100, strategic alignment 70 and readiness 30", () => {
  assert.equal(Object.values(FIT_WEIGHTS).reduce((a, b) => a + b, 0), 100);
  assert.equal(FIT_WEIGHTS.interests + FIT_WEIGHTS.model + FIT_WEIGHTS.growth, 70);
});

test("the worked example: 93.0 overall, 93.6 alignment, 91.7 readiness, full coverage, strong foundation", () => {
  const r = scoreFit(EXAMPLE)!;
  assert.equal(r.score, 93);
  assert.equal(r.strategic, 93.6);
  assert.equal(r.readiness, 91.7);
  assert.equal(r.coverage, 100);
  assert.equal(r.band, "strong");
  assert.deepEqual(r.reasons, []);
  assert.equal(r.matrix, "priority");
});

test("nothing answered is no result; comments alone score nothing", () => {
  assert.equal(scoreFit({}), null);
  assert.equal(scoreFit({ comments: "Hello" }), null);
});

test("multi-select takes the highest score chosen", () => {
  assert.equal(questionScore({ interests: ["evaluating", "enterprise_ip"] }, "interests"), 90);
  assert.equal(questionScore({ contribution: ["investor_relations", "legal_markets"] }, "contribution"), 100);
  assert.equal(questionScore({ next: ["follow", "conversation"] }, "next"), 95);
});

test("unscored answers stay out: multiple stages alone, prefer not to say", () => {
  assert.equal(questionScore({ stage: ["multiple"] }, "stage"), null);
  assert.equal(questionScore({ stage: ["multiple", "seed"] }, "stage"), 100);
  assert.equal(questionScore({ size: "prefer_not" }, "size"), null);
  const r = scoreFit({ ...EXAMPLE, size: "prefer_not", stage: ["multiple"] })!;
  assert.equal(r.coverage, 85);
});

test("explicit negatives score zero; not now zeroes next steps whatever sits beside it", () => {
  assert.equal(questionScore({ model: "outside_mandate" }, "model"), 0);
  assert.equal(questionScore({ next: ["follow", "not_now"] }, "next"), 0);
});

test("threshold edges compare the unrounded score: exactly 85 is strong, exactly 50 is worth exploring, under 50 a different time", () => {
  // (30x100 + 5x60 + 20x80 + 10x75 + 5x60) / 70 = 85.0
  const at85: FitAnswers = { model: "strong", size: "under_100k", growth: "accelerated", contribution: ["financial_only"], next: ["follow"] };
  assert.equal(scoreFit(at85)!.score, 85);
  assert.equal(scoreFit(at85)!.band, "strong");
  // Adding a 50 thesis: (5950 + 1000) / 90 = 77.2
  const promising = scoreFit({ ...at85, interests: ["evaluating"] })!;
  assert.equal(promising.score, 77.2);
  assert.equal(promising.band, "promising");
  // (20x50 + 30x30 + 20x80) / 70 = 50.0
  const at50: FitAnswers = { interests: ["evaluating"], model: "pure_play", growth: "accelerated" };
  assert.equal(scoreFit(at50)!.score, 50);
  assert.equal(scoreFit(at50)!.band, "explore");
  // A growth stage beside "multiple" scores 20 without the later-stage override: (3500 + 200) / 80 = 46.25
  const below = scoreFit({ ...at50, stage: ["growth", "multiple"] })!;
  assert.equal(below.band, "different");
  assert.deepEqual(below.reasons, []);
});

test("coverage under 60% or a missing model or growth answer is neutral, never a low score", () => {
  const partial = scoreFit({ interests: ["ai_transformation"], model: "strong" })!;
  assert.equal(partial.coverage, 50);
  assert.equal(partial.band, "insufficient");
  assert.deepEqual(partial.reasons, ["low_coverage"]);
  const noGrowth = scoreFit({ ...EXAMPLE, growth: undefined })!;
  assert.equal(noGrowth.coverage, 80);
  assert.equal(noGrowth.band, "insufficient");
  assert.deepEqual(noGrowth.reasons, ["missing_core"]);
  const o = fitOutcome({}, noGrowth);
  assert.equal(o.tier, "insufficient");
  assert.match(o.headline, /Continue exploring/);
  assert.doesNotMatch(JSON.stringify(o), /\d{2}/);
});

test("explicit overrides win, even on partial answers, and name only the stated reason", () => {
  assert.deepEqual(scoreFit({ model: "outside_mandate" })!.reasons, ["outside_mandate"]);
  assert.equal(scoreFit({ model: "outside_mandate" })!.band, "different");
  assert.equal(scoreFit({ ...EXAMPLE, interests: ["outside_focus"] })!.band, "different");
  const notNow = scoreFit({ ...EXAMPLE, next: ["not_now", "follow"] })!;
  assert.equal(notNow.band, "different");
  assert.deepEqual(notNow.reasons, ["not_now"]);
});

test("later stage only is a future relationship with timing wording; growth beside seed is not", () => {
  const later = scoreFit({ ...EXAMPLE, stage: ["growth"] })!;
  assert.equal(later.band, "different");
  assert.equal(later.timing, true);
  assert.match(fitOutcome(EXAMPLE, later).intro, /later stages/);
  assert.equal(scoreFit({ ...EXAMPLE, stage: ["growth", "seed"] })!.band, "strong");
  assert.equal(scoreFit({ ...EXAMPLE, stage: ["growth", "multiple"] })!.timing, false);
});

test("a pure-play focus or a model score of 65 or less caps the result at further exploration", () => {
  const pure = scoreFit({ ...EXAMPLE, model: "pure_play" })!;
  assert.equal(pure.band, "explore");
  assert.deepEqual(pure.reasons, ["model_cap"]);
  const open = scoreFit({ ...EXAMPLE, model: "open" })!;
  assert.ok(open.score >= 85);
  assert.equal(open.band, "explore");
});

test("the internal matrix needs 60% of each axis answered", () => {
  assert.equal(scoreFit({ ...EXAMPLE, stage: undefined, size: undefined, contribution: undefined })!.matrix, null);
  const lowReady = scoreFit({ ...EXAMPLE, stage: ["growth", "seed"], size: "under_100k", contribution: ["financial_only"], next: ["follow"] })!;
  // readiness (1000 + 300 + 750 + 300) / 30 = 78.3: still high
  assert.equal(lowReady.matrix, "priority");
  const cultivate = scoreFit({ ...EXAMPLE, stage: ["series_a"], size: "under_100k", contribution: ["financial_only"], next: ["follow"] })!;
  // (600 + 300 + 750 + 300) / 30 = 65
  assert.equal(cultivate.matrix, "cultivate");
});

test("exclusive options: outside focus and financial only stand alone; not now clears the round and terms only", () => {
  assert.deepEqual(toggleMulti("interests", ["ai_transformation", "evaluating"], "outside_focus"), ["outside_focus"]);
  assert.deepEqual(toggleMulti("interests", ["outside_focus"], "evaluating"), ["evaluating"]);
  assert.deepEqual(toggleMulti("contribution", ["tech_ai"], "financial_only"), ["financial_only"]);
  assert.deepEqual(toggleMulti("next", ["follow", "terms", "conversation"], "not_now"), ["conversation", "follow", "not_now"]);
  assert.deepEqual(toggleMulti("next", ["follow", "not_now"], "lead_participate"), ["lead_participate", "follow"]);
  assert.deepEqual(cleanMulti("interests", ["outside_focus", "mso_recurring"]), ["mso_recurring"]);
  assert.deepEqual(cleanMulti("next", ["not_now", "follow"]), ["follow", "not_now"]);
  assert.deepEqual(cleanMulti("next", ["not_now", "terms"]), ["terms"]);
});

test("the thesis sets the pipeline's fit answer", () => {
  assert.equal(thesisFromInterests(["evaluating", "business_of_law"]), "yes");
  assert.equal(thesisFromInterests(["evaluating"]), "possibly");
  assert.equal(thesisFromInterests(["outside_focus"]), "no");
});

test("answers from the earlier question set read as unanswered; v2 detail round-trips", () => {
  const legacy = JSON.stringify({ interests: ["ai", "mso"], stage: "seed", range: "over_250k", comfort: "comfortable", objectives: ["advice"] });
  assert.deepEqual(parseFitDetail(legacy), {});
  assert.deepEqual(fitAnswersOf({ fitAnswer: "yes", fitDetail: legacy }), {});
  const json = fitDetailJson({ interests: ["mso_recurring"], model: "strong", stage: ["seed", "pre_seed"] });
  const back = fitAnswersOf({ fitAnswer: "yes", fitNote: "Note", fitDetail: json });
  assert.deepEqual(back, { thesis: "yes", comments: "Note", interests: ["mso_recurring"], model: "strong", stage: ["pre_seed", "seed"] });
  assert.equal(firstUnanswered(back), "growth");
});

test("the result's statements come from the answers, and the asked-for next steps lead", () => {
  const strong = fitOutcome(EXAMPLE, scoreFit(EXAMPLE)!);
  assert.equal(strong.tier, "strong");
  assert.ok(strong.items.includes("Conviction in technology-led professional services"));
  assert.ok(!strong.items.includes("Shared view of the transformation of the business of law"));
  assert.equal(strong.primary?.label, "Explore the investment economics");
  const terms = { ...EXAMPLE, next: ["terms" as const, "technology" as const] };
  const o = fitOutcome(terms, scoreFit(terms)!);
  assert.equal(o.primary?.href, "/investor/meet");
  assert.equal(o.secondary?.label, "Understand the operating model");
  assert.doesNotMatch(JSON.stringify(o), /booked/i);
  const noLab = fitOutcome(EXAMPLE, scoreFit(EXAMPLE)!, false);
  assert.ok(![noLab.primary?.href, noLab.secondary?.href].some((h) => h?.startsWith("/investor/lab")));
});

test("a different time offers the stay-connected opt-in and keeps the workspace open", () => {
  const o = fitOutcome({ model: "outside_mandate" }, scoreFit({ model: "outside_mandate" })!);
  assert.equal(o.tier, "different");
  assert.equal(o.stayConnected, true);
  assert.match(o.footnote, /remains open/);
});
