import { cache } from "react";
import { currentInvestor } from "@/lib/market/investor-session";
import { actorFor, authorize, introductory, type ParticipantActor } from "@/lib/engagement/authorize";
import { initialsFor, isInformational, participantsOf, type Participant } from "@/lib/engagement/records";
import { loadInvestorView, type InvestorView } from "@/lib/market/investor-page";
import { investorChatEnabled } from "@/lib/market/investor-chat-log";
import { servedInvestorLab, type ServedLab } from "@/lib/scenario/served";
import { hasOpportunity, parseOpportunity, parseThesisBrief } from "@/lib/engagement/pitch";
import { contactHasPlanAccess, hasPublishedPlan } from "@/lib/plan/access";
import { participantFeatures } from "@/lib/engagement/features";

/** Business Plan access (2026-12-12): granted on the contact, and a plan approved to read. Never throws. */
async function investorMayReadPlan(contactId: string): Promise<boolean> {
  try {
    return (await contactHasPlanAccess(contactId)) && (await hasPublishedPlan());
  } catch {
    return false;
  }
}

/** Which sections the investor page shows: each appears once its material exists (task 020). */
export type Shown = {
  founder: boolean;
  /** Our Pitch's Thesis TL;DR, the deck and The Investment Opportunity (Ralph, 2026-12-09). */
  brief: boolean;
  deck: boolean;
  opportunity: boolean;
  video: boolean;
  overview: boolean;
  round: boolean;
  ai: boolean;
  chat: boolean;
  /**
   * The informational view (Engagement Method FR-26): Ralph recorded deferred
   * or not aligned. No funding prompts (Fit, the fit and booking steps, the
   * actions that push the round); every view stays open.
   */
  informational: boolean;
  /** The Scenario Lab (FR-27): an investor assumption set is published for the program. */
  lab: boolean;
  /** The business plan (2026-12-12): this participant's contact has Business Plan access and a plan is approved. */
  plan?: boolean;
  /** Investment Fit (features.ts): false when an admin hides it for the campaign or the engagement. Unset shows it. */
  fit?: boolean;
  /** The Scenario Builder (features.ts): false when hidden. Unset shows it. */
  builder?: boolean;
};

export function shownSections(view: InvestorView, informational = false, lab = false): Shown {
  const m = view.material;
  const has = (t: string) => Boolean(t.trim());
  return {
    founder: view.hasVideo || has(m.bio.text) || has(m.founder_highlights.text) || Boolean(view.photoUrl),
    brief: parseThesisBrief(m.thesis_brief.text).length > 0,
    deck: view.hasDeck || Boolean(view.slides),
    opportunity: hasOpportunity(parseOpportunity(m.opportunity.text)),
    video: view.hasVideo,
    overview: has(m.overview.text) || view.hasDeck || Boolean(view.slides),
    // At a glance, the full terms and the fit question go together.
    round: has(m.summary.text) || has(m.memo.text),
    ai: has(m.overview.text) || has(m.bio.text) || has(m.memo.text) || has(m.qa.text),
    // The chat needs material to answer from, and goes live with its privacy section (FR-19).
    chat:
      investorChatEnabled() &&
      (has(m.overview.text) || has(m.memo.text) || has(m.qa.text) || has(m.deck_text.text)),
    informational,
    lab,
  };
}

/**
 * `informational` is the same flag as `shown.informational`, on the workspace
 * for views that do not take `shown` (the Fit view applies it, task 012).
 */
export type InvestorWorkspace = {
  actor: ParticipantActor;
  view: InvestorView;
  shown: Shown;
  informational: boolean;
  /**
   * The program's published investor assumption set, the same for every
   * participant (FR-27), or null before one is uploaded. Introductory: read
   * under the same authorize as the page. Never the staff-only dilution set.
   * The model served (BP-02 FR-80): investor-v4, or investor-v5 once its set
   * is approved, with only the presets marked for investors.
   */
  lab: ServedLab | null;
};

/**
 * The signed-in participant and their page's material, or null when there is
 * no session or it may not read the program's introductory material
 * (Engagement Method FR-04). Cached for the request, so the layout (the shell
 * and the assistant) and the page share one load.
 */
export const investorWorkspace = cache(async (): Promise<InvestorWorkspace | null> => {
  const access = await currentInvestor();
  if (!access) return null;
  const actor = await actorFor(access).catch(() => null);
  if (!actor || !authorize(actor, "read", introductory(access))) return null;
  // What an admin shows or hides for the campaign and this engagement (Ralph, 2026-12-15).
  // A hidden lab is no lab: the views, links and assistant all read it as unpublished.
  const features = participantFeatures(actor);
  const [view, lab, plan] = await Promise.all([
    loadInvestorView(actor.access),
    features.lab ? servedInvestorLab(access.campaign).catch(() => null) : Promise.resolve(null),
    investorMayReadPlan(actor.access.member.contactId),
  ]);
  const informational = isInformational(actor.engagement);
  return {
    actor,
    view,
    shown: { ...shownSections(view, informational, Boolean(lab)), plan, fit: features.fit, builder: features.builder },
    informational,
    lab,
  };
});

/** The investor workspace's views (FR-20, contract C3). */
export const INVESTOR_ROUTES = {
  overview: "/investor",
  thesis: "/investor/thesis",
  lab: "/investor/lab",
  plan: "/investor/plan",
  fit: "/investor/fit",
  diligence: "/investor/diligence",
  meet: "/investor/meet",
  share: "/investor/share",
  ai: "/investor/ai",
} as const;

/** Whether Our Pitch has anything to show: the TL;DR, the deck, the founder or the opportunity. */
export function hasThesis(shown: Shown): boolean {
  return shown.brief || shown.deck || shown.founder || shown.opportunity;
}

/**
 * The navigation. A view appears once it has something real to show: Thesis
 * with the material, Fit with the round, the Scenario Lab once an investor
 * assumption set is published (task 015). Diligence and Meet are always there.
 * The informational view (FR-26) has no Fit: the fit questions are a funding
 * prompt. The view itself stays open by its address.
 */
type InvestorNavItem = { id: string; label: string; href: string; preload?: boolean; external?: boolean };

/**
 * `preload` marks the views the browser loads in full in the background, so a first-time visitor's first click
 * is instant (investor tab speed, 2026-12-16). Business Plan and Diligence are left out: rendering them writes
 * an audit record (plan.viewed, the diligence access check), which a background load must not.
 */
export function investorNav(shown: Shown): InvestorNavItem[] {
  const items: (InvestorNavItem | false)[] = [
    { id: "overview", label: "Overview", href: INVESTOR_ROUTES.overview, preload: true },
    hasThesis(shown) && { id: "thesis", label: "Our Pitch", href: INVESTOR_ROUTES.thesis, preload: true },
    shown.round && !shown.informational && shown.fit !== false && { id: "fit", label: "Investment Fit", href: INVESTOR_ROUTES.fit, preload: true }, // before the lab (Ralph, 2026-12-16)
    shown.lab && { id: "lab", label: "Scenario Lab", href: INVESTOR_ROUTES.lab, preload: true },
    shown.plan === true && { id: "plan", label: "Business Plan", href: INVESTOR_ROUTES.plan },
    { id: "diligence", label: "Diligence", href: INVESTOR_ROUTES.diligence },
    { id: "meet", label: "Let's Meet", href: INVESTOR_ROUTES.meet, preload: true },
    // The public website, last, in a new tab so the workspace stays open (Ralph, 2026-12-17).
    { id: "website", label: "spaarke.com", href: "/", external: true },
  ];
  return items.filter((i): i is InvestorNavItem => Boolean(i));
}

/** The secondary actions: Share always; the visitor's own AI as a view when Spaarke's chat fills the pane. */
const OWN_AI_LINK = false;

export function investorSecondary(shown: Shown): { id: string; label: string; href: string }[] {
  return [
    { id: "share", label: "Share", href: INVESTOR_ROUTES.share },
    // "Use your own AI" is hidden for the first release (Ralph, 2026-12-09); its page stays for later.
    ...(OWN_AI_LINK && shown.chat && shown.ai ? [{ id: "own-ai", label: "Use your own AI", href: INVESTOR_ROUTES.ai }] : []),
  ];
}

/**
 * The stage card's next step: the current phase and its link, pointed at a
 * view that has something to show. Nothing pushes the fit questions: the step
 * is an invitation, and every view stays open. In the informational view
 * (FR-26) the step names the phase without a button toward the fit questions
 * or a booking.
 */
export function investorNextStep(view: InvestorView, shown: Shown): { name: string; text: string; cta?: string; href?: string } | undefined {
  const c = view.phases.find((p) => p.current);
  if (!c) return undefined;
  const href = phaseHref(c.href, shown);
  return { name: c.name, text: c.text, cta: href ? c.cta : undefined, href };
}

/**
 * Where a phase of "Our process" leads, or undefined when that view has
 * nothing to show yet: Our Pitch before it has material, the fit questions
 * need the round material, and the informational view (FR-26) leads to
 * neither the fit questions nor a booking.
 */
export function phaseHref(href: string | undefined, shown: Shown): string | undefined {
  let to = href;
  if (to === INVESTOR_ROUTES.thesis && !hasThesis(shown)) to = undefined;
  if (to === INVESTOR_ROUTES.fit && (!shown.round || shown.fit === false)) to = undefined;
  if (to?.startsWith(INVESTOR_ROUTES.lab) && !shown.lab) to = undefined;
  if (shown.informational && (to === INVESTOR_ROUTES.fit || to === INVESTOR_ROUTES.meet || to?.startsWith(`${INVESTOR_ROUTES.overview}#round`))) to = undefined;
  return to;
}

/**
 * Where an address from the single page (before the views) goes now, so links
 * in emails, citations and bookmarks keep working. The raise left the
 * overview (Ralph, 2026-12-09), so `#round` and `#terms` go to The
 * Investment Opportunity on Our Pitch; `#ask` stays on the overview.
 */
export const LEGACY_HASHES: Record<string, string> = {
  overview: INVESTOR_ROUTES.thesis,
  founder: `${INVESTOR_ROUTES.thesis}#founder`,
  video: `${INVESTOR_ROUTES.thesis}#video`,
  deck: INVESTOR_ROUTES.thesis,
  fit: INVESTOR_ROUTES.fit,
  book: INVESTOR_ROUTES.meet,
  share: INVESTOR_ROUTES.share,
  "share-self": `${INVESTOR_ROUTES.share}#share-self`,
  ai: INVESTOR_ROUTES.ai,
  round: `${INVESTOR_ROUTES.thesis}#opportunity`,
  terms: `${INVESTOR_ROUTES.thesis}#opportunity`,
};

/**
 * The people with access to the participant's engagement (FR-03). The person
 * signed in is always among them, and active: they are in the workspace now,
 * even if their visit is not recorded yet.
 */
export async function workspaceParticipants(actor: ParticipantActor): Promise<Participant[]> {
  const list = await participantsOf(actor.engagement).catch(() => [] as Participant[]);
  const { contact } = actor.access;
  if (list.some((p) => p.contactId === contact.id)) {
    return list.map((p) => (p.contactId === contact.id ? { ...p, active: true } : p));
  }
  const name = contact.name?.replace(/\s+/g, " ").trim() || contact.email.slice(0, contact.email.lastIndexOf("@")) || contact.email;
  return [{ contactId: contact.id, name, initials: initialsFor(contact), active: true }, ...list];
}
