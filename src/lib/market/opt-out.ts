import { createHmac, timingSafeEqual } from "node:crypto";
import { recordActivitySafe } from "@/lib/market/activity";
import { setContactOptOut } from "@/lib/market/contact-admin";
import { getContact } from "@/lib/market/contacts";
import type { Contact } from "@/lib/market/types";

/**
 * The one-click opt-out in site-sent investor email (investor raise FR-16).
 *
 * The link carries the contact ID and an HMAC of it under
 * INVESTOR_SESSION_SECRET, so it works without signing in and cannot be made
 * for someone else. It does not expire: an opt-out link should always work.
 * Opening the link shows a button; only the button (or a mail client's
 * one-click POST, RFC 8058) opts out, so a link scanner cannot do it.
 */

const CONTACT_ID_RE = /^[0-9a-f]{64}$/;

function key(): string | null {
  const secret = process.env.INVESTOR_SESSION_SECRET?.trim();
  return secret && secret.length >= 32 ? `opt-out:${secret}` : null;
}

function mac(k: string, contactId: string): string {
  return createHmac("sha256", k).update(contactId).digest("base64url").slice(0, 32);
}

/** A token for this contact, or null when the secret is not set. */
export function optOutToken(contactId: string): string | null {
  const k = key();
  return k ? `${contactId}.${mac(k, contactId)}` : null;
}

/** The contact a token names, when its signature checks. */
export function readOptOutToken(token: unknown): string | null {
  const k = key();
  if (!k || typeof token !== "string" || token.length > 200) return null;
  const [id, sig, extra] = token.split(".");
  if (extra !== undefined || !id || !sig || !CONTACT_ID_RE.test(id)) return null;
  const want = Buffer.from(mac(k, id));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) ? id : null;
}

/** The page a recipient opens. */
export function optOutPageUrl(base: string, contactId: string): string | null {
  const t = optOutToken(contactId);
  return t ? `${base}/email/opt-out?t=${encodeURIComponent(t)}` : null;
}

/** The address for a mail client's one-click unsubscribe. */
export function optOutPostUrl(base: string, contactId: string): string | null {
  const t = optOutToken(contactId);
  return t ? `${base}/api/email/opt-out?t=${encodeURIComponent(t)}` : null;
}

/**
 * Opt the token's contact out of site email and log `email.opted_out`.
 * Returns the contact, or null for a bad token. Doing it twice changes nothing.
 */
export async function applyOptOut(token: unknown, now = new Date()): Promise<Contact | null> {
  const contactId = readOptOutToken(token);
  if (!contactId) return null;
  const before = await getContact(contactId);
  if (!before) return null;
  if (before.emailOptOut) return before;
  const after = await setContactOptOut(contactId, true, "opt-out link", now);
  if (!after) return null;
  await recordActivitySafe({
    type: "email.opted_out",
    source: "opt-out",
    sourceId: `optout:${contactId}:${after.emailOptOutAt ?? now.toISOString()}`,
    occurredAt: now,
    contactId,
    visibility: "investor",
  });
  return after;
}
