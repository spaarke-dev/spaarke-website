/**
 * SERVER-ONLY. Never import this module from a client component: the policy
 * runs at the data boundary, and hiding on the client is not security. The
 * import-graph test (src/components/scenario/import-graph.test.ts) enforces it.
 *
 * The one audience policy for the report library (BP-03 contract L5, spec
 * FR-10). Every exhibit data route, export, cached render, comparison and
 * shared link asks `canSee` (or `assertCanSee`) before it returns anything.
 *
 * The existing mechanisms are its inputs:
 *
 * - `authorize` resource classes (engagement/authorize.ts): a participant holds
 *   the program's introductory class; staff (admin and investor roles) read
 *   everything, internal resources included.
 * - Material audience classes (market/investor-material.ts): a program is
 *   investor, member or corporate, the engagement's `type`.
 * - Preset visibility (`presetsFor`, the scenario set loader): the two
 *   viewers are investor and staff; staff-only presets map to `staff`.
 * - Publication allowlists (plan/publication.ts): publishing stays locked, so a
 *   draft or retired exhibit reaches staff only.
 * - Plan grants (`contactHasPlanAccess` in plan/access.ts): the per-contact
 *   Business Plan grant is `investor-plan`.
 *
 * The mapping:
 *
 * | Principal                                             | Audiences held                          |
 * |-------------------------------------------------------|-----------------------------------------|
 * | anyone, signed out included                           | public                                  |
 * | investor participant (engagement type investor)       | public, investor                        |
 * | investor participant whose contact has the plan grant | public, investor, investor-plan         |
 * | member or corporate participant                       | public (member, corporate reserved)     |
 * | staff (admin and investor roles, as `authorize`)      | every audience                          |
 *
 * `member` and `corporate` are reserved until those engagements are on the
 * commercial contract (decision M19); nothing grants them yet.
 *
 * Storage lookups (the plan grant) come in through `ctx`, so the policy is
 * unit-testable without Azure. With no lookup the grant is refused: the
 * policy fails closed.
 */
import { authorize, introductory, type Actor } from "@/lib/engagement/authorize";
import type { Audience, ExhibitStatus, Variant } from "./types";

export const AUDIENCES: readonly Audience[] = ["public", "investor", "investor-plan", "member", "corporate", "staff"];

/** Who is asking: a participant or staff actor (as `actorFromRequest` returns), or null when signed out. */
export type ReportPrincipal = Actor | null;

export type AudienceContext = {
  /** Whether a contact holds the Business Plan grant. Absent means no grant. */
  planGrant?: (contactId: string) => boolean | Promise<boolean>;
};

/** What the policy reads from an exhibit or a report. */
export type Audienced = {
  audiences: readonly Audience[];
  /** When present, a requested variant must be one of these. */
  variants?: readonly Variant[];
  /** Optional narrower audiences for one variant (for example a staff-only detailed variant). */
  variantAudiences?: Partial<Record<Variant, readonly Audience[]>>;
  /** When present, only an approved exhibit reaches anyone but staff. */
  status?: ExhibitStatus;
};

/** Refusal the routes turn into a 404, so a probe learns nothing about what exists. */
export class ReportNotFoundError extends Error {
  readonly status = 404;
  constructor() {
    super("Not found");
    this.name = "ReportNotFoundError";
  }
}

function isStaff(actor: Actor): boolean {
  // The same rule `authorize` applies: staff read internal resources, participants never do.
  return actor.kind === "staff" && authorize(actor, "read", { class: "internal", programSlug: "*" });
}

/** The audiences a principal holds. Always includes `public`. */
export async function audiencesFor(principal: ReportPrincipal, ctx: AudienceContext = {}): Promise<ReadonlySet<Audience>> {
  const held = new Set<Audience>(["public"]);
  if (!principal) return held;
  if (principal.kind === "staff") {
    if (isStaff(principal)) for (const a of AUDIENCES) held.add(a);
    return held;
  }
  // A participant: their program's introductory resources must be readable, which also checks
  // that the session's member, engagement and program agree.
  if (!authorize(principal, "read", introductory(principal.access))) return held;
  if (principal.engagement.type !== "investor") return held; // member and corporate: reserved
  held.add("investor");
  const contactId = principal.access.member.contactId;
  if (ctx.planGrant && contactId && (await ctx.planGrant(contactId)) === true) held.add("investor-plan");
  return held;
}

/** Pure: whether a set of held audiences may see the item (and variant). */
export function visibleTo(held: ReadonlySet<Audience>, item: Audienced, variant?: Variant): boolean {
  if (variant !== undefined && item.variants && !item.variants.includes(variant)) return false;
  if (item.status !== undefined && item.status !== "approved" && !held.has("staff")) return false;
  const allowed = (variant !== undefined && item.variantAudiences?.[variant]) || item.audiences;
  return allowed.some((a) => held.has(a));
}

/** Whether the principal may see the exhibit or report, in the variant when one is named. */
export async function canSee(principal: ReportPrincipal, item: Audienced, variant?: Variant, ctx: AudienceContext = {}): Promise<boolean> {
  return visibleTo(await audiencesFor(principal, ctx), item, variant);
}

/** `canSee`, throwing `ReportNotFoundError` on refusal. */
export async function assertCanSee(principal: ReportPrincipal, item: Audienced, variant?: Variant, ctx: AudienceContext = {}): Promise<void> {
  if (!(await canSee(principal, item, variant, ctx))) throw new ReportNotFoundError();
}

/** The production context: the plan grant read from the contact record. */
export function serverAudienceContext(): AudienceContext {
  return {
    planGrant: async (contactId) => {
      const { contactHasPlanAccess } = await import("@/lib/plan/access");
      return contactHasPlanAccess(contactId);
    },
  };
}
