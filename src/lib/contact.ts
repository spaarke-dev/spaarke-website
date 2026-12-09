export interface ContactFormData {
  name: string;
  email: string;
  company?: string;
  reason?: string;
  message: string;
  hp?: string;
  /** "firm" or "corporate" when the visitor chose one on the site; else undefined. */
  audience?: ContactAudience;
  /** Where the visitor came from inside the site: the CTA key (`?from=`) and the page path. */
  entryCta?: string;
  entryPage?: string;
  /** The page section the visitor last acted in, as "path#node" (src/lib/nodes.ts). */
  entryNode?: string;
}

export type ContactAudience = "firm" | "corporate";

/**
 * The reasons a visitor may pick, and the only ones the server accepts.
 *
 * The form and the validator used to hold separate lists. They drifted until
 * only "Partnership" overlapped, so three of the four options a visitor could
 * choose were rejected on submit. Exported and imported by the form so there
 * is one list and drift is not possible.
 *
 * Intents per the website strategy revision (2026-12-08): a Managed Legal
 * Operations assessment, a platform evaluation, design collaboration (the
 * Design Partner Program), an investor inquiry and a general inquiry. The
 * investor inquiry is never accepted here: the form sends it to the investor
 * request on /investor, so it stays out of the customer pipeline.
 */
export const DESIGN_PARTNER_REASON = "Join the design partner program";
export const MLO_REASON = "Managed Legal Operations";
export const PLATFORM_REASON = "Evaluate the platform";
export const ACCELERATOR_REASON = "Book an accelerator scoping session";
export const INVESTOR_REASON = "Investor inquiry";
export const GENERAL_REASON = "Something else";

/** Where an investor inquiry goes instead of this form. */
export const INVESTOR_REQUEST_HREF = "/investor#request";

/** Shown in the form, in this order. */
export const VALID_REASONS = [
  MLO_REASON,
  PLATFORM_REASON,
  DESIGN_PARTNER_REASON,
  ACCELERATOR_REASON,
  "Partnership",
  "Press / media",
  INVESTOR_REASON,
  GENERAL_REASON,
] as const;

export type ContactReason = (typeof VALID_REASONS)[number];

/**
 * Accepted from a page that was open before this list changed, and stored as
 * sent. Not offered in the form.
 */
const LEGACY_REASONS = ["See a working session"];

/**
 * Short URL keys for linking to /contact with a reason preselected, e.g.
 * `/contact?reason=mlo`. Keys keep the full reason text out of URLs; an
 * unknown key is ignored.
 */
export const REASON_KEYS: Record<string, ContactReason> = {
  mlo: MLO_REASON,
  platform: PLATFORM_REASON,
  "design-partner": DESIGN_PARTNER_REASON,
  accelerator: ACCELERATOR_REASON,
  investor: INVESTOR_REASON,
};

export function reasonFromKey(key: string | string[] | undefined): ContactReason | "" {
  return typeof key === "string" ? (REASON_KEYS[key] ?? "") : "";
}

/** A CTA key or page path: short, and only URL path characters. */
const ENTRY_RE = /^[A-Za-z0-9/_.#?=&-]{1,200}$/;

/** Keeps a `?from=` key or a page path only when it looks like one; else undefined. */
/** The reason keys that start qualification (revision brief, page 15). */
export const QUALIFYING_KEYS = new Set(["mlo", "platform", "design-partner", "accelerator"]);

/** A reason's short key (mlo, platform, ...), if it has one. */
export function reasonKey(reason: string | undefined): string | undefined {
  if (!reason) return undefined;
  return Object.entries(REASON_KEYS).find(([, r]) => r === reason)?.[0];
}

/** "requested" for a reason that starts qualification; review sets the disposition later. */
export function qualificationOf(reason: string | undefined): "requested" | "" {
  const key = reasonKey(reason);
  return key && QUALIFYING_KEYS.has(key) ? "requested" : "";
}

export function cleanEntry(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const v = value.trim();
  return ENTRY_RE.test(v) ? v : undefined;
}

export function cleanAudience(value: unknown): ContactAudience | undefined {
  return value === "firm" || value === "corporate" ? value : undefined;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ValidationSuccess = { valid: true };
type ValidationFailure = { valid: false; fields: Record<string, string> };
export type ValidationResult = ValidationSuccess | ValidationFailure;

/** The one message rule, shared by the form and the server. */
export const MESSAGE_RULE = "Add a short message, or pick a reason above (up to 5000 characters).";
export const INVESTOR_RULE = "Investor inquiries go through the investor page, not this form.";

export function validateContactForm(data: ContactFormData): ValidationResult {
  const fields: Record<string, string> = {};

  const name = data.name?.trim() ?? "";
  if (!name || name.length > 100) {
    fields.name = "Name is required (1-100 characters).";
  }

  const email = data.email?.trim() ?? "";
  if (!email || email.length < 3 || email.length > 254 || !EMAIL_RE.test(email)) {
    fields.email = "A valid email address is required.";
  }

  const reason = data.reason?.trim() ?? "";
  const known = (VALID_REASONS as readonly string[]).includes(reason) || LEGACY_REASONS.includes(reason);
  if (reason && !known) {
    fields.reason = "Invalid reason selected.";
  } else if (reason === INVESTOR_REASON) {
    fields.reason = INVESTOR_RULE;
  }

  // The form used to call the message optional while this rejected an empty
  // one. One rule now: a message, or a reason that says what the visit is about.
  const message = data.message?.trim() ?? "";
  if (message.length > 5000 || (!message && !reason)) {
    fields.message = MESSAGE_RULE;
  }

  if (Object.keys(fields).length > 0) {
    return { valid: false, fields };
  }

  return { valid: true };
}
