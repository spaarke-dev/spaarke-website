import sgMail from "@sendgrid/mail";
import { siteUrl } from "@/lib/ask-ai";
import { getCampaign, getMember, listCampaigns, type Campaign } from "@/lib/market/campaigns";
import { findContactByEmail, getContact } from "@/lib/market/contacts";
import { FIT_LABELS, isFitAnswer } from "@/lib/market/investor-page";
import { getTable, statusOf } from "@/lib/market/tables";
import { trackEvent } from "@/lib/logger";

/**
 * Immediate investor alerts (investor raise FR-26, owner decision 4): one
 * email to Ralph for each event that needs a reply. A booked call, a fit
 * answer of "Yes" or "Possibly", a more-information request, a share,
 * "not right now", and an access request from a shared inbox that needs
 * approval (FR-27), and a personal link that looks shared (Engagement
 * Method FR-08, once a week per key). Everything else waits for the morning
 * report.
 *
 * The mail goes to INVESTOR_ALERT_TO (Ralph's own address, not the shared
 * contact inbox), from INVESTOR_FROM_EMAIL, falling back to the site's sender
 * as the share invitation does. It names the investor and links to the
 * contact. Telemetry carries the event kind and the outcome, never a name.
 *
 * Repeats: one alert per member, event and UTC hour, guarded by a row in
 * MaInvestorAlerts whose creation fails when it already exists. A guard that
 * cannot be written sends anyway: a second email is better than a lost one.
 */

export const ALERT_EVENTS = ["call_booked", "fit", "more_info", "share", "not_now", "stay_connected", "access_request", "joined", "sharing"] as const;
export type AlertEvent = (typeof ALERT_EVENTS)[number];

export type AlertInput = {
  event: AlertEvent;
  campaignSlug: string;
  /** The contact the alert is about; empty for a request from the sign-in page, which names `person` instead. */
  contactId: string;
  /** Someone who is not a contact yet: a request from the sign-in page (FR-30). */
  person?: { name: string; email: string };
  /** What happened, in a line or a paragraph: the fit note, the request, the reason, who was invited, the meeting time. */
  detail?: string;
  /** The fit answer, for the subject line. */
  fit?: string;
  /** Tells apart alerts of one member and event in the same hour, such as two people's access requests. */
  guardKey?: string;
};

export type AlertOutcome = "sent" | "duplicate" | "skipped" | "failed";

export type AlertMail = { to: string; subject: string; text: string };
export type AlertSender = (mail: AlertMail) => Promise<boolean>;

export function alertRecipient(): string | null {
  return process.env.INVESTOR_ALERT_TO?.trim() || process.env.INVESTOR_FROM_EMAIL?.trim() || null;
}

/** The hour an alert belongs to, for the repeat guard. */
export function alertHour(now: Date): string {
  return now.toISOString().slice(0, 13);
}

/** Pure: the subject line, which a phone shows first. */
export function alertSubject(input: Pick<AlertInput, "event" | "fit">, who: string): string {
  switch (input.event) {
    case "call_booked":
      return `Investor: ${who} booked a call`;
    case "fit": {
      const answer = isFitAnswer(input.fit) ? FIT_LABELS[input.fit] : "answered the fit question";
      return `Investor: ${who}: ${answer}`;
    }
    case "more_info":
      return `Investor: ${who} asked for more information`;
    case "share":
      return `Investor: ${who} shared the page`;
    case "not_now":
      return `Investor: ${who} said not right now`;
    case "stay_connected":
      return `Investor: ${who} asked to stay connected`;
    case "access_request":
      return `Investor: an access request to approve (${who})`;
    case "joined":
      return `Investor: ${who} joined from the sign-in page`;
    case "sharing":
      return `Investor: ${who}'s personal link may be shared`;
  }
}

/** Pure: the body. Plain text, to read on a phone. */
export function alertText(
  input: AlertInput,
  facts: { name?: string; email: string; campaignName: string; contactUrl: string; linkLabel?: string },
): string {
  const lines = [
    `${facts.name ? `${facts.name} <${facts.email}>` : facts.email}`,
    `Campaign: ${facts.campaignName}`,
    "",
  ];
  if (input.detail?.trim()) lines.push(input.detail.trim(), "");
  lines.push(`${facts.linkLabel ?? "Contact"}: ${facts.contactUrl}`);
  return lines.join("\n");
}

/** Links go straight to the site, not through SendGrid's click tracking (whose address has no valid certificate). */
export const NO_CLICK_TRACKING = { clickTracking: { enable: false, enableText: false } };

async function defaultSender(mail: AlertMail): Promise<boolean> {
  const apiKey = process.env.SENDGRID_API_KEY;
  const investorFrom = process.env.INVESTOR_FROM_EMAIL?.trim();
  const siteFrom = process.env.SENDGRID_FROM_EMAIL?.trim();
  const from = investorFrom || siteFrom;
  if (!apiKey || !from) return false;
  sgMail.setApiKey(apiKey);
  try {
    await sgMail.send({ ...mail, from, trackingSettings: NO_CLICK_TRACKING });
    return true;
  } catch (err) {
    const status = (err as { code?: number }).code;
    if (investorFrom && siteFrom && siteFrom !== investorFrom && (status === 403 || status === 400)) {
      try {
        await sgMail.send({ ...mail, from: siteFrom, replyTo: investorFrom, trackingSettings: NO_CLICK_TRACKING });
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}

/** True the first time this member, event and hour is seen; false on a repeat. */
async function firstThisHour(input: AlertInput, now: Date): Promise<boolean> {
  const t = await getTable("investorAlerts");
  if (!t) return true;
  try {
    await t.createEntity({
      partitionKey: input.campaignSlug,
      rowKey: `${input.contactId}:${input.event}:${alertHour(now)}${input.guardKey ? `:${input.guardKey}` : ""}`,
      at: now.toISOString(),
    });
    return true;
  } catch (err) {
    if (statusOf(err) === 409) return false;
    console.warn("[investor] alert guard failed, sending anyway:", (err as Error).message);
    return true;
  }
}

/**
 * Send one alert. Never throws: the investor's action has already been
 * saved, and an alert that fails must not undo or delay it.
 */
export async function sendInvestorAlert(input: AlertInput, now = new Date(), send: AlertSender = defaultSender): Promise<AlertOutcome> {
  try {
    const to = alertRecipient();
    if (!to) return "skipped";
    if (!(await firstThisHour(input, now))) {
      trackEvent("investor.alert", { event: input.event, outcome: "duplicate" });
      return "duplicate";
    }
    const [found, campaign] = await Promise.all([input.contactId ? getContact(input.contactId) : null, getCampaign(input.campaignSlug)]);
    const contact = found ?? (input.person ? { name: input.person.name, email: input.person.email } : null);
    if (!contact || !campaign) return "skipped";
    const who = contact.name || contact.email;
    const ok = await send({
      to,
      subject: alertSubject(input, who),
      text: alertText(input, {
        name: contact.name,
        email: contact.email,
        campaignName: campaign.name,
        contactUrl: found ? `${siteUrl()}/admin/contacts/${input.contactId}` : `${siteUrl()}/admin/campaigns/${input.campaignSlug}#requests`,
        linkLabel: found ? undefined : "Approve or decline",
      }),
    });
    trackEvent("investor.alert", { event: input.event, outcome: ok ? "sent" : "failed" });
    return ok ? "sent" : "failed";
  } catch (err) {
    console.error("[investor] alert failed:", (err as Error).message);
    return "failed";
  }
}

/**
 * The open raise campaign a booking belongs to, for the call-booked alert:
 * the investor's session when they booked from their page, otherwise the
 * booker's email matched to a member of an open raise campaign.
 */
export async function raiseMemberForBooking(
  email: string,
  session?: { campaignSlug: string; contactId: string } | null,
): Promise<{ campaignSlug: string; contactId: string } | null> {
  if (session) return session;
  const contact = await findContactByEmail(email);
  if (!contact) return null;
  const open = (await listCampaigns()).filter((c: Campaign) => c.kind === "raise" && !c.closedAt);
  for (const c of open) {
    if (await getMember(c.slug, contact.id)) return { campaignSlug: c.slug, contactId: contact.id };
  }
  return null;
}
