import sgMail from "@sendgrid/mail";
import { siteUrl } from "@/lib/ask-ai";
import { listActivitiesInMonth } from "@/lib/market/activity";
import type { Activity } from "@/lib/market/types";
import { alertRecipient, NO_CLICK_TRACKING } from "@/lib/market/alerts";
import { getContact } from "@/lib/market/contacts";
import { purgeClosedCampaignChats, unanswerableSince } from "@/lib/market/investor-chat-log";
import { purgeAccessRequests } from "@/lib/market/access-requests";
import { purgeSigninGuards } from "@/lib/market/investor-signin";
import { monthKey } from "@/lib/market/keys";
import { backfillEngagements } from "@/lib/engagement/records";
import { purgeTransferCodes } from "@/lib/engagement/transfer";
import { purgeDevices } from "@/lib/engagement/sharing";
import type { ReportSection } from "@/lib/reports/daily";

/**
 * The investors' part of the morning report (investor raise FR-18, FR-26).
 *
 * Two outputs from one read, because the shared daily report goes to the team
 * inbox and never names an investor:
 *
 * - `investorCountsSection`: counts only, in the shared report.
 * - `buildInvestorReport`: the same by investor, with names, mailed to the
 *   alert recipient (Ralph's own address). On Mondays it adds the week's chat
 *   questions the assistant handed to Ralph, the list that feeds the prepared
 *   Q&A. It also says when a share invitation went from the fallback sender.
 *
 * The five events that need a reply were already alerted when they happened;
 * this is the rest. Nothing here goes to telemetry.
 */

/** What the report counts, in the order it prints them. */
export const COUNTED = {
  "investor.visit": ["visit", "visits"],
  "investor.tab": ["tab opened", "tabs opened"],
  "investor.video": ["video play", "video plays"],
  "investor.overview": ["overview read", "overview reads"],
  "investor.deck": ["deck view", "deck views"],
  "investor.chat": ["chat question", "chat questions"],
  "investor.connector": ["connector use", "connector uses"],
  "investor.access_requested": ["access request from a shared inbox", "access requests from a shared inbox"],
} as const;
type CountedType = keyof typeof COUNTED;

export type InvestorLine = {
  contactId: string;
  campaignSlug: string;
  counts: Partial<Record<CountedType, number>>;
  /** Answered "Not at this level". */
  notAtThisLevel: boolean;
  /** Share invitations from this investor that went from the fallback sender. */
  fallbackSends: number;
};

export type InvestorDigest = {
  lines: InvestorLine[];
  totals: Partial<Record<CountedType, number>>;
  notAtThisLevel: number;
  fallbackSends: number;
};

function plural(n: number, [one, many]: readonly [string, string]): string {
  return `${n} ${n === 1 ? one : many}`;
}

function isCounted(type: string): type is CountedType {
  return Object.hasOwn(COUNTED, type);
}

/** Pure: the digest from a window's activities. */
export function digestActivities(activities: readonly Activity[]): InvestorDigest {
  const by = new Map<string, InvestorLine>();
  const totals: Partial<Record<CountedType, number>> = {};
  let notAtThisLevel = 0;
  let fallbackSends = 0;
  const line = (a: Activity) => {
    const key = `${a.campaignSlug}|${a.contactId}`;
    let l = by.get(key);
    if (!l) {
      l = { contactId: a.contactId, campaignSlug: a.campaignSlug ?? "", counts: {}, notAtThisLevel: false, fallbackSends: 0 };
      by.set(key, l);
    }
    return l;
  };
  for (const a of activities) {
    if (!a.campaignSlug || a.scanner) continue;
    if (isCounted(a.type)) {
      const l = line(a);
      l.counts[a.type] = (l.counts[a.type] ?? 0) + 1;
      totals[a.type] = (totals[a.type] ?? 0) + 1;
    } else if (a.type === "investor.fit" && a.subject === "no") {
      line(a).notAtThisLevel = true;
      notAtThisLevel += 1;
    } else if (a.type === "email.sent" && a.source === "investor" && a.summary === "Sent from the fallback sender") {
      // The share invitation is logged on the colleague; the report names who it went to.
      line(a).fallbackSends += 1;
      fallbackSends += 1;
    }
  }
  return { lines: [...by.values()], totals, notAtThisLevel, fallbackSends };
}

/** The activities in [since, now], from the month index. */
export async function investorActivities(since: Date, now = new Date()): Promise<Activity[]> {
  const months = new Set([monthKey(since.getTime()), monthKey(now.getTime())]);
  const all: Activity[] = [];
  for (const m of months) all.push(...(await listActivitiesInMonth(m, 20_000)));
  const from = since.toISOString();
  const to = now.toISOString();
  return all.filter((a) => a.occurredAt >= from && a.occurredAt <= to && a.visibility === "investor");
}

function countsText(counts: Partial<Record<CountedType, number>>): string {
  return (Object.keys(COUNTED) as CountedType[])
    .filter((t) => counts[t])
    .map((t) => plural(counts[t]!, COUNTED[t]))
    .join(", ");
}

/** Pure: the shared report's section. Counts only, never a name. */
export function countsSection(d: InvestorDigest): ReportSection {
  const active = d.lines.filter((l) => Object.keys(l.counts).length || l.notAtThisLevel).length;
  if (!active && !d.fallbackSends) return { title: "Investors", lines: ["No investor activity."] };
  const lines = [`${active} ${active === 1 ? "investor" : "investors"} active: ${countsText(d.totals) || "no page activity"}.`];
  if (d.notAtThisLevel) lines.push(`${d.notAtThisLevel} answered "Not at this level".`);
  if (d.fallbackSends) lines.push(`${d.fallbackSends} share invitation(s) went from the fallback sender.`);
  lines.push("Names are in the investor report sent to the alert address.");
  return { title: "Investors", lines };
}

export async function investorCountsSection(days: number, now = new Date()): Promise<ReportSection> {
  try {
    return countsSection(digestActivities(await investorActivities(new Date(now.getTime() - days * 86_400_000), now)));
  } catch (err) {
    return { title: "Investors", lines: [], problem: err instanceof Error ? err.message : String(err) };
  }
}

/** Pure: the investor report's text. `names` maps contact IDs to "Name <email>". */
export function renderInvestorReport(
  d: InvestorDigest,
  names: ReadonlyMap<string, string>,
  handedOff: readonly { contactId: string; question: string; at: string }[] | null,
  opts: { date: string; days: number; base: string },
): { text: string; quiet: boolean } {
  const out = [`Spaarke investors, ${opts.date}, the last ${opts.days === 1 ? "day" : `${opts.days} days`}.`, ""];
  const who = (id: string) => names.get(id) ?? "A contact no longer on record";
  const active = d.lines.filter((l) => Object.keys(l.counts).length || l.notAtThisLevel || l.fallbackSends);
  out.push("## By investor");
  if (!active.length) out.push("  No investor activity.");
  for (const l of active.sort((a, b) => who(a.contactId).localeCompare(who(b.contactId)))) {
    const parts = [countsText(l.counts)];
    if (l.notAtThisLevel) parts.push(`answered "Not at this level"`);
    if (l.fallbackSends) parts.push(`${l.fallbackSends} share invitation(s) to them went from the fallback sender`);
    out.push(`  ${who(l.contactId)}: ${parts.filter(Boolean).join("; ")}`);
    out.push(`    ${opts.base}/admin/contacts/${l.contactId}`);
  }
  out.push("");
  if (handedOff) {
    out.push("## Chat questions handed to you this week");
    if (!handedOff.length) out.push("  None. The material answered everything asked.");
    for (const q of handedOff.slice(0, 40)) out.push(`  ${who(q.contactId)}: ${q.question}`);
    if (handedOff.length > 40) out.push(`  and ${handedOff.length - 40} more.`);
    out.push("  Answer them, then add the answers to the prepared Q&A.");
    out.push("");
  }
  out.push("---");
  out.push("Booked calls, fit answers of Yes or Possibly, more-information requests, shares and");
  out.push("'not right now' were alerted when they happened. This report covers the rest.");
  return { text: out.join("\n"), quiet: !active.length && !handedOff?.length };
}

/** Mondays get the week's handed-off chat questions. */
export function isWeeklyDay(now: Date): boolean {
  return now.getUTCDay() === 1;
}

export async function buildInvestorReport(days: number, now = new Date()): Promise<{ text: string; quiet: boolean; date: string }> {
  const since = new Date(now.getTime() - days * 86_400_000);
  const digest = digestActivities(await investorActivities(since, now));
  const handedOff = isWeeklyDay(now) ? await unanswerableSince(new Date(now.getTime() - 7 * 86_400_000)) : null;
  const ids = new Set([...digest.lines.map((l) => l.contactId), ...(handedOff ?? []).map((q) => q.contactId)]);
  const names = new Map<string, string>();
  for (const id of ids) {
    const c = await getContact(id);
    if (c) names.set(id, c.name ? `${c.name} <${c.email}>` : `<${c.email}>`);
  }
  const date = now.toISOString().slice(0, 10);
  // The daily job is also where closed campaigns' transcripts are swept.
  await purgeClosedCampaignChats(now).catch((err: Error) => console.warn("[investor] chat purge failed:", err.message));
  await purgeAccessRequests(now).catch((err: Error) => console.warn("[investor] request purge failed:", err.message));
  await purgeSigninGuards(now).catch((err: Error) => console.warn("[investor] sign-in guard purge failed:", err.message));
  await purgeTransferCodes(now).catch((err: Error) => console.warn("[engagement] transfer code purge failed:", err.message));
  await purgeDevices(now).catch((err: Error) => console.warn("[engagement] device purge failed:", err.message));
  // Members that predate engagements get one (Engagement Method task 002); a no-op once all have one.
  await backfillEngagements(now).catch((err: Error) => console.warn("[engagement] backfill failed:", err.message));
  return { ...renderInvestorReport(digest, names, handedOff, { date, days, base: siteUrl() }), date };
}

/** Mails the investor report to the alert recipient. Skipped on a quiet day. */
export async function sendInvestorReport(report: { text: string; quiet: boolean; date: string }): Promise<"sent" | "quiet" | "skipped" | "failed"> {
  if (report.quiet) return "quiet";
  const to = alertRecipient();
  const apiKey = process.env.SENDGRID_API_KEY;
  const from = process.env.INVESTOR_FROM_EMAIL?.trim() || process.env.SENDGRID_FROM_EMAIL?.trim();
  if (!to || !apiKey || !from) return "skipped";
  sgMail.setApiKey(apiKey);
  const subject = `[Spaarke] ${report.date}: investor report`;
  try {
    await sgMail.send({ to, from, subject, text: report.text, trackingSettings: NO_CLICK_TRACKING });
    return "sent";
  } catch {
    const site = process.env.SENDGRID_FROM_EMAIL?.trim();
    if (site && site !== from) {
      try {
        await sgMail.send({ to, from: site, subject, text: report.text, trackingSettings: NO_CLICK_TRACKING });
        return "sent";
      } catch {
        return "failed";
      }
    }
    return "failed";
  }
}
