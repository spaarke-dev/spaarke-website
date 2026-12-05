import { normalizeEmail } from "@/lib/market/keys";

/**
 * Shared inboxes (investor raise FR-27). An invitation sent to an address
 * such as contact@firm.com reaches several people. Its link does not open the
 * page; it asks the person for their own work email, and sends them their
 * own link. An address at the same organization gets the link at once; any
 * other address waits for Ralph's approval. Personal email services are
 * refused.
 *
 * A member is a shared inbox when Ralph says so, or, until he says otherwise,
 * when the address starts with one of the usual shared names.
 */

/** The first part of an address that usually means a shared inbox. */
export const SHARED_LOCAL_PARTS: ReadonlySet<string> = new Set([
  "admin",
  "contact",
  "contactus",
  "deals",
  "dealflow",
  "enquiries",
  "enquiry",
  "general",
  "hello",
  "info",
  "inquiries",
  "inquiry",
  "invest",
  "investing",
  "investments",
  "investor",
  "investors",
  "ir",
  "mail",
  "office",
  "pitch",
  "pitches",
  "reception",
  "submissions",
  "team",
]);

/** Personal email services: not a work address. */
export const PERSONAL_DOMAINS: ReadonlySet<string> = new Set([
  "aim.com",
  "aol.com",
  "att.net",
  "bellsouth.net",
  "btinternet.com",
  "comcast.net",
  "cox.net",
  "earthlink.net",
  "fastmail.com",
  "fastmail.fm",
  "gmail.com",
  "gmx.com",
  "gmx.de",
  "gmx.net",
  "googlemail.com",
  "hey.com",
  "hotmail.co.uk",
  "hotmail.com",
  "hotmail.fr",
  "icloud.com",
  "inbox.com",
  "juno.com",
  "live.ca",
  "live.co.uk",
  "live.com",
  "mac.com",
  "mail.com",
  "mail.ru",
  "me.com",
  "msn.com",
  "naver.com",
  "optonline.net",
  "outlook.com",
  "pm.me",
  "proton.me",
  "protonmail.com",
  "qq.com",
  "rocketmail.com",
  "sbcglobal.net",
  "shaw.ca",
  "sky.com",
  "t-online.de",
  "tutanota.com",
  "verizon.net",
  "web.de",
  "yahoo.ca",
  "yahoo.co.uk",
  "yahoo.com",
  "yahoo.fr",
  "yandex.com",
  "yandex.ru",
  "ymail.com",
  "zoho.com",
  "zohomail.com",
]);

/** Second-level suffixes under which an organization's name is the third label (firm.co.uk). */
const TWO_LEVEL_SUFFIXES: ReadonlySet<string> = new Set([
  "ac.uk",
  "co.at",
  "co.il",
  "co.in",
  "co.jp",
  "co.kr",
  "co.nz",
  "co.uk",
  "co.za",
  "com.ar",
  "com.au",
  "com.br",
  "com.cn",
  "com.hk",
  "com.mx",
  "com.sg",
  "com.tr",
  "com.tw",
  "net.au",
  "org.au",
  "org.uk",
]);

/** The part after the @, lower case; null for anything that is not an address. */
export function emailDomain(email: unknown): string | null {
  const e = normalizeEmail(email);
  if (!e) return null;
  return e.slice(e.lastIndexOf("@") + 1);
}

/** The organization's domain: "firm.com" for "us.firm.com", "firm.co.uk" for "mail.firm.co.uk". */
export function orgDomain(domain: string): string {
  const labels = domain.toLowerCase().replace(/\.$/, "").split(".").filter(Boolean);
  if (labels.length <= 2) return labels.join(".");
  const lastTwo = labels.slice(-2).join(".");
  return TWO_LEVEL_SUFFIXES.has(lastTwo) ? labels.slice(-3).join(".") : lastTwo;
}

/** Whether two addresses belong to the same organization (same domain, or one a subdomain of the other's). */
export function sameOrganization(a: string, b: string): boolean {
  const da = emailDomain(a);
  const db = emailDomain(b);
  return Boolean(da && db && orgDomain(da) === orgDomain(db));
}

/** Whether the address is at a personal email service rather than a workplace. */
export function isPersonalEmail(email: string): boolean {
  const d = emailDomain(email);
  if (!d) return false;
  return PERSONAL_DOMAINS.has(d) || PERSONAL_DOMAINS.has(orgDomain(d));
}

/** Whether the address looks like a shared inbox, by its first part. */
export function looksShared(email: string): boolean {
  const e = normalizeEmail(email);
  if (!e) return false;
  const local = e.slice(0, e.lastIndexOf("@")).split("+")[0];
  return SHARED_LOCAL_PARTS.has(local);
}

export type SharedSetting = "yes" | "no";

export function isSharedSetting(value: unknown): value is SharedSetting {
  return value === "yes" || value === "no";
}

/** A member is a shared inbox when set so by hand, or, with nothing set, when the address looks shared. */
export function isSharedInbox(member: { sharedInbox?: SharedSetting }, email: string): boolean {
  if (member.sharedInbox === "yes") return true;
  if (member.sharedInbox === "no") return false;
  return looksShared(email);
}
