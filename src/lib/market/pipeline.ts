import { listContactActivities } from "@/lib/market/activity";
import type { Campaign, Member } from "@/lib/market/campaigns";
import { isFitAnswer, isTimingAnswer, type FitAnswer, type TimingAnswer } from "@/lib/market/investor-page";
import { isMarkable, stageProgress, type Stage, type StageAudience, type StageTrigger } from "@/lib/market/stages";
import { isSharedInbox } from "@/lib/market/shared-inbox";
import { fitAnswersOf, type FitAnswers } from "@/lib/market/investor-answers";
import { scoreFit, type BandId, type MatrixId } from "@/lib/engagement/fit-score";

/**
 * The raise pipeline on a campaign's admin page (investor raise FR-24): how
 * many members are at each stage, and where each member is.
 *
 * A member is "at" the first enabled stage, Spaarke's or the investor's, that
 * is not done yet; with every stage done they are "Done". Progress comes from
 * `stageProgress`, the same function the investor's own page uses, so the two
 * never disagree.
 */

export const DONE = "done";

export type PipelineStage = {
  id: string;
  name: string;
  audience: StageAudience;
  trigger: StageTrigger;
  /** Members whose first open stage is this one. */
  at: number;
  /** Members who have this stage done. */
  reached: number;
};

export type MemberMark = { id: string; name: string; trigger: StageTrigger; done: boolean; marked: boolean };

export type MemberPipeline = {
  /** The first open stage's ID, or DONE. */
  current: string;
  currentName: string;
  fit?: FitAnswer;
  /** When they expect to decide, from step 2 of the fit card. */
  timing?: TimingAnswer;
  notNow: boolean;
  /** A "more information" request whose stage is not done. */
  moreInfoOpen: boolean;
  referredBy?: string;
  /** A shared inbox (FR-27): its people come in as their own members, so it is left out of the counts. */
  sharedInbox: boolean;
  /** The stages Ralph can mark from the list, with their state. */
  marks: MemberMark[];
  /** The member's own questionnaire answers (Engagement Method FR-23), for Ralph only. */
  answers?: FitAnswers;
  /** The fit score of complete answers (FR-24): a guide shown to Ralph, never read for access. */
  fitScore?: { score: number; band: BandId; name: string; coverage: number; matrix: MatrixId | null };
};

export type Pipeline = {
  stages: PipelineStage[];
  done: number;
  notNow: number;
  moreInfoOpen: number;
  fit: Record<FitAnswer, number>;
  byContact: Map<string, MemberPipeline>;
};

/** Reads at most this many members' activity at once. */
const PARALLEL = 8;

async function mapLimited<T, R>(items: readonly T[], fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(PARALLEL, items.length) }, worker));
  return out;
}

/** Pure: one member's place in the pipeline from their progress. */
export function memberPipeline(
  member: Pick<Member, "notNow" | "fitAnswer" | "moreInfoAt" | "referredBy"> & Partial<Pick<Member, "timing">>,
  progress: ReturnType<typeof stageProgress>,
  sharedInbox = false,
): MemberPipeline {
  const open = progress.stages.find((s) => !s.done);
  const moreInfo = progress.stages.find((s) => s.stage.trigger === "more_info_answered");
  return {
    current: open?.stage.id ?? DONE,
    currentName: open?.stage.name ?? "Done",
    fit: isFitAnswer(member.fitAnswer) ? member.fitAnswer : undefined,
    timing: isTimingAnswer(member.timing) ? member.timing : undefined,
    notNow: Boolean(member.notNow),
    // stageProgress reopens the stage when a request is newer than its answered mark.
    moreInfoOpen: Boolean(member.moreInfoAt) && Boolean(moreInfo) && !moreInfo!.done,
    referredBy: member.referredBy,
    sharedInbox,
    marks: offeredMarks(member, progress),
  };
}

/**
 * The marks worth a button, so a row shows one to three rather than every
 * markable stage: Undo for each stage marked by hand, the intro call while it
 * is open, "Mark answered" only when there is a request to answer, and the
 * next closing stage ("Review the documents", "Sign", "Welcome aboard") in
 * order.
 */
function offeredMarks(
  member: Pick<Member, "moreInfoAt">,
  progress: ReturnType<typeof stageProgress>,
): MemberMark[] {
  const out: MemberMark[] = [];
  let nextClosing = true;
  for (const s of progress.stages) {
    if (!isMarkable(s.stage.trigger)) continue;
    const m = { id: s.stage.id, name: s.stage.name, trigger: s.stage.trigger, done: s.done, marked: s.marked };
    if (s.done) {
      if (s.marked) out.push(m);
      continue;
    }
    if (s.stage.trigger === "call_held") out.push(m);
    else if (s.stage.trigger === "more_info_answered") {
      if (member.moreInfoAt) out.push(m);
    } else if (nextClosing) {
      out.push(m);
      nextClosing = false;
    }
  }
  return out;
}

/** Pure: the counts, from each member's place. */
export function pipelineCounts(stages: readonly Stage[], members: ReadonlyMap<string, MemberPipeline>, progress: ReadonlyMap<string, ReturnType<typeof stageProgress>>): Omit<Pipeline, "byContact"> {
  const enabled = stages.filter((s) => s.enabled);
  const out: PipelineStage[] = enabled.map((s) => ({ id: s.id, name: s.name, audience: s.audience, trigger: s.trigger, at: 0, reached: 0 }));
  const byId = new Map(out.map((s) => [s.id, s]));
  const fit: Record<FitAnswer, number> = { yes: 0, possibly: 0, no: 0 };
  let done = 0;
  let notNow = 0;
  let moreInfoOpen = 0;
  for (const [contactId, m] of members) {
    if (m.sharedInbox) continue;
    if (m.current === DONE) done += 1;
    else byId.get(m.current)!.at += 1;
    for (const s of progress.get(contactId)?.stages ?? []) if (s.done) byId.get(s.stage.id)!.reached += 1;
    if (m.fit) fit[m.fit] += 1;
    if (m.notNow) notNow += 1;
    if (m.moreInfoOpen) moreInfoOpen += 1;
  }
  return { stages: out, done, notNow, moreInfoOpen, fit };
}

/** The pipeline for these member rows (already limited to what the user may see). */
export async function campaignPipeline(
  campaign: Pick<Campaign, "slug" | "startDate" | "endDate">,
  rows: readonly (Member & { contactEmail?: string })[],
  stages: readonly Stage[],
): Promise<Pipeline> {
  const progress = new Map<string, ReturnType<typeof stageProgress>>();
  const byContact = new Map<string, MemberPipeline>();
  const all = await mapLimited(rows, async (m) => [m, await listContactActivities(m.contactId, 2000)] as const);
  for (const [m, activities] of all) {
    const p = stageProgress(campaign, m, activities, stages);
    progress.set(m.contactId, p);
    const answers = fitAnswersOf(m);
    const scored = scoreFit(answers);
    byContact.set(m.contactId, {
      ...memberPipeline(m, p, m.contactEmail ? isSharedInbox(m, m.contactEmail) : m.sharedInbox === "yes"),
      answers,
      fitScore: scored ? { score: scored.score, band: scored.band, name: scored.name, coverage: scored.coverage, matrix: scored.matrix } : undefined,
    });
  }
  return { ...pipelineCounts(stages, byContact, progress), byContact };
}

export type PipelineFilter = { stage?: string; fit?: string; notNow?: boolean; moreInfo?: boolean };

/** Pure: the rows that match the pipeline filters. */
export function filterPipeline<T extends { contactId: string }>(rows: readonly T[], pipeline: Pick<Pipeline, "byContact">, f: PipelineFilter): T[] {
  return rows.filter((r) => {
    const m = pipeline.byContact.get(r.contactId);
    if (!m) return !f.stage && !f.fit && !f.notNow && !f.moreInfo;
    if (f.stage && m.current !== f.stage) return false;
    if (f.fit && (f.fit === "none" ? Boolean(m.fit) : m.fit !== f.fit)) return false;
    if (f.notNow && !m.notNow) return false;
    if (f.moreInfo && !m.moreInfoOpen) return false;
    return true;
  });
}
