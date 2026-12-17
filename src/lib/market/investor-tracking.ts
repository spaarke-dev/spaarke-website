import { recordActivitySafe } from "@/lib/market/activity";
import type { InvestorAccess } from "@/lib/market/investor-access";
import { scannerReason, INVESTOR_TABS, type InvestorTab } from "@/lib/market/investor-tracking-rules";

/**
 * Investor visits, tabs and link opens (Ralph, 2026-12-17: "Can we add
 * tracking for the tabs clicked? Also can we see each visit not just one a
 * day?" and "add a check or filter to flag if a visit was by a scanner").
 *
 * - Opening the personal link logs `investor.link_opened` on the server. It
 *   counts toward no stage: mail gateways (Safe Links, Mimecast) open links
 *   before the person does.
 * - The page logs `investor.visit` from the browser, once the person has
 *   interacted with it or kept it open a few seconds. A new visit starts after
 *   30 minutes without activity, so each visit shows, not one a day.
 * - Each tab opened logs `investor.tab`, once per tab per visit.
 * - A link open or visit that looks like a machine is kept, marked `scanner`,
 *   and counts toward nothing. A link open that no page load followed is
 *   flagged on the timeline when it is read.
 */

export * from "@/lib/market/investor-tracking-rules";

function base(access: InvestorAccess) {
  return {
    contactId: access.member.contactId,
    campaignSlug: access.campaign.slug,
    memberId: access.member.contactId,
    visibility: "investor" as const,
    source: "investor",
  };
}

function nonce(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** The personal link was opened (server side). Each open is its own entry. */
export async function logLinkOpen(access: InvestorAccess, userAgent: string | null, now = new Date()) {
  const reason = scannerReason(userAgent);
  return recordActivitySafe({
    ...base(access),
    type: "investor.link_opened",
    sourceId: `link:${access.campaign.slug}:${access.member.contactId}:${now.getTime()}:${nonce()}`,
    occurredAt: now,
    scanner: reason ? true : undefined,
    summary: reason ? `Likely a scanner: ${reason.toLowerCase()}` : undefined,
  });
}

/** A visit the browser reported. One entry per visit id. */
export async function logBrowserVisit(
  access: InvestorAccess,
  visitId: string,
  signals: { userAgent: string | null; webdriver?: boolean },
  now = new Date(),
) {
  const reason = scannerReason(signals.userAgent, signals.webdriver === true);
  return recordActivitySafe({
    ...base(access),
    type: "investor.visit",
    sourceId: `visit:${access.campaign.slug}:${access.member.contactId}:${visitId}`,
    occurredAt: now,
    scanner: reason ? true : undefined,
    summary: reason ? `Likely a scanner: ${reason.toLowerCase()}` : undefined,
  });
}

/** A tab opened during a visit. Once per tab per visit. */
export async function logTab(access: InvestorAccess, visitId: string, tab: InvestorTab, now = new Date()) {
  return recordActivitySafe({
    ...base(access),
    type: "investor.tab",
    sourceId: `tab:${access.campaign.slug}:${access.member.contactId}:${visitId}:${tab}`,
    occurredAt: now,
    subject: INVESTOR_TABS[tab],
  });
}
