import { listContactActivities } from "@/lib/market/activity";
import { getOrganization } from "@/lib/market/organizations";
import { firstName, type InvestorAccess } from "@/lib/market/investor-access";
import { fileInfo } from "@/lib/market/investor-files";
import { getMaterial, suggestedQuestions, type MaterialName, type MaterialText } from "@/lib/market/investor-material";
import { listStages, stageProgress, type StageTrigger } from "@/lib/market/stages";
import type { Activity } from "@/lib/market/types";

/**
 * Everything /investor shows a signed-in member (investor raise FR-06,
 * FR-10), read in one place so the page itself only renders. Completion is
 * derived from the log on each request; nothing here is stored.
 */

export {
  FIT_ANSWERS,
  FIT_LABELS,
  HELP_ITEMS,
  HELP_LABELS,
  isFitAnswer,
  isHelpItem,
  isTimingAnswer,
  TIMING_ANSWERS,
  TIMING_LABELS,
  type FitAnswer,
  type HelpItem,
  type TimingAnswer,
} from "@/lib/market/investor-answers";
import { isFitAnswer, isTimingAnswer, type FitAnswer, type TimingAnswer } from "@/lib/market/investor-answers";

/** What the "Your next step" box offers for the current stage. */
export const STAGE_ACTIONS: Partial<Record<StageTrigger, { cta: string; href: string }>> = {
  first_visit: { cta: "Start with the video", href: "#video" },
  content_viewed: { cta: "Watch, read or ask", href: "#video" },
  call_booked: { cta: "Book a call", href: "#book" },
  call_held: { cta: "See your booking", href: "#book" },
  fit_answered: { cta: "Answer the fit question", href: "#fit" },
  more_info_answered: { cta: "Ask for more", href: "#more" },
};

export type TimelineStep = {
  id: string;
  n: number;
  name: string;
  text: string;
  done: boolean;
  /** ISO date when done, if known. */
  at?: string;
  current: boolean;
  trigger: StageTrigger;
};

export type InvestorView = {
  slug: string;
  campaignName: string;
  contactId: string;
  name: string;
  firstName: string;
  email: string;
  organization?: string;
  code?: string;
  key: string;
  steps: TimelineStep[];
  current?: TimelineStep;
  stepsDone: number;
  notNow?: { at?: string; reason?: string };
  fit?: { answer: FitAnswer; note?: string; at: string };
  timing?: TimingAnswer;
  moreInfoSent: number;
  material: Record<MaterialName, MaterialText>;
  questions: string[];
  hasVideo: boolean;
  hasDeck: boolean;
};

/** The latest fit answer from the log: the answer in `subject`, the note in `summary`. */
export function latestFit(activities: readonly Activity[], slug: string): InvestorView["fit"] {
  let best: Activity | undefined;
  for (const a of activities) {
    if (a.type !== "investor.fit" || a.campaignSlug !== slug || !isFitAnswer(a.subject)) continue;
    if (!best || a.occurredAt > best.occurredAt) best = a;
  }
  return best ? { answer: best.subject as FitAnswer, note: best.summary || undefined, at: best.occurredAt } : undefined;
}

export async function loadInvestorView(access: InvestorAccess): Promise<InvestorView> {
  const { campaign, member, contact, key } = access;
  const [activities, stages, material, video, deck, org] = await Promise.all([
    listContactActivities(member.contactId, 2000),
    listStages(campaign.slug),
    getMaterial(campaign.slug),
    fileInfo(campaign.slug, "video"),
    fileInfo(campaign.slug, "deck"),
    contact.organizationId ? getOrganization(contact.organizationId) : Promise.resolve(null),
  ]);
  const progress = stageProgress(campaign, member, activities, stages);
  const investor = progress.stages.filter((s) => s.stage.audience === "investor");
  const steps: TimelineStep[] = investor.map((s, i) => ({
    id: s.stage.id,
    n: i + 1,
    name: s.stage.name,
    text: s.stage.text,
    done: s.done,
    at: s.at,
    current: progress.current?.id === s.stage.id,
    trigger: s.stage.trigger,
  }));
  return {
    slug: campaign.slug,
    campaignName: campaign.name,
    contactId: member.contactId,
    name: contact.name ?? firstName(contact),
    firstName: firstName(contact),
    email: contact.email,
    organization: org?.name,
    code: member.code,
    key,
    steps,
    current: steps.find((s) => s.current),
    stepsDone: progress.investorDone,
    notNow: member.notNow ? { at: member.notNowAt, reason: member.notNowReason } : undefined,
    fit:
      member.fitAnswer && isFitAnswer(member.fitAnswer)
        ? { answer: member.fitAnswer, note: member.fitNote, at: member.fitAt ?? "" }
        : latestFit(activities, campaign.slug),
    timing: isTimingAnswer(member.timing) ? member.timing : undefined,
    moreInfoSent: activities.filter((a) => a.type === "investor.more_info" && a.campaignSlug === campaign.slug).length,
    material,
    questions: suggestedQuestions(material),
    hasVideo: Boolean(video),
    hasDeck: Boolean(deck),
  };
}
