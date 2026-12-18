import { listContactActivities } from "@/lib/market/activity";
import { scoreFit, type FitResult } from "@/lib/engagement/fit-score";
import { getOrganization } from "@/lib/market/organizations";
import { firstName, type InvestorAccess } from "@/lib/market/investor-access";
import { ensureConnectorKey } from "@/lib/engagement/connector-keys";
import { deckSlides, fileInfoCached, signedFileUrlCached, type DeckSlides } from "@/lib/market/investor-files";
import { questionsByView, suggestedQuestions, type MaterialName, type MaterialText, approvedMaterial } from "@/lib/market/investor-material";
import { listStagesCached, stageProgress, type StageTrigger } from "@/lib/market/stages";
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
import { fitAnswersOf, isFitAnswer, isTimingAnswer, type FitAnswer, type FitAnswers, type TimingAnswer } from "@/lib/market/investor-answers";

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

/**
 * What the investor sees of their progress (owner feedback at UAT,
 * 2026-12-05): four phases about getting engaged, not the whole path to an
 * investment. Each phase is done when every stage it covers is done; the
 * closing stages (documents, signing, welcome) are Ralph's and are not shown.
 * Ralph's nine stages, the pipeline and the marks are unchanged.
 */
export const INVESTOR_PHASES = [
  {
    id: "briefing",
    name: "Explore",
    text: "Read our pitch, try the Scenario Lab, and ask questions as you go.",
    triggers: ["first_visit", "content_viewed"],
    cta: "Explore our pitch",
    href: "/investor/thesis",
  },
  {
    id: "fit",
    name: "Establish fit",
    text: "A few short questions on where our interests align. Optional, at your own pace.",
    triggers: ["fit_answered"],
    cta: "Explore our investment fit",
    href: "/investor/fit",
  },
  {
    id: "meeting",
    name: "Discuss",
    text: "A 30-minute conversation with Ralph on Microsoft Teams, at a time that suits you.",
    triggers: ["call_booked"],
    cta: "Let's have a conversation",
    href: "/investor/meet",
  },
  {
    id: "next",
    name: "Next steps",
    text: "After your conversation, we agree together what comes next.",
    triggers: ["call_held"],
    cta: undefined,
    href: undefined,
  },
] as const satisfies readonly {
  id: string;
  name: string;
  text: string;
  triggers: readonly StageTrigger[];
  cta?: string;
  href?: string;
}[];

export type InvestorPhase = {
  id: string;
  n: number;
  name: string;
  text: string;
  done: boolean;
  at?: string;
  current: boolean;
  cta?: string;
  href?: string;
};

/**
 * Pure: the phases from the member's stages. A phase whose stages are all
 * switched off is left out; the current phase is the first one not done, so
 * phases finish in any order, as stages do.
 */
export function investorPhases(steps: readonly TimelineStep[]): InvestorPhase[] {
  const out: InvestorPhase[] = [];
  for (const p of INVESTOR_PHASES) {
    const covered = steps.filter((s) => (p.triggers as readonly StageTrigger[]).includes(s.trigger));
    if (covered.length === 0) continue;
    const done = covered.every((s) => s.done);
    const at = done ? covered.map((s) => s.at ?? "").sort().at(-1) || undefined : undefined;
    out.push({ id: p.id, n: out.length + 1, name: p.name, text: p.text, done, at, current: false, cta: p.cta, href: p.href });
  }
  const current = out.find((p) => !p.done);
  if (current) current.current = true;
  return out;
}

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
  /** The personal connector key (Engagement Method FR-07); null when turned off or unavailable. */
  connectorKey: string | null;
  steps: TimelineStep[];
  current?: TimelineStep;
  stepsDone: number;
  /** The four phases the investor sees (owner feedback at UAT). */
  phases: InvestorPhase[];
  notNow?: { at?: string; reason?: string };
  fit?: { answer: FitAnswer; note?: string; at: string };
  timing?: TimingAnswer;
  /** This participant's own questionnaire answers (Engagement Method FR-23); partial answers included. */
  answers: FitAnswers;
  /** The fit score for complete answers (FR-24), computed here on the server; a guide only, never read for access. */
  fitResult: FitResult | null;
  /** Whether they asked, from the fit result, to stay connected. */
  stayConnected: boolean;
  moreInfoSent: number;
  material: Record<MaterialName, MaterialText>;
  questions: string[];
  /** Questions written for one view ("lab: ..."), shown first there (EM FR-28). */
  questionsByView: Record<string, string[]>;
  hasVideo: boolean;
  hasDeck: boolean;
  /** Ralph's photo for A Word from Ralph, a two-hour link; null until uploaded. */
  photoUrl: string | null;
  /** The deck as slides for the viewer (task 055), with two-hour links; null until uploaded. */
  slides: DeckSlides | null;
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
  const [activities, stages, material, video, deck, org, slides, connectorKey, photoUrl] = await Promise.all([
    listContactActivities(member.contactId, 2000),
    listStagesCached(campaign.slug),
    approvedMaterial(campaign.slug),
    fileInfoCached(campaign.slug, "video"),
    fileInfoCached(campaign.slug, "deck"),
    contact.organizationId ? getOrganization(contact.organizationId) : Promise.resolve(null),
    deckSlides(campaign.slug),
    ensureConnectorKey(access).catch(() => null),
    signedFileUrlCached(campaign.slug, "photo"),
  ]);
  const answers = fitAnswersOf(member);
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
    connectorKey,
    steps,
    current: steps.find((s) => s.current),
    phases: investorPhases(steps),
    stepsDone: progress.investorDone,
    notNow: member.notNow ? { at: member.notNowAt, reason: member.notNowReason } : undefined,
    fit:
      member.fitAnswer && isFitAnswer(member.fitAnswer)
        ? { answer: member.fitAnswer, note: member.fitNote, at: member.fitAt ?? "" }
        : latestFit(activities, campaign.slug),
    timing: isTimingAnswer(member.timing) ? member.timing : undefined,
    answers,
    fitResult: scoreFit(answers),
    stayConnected: Boolean(member.stayConnectedAt),
    moreInfoSent: activities.filter((a) => a.type === "investor.more_info" && a.campaignSlug === campaign.slug).length,
    material,
    questions: suggestedQuestions(material),
    questionsByView: questionsByView(material),
    hasVideo: Boolean(video),
    hasDeck: Boolean(deck),
    photoUrl,
    slides,
  };
}
