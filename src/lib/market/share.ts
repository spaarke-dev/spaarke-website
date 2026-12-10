import sgMail from "@sendgrid/mail";
import { listContactActivities, recordActivitySafe } from "@/lib/market/activity";
import { fillBriefRows } from "@/lib/market/campaign-brief";
import { NO_CLICK_TRACKING } from "@/lib/market/alerts";
import { addMember, getCampaign, getMember, type Campaign } from "@/lib/market/campaigns";
import { assignMemberCode } from "@/lib/market/codes";
import { resolveContact } from "@/lib/market/contacts";
import { firstName, type InvestorAccess } from "@/lib/market/investor-access";
import { approvedMaterial } from "@/lib/market/investor-material";
import { normalizeEmail } from "@/lib/market/keys";
import { optOutPageUrl, optOutPostUrl } from "@/lib/market/opt-out";
import type { Contact } from "@/lib/market/types";
import { listCampaignBriefRows } from "@/lib/private-brief";

/**
 * "Share with a colleague" (investor raise FR-14 to FR-16).
 *
 * Each person becomes a coded member of the same campaign, in group
 * "Referred", with "referred by" set to the sharer, and gets an invitation
 * with their own link and code. The sharer always sees the same answer, so
 * the form never says who is already a member. Addresses and keys are never
 * logged.
 */

export const SHARE_MAX_PEOPLE = 5;
export const SHARE_PER_DAY = 10;
export const SHARE_NOTE_MAX = 500;
export const REFERRED_GROUP = "Referred";
const NAME_MAX = 120;

export class ShareError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "ShareError";
  }
}

export type SharePerson = { name: string; email: string };
export type ShareInput = { people: SharePerson[]; note: string };

export function parseShare(body: unknown): ShareInput {
  const b = (body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(b.people)) throw new ShareError("Add at least one person");
  const people: SharePerson[] = [];
  const seen = new Set<string>();
  for (const raw of b.people) {
    const p = (raw ?? {}) as Record<string, unknown>;
    const name = typeof p.name === "string" ? p.name.replace(/\s+/g, " ").trim() : "";
    const emailRaw = typeof p.email === "string" ? p.email.trim() : "";
    if (!name && !emailRaw) continue;
    const email = normalizeEmail(emailRaw);
    if (!email) throw new ShareError(`Check the email address for ${name || "each person"}`);
    if (!name) throw new ShareError("Add a name for each email address");
    if (name.length > NAME_MAX) throw new ShareError("Please keep names shorter");
    if (seen.has(email)) continue;
    seen.add(email);
    people.push({ name, email });
  }
  if (!people.length) throw new ShareError("Add at least one person");
  if (people.length > SHARE_MAX_PEOPLE) throw new ShareError(`You can add up to ${SHARE_MAX_PEOPLE} people at a time`);
  const noteRaw = b.note;
  if (noteRaw !== undefined && noteRaw !== null && typeof noteRaw !== "string") throw new ShareError("The note must be text");
  const note = (noteRaw ?? "").replace(/\r\n?/g, "\n").trim();
  if (note.length > SHARE_NOTE_MAX) throw new ShareError(`Please keep the note to ${SHARE_NOTE_MAX} characters`);
  return { people, note };
}

/** Start of the UTC day, for the daily limit. */
function dayStart(now: Date): string {
  return `${now.toISOString().slice(0, 10)}T00:00:00.000Z`;
}

/** How many people this sharer has added to this campaign today. */
export async function sharedToday(access: InvestorAccess, now = new Date()): Promise<number> {
  const since = dayStart(now);
  const log = await listContactActivities(access.member.contactId, 2000);
  return log.filter((a) => a.type === "investor.shared" && a.campaignSlug === access.campaign.slug && a.occurredAt >= since).length;
}

// ----- The invitation (FR-15) -----

export const DEFAULT_SHARE_TEMPLATE = [
  "Hello {recipient},",
  "",
  "{sharer} asked us to give you your own access to Spaarke's investor page. It has a short video, an overview of the company, the details of the round, and a way to book a call with Ralph.",
  "",
  "{note}",
  "",
  "Your personal link: {link}",
  "",
  "If the link does not open, go to {site}/investor and enter this email address with your code, {code}.",
  "",
  "Ralph Schroeder",
  "Spaarke",
].join("\n");

export type InvitationParts = { recipient: string; sharer: string; note: string; link: string; code: string; site: string };

/** Fill the template. The note becomes a short quoted block, or goes away. */
export function invitationText(template: string, p: InvitationParts): string {
  const note = p.note ? `${p.sharer} added a note:\n\n${p.note}` : "";
  const filled = (template.trim() || DEFAULT_SHARE_TEMPLATE)
    .replaceAll("{recipient}", p.recipient)
    .replaceAll("{sharer}", p.sharer)
    .replaceAll("{note}", note)
    .replaceAll("{link}", p.link)
    .replaceAll("{code}", p.code)
    .replaceAll("{site}", p.site);
  return filled.replace(/\n{3,}/g, "\n\n").trim();
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** The HTML part: the same text, paragraphs kept, the links made clickable. */
export function invitationHtml(text: string, optOutUrl: string | null): string {
  const linkify = (s: string) => esc(s).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:#3F5FD9">${u}</a>`);
  const paras = text
    .split(/\n{2,}/)
    .map((p) => `<p>${linkify(p).replace(/\n/g, "<br>")}</p>`)
    .join("\n");
  const foot = optOutUrl
    ? `<p style="color:#666;font-size:12px;margin-top:28px">Don't want email about this? <a href="${esc(optOutUrl)}" style="color:#666">Don't email me about this</a>.</p>`
    : "";
  return `<!doctype html><html><body style="margin:0;padding:24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;color:#1a1a1a">\n${paras}\n${foot}\n</body></html>`;
}

export type SendOutcome = { sent: boolean; fallback: boolean };

/**
 * Send from INVESTOR_FROM_EMAIL, replies to the same. When SendGrid refuses
 * that sender, send from SENDGRID_FROM_EMAIL with Reply-To set to it instead
 * (docs/investor-raise-setup.md). Never throws; never logs the address.
 */
export async function sendInvitation(
  to: string,
  subject: string,
  text: string,
  html: string,
  unsubscribe: string | null,
): Promise<SendOutcome> {
  const apiKey = process.env.SENDGRID_API_KEY;
  const investorFrom = process.env.INVESTOR_FROM_EMAIL?.trim();
  const siteFrom = process.env.SENDGRID_FROM_EMAIL?.trim();
  const from = investorFrom || siteFrom;
  if (!apiKey || !from) return { sent: false, fallback: false };
  sgMail.setApiKey(apiKey);
  const headers = unsubscribe ? { "List-Unsubscribe": `<${unsubscribe}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined;
  // No click tracking: SendGrid's rewrite would send the personal key through
  // its tracking address (whose HTTPS certificate does not cover it), as the
  // /meet emails also avoid.
  const base = { to, subject, text, html, headers, trackingSettings: NO_CLICK_TRACKING };
  try {
    await sgMail.send({ ...base, from, replyTo: from });
    return { sent: true, fallback: false };
  } catch (err) {
    const status = (err as { code?: number }).code;
    if (investorFrom && siteFrom && siteFrom !== investorFrom && (status === 403 || status === 400)) {
      try {
        await sgMail.send({ ...base, from: siteFrom, replyTo: investorFrom });
        console.warn("[investor] share invitation sent from the fallback sender");
        return { sent: true, fallback: true };
      } catch (err2) {
        console.error("[investor] share invitation failed:", (err2 as { code?: number }).code ?? (err2 as Error).message);
        return { sent: false, fallback: true };
      }
    }
    console.error("[investor] share invitation failed:", status ?? (err as Error).message);
    return { sent: false, fallback: false };
  }
}

// ----- Sharing -----

export type PersonOutcome = "added" | "member" | "opted-out" | "self" | "unavailable";

export type ShareResult = { outcomes: PersonOutcome[]; sent: number };

/** A member's active personal-link key, from their brief label. */
export async function keyFor(slug: string, label: string | undefined): Promise<string | null> {
  if (!label) return null;
  return (await listCampaignBriefRows(slug)).find((r) => r.label === label && r.active)?.key ?? null;
}

/**
 * Add a contact to a raise campaign as a "Referred" member brought by another
 * member, with a code and a personal link, and log "invited by" on them.
 * Used by sharing (FR-16), a shared inbox's access request (FR-27) and the
 * sign-in page (FR-30), where a request Ralph approved may have no referrer.
 */
export async function addReferredMember(
  campaign: Campaign,
  contactId: string,
  referrerId: string | null,
  summary: string,
  now = new Date(),
): Promise<{ code: string | null; key: string | null }> {
  const slug = campaign.slug;
  await addMember({ campaignSlug: slug, contactId, group: REFERRED_GROUP, referredBy: referrerId ?? undefined }, now);
  const fresh = (await getCampaign(slug)) ?? campaign;
  const code = await assignMemberCode(fresh, contactId, now);
  await fillBriefRows(fresh, now);
  const member = await getMember(slug, contactId);
  const key = await keyFor(slug, member?.briefLabel);
  await recordActivitySafe({
    type: "investor.invited_by",
    source: "investor",
    sourceId: `invitedby:${slug}:${contactId}`,
    occurredAt: now,
    contactId,
    campaignSlug: slug,
    memberId: contactId,
    visibility: "investor",
    summary: summary.slice(0, 120),
  });
  return { code: code ?? null, key };
}

/**
 * Add each person and send their invitation. `base` is the site address the
 * links use. Throws ShareError only for the daily limit, before anyone is
 * added. The outcomes are for checks and the admin pages, never for the
 * sharer's response.
 */
export async function shareWith(
  access: InvestorAccess,
  input: ShareInput,
  base: string,
  now = new Date(),
  send: typeof sendInvitation = sendInvitation,
): Promise<ShareResult> {
  const slug = access.campaign.slug;
  const sharerId = access.member.contactId;
  const used = await sharedToday(access, now);
  if (used + input.people.length > SHARE_PER_DAY) {
    const left = Math.max(0, SHARE_PER_DAY - used);
    throw new ShareError(
      left
        ? `You can add ${left} more ${left === 1 ? "person" : "people"} today. Please remove some, or add the rest tomorrow.`
        : `You have added ${SHARE_PER_DAY} people today, the most for one day. Please add more tomorrow.`,
      429,
    );
  }

  const sharerName = access.contact.name?.trim() || firstName(access.contact);
  const template = (await approvedMaterial(slug)).share_template.text;
  const outcomes: PersonOutcome[] = [];
  let sent = 0;

  for (const person of input.people) {
    const r = await resolveContact({ email: person.email, name: person.name }, { visibility: "investor", source: "investor.shared", now });
    if (r.status !== "created" && r.status !== "found") {
      outcomes.push("unavailable");
      continue;
    }
    const contact: Contact = r.contact;
    if (contact.id === sharerId) {
      outcomes.push("self");
      continue;
    }
    // The sharer's log: one entry per person, whatever happens next. It counts toward the daily limit.
    const shared = await recordActivitySafe({
      type: "investor.shared",
      source: "investor",
      sourceId: `share:${slug}:${sharerId}:${contact.id}`,
      occurredAt: now,
      contactId: sharerId,
      campaignSlug: slug,
      memberId: sharerId,
      visibility: "investor",
      summary: `Shared with ${person.name.slice(0, 80)}`,
    });
    const existing = await getMember(slug, contact.id);
    if (existing) {
      outcomes.push("member");
      continue;
    }
    if (contact.emailOptOut) {
      outcomes.push("opted-out");
      continue;
    }
    if (shared.status !== "recorded" && shared.status !== "duplicate") {
      outcomes.push("unavailable");
      continue;
    }

    const { code, key } = await addReferredMember(access.campaign, contact.id, sharerId, `Invited by ${sharerName.slice(0, 80)}`, now);
    outcomes.push("added");
    if (!code || !key) continue;

    const text = invitationText(template, {
      recipient: person.name.split(" ")[0] || person.name,
      sharer: sharerName,
      note: input.note,
      link: `${base}/i/${key}`,
      code,
      site: base,
    });
    const pageUrl = optOutPageUrl(base, contact.id);
    const fullText = pageUrl ? `${text}\n\n--\nDon't want email about this? ${pageUrl}` : text;
    const outcome = await send(contact.email, `${sharerName} shared Spaarke's investor page with you`, fullText, invitationHtml(text, pageUrl), optOutPostUrl(base, contact.id));
    if (!outcome.sent) continue;
    sent += 1;
    await recordActivitySafe({
      type: "email.sent",
      source: "investor",
      sourceId: `share-invite:${slug}:${contact.id}`,
      occurredAt: now,
      contactId: contact.id,
      campaignSlug: slug,
      memberId: contact.id,
      visibility: "investor",
      subject: "Share invitation",
      summary: outcome.fallback ? "Sent from the fallback sender" : undefined,
    });
  }
  return { outcomes, sent };
}

