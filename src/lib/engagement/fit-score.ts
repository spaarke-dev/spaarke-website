import { BlobServiceClient } from "@azure/storage-blob";
import { INVESTOR_CONTAINER } from "@/lib/market/investor-files";
import { audit } from "@/lib/market/audit";
import { FIT_OPTIONS, FIT_QUESTIONS, fitComplete, type FitAnswers, type FitQuestion } from "@/lib/market/investor-answers";

/**
 * The fit score (Engagement Method FR-24). A completed questionnaire gets a
 * score from 0 to 100, one of four bands with a name, a short description and
 * a suggested next step. It is a guide, never a decision: nothing reads it to
 * grant, limit or remove access, and the disposition stays Ralph's (FR-26).
 * Since Ralph's review (2026-12-09) the score and band names are Spaarke's
 * own, for campaign tracking: the participant sees only the outcome that
 * `fit-outcome.ts` draws from the band, never the number.
 *
 * The rules (a weight per answer, caps, the band thresholds and texts) are
 * kept in private storage per program and edited in the admin area. The
 * defaults below are a draft for Ralph's review at UAT.
 */

export const BAND_IDS = ["aligned", "potential", "timing", "not"] as const;
export type BandId = (typeof BAND_IDS)[number];

export type FitBand = {
  id: BandId;
  name: string;
  description: string;
  next: { label: string; href: string };
  /** The lowest score in the band. Unused for "timing", which the timing rule decides. */
  min: number;
};

export type FitRules = {
  /** Weight 0 to 10 per option. A question whose options all weigh 0 is not scored. */
  weights: Record<FitQuestion, Record<string, number>>;
  /** An answer that caps the score, whatever the rest: a stated mismatch is not outweighed. */
  caps: { question: FitQuestion; option: string; max: number }[];
  /** A score at least `minScore` with one of these timing answers falls in the "timing" band. */
  timingMismatch: { timing: string[]; minScore: number };
  bands: FitBand[];
};

export type FitResult = { score: number; band: BandId; name: string; description: string; next: { label: string; href: string } };

/** Draft defaults. The range is informational (owner decision, 2026-12-08), so it weighs nothing until Ralph decides otherwise. */
export const DEFAULT_FIT_RULES: FitRules = {
  weights: {
    interests: { ai: 10, tech_services: 10, services_transformation: 10, mso: 10, legal_market: 10, exploring: 5, not_focus: 0 },
    stage: { pre_seed: 8, seed: 10, series_a: 5, growth: 2, any: 8 },
    range: { under_50k: 0, "50k_100k": 0, "100k_250k": 0, over_250k: 0, prefer_not: 0 },
    comfort: { comfortable: 10, questions: 5, not_for_us: 0 },
    timing: { month: 10, quarter: 9, later: 4, unsure: 6 },
    objectives: { financial: 6, advice: 10, board: 8, network: 10, customers: 10 },
  },
  caps: [
    { question: "interests", option: "not_focus", max: 40 },
    { question: "comfort", option: "not_for_us", max: 40 },
  ],
  timingMismatch: { timing: ["later"], minScore: 50 },
  bands: [
    {
      id: "aligned",
      name: "Aligned",
      description: "Your answers point to a strong fit between your investing and this round.",
      next: { label: "Book a call with Ralph", href: "/investor/meet" },
      min: 80,
    },
    {
      id: "potential",
      name: "Potentially aligned",
      description: "There is a fit worth exploring, with a few questions to talk through.",
      next: { label: "Talk it through with Ralph", href: "/investor/meet" },
      min: 50,
    },
    {
      id: "timing",
      name: "Timing mismatch",
      description: "The fit looks good, but you expect to decide later than this round runs.",
      next: { label: "Ask Ralph about timing", href: "/investor/meet" },
      min: 0,
    },
    {
      id: "not",
      name: "Not aligned",
      description: "Your answers suggest this round may not match what you look for. Everything here stays open to you.",
      next: { label: "Read the thesis", href: "/investor/thesis" },
      min: 0,
    },
  ],
};

export class FitRulesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FitRulesError";
  }
}

const HREF_RE = /^\/investor(\/[a-z-]+)?(#[a-z-]+)?$/;
const isNum = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
const isText = (v: unknown, max: number): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= max;

/**
 * Check rules from the admin editor or storage. Every question and option
 * needs a weight; the bands are the four, each with its texts; "aligned"
 * starts above "potential". The error names the field, never an answer.
 */
export function parseFitRules(raw: unknown): FitRules {
  if (!raw || typeof raw !== "object") throw new FitRulesError("Rules must be an object");
  const r = raw as Record<string, unknown>;
  const w = r.weights as Record<string, Record<string, unknown>> | undefined;
  if (!w || typeof w !== "object") throw new FitRulesError("weights: missing");
  const weights = {} as FitRules["weights"];
  for (const q of FIT_QUESTIONS) {
    // Rules stored before the interests question (2026-12-09) take its default weights; their thesis row is ignored.
    const row = q === "interests" && w[q] === undefined ? DEFAULT_FIT_RULES.weights.interests : w[q];
    if (!row || typeof row !== "object") throw new FitRulesError(`weights.${q}: missing`);
    weights[q] = {};
    for (const o of FIT_OPTIONS[q]) {
      if (!isNum(row[o], 0, 10)) throw new FitRulesError(`weights.${q}.${o}: a number from 0 to 10`);
      weights[q][o] = row[o];
    }
    const extra = Object.keys(row).filter((k) => !FIT_OPTIONS[q].includes(k));
    if (extra.length) throw new FitRulesError(`weights.${q}: unknown options ${extra.join(", ")}`);
  }
  if (!FIT_QUESTIONS.some((q) => Math.max(...Object.values(weights[q])) > 0)) throw new FitRulesError("weights: at least one question must count");

  if (!Array.isArray(r.caps)) throw new FitRulesError("caps: a list");
  const legacy = (c: unknown) => (c as Record<string, unknown> | null)?.question === "thesis";
  const storedCaps = r.caps.filter((c) => !legacy(c));
  // A legacy thesis cap stands for the interests' "not a current focus" cap.
  if (storedCaps.length < r.caps.length && !storedCaps.some((c) => (c as Record<string, unknown>)?.question === "interests")) {
    storedCaps.push(...DEFAULT_FIT_RULES.caps.filter((c) => c.question === "interests"));
  }
  const caps = storedCaps.map((c, i) => {
    const x = c as Record<string, unknown>;
    if (!FIT_QUESTIONS.includes(x.question as FitQuestion)) throw new FitRulesError(`caps[${i}].question: unknown`);
    const q = x.question as FitQuestion;
    if (typeof x.option !== "string" || !FIT_OPTIONS[q].includes(x.option)) throw new FitRulesError(`caps[${i}].option: not an option of ${q}`);
    if (!isNum(x.max, 0, 100)) throw new FitRulesError(`caps[${i}].max: a number from 0 to 100`);
    return { question: q, option: x.option, max: x.max };
  });

  const tm = r.timingMismatch as Record<string, unknown> | undefined;
  if (!tm || !Array.isArray(tm.timing) || tm.timing.some((t) => typeof t !== "string" || !FIT_OPTIONS.timing.includes(t))) {
    throw new FitRulesError("timingMismatch.timing: a list of timing options");
  }
  if (!isNum(tm.minScore, 0, 100)) throw new FitRulesError("timingMismatch.minScore: a number from 0 to 100");

  if (!Array.isArray(r.bands) || r.bands.length !== BAND_IDS.length) throw new FitRulesError(`bands: exactly ${BAND_IDS.length}`);
  const bands = BAND_IDS.map((id) => {
    const b = (r.bands as Record<string, unknown>[]).find((x) => x?.id === id);
    if (!b) throw new FitRulesError(`bands: ${id} is missing`);
    const next = b.next as Record<string, unknown> | undefined;
    if (!isText(b.name, 60)) throw new FitRulesError(`bands.${id}.name: text up to 60 characters`);
    if (!isText(b.description, 400)) throw new FitRulesError(`bands.${id}.description: text up to 400 characters`);
    if (!next || !isText(next.label, 60)) throw new FitRulesError(`bands.${id}.next.label: text up to 60 characters`);
    if (typeof next.href !== "string" || !HREF_RE.test(next.href)) throw new FitRulesError(`bands.${id}.next.href: a workspace address such as /investor/meet`);
    if (!isNum(b.min, 0, 100)) throw new FitRulesError(`bands.${id}.min: a number from 0 to 100`);
    return { id, name: b.name.trim(), description: b.description.trim(), next: { label: next.label.trim(), href: next.href }, min: b.min };
  });
  const min = (id: BandId) => bands.find((b) => b.id === id)!.min;
  if (!(min("aligned") > min("potential"))) throw new FitRulesError("bands: aligned must start above potential");
  return { weights, caps, timingMismatch: { timing: tm.timing as string[], minScore: tm.minScore }, bands };
}

/**
 * The score for a completed questionnaire, or null before it is complete.
 * Pure: the same answers and rules always give the same result. Each scored
 * question counts its answer's weight against its best weight; objectives
 * take the best of the chosen. Caps apply after; then the timing rule; then
 * the highest band whose threshold the score reaches.
 */
export function scoreFit(answers: FitAnswers, rules: FitRules): FitResult | null {
  if (!fitComplete(answers)) return null;
  let got = 0;
  let best = 0;
  for (const q of FIT_QUESTIONS) {
    const top = Math.max(...Object.values(rules.weights[q]));
    if (top <= 0) continue;
    const a = answers[q];
    const w = Array.isArray(a) ? Math.max(0, ...a.map((o) => rules.weights[q][o] ?? 0)) : (rules.weights[q][a as string] ?? 0);
    got += w;
    best += top;
  }
  let score = best > 0 ? Math.round((got / best) * 100) : 0;
  for (const c of rules.caps) {
    const a = answers[c.question];
    if (Array.isArray(a) ? a.includes(c.option as never) : a === c.option) score = Math.min(score, c.max);
  }
  const band = (id: BandId) => rules.bands.find((b) => b.id === id)!;
  let chosen: FitBand;
  if (answers.timing && rules.timingMismatch.timing.includes(answers.timing) && score >= rules.timingMismatch.minScore) chosen = band("timing");
  else if (score >= band("aligned").min) chosen = band("aligned");
  else if (score >= band("potential").min) chosen = band("potential");
  else chosen = band("not");
  return { score, band: chosen.id, name: chosen.name, description: chosen.description, next: chosen.next };
}

// ----- Storage: <program>/fit/rules.json in the private container, with a dated copy of each save -----

const PROGRAM_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;

function client(): BlobServiceClient | null {
  const cs = process.env.STORAGE_ACCOUNT_CONNECTION?.trim();
  if (!cs) return null;
  try {
    return BlobServiceClient.fromConnectionString(cs);
  } catch {
    return null;
  }
}

const cache = new Map<string, { at: number; rules: FitRules; stored: boolean }>();
const TTL_MS = 5 * 60_000;

export function clearFitRulesCache(): void {
  cache.clear();
}

/** The program's rules, or the defaults when none are stored or the stored ones do not pass. */
export async function getFitRules(programSlug: string, now = new Date()): Promise<{ rules: FitRules; stored: boolean }> {
  if (!PROGRAM_RE.test(programSlug)) return { rules: DEFAULT_FIT_RULES, stored: false };
  const hit = cache.get(programSlug);
  if (hit && now.getTime() - hit.at < TTL_MS) return { rules: hit.rules, stored: hit.stored };
  let out = { rules: DEFAULT_FIT_RULES, stored: false };
  const svc = client();
  if (svc) {
    try {
      const buf = await svc.getContainerClient(INVESTOR_CONTAINER).getBlobClient(`${programSlug}/fit/rules.json`).downloadToBuffer();
      out = { rules: parseFitRules(JSON.parse(buf.toString("utf8"))), stored: true };
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (status !== 404) console.error(`[fit] the rules for ${programSlug} do not load:`, (err as Error).message);
    }
  }
  cache.set(programSlug, { at: now.getTime(), ...out });
  return out;
}

/** Check and store a program's rules, keep a dated copy, and audit the change (which fields, not the texts). */
export async function putFitRules(programSlug: string, raw: unknown, who: string, now = new Date()): Promise<FitRules> {
  if (!PROGRAM_RE.test(programSlug)) throw new FitRulesError("Invalid program");
  const rules = parseFitRules(raw);
  const svc = client();
  if (!svc) throw new FitRulesError("Storage is not configured");
  const before = (await getFitRules(programSlug, now)).rules;
  const container = svc.getContainerClient(INVESTOR_CONTAINER);
  await container.createIfNotExists();
  const body = JSON.stringify(rules, null, 2);
  const put = (name: string) =>
    container.getBlockBlobClient(`${programSlug}/fit/${name}`).upload(body, Buffer.byteLength(body), {
      blobHTTPHeaders: { blobContentType: "application/json", blobCacheControl: "no-store" },
    });
  await put(`rules-${now.toISOString().replace(/[:.]/g, "-")}.json`);
  await put("rules.json");
  cache.delete(programSlug);
  const changedParts = (["weights", "caps", "timingMismatch", "bands"] as const).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(rules[k]));
  // The audit names the parts that changed, never the weights or texts (qualification rules stay out of logs).
  const mark = (v: string) => Object.fromEntries(changedParts.map((field) => [field, v]));
  await audit({ who, action: "fit.rules_edit", entity: "campaign", entityId: programSlug, before: mark("previous"), after: mark("changed") }, now);
  return rules;
}
