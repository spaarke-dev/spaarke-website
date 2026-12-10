import { recordActivitySafe } from "@/lib/market/activity";
import { CLAIM_AUTO_MAX, grantAccess, saveRequest, type ClaimInput } from "@/lib/market/access-requests";
import { sendInvestorAlert } from "@/lib/market/alerts";
import { getMember, listCampaigns, listMembers, type Campaign, type Member } from "@/lib/market/campaigns";
import { findContactByEmail, getContact } from "@/lib/market/contacts";
import { firstName } from "@/lib/market/investor-access";
import { normalizeEmail, sha256 } from "@/lib/market/keys";
import { optOutPageUrl, optOutPostUrl } from "@/lib/market/opt-out";
import { invitationHtml, keyFor, sendInvitation } from "@/lib/market/share";
import { isPersonalEmail, looksShared, sameOrganization } from "@/lib/market/shared-inbox";
import { getTable, statusOf } from "@/lib/market/tables";
import type { Contact } from "@/lib/market/types";

/**
 * Signing in without the code (investor raise FR-28 to FR-30).
 *
 * The sign-in page asks for an email and sends a message to it, whatever the
 * address. The page always answers "check your email", so it never tells
 * anyone whether an address, or a firm, is in the round; only the inbox's
 * owner learns that, from the message:
 * - a member gets their personal link (and their code, for the fallback);
 * - someone at a firm already invited (not a personal or shared address) is
 *   added and gets their own link, at most ten referred people per firm,
 *   with an alert to Ralph; past ten, their request waits for him;
 * - anyone else gets a note with the link to request access.
 *
 * The request form (FR-30) does the same for members and invited firms, and
 * saves anyone else's request for Ralph to approve. A signed-in investor can
 * also email themselves their link, to open the page on another device
 * (FR-29).
 *
 * Repeats: one message per address per kind in each ten minutes (links) or
 * day (the others), guarded by a row in MaInvestorAlerts keyed by the
 * address's hash and deleted after two days. Addresses are never logged.
 */

const NAME_MAX = 120;
const FIRM_MAX = 160;
const NOTE_MAX = 1000;

export type SigninErrorCode = "INVALID" | "NAME" | "UNAVAILABLE";

export class SigninError extends Error {
  constructor(
    readonly code: SigninErrorCode,
    readonly status = 400,
  ) {
    super(code);
    this.name = "SigninError";
  }
}

/** What happened, for checks and counts only: the person always sees the same answer. */
export type SigninOutcome = "link" | "joined" | "requested" | "unknown" | "repeat" | "unavailable";

// ----- The messages -----

const SIGNATURE = ["Ralph Schroeder", "Spaarke"];

/** Pure: a member's link, asked for on the sign-in page or from their page. */
export function linkText(p: { recipient: string; link: string; code: string }): string {
  return [
    `Hello ${p.recipient},`,
    "",
    "Here is your link to Spaarke's investor page, as you asked:",
    "",
    p.link,
    "",
    "It signs you in on the device you open it on and keeps you signed in there. To open the page on your phone, open this email on your phone and tap the link.",
    "",
    `If you are asked for a code, it is ${p.code}.`,
    "",
    "If you did not ask for this, you can ignore this email.",
    "",
    ...SIGNATURE,
  ].join("\n");
}

/** Pure: a member's new link after Spaarke replaced their key (Engagement Method FR-08). */
export function newLinkText(p: { recipient: string; link: string; code: string }): string {
  return [
    `Hello ${p.recipient},`,
    "",
    "We have given you a new personal link to Spaarke's investor page. Your earlier link no longer works, and you may be asked to sign in again on devices you used before.",
    "",
    p.link,
    "",
    "It signs you in on the device you open it on and keeps you signed in there. If you added Spaarke to your AI assistant, add the new connector address shown on your page.",
    "",
    `If you are asked for a code, it is ${p.code}.`,
    "",
    "The link is personal to you, so please keep it to yourself.",
    "",
    ...SIGNATURE,
  ].join("\n");
}

/** Pure: to an address with no access, which asked for a link. */
export function noAccessText(p: { site: string }): string {
  return [
    "Hello,",
    "",
    "Someone asked for a sign-in link to Spaarke's investor page with this email address. We do not have access set up for it yet.",
    "",
    `If you would like access, you can request it here: ${p.site}/investor#request`,
    "",
    "If you did not ask for this, you can ignore this email.",
    "",
    ...SIGNATURE,
  ].join("\n");
}

/** Pure: a request that waits for Ralph. */
export function requestReceivedText(p: { recipient: string }): string {
  return [
    `Hello ${p.recipient},`,
    "",
    "Thank you for your interest in Spaarke. We have your request for access to our investor page. Ralph will review it and reply by email.",
    "",
    "If you did not ask for this, you can ignore this email.",
    "",
    ...SIGNATURE,
  ].join("\n");
}

// ----- Who the address is -----

/** Open raise campaigns, newest first. */
export async function openRaises(): Promise<Campaign[]> {
  return (await listCampaigns()).filter((c) => c.kind === "raise" && !c.closedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

type MemberLink = { campaign: Campaign; member: Member; contact: Contact; key: string; code: string };

/** The member this address belongs to, in an open raise, with a live key and a code. */
async function memberFor(email: string): Promise<MemberLink | null> {
  const contact = await findContactByEmail(email);
  if (!contact) return null;
  for (const campaign of await openRaises()) {
    const member = await getMember(campaign.slug, contact.id);
    if (!member?.code || !member.briefLabel) continue;
    const key = await keyFor(campaign.slug, member.briefLabel);
    if (key) return { campaign, member, contact, key, code: member.code };
  }
  return null;
}

type FirmMatch = { campaign: Campaign; referrer: Contact; referred: number };

/**
 * An invited firm: a member of an open raise at the same organization as this
 * work address. The referrer is the first member invited directly, else the
 * first at all. `referred` counts that firm's members who came in through
 * someone else, for the cap.
 */
async function firmFor(email: string): Promise<FirmMatch | null> {
  if (isPersonalEmail(email) || looksShared(email)) return null;
  for (const campaign of await openRaises()) {
    const members = await listMembers(campaign.slug);
    const contacts = await Promise.all(members.map((m) => getContact(m.contactId)));
    const same = members
      .map((m, i) => ({ m, c: contacts[i] }))
      .filter((x): x is { m: Member; c: Contact } => Boolean(x.c && !isPersonalEmail(x.c.email) && sameOrganization(x.c.email, email)));
    if (same.length === 0) continue;
    const referrer = (same.find((x) => !x.m.referredBy) ?? same[0]).c;
    return { campaign, referrer, referred: same.filter((x) => x.m.referredBy).length };
  }
  return null;
}

// ----- Repeats -----

/** Ten-minute and daily buckets for the repeat guard. */
export function tenMinutes(now: Date): string {
  return now.toISOString().slice(0, 15);
}
function day(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** Whether this is the first message of this kind to this address in the bucket. */
async function firstSend(kind: string, email: string, bucket: string, now: Date): Promise<boolean> {
  const t = await getTable("investorAlerts");
  if (!t) return true;
  try {
    await t.createEntity({ partitionKey: "signin", rowKey: `${kind}:${sha256(email).slice(0, 32)}:${bucket}`, at: now.toISOString() });
    return true;
  } catch (err) {
    if (statusOf(err) === 409) return false;
    console.warn("[investor] sign-in guard failed, sending anyway:", (err as Error).message);
    return true;
  }
}

/** Guard rows are only needed for a day; the daily report deletes older ones. */
export const GUARD_KEEP_DAYS = 2;

/** Delete sign-in guard rows older than GUARD_KEEP_DAYS. Returns how many. */
export async function purgeSigninGuards(now = new Date()): Promise<number> {
  const t = await getTable("investorAlerts");
  if (!t) return 0;
  const cutoff = new Date(now.getTime() - GUARD_KEEP_DAYS * 86_400_000).toISOString();
  let n = 0;
  for await (const e of t.listEntities<{ partitionKey: string; rowKey: string }>({ queryOptions: { filter: `PartitionKey eq 'signin' and at lt '${cutoff}'` } })) {
    await t.deleteEntity(e.partitionKey, e.rowKey).catch(() => undefined);
    n += 1;
  }
  return n;
}

// ----- Sending -----

type Send = typeof sendInvitation;
type Alert = typeof sendInvestorAlert;

/** Email a member their link; `fresh` for the new link after a key reset. */
async function sendLink(m: MemberLink, base: string, now: Date, send: Send, fresh = false): Promise<boolean> {
  const parts = { recipient: firstName(m.contact), link: `${base}/i/${m.key}`, code: m.code };
  const text = fresh ? newLinkText(parts) : linkText(parts);
  const page = optOutPageUrl(base, m.contact.id);
  const full = page ? `${text}\n\n--\nDon't want email about this? ${page}` : text;
  const subject = fresh ? "Your new link to Spaarke's investor page" : "Your link to Spaarke's investor page";
  const outcome = await send(m.contact.email, subject, full, invitationHtml(text, page), optOutPostUrl(base, m.contact.id));
  if (!outcome.sent) return false;
  await recordActivitySafe({
    type: "email.sent",
    source: "investor",
    sourceId: `${fresh ? "new-link" : "signin-link"}:${m.campaign.slug}:${m.contact.id}:${tenMinutes(now)}`,
    occurredAt: now,
    contactId: m.contact.id,
    campaignSlug: m.campaign.slug,
    memberId: m.contact.id,
    visibility: "investor",
    subject: "Sign-in link",
    summary: outcome.fallback ? "Sent from the fallback sender" : undefined,
  });
  return true;
}

/** A plain note to an address that is not a contact: no opt-out link, nothing stored. */
async function sendNote(to: string, subject: string, text: string, send: Send): Promise<boolean> {
  return (await send(to, subject, text, invitationHtml(text, null), null)).sent;
}

/** Someone at an invited firm, under the cap: add them and send their link. */
async function join(firm: FirmMatch, person: ClaimInput, base: string, now: Date, send: Send, alert: Alert): Promise<SigninOutcome> {
  const out = await grantAccess(firm.campaign, firm.referrer, person, base, now, send, "joined");
  if (out !== "sent") return "unavailable";
  const contact = await findContactByEmail(person.email);
  if (contact) {
    await alert(
      {
        event: "joined",
        campaignSlug: firm.campaign.slug,
        contactId: contact.id,
        detail: `Asked for access on the sign-in page with an address at the same firm as ${firm.referrer.email}, and got their own link. They are on the campaign as a Referred member.`,
      },
      now,
    );
  }
  return "joined";
}

/** Save a request for Ralph, alert him once, and tell the person it arrived. */
async function request(
  campaign: Campaign,
  referrerId: string,
  person: ClaimInput,
  reason: "open" | "limit",
  extra: { firm?: string; note?: string },
  now: Date,
  send: Send,
  alert: Alert,
): Promise<SigninOutcome> {
  if (await saveRequest(campaign.slug, referrerId, person, reason, now, { via: "signin", ...extra })) {
    const why = reason === "limit" ? `${CLAIM_AUTO_MAX} people from this firm have already come in without approval.` : "The address is not at a firm already invited.";
    const lines = [
      `${person.name} <${person.email}>${extra.firm ? `, ${extra.firm}` : ""}, asked for access on the investor sign-in page. ${why}`,
      extra.note ? `\nTheir note:\n${extra.note}` : "",
      "\nApprove or decline on the campaign page.",
    ];
    await alert(
      {
        event: "access_request",
        campaignSlug: campaign.slug,
        contactId: "",
        person: { name: person.name, email: person.email },
        guardKey: sha256(person.email).slice(0, 32),
        detail: lines.filter(Boolean).join("\n"),
      },
      now,
    );
  }
  if (await firstSend("received", person.email, day(now), now)) {
    await sendNote(person.email, "Your request for access to Spaarke's investor page", requestReceivedText({ recipient: person.name.split(/\s+/)[0] || "there" }), send);
  }
  return "requested";
}

// ----- The sign-in page (FR-28) -----

/** Pure: the address from the form, normalized, or a SigninError. */
export function parseLinkRequest(body: unknown): string {
  const b = (body ?? {}) as Record<string, unknown>;
  const email = normalizeEmail(typeof b.email === "string" ? b.email.trim() : "");
  if (!email) throw new SigninError("INVALID");
  return email;
}

/** "Email me a link": see the file's comment for who gets what. */
export async function emailMeALink(email: string, base: string, now = new Date(), send: Send = sendInvitation, alert: Alert = sendInvestorAlert): Promise<SigninOutcome> {
  const member = await memberFor(email);
  if (member) {
    if (!(await firstSend("link", email, tenMinutes(now), now))) return "repeat";
    return (await sendLink(member, base, now, send)) ? "link" : "unavailable";
  }
  const firm = await firmFor(email);
  if (firm) {
    if (!(await firstSend("link", email, tenMinutes(now), now))) return "repeat";
    const person = { name: "", email };
    if (firm.referred < CLAIM_AUTO_MAX) return join(firm, person, base, now, send, alert);
    return request(firm.campaign, firm.referrer.id, { name: email, email }, "limit", {}, now, send, alert);
  }
  if (!(await firstSend("none", email, day(now), now))) return "repeat";
  return (await sendNote(email, "Access to Spaarke's investor page", noAccessText({ site: base }), send)) ? "unknown" : "unavailable";
}

// ----- Request access (FR-30) -----

export type OpenRequest = ClaimInput & { firm?: string; note?: string };

function clean(v: unknown, max: number): string {
  return typeof v === "string" ? v.replace(/[^\S\n]+/g, " ").trim().slice(0, max) : "";
}

/** Pure: name, email, firm and note from the form. Personal addresses are allowed: Ralph decides. */
export function parseOpenRequest(body: unknown): OpenRequest {
  const b = (body ?? {}) as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.replace(/\s+/g, " ").trim() : "";
  if (!name || name.length > NAME_MAX) throw new SigninError("NAME");
  const email = normalizeEmail(typeof b.email === "string" ? b.email.trim() : "");
  if (!email) throw new SigninError("INVALID");
  const firm = clean(b.firm, FIRM_MAX);
  const note = clean(b.note, NOTE_MAX);
  return { name, email, firm: firm || undefined, note: note || undefined };
}

/**
 * A request from the sign-in page. A member gets their link, someone at an
 * invited firm joins as above, and anyone else waits for Ralph. The person
 * sees the same thanks in every case.
 */
export async function requestAccessOpen(input: OpenRequest, base: string, now = new Date(), send: Send = sendInvitation, alert: Alert = sendInvestorAlert): Promise<SigninOutcome> {
  const raises = await openRaises();
  if (raises.length === 0) throw new SigninError("UNAVAILABLE", 503);
  const person = { name: input.name, email: input.email };
  const extra = { firm: input.firm, note: input.note };

  const member = await memberFor(input.email);
  if (member) {
    if (!(await firstSend("link", input.email, tenMinutes(now), now))) return "repeat";
    return (await sendLink(member, base, now, send)) ? "link" : "unavailable";
  }
  const firm = await firmFor(input.email);
  if (firm && firm.referred < CLAIM_AUTO_MAX) {
    if (!(await firstSend("link", input.email, tenMinutes(now), now))) return "repeat";
    return join(firm, person, base, now, send, alert);
  }
  if (firm) return request(firm.campaign, firm.referrer.id, person, "limit", extra, now, send, alert);
  return request(raises[0], "", person, "open", extra, now, send, alert);
}

// ----- From the page (FR-29) -----

/** A signed-in investor emails themselves their link, to open the page on another device. */
export async function emailMyLink(
  access: { campaign: Campaign; member: Member; contact: Contact; key: string },
  base: string,
  now = new Date(),
  send: Send = sendInvitation,
): Promise<"sent" | "repeat" | "unavailable"> {
  if (!access.member.code) return "unavailable";
  const email = normalizeEmail(access.contact.email);
  if (!email) return "unavailable";
  if (!(await firstSend("link", email, tenMinutes(now), now))) return "repeat";
  return (await sendLink({ ...access, code: access.member.code }, base, now, send)) ? "sent" : "unavailable";
}

/** After a key reset (Engagement Method FR-08): the member's new link, with no repeat guard. */
export async function sendNewLink(
  access: { campaign: Campaign; member: Member; contact: Contact; key: string },
  base: string,
  now = new Date(),
  send: Send = sendInvitation,
): Promise<boolean> {
  if (!access.member.code) return false;
  return sendLink({ ...access, code: access.member.code }, base, now, send, true);
}
