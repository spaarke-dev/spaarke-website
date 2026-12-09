import { adminStatus, readPrincipal, type Principal } from "@/lib/market/principal";
import { canSeeInvestor } from "@/lib/market/visibility";
import { audit } from "@/lib/market/audit";
import type { InvestorAccess } from "@/lib/market/investor-access";
import { engagementFor, getEngagement, type Engagement } from "@/lib/engagement/records";

/**
 * The one access check (Engagement Method FR-04, contract C2). Every investor
 * page section, file link, API route, chat and connector call asks
 * `authorize` before it reads or writes. The rules:
 *
 * - A participant reads the introductory resources of their own program.
 * - Organization resources: their own engagement only.
 * - Diligence: their own engagement, and only while Spaarke has it open.
 * - Private drafts: their own only.
 * - Internal resources (for example the dilution view): never.
 * - Staff with the admin and investor roles read everything and write where an
 *   admin route lets them.
 *
 * A stage never grants access. Refusals become 404s, so a probe learns
 * nothing about what exists.
 */

export type ParticipantActor = { kind: "participant"; access: InvestorAccess; engagement: Engagement };
export type StaffActor = { kind: "staff"; principal: Principal };
export type Actor = ParticipantActor | StaffActor;

export type ResourceClass = "public" | "introductory" | "diligence" | "organization" | "private-draft" | "internal";
export type Resource =
  | { class: "introductory"; programSlug: string }
  | { class: "diligence"; programSlug: string; engagementId: string }
  | { class: "organization"; programSlug: string; engagementId: string }
  | { class: "private-draft"; programSlug: string; engagementId: string; ownerContactId: string }
  | { class: "internal"; programSlug: string }
  | { class: "public" };
export type Action = "read" | "write" | "share";

export function isDiligenceOpen(e: Pick<Engagement, "diligence">): boolean {
  return Boolean(e.diligence?.openedAt && !e.diligence.closedAt);
}

/** Pure: whether the actor may do this to the resource. */
export function authorize(actor: Actor, action: Action, resource: Resource): boolean {
  if (actor.kind === "staff") {
    if (adminStatus(actor.principal) !== "ok" || !canSeeInvestor(actor.principal.roles)) return false;
    return true;
  }
  if (resource.class === "public") return action === "read";
  const { access, engagement } = actor;
  const programSlug = access.campaign.slug;
  if (resource.programSlug !== programSlug || engagement.programSlug !== programSlug) return false;
  if (access.member.engagementId !== engagement.id) return false;
  switch (resource.class) {
    case "introductory":
      return action === "read";
    case "organization":
      return resource.engagementId === engagement.id;
    case "diligence":
      return action === "read" && resource.engagementId === engagement.id && isDiligenceOpen(engagement);
    case "private-draft":
      return resource.engagementId === engagement.id && resource.ownerContactId === access.member.contactId;
    case "internal":
      return false;
  }
}

function auditedClass(resource: Resource): boolean {
  return resource.class === "diligence" || resource.class === "internal";
}

/**
 * `authorize`, plus an audit entry for every grant and refusal on diligence
 * and internal resources. An audit write that fails is logged, not fatal:
 * the decision stands either way.
 */
export async function authorizeAudited(actor: Actor, action: Action, resource: Resource, now = new Date()): Promise<boolean> {
  const allowed = authorize(actor, action, resource);
  if (auditedClass(resource)) {
    const who = actor.kind === "staff" ? actor.principal.userDetails : `participant:${actor.access.member.contactId}`;
    const entityId =
      "engagementId" in resource ? `${resource.programSlug}/${resource.engagementId}` : "programSlug" in resource ? resource.programSlug : "public";
    await audit(
      { who, action: allowed ? "access.grant" : "access.refuse", entity: resource.class, entityId, after: { action } },
      now,
    ).catch((err: Error) => console.warn("[engagement] access audit failed:", err.message));
  }
  return allowed;
}

/**
 * The participant actor for a checked session: the member's engagement, read
 * in one point read. A member from before engagements is given one here, so
 * access never waits for the daily backfill. Null without storage.
 */
export async function actorFor(access: InvestorAccess, now = new Date()): Promise<ParticipantActor | null> {
  let engagement = access.member.engagementId ? await getEngagement(access.campaign.slug, access.member.engagementId) : null;
  if (!engagement) {
    engagement = await engagementFor(access.campaign, access.contact, now);
    if (!engagement) return null;
    const { setMemberEngagement } = await import("@/lib/market/campaigns");
    await setMemberEngagement(access.campaign.slug, access.member.contactId, engagement.id);
  }
  const member = { ...access.member, engagementId: engagement.id };
  return { kind: "participant", access: { ...access, member }, engagement };
}

/**
 * The actor behind a request: a participant from the investor session cookie,
 * else staff from the admin sign-in. Null for anyone else.
 */
export async function actorFromRequest(request: Request): Promise<Actor | null> {
  const { accessForSession, SESSION_COOKIE } = await import("@/lib/market/investor-access");
  const cookie = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${SESSION_COOKIE}=`));
  const token = cookie ? decodeURIComponent(cookie.slice(SESSION_COOKIE.length + 1)) : undefined;
  const access = token ? await accessForSession(token) : null;
  if (access) return actorFor(access);
  const principal = readPrincipal(request.headers);
  if (principal && adminStatus(principal) === "ok" && canSeeInvestor(principal.roles)) return { kind: "staff", principal };
  return null;
}

/** The resource for what every participant of a program may read: the page, the material, the files, the chat. */
export function introductory(access: Pick<InvestorAccess, "campaign">): Resource {
  return { class: "introductory", programSlug: access.campaign.slug };
}

/** The participant's own private draft in their engagement: their working scenario (task 008). */
export function ownDraft(actor: ParticipantActor): Resource {
  return { class: "private-draft", programSlug: actor.access.campaign.slug, engagementId: actor.engagement.id, ownerContactId: actor.access.member.contactId };
}

/** The diligence material and files of the participant's own engagement (FR-25): readable only while Spaarke has diligence open. */
export function ownDiligence(actor: ParticipantActor): Resource {
  return { class: "diligence", programSlug: actor.access.campaign.slug, engagementId: actor.engagement.id };
}

/** The resource for a participant's own records in their engagement: answers, timing, shares, events. */
export function ownOrganization(actor: ParticipantActor): Resource {
  return { class: "organization", programSlug: actor.access.campaign.slug, engagementId: actor.engagement.id };
}
