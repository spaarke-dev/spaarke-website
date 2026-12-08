import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { recordActivitySafe } from "@/lib/market/activity";
import { findMemberByBriefLabel, findMemberByCode, getCampaign, getMember, isMemberCode, type Campaign, type Member } from "@/lib/market/campaigns";
import { findContactByEmail, getContact } from "@/lib/market/contacts";
import { normalizeEmail, sha256 } from "@/lib/market/keys";
import { isSharedInbox } from "@/lib/market/shared-inbox";
import type { Contact } from "@/lib/market/types";
import { briefRowForKey, listCampaignBriefRows } from "@/lib/private-brief";

/**
 * Investor access (investor raise FR-01 to FR-03, owner decision 7).
 *
 * A member's personal link is /i/<key>, where the key is their random brief
 * key, never their sequential code. Opening it, or giving the right email and
 * code on /investor, sets the `inv_s` cookie: the campaign, the member and the
 * key, sealed with AES-256-GCM under INVESTOR_SESSION_SECRET. GCM both hides
 * and authenticates the contents, so the cookie cannot be read or forged.
 * It lasts 90 days and is renewed on each visit.
 *
 * Every use of the cookie checks the member again: removed, key switched off
 * or campaign closed, and the session stops working. Keys are never logged.
 */

export const SESSION_COOKIE = "inv_s";
export const SESSION_DAYS = 90;
const SESSION_MS = SESSION_DAYS * 86_400_000;
const VERSION = "1";

/**
 * A shared inbox's link (FR-27) sets this instead of a session: it lets the
 * person ask for their own access for two hours, and opens nothing else.
 */
export const CLAIM_COOKIE = "inv_c";
export const CLAIM_HOURS = 2;
const CLAIM_MS = CLAIM_HOURS * 3_600_000;

/** Sessions and claims are sealed under different keys, so one cannot pass for the other. */
type Purpose = "inv_s" | "inv_c";

export type InvestorAccess = { campaign: Campaign; member: Member; contact: Contact; key: string };

type SessionBody = { c: string; m: string; k: string; e: number };

function sealKey(purpose: Purpose = "inv_s"): Buffer | null {
  const secret = process.env.INVESTOR_SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) return null;
  return createHash("sha256").update(`${purpose}:${secret}`).digest();
}

/** Whether sessions can be made: the secret is set. */
export function isAccessConfigured(): boolean {
  return Boolean(sealKey());
}

function seal(purpose: Purpose, p: { slug: string; contactId: string; key: string }, lifeMs: number, now: Date): string | null {
  const k = sealKey(purpose);
  if (!k) return null;
  const body: SessionBody = { c: p.slug, m: p.contactId, k: p.key, e: now.getTime() + lifeMs };
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(body), "utf8"), cipher.final()]);
  return `${VERSION}.${Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url")}`;
}

/** Seal a session for this member. Null without the secret. */
export function sealSession(p: { slug: string; contactId: string; key: string }, now = new Date()): string | null {
  return seal("inv_s", p, SESSION_MS, now);
}

/** Seal a claim for a shared inbox's link (FR-27). Null without the secret. */
export function sealClaim(p: { slug: string; contactId: string; key: string }, now = new Date()): string | null {
  return seal("inv_c", p, CLAIM_MS, now);
}

type Opened = { slug: string; contactId: string; key: string; expires: number };

/** Open a sealed session. Null when it is malformed, tampered with or expired. */
export function openSession(token: string | undefined, now = new Date()): Opened | null {
  return open("inv_s", token, now);
}

/** Open a sealed claim. Null when it is malformed, tampered with or expired. */
export function openClaim(token: string | undefined, now = new Date()): Opened | null {
  return open("inv_c", token, now);
}

function open(purpose: Purpose, token: string | undefined, now: Date): Opened | null {
  const k = sealKey(purpose);
  if (!k || !token || token.length > 1000 || !token.startsWith(`${VERSION}.`)) return null;
  try {
    const raw = Buffer.from(token.slice(VERSION.length + 1), "base64url");
    if (raw.length < 12 + 16 + 2) return null;
    const decipher = createDecipheriv("aes-256-gcm", k, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const text = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    const b = JSON.parse(text) as Partial<SessionBody>;
    if (typeof b.c !== "string" || typeof b.m !== "string" || typeof b.k !== "string" || typeof b.e !== "number") return null;
    if (b.e <= now.getTime()) return null;
    return { slug: b.c, contactId: b.m, key: b.k, expires: b.e };
  } catch {
    return null;
  }
}

/** The cookie settings: HttpOnly, Secure, SameSite=Lax, 90 days. */
export function sessionCookie(value: string) {
  return {
    name: SESSION_COOKIE,
    value,
    httpOnly: true,
    secure: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  };
}

/** A cookie that clears the session. */
export function clearedCookie() {
  return { ...sessionCookie(""), maxAge: 0 };
}

/** The claim cookie: as the session's, for two hours. */
export function claimCookie(value: string) {
  return { ...sessionCookie(value), name: CLAIM_COOKIE, maxAge: CLAIM_HOURS * 3600 };
}

/** A cookie that clears the claim. */
export function clearedClaimCookie() {
  return { ...claimCookie(""), maxAge: 0 };
}

/** Whether this access is a shared inbox's (FR-27): it gets a claim, never a session or the connector. */
export function isSharedAccess(access: InvestorAccess): boolean {
  return isSharedInbox(access.member, access.contact.email);
}

function isOpenRaise(c: Campaign | null): c is Campaign {
  return Boolean(c && c.kind === "raise" && !c.closedAt);
}

/**
 * The member a personal link belongs to: an active brief row from a campaign,
 * its label's member, an open raise campaign and a live member whose stored
 * key hash matches. Null otherwise, with nothing said about which part failed.
 */
export async function accessForKey(key: string): Promise<InvestorAccess | null> {
  const row = await briefRowForKey(key);
  if (!row) return null;
  const ref = await findMemberByBriefLabel(row.label);
  if (!ref?.contactId || ref.campaignSlug !== row.campaign) return null;
  const campaign = await getCampaign(row.campaign);
  if (!isOpenRaise(campaign)) return null;
  const member = await getMember(campaign.slug, ref.contactId);
  if (!member || (member.briefKeyHash && member.briefKeyHash !== sha256(key))) return null;
  const contact = await getContact(member.contactId);
  if (!contact) return null;
  return { campaign, member, contact, key };
}

/**
 * The member a session cookie names, checked again against the store. A
 * member marked as a shared inbox after signing in loses the session.
 */
export async function accessForSession(token: string | undefined, now = new Date()): Promise<InvestorAccess | null> {
  const s = openSession(token, now);
  if (!s) return null;
  const access = await accessForKey(s.key);
  if (!access || access.campaign.slug !== s.slug || access.member.contactId !== s.contactId) return null;
  return isSharedAccess(access) ? null : access;
}

/** The shared inbox a claim cookie names, checked again: still a shared inbox of an open campaign. */
export async function accessForClaim(token: string | undefined, now = new Date()): Promise<InvestorAccess | null> {
  const s = openClaim(token, now);
  if (!s) return null;
  const access = await accessForKey(s.key);
  if (!access || access.campaign.slug !== s.slug || access.member.contactId !== s.contactId) return null;
  return isSharedAccess(access) ? access : null;
}

/**
 * The access of a member named by campaign and contact, through their active
 * personal key: for a transfer code or connector key, which carry no key of
 * their own (Engagement Method FR-06, FR-07). Same checks as a personal link.
 */
export async function accessForMember(slug: string, contactId: string): Promise<InvestorAccess | null> {
  const campaign = await getCampaign(slug);
  if (!isOpenRaise(campaign)) return null;
  const member = await getMember(campaign.slug, contactId);
  if (!member?.briefLabel) return null;
  const row = (await listCampaignBriefRows(campaign.slug)).find((r) => r.label === member.briefLabel && r.active);
  if (!row) return null;
  const access = await accessForKey(row.key);
  return access && access.member.contactId === contactId ? access : null;
}

/**
 * The email-and-code check (FR-03): the code's member, in an open raise
 * campaign, whose contact has this email as its primary or an alternate.
 * Case does not matter. Null on any mismatch, without saying which part.
 */
export async function accessForCode(emailRaw: unknown, codeRaw: unknown): Promise<InvestorAccess | null> {
  const email = normalizeEmail(emailRaw);
  const code = typeof codeRaw === "string" ? codeRaw.trim() : "";
  if (!email || !code) return null;
  // A person may type the code in any case. Prefixes are all upper or all lower
  // case in practice (the default is the slug), so these three forms cover them.
  const tries = [...new Set([code, code.toUpperCase(), code.toLowerCase()])].filter(isMemberCode);
  for (const c of tries) {
    const ref = await findMemberByCode(c);
    if (!ref?.contactId) continue;
    const byEmail = await findContactByEmail(email);
    if (!byEmail || byEmail.id !== ref.contactId) return null;
    const campaign = await getCampaign(ref.campaignSlug);
    if (!isOpenRaise(campaign)) return null;
    const member = await getMember(campaign.slug, ref.contactId);
    if (!member?.briefLabel) return null;
    const row = (await listCampaignBriefRows(campaign.slug)).find((r) => r.label === member.briefLabel && r.active);
    if (!row) return null;
    return accessForKey(row.key);
  }
  return null;
}

/** "Jane" from "Jane Doe"; the email's first part when there is no name. */
export function firstName(contact: Pick<Contact, "name" | "email">): string {
  const n = contact.name?.trim().split(/\s+/)[0];
  if (n) return n;
  const local = contact.email.split("@")[0].split(/[._-]/)[0];
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : "there";
}

/** The day in UTC, for once-a-day entries. */
export function dayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Log `investor.visit`, at most once a day per member (FR-01, plan decision). */
export async function logVisit(access: InvestorAccess, now = new Date()) {
  return recordActivitySafe({
    type: "investor.visit",
    source: "investor",
    sourceId: `visit:${access.campaign.slug}:${access.member.contactId}:${dayKey(now)}`,
    occurredAt: now,
    contactId: access.member.contactId,
    campaignSlug: access.campaign.slug,
    memberId: access.member.contactId,
    visibility: "investor",
  });
}
