import { cache } from "react";
import { currentInvestor } from "@/lib/market/investor-session";
import { actorFor, authorize, introductory, type ParticipantActor } from "@/lib/engagement/authorize";
import { initialsFor, participantsOf, type Participant } from "@/lib/engagement/records";
import { loadInvestorView, type InvestorView } from "@/lib/market/investor-page";
import { investorChatEnabled } from "@/lib/market/investor-chat-log";

/** Which sections the investor page shows: each appears once its material exists (task 020). */
export type Shown = {
  founder: boolean;
  video: boolean;
  overview: boolean;
  round: boolean;
  ai: boolean;
  chat: boolean;
};

export function shownSections(view: InvestorView): Shown {
  const m = view.material;
  const has = (t: string) => Boolean(t.trim());
  return {
    founder: view.hasVideo || has(m.bio.text),
    video: view.hasVideo,
    overview: has(m.overview.text) || view.hasDeck || Boolean(view.slides),
    // At a glance, the full terms and the fit question go together.
    round: has(m.summary.text) || has(m.memo.text),
    ai: has(m.overview.text) || has(m.bio.text) || has(m.memo.text) || has(m.qa.text),
    // The chat needs material to answer from, and goes live with its privacy section (FR-19).
    chat:
      investorChatEnabled() &&
      (has(m.overview.text) || has(m.memo.text) || has(m.qa.text) || has(m.deck_text.text)),
  };
}

export type InvestorWorkspace = { actor: ParticipantActor; view: InvestorView; shown: Shown };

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
  const view = await loadInvestorView(actor.access);
  return { actor, view, shown: shownSections(view) };
});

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
