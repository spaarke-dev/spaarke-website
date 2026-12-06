import { listContactActivities, recordActivitySafe } from "@/lib/market/activity";
import { sendInvestorAlert } from "@/lib/market/alerts";
import { audit } from "@/lib/market/audit";
import { getCampaign, getMember, listMembers, type Campaign } from "@/lib/market/campaigns";
import { getContact, resolveContact } from "@/lib/market/contacts";
import { firstName, type InvestorAccess } from "@/lib/market/investor-access";
import { normalizeEmail, sha256 } from "@/lib/market/keys";
import { optOutPageUrl, optOutPostUrl } from "@/lib/market/opt-out";
import { addReferredMember, invitationHtml, keyFor, sendInvitation } from "@/lib/market/share";
import { isPersonalEmail, looksShared, sameOrganization } from "@/lib/market/shared-inbox";
import { getTable, statusOf } from "@/lib/market/tables";
import type { Contact } from "@/lib/market/types";

/**
 * Access requests: from a shared inbox's link (investor raise FR-27) and from
 * the sign-in page (FR-30, in `investor-signin.ts`).
 *
 * The person gives their name and work email. An address at the shared
 * inbox's organization gets its own personal link by email at once (the
 * email is the proof they can read that inbox), unless ten people have
 * already come in through that shared inbox. Any other address waits for
 * Ralph: a row in MaAccessRequests and an alert. Approving sends the same
 * email; declining sends nothing.
 *
 * The person always sees one of two answers, "check your inbox" or "sent for
 * approval", whether or not they were already a member. Addresses are never
 * logged; they are stored on the request row and the new contact.
 */

/** Requests per shared inbox per UTC day. */
export const CLAIM_PER_DAY = 5;
/** People who may come in through one shared inbox before every further request needs approval. */
export const CLAIM_AUTO_MAX = 10;
/** Requests are deleted this long after they were made. */
export const REQUEST_KEEP_DAYS = 90;
const NAME_MAX = 120;

export type ClaimErrorCode = "INVALID" | "NAME" | "PERSONAL_EMAIL" | "SHARED_ADDRESS" | "DAILY_LIMIT";

export class ClaimError extends Error {
  constructor(
    readonly code: ClaimErrorCode,
    readonly status = 400,
  ) {
    super(code);
    this.name = "ClaimError";
  }
}

export type ClaimInput = { name: string; email: string };

/** Pure: the name and work email, checked. */
export function parseClaim(body: unknown): ClaimInput {
  const b = (body ?? {}) as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.replace(/\s+/g, " ").trim() : "";
  const email = normalizeEmail(typeof b.email === "string" ? b.email.trim() : "");
  if (!name || name.length > NAME_MAX) throw new ClaimError("NAME");
  if (!email) throw new ClaimError("INVALID");
  if (isPersonalEmail(email)) throw new ClaimError("PERSONAL_EMAIL");
  if (looksShared(email)) throw new ClaimError("SHARED_ADDRESS");
  return { name, email };
}

// ----- The email (FR-27) -----

/**
 * How the person came to their access: from a shared inbox's invitation, a
 * request Ralph approved, or a link asked for on the sign-in page by someone
 * at a firm already invited.
 */
export type GrantHow = "shared" | "approved" | "joined";

export type GrantParts = { recipient: string; shared?: string; link: string; code: string; site: string; how?: GrantHow };

const ABOUT_PAGE =
  "The page has a short video, an overview of the company, the details of the round, and a way to book a call with Ralph.";

/** Pure: the email with the person's own link. */
export function grantText(p: GrantParts): string {
  const how = p.how ?? "shared";
  const opening =
    how === "approved"
      ? `Thank you for your interest in Spaarke. Your request for access to our investor page is approved. ${ABOUT_PAGE}`
      : how === "joined"
        ? `You asked for a link to Spaarke's investor page. ${ABOUT_PAGE}`
        : `You asked for your own access to Spaarke's investor page, from the invitation sent to ${p.shared}. ${ABOUT_PAGE}`;
  return [
    `Hello ${p.recipient},`,
    "",
    opening,
    "",
    `Your personal link: ${p.link}`,
    "",
    `The link signs you in on the device you open it on, and keeps you signed in there. On another device, open this email there and tap the link, or go to ${p.site}/investor and ask for a new link.`,
    "",
    `If you are asked for a code, it is ${p.code}.`,
    "",
    "If you did not ask for this, you can ignore this email.",
    "",
    "Ralph Schroeder",
    "Spaarke",
  ].join("\n");
}

export type GrantOutcome = "sent" | "unavailable";

/**
 * Give the person their own member row (or find the one they have) and email
 * them their link. The contact who brought them, a shared inbox or a
 * colleague at the same firm, is recorded as the referrer; a request from the
 * sign-in page may have none.
 */
export async function grantAccess(
  campaign: Campaign,
  sharedContact: Pick<Contact, "id" | "email"> | null,
  person: ClaimInput,
  base: string,
  now = new Date(),
  send: typeof sendInvitation = sendInvitation,
  how: GrantHow = "shared",
): Promise<GrantOutcome> {
  const r = await resolveContact({ email: person.email, name: person.name }, { visibility: "investor", source: "investor.access_requested", now });
  if (r.status !== "created" && r.status !== "found") return "unavailable";
  const contact = r.contact;
  if (sharedContact && contact.id === sharedContact.id) return "unavailable";

  const slug = campaign.slug;
  const existing = await getMember(slug, contact.id);
  let code = existing?.code ?? null;
  let key = existing ? await keyFor(slug, existing.briefLabel) : null;
  if (!existing) {
    const summary =
      how === "approved"
        ? "Asked for access on the sign-in page; approved"
        : how === "joined"
          ? `Asked for a link on the sign-in page; same firm as ${sharedContact?.email ?? "a member"}`
          : `Asked for access from ${sharedContact?.email ?? "a shared inbox"}`;
    ({ code, key } = await addReferredMember(campaign, contact.id, sharedContact?.id ?? null, summary.slice(0, 120), now));
  }
  if (!code || !key) return "unavailable";

  const text = grantText({ recipient: firstName(contact), shared: sharedContact?.email, link: `${base}/i/${key}`, code, site: base, how });
  const pageUrl = optOutPageUrl(base, contact.id);
  const fullText = pageUrl ? `${text}\n\n--\nDon't want email about this? ${pageUrl}` : text;
  const outcome = await send(contact.email, "Your access to Spaarke's investor page", fullText, invitationHtml(text, pageUrl), optOutPostUrl(base, contact.id));
  if (!outcome.sent) return "unavailable";
  await recordActivitySafe({
    type: "email.sent",
    source: "investor",
    sourceId: `access-grant:${slug}:${contact.id}:${now.toISOString().slice(0, 10)}`,
    occurredAt: now,
    contactId: contact.id,
    campaignSlug: slug,
    memberId: contact.id,
    visibility: "investor",
    subject: "Personal link",
    summary: outcome.fallback ? "Sent from the fallback sender" : undefined,
  });
  return "sent";
}

// ----- Requests waiting for approval -----

export type RequestStatus = "pending" | "approved" | "declined";
/** domain: another organization than the shared inbox's; limit: ten already came in; open: from the sign-in page, not at an invited firm. */
export type RequestReason = "domain" | "limit" | "open";
/** Where the request came from: a shared inbox's link (FR-27) or the sign-in page (FR-30). */
export type RequestVia = "shared" | "signin";

export type AccessRequest = {
  campaignSlug: string;
  id: string;
  name: string;
  email: string;
  /** The shared inbox, or for the sign-in page the colleague at the same firm; empty when there is none. */
  sharedContactId: string;
  via: RequestVia;
  /** From the sign-in page: the firm and a note, as the person wrote them. */
  firm?: string;
  note?: string;
  reason: RequestReason;
  status: RequestStatus;
  createdAt: string;
  decidedAt?: string;
  decidedBy?: string;
};

type RequestEntity = Omit<AccessRequest, "campaignSlug" | "id"> & { partitionKey: string; rowKey: string };

/** One request per address per campaign: the row key is the address's hash. */
export function requestId(email: string): string {
  return sha256(email.toLowerCase()).slice(0, 32);
}

function fromEntity(e: RequestEntity): AccessRequest {
  return {
    campaignSlug: e.partitionKey,
    id: e.rowKey,
    name: e.name,
    email: e.email,
    sharedContactId: e.sharedContactId || "",
    via: e.via === "signin" ? "signin" : "shared",
    firm: e.firm || undefined,
    note: e.note || undefined,
    reason: e.reason === "limit" ? "limit" : e.reason === "open" ? "open" : "domain",
    status: e.status === "approved" || e.status === "declined" ? e.status : "pending",
    createdAt: e.createdAt,
    decidedAt: e.decidedAt || undefined,
    decidedBy: e.decidedBy || undefined,
  };
}

export async function getAccessRequest(slug: string, id: string): Promise<AccessRequest | null> {
  const t = await getTable("accessRequests");
  if (!t || !/^[0-9a-f]{32}$/.test(id)) return null;
  try {
    return fromEntity(await t.getEntity<RequestEntity>(slug, id));
  } catch (err) {
    if (statusOf(err) === 404) return null;
    throw err;
  }
}

/** A campaign's requests, newest first; pending only unless `all`. */
export async function listAccessRequests(slug: string, all = false): Promise<AccessRequest[]> {
  const t = await getTable("accessRequests");
  if (!t) return [];
  const out: AccessRequest[] = [];
  const filter = `PartitionKey eq '${slug.replace(/'/g, "''")}'`;
  for await (const e of t.listEntities<RequestEntity>({ queryOptions: { filter } })) {
    const r = fromEntity(e);
    if (all || r.status === "pending") out.push(r);
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Save a request for approval. A pending one is refreshed; a declined one
 * stays declined, quietly. Returns whether Ralph should be alerted.
 */
export async function saveRequest(
  slug: string,
  sharedContactId: string,
  person: ClaimInput,
  reason: RequestReason,
  now: Date,
  extra: { via?: RequestVia; firm?: string; note?: string } = {},
): Promise<boolean> {
  const t = await getTable("accessRequests");
  if (!t) return false;
  const id = requestId(person.email);
  const existing = await getAccessRequest(slug, id);
  if (existing?.status === "declined") return false;
  const entity: RequestEntity = {
    partitionKey: slug,
    rowKey: id,
    name: person.name,
    email: person.email,
    sharedContactId,
    via: extra.via ?? "shared",
    firm: extra.firm ?? "",
    note: extra.note ?? "",
    reason,
    status: "pending",
    createdAt: existing?.status === "pending" ? existing.createdAt : now.toISOString(),
  };
  await t.upsertEntity(entity, "Replace");
  return existing?.status !== "pending";
}

// ----- The request (FR-27) -----

export type ClaimOutcome = "sent" | "pending";

function dayStart(now: Date): string {
  return `${now.toISOString().slice(0, 10)}T00:00:00.000Z`;
}

/** How many requests came through this shared inbox today, for the daily limit. */
async function requestsToday(shared: InvestorAccess, now: Date): Promise<number> {
  const since = dayStart(now);
  const log = await listContactActivities(shared.member.contactId, 2000);
  return log.filter((a) => a.type === "investor.access_requested" && a.campaignSlug === shared.campaign.slug && a.occurredAt >= since).length;
}

/**
 * A person asks for their own access from a shared inbox's link. Throws
 * ClaimError for a bad name or address and for the daily limit.
 */
export async function requestAccess(
  shared: InvestorAccess,
  person: ClaimInput,
  base: string,
  now = new Date(),
  send: typeof sendInvitation = sendInvitation,
  alert: typeof sendInvestorAlert = sendInvestorAlert,
): Promise<ClaimOutcome> {
  if (person.email === normalizeEmail(shared.contact.email)) throw new ClaimError("SHARED_ADDRESS");
  if ((await requestsToday(shared, now)) >= CLAIM_PER_DAY) throw new ClaimError("DAILY_LIMIT", 429);

  const slug = shared.campaign.slug;
  const sharedId = shared.member.contactId;
  await recordActivitySafe({
    type: "investor.access_requested",
    source: "investor",
    sourceId: `claim:${slug}:${sharedId}:${requestId(person.email)}:${now.toISOString().slice(0, 10)}`,
    occurredAt: now,
    contactId: sharedId,
    campaignSlug: slug,
    memberId: sharedId,
    visibility: "investor",
    summary: `Access requested by ${person.name.slice(0, 80)}`,
  });

  const brought = (await listMembers(slug)).filter((m) => m.referredBy === sharedId).length;
  const same = sameOrganization(person.email, shared.contact.email);
  if (same && brought < CLAIM_AUTO_MAX) {
    await grantAccess(shared.campaign, shared.contact, person, base, now, send);
    return "sent";
  }

  const reason: RequestReason = same ? "limit" : "domain";
  if (await saveRequest(slug, sharedId, person, reason, now)) {
    const why =
      reason === "domain"
        ? "The address is not at the shared inbox's organization."
        : `${CLAIM_AUTO_MAX} people have already come in through this shared inbox.`;
    await alert(
      {
        event: "access_request",
        campaignSlug: slug,
        contactId: sharedId,
        guardKey: requestId(person.email),
        detail: `${person.name} <${person.email}> asked for access from the invitation sent to ${shared.contact.email}. ${why}\n\nApprove or decline on the campaign page.`,
      },
      now,
    );
  }
  return "pending";
}

/** Approve or decline a waiting request. Approving sends the person their link. */
export async function decideAccessRequest(
  slug: string,
  id: string,
  approve: boolean,
  who: string,
  base: string,
  now = new Date(),
  send: typeof sendInvitation = sendInvitation,
): Promise<{ request: AccessRequest; outcome?: GrantOutcome } | null> {
  const t = await getTable("accessRequests");
  const request = await getAccessRequest(slug, id);
  if (!t || !request) return null;
  let outcome: GrantOutcome | undefined;
  if (approve) {
    const [campaign, shared] = await Promise.all([getCampaign(slug), request.sharedContactId ? getContact(request.sharedContactId) : null]);
    const signin = request.via === "signin";
    if (!campaign || campaign.closedAt || (!signin && !shared)) return { request, outcome: "unavailable" };
    outcome = await grantAccess(campaign, shared, { name: request.name, email: request.email }, base, now, send, signin ? "approved" : "shared");
    if (outcome !== "sent") return { request, outcome };
  }
  const at = now.toISOString();
  const status: RequestStatus = approve ? "approved" : "declined";
  await t.updateEntity({ partitionKey: slug, rowKey: id, status, decidedAt: at, decidedBy: who }, "Merge");
  await audit(
    {
      who,
      action: approve ? "access_request.approve" : "access_request.decline",
      entity: "campaign",
      entityId: slug,
      before: { status: request.status },
      after: { status },
    },
    now,
  );
  return { request: { ...request, status, decidedAt: at, decidedBy: who }, outcome };
}

/** Delete requests older than REQUEST_KEEP_DAYS, whatever their state. Returns how many. */
export async function purgeAccessRequests(now = new Date()): Promise<number> {
  const t = await getTable("accessRequests");
  if (!t) return 0;
  const cutoff = new Date(now.getTime() - REQUEST_KEEP_DAYS * 86_400_000).toISOString();
  let n = 0;
  for await (const e of t.listEntities<RequestEntity>({ queryOptions: { filter: `createdAt lt '${cutoff}'` } })) {
    await t.deleteEntity(e.partitionKey, e.rowKey).catch(() => undefined);
    n += 1;
  }
  return n;
}
