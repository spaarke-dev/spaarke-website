import type { Activity } from "@/lib/market/types";

/** Pure rules for investor visit and tab tracking, shared by the browser and the server (investor-tracking.ts). */

/** The tabs and views logged, by id, with the label the timeline shows. */
export const INVESTOR_TABS = {
  overview: "Overview",
  thesis: "Our Pitch",
  fit: "Investment Fit",
  lab: "Scenario Lab",
  builder: "Scenario Builder",
  plan: "Business Plan",
  diligence: "Diligence",
  meet: "Let's Meet",
  share: "Share",
  ai: "Use your own AI",
  website: "spaarke.com",
} as const;
export type InvestorTab = keyof typeof INVESTOR_TABS;

export function isInvestorTab(value: unknown): value is InvestorTab {
  return typeof value === "string" && Object.hasOwn(INVESTOR_TABS, value);
}

/** The tab an /investor address shows; null for anything else. */
export function tabForPath(pathname: string): InvestorTab | null {
  const p = pathname.replace(/\/+$/, "");
  if (p === "/investor") return "overview";
  const m = /^\/investor\/([a-z-]+)$/.exec(p);
  if (!m) return null;
  return isInvestorTab(m[1]) && m[1] !== "overview" && m[1] !== "builder" && m[1] !== "website" ? m[1] : null;
}

/** A browser's visit id: random, lowercase letters and digits. */
export function isVisitId(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9]{12,32}$/.test(value);
}

/** Idle time after which the next page view starts a new visit. */
export const VISIT_IDLE_MS = 30 * 60_000;

/** A link open with no page load this soon after it was a scanner. */
export const PAGE_LOAD_AFTER_OPEN_MS = 2 * 60_000;

const SCANNER_UA =
  /headless|phantomjs|puppeteer|playwright|selenium|bot\b|crawler|spider|preview|scanner|mimecast|proofpoint|barracuda|safelinks|fireeye|forcepoint|symantec|trendmicro|cisco|ironport|python|curl|wget|go-http|java\/|okhttp|axios|node-fetch|libwww|httpclient/i;

/** Why a request looks like a machine, or null when nothing says so. */
export function scannerReason(userAgent: string | null | undefined, webdriver = false): string | null {
  if (webdriver) return "The browser was automated";
  const ua = (userAgent ?? "").trim();
  if (!ua) return "No browser identified";
  if (SCANNER_UA.test(ua)) return "A mail scanner or automated client";
  if (!/mozilla\//i.test(ua)) return "Not a regular browser";
  return null;
}

/**
 * The scanner note the timeline shows for an activity, if any. A link open is
 * flagged when it was marked at the time, or when no page load followed it
 * within two minutes (a person who opens the link sees the page; a scanner
 * fetches the address and stops). `rows` is the timeline it sits in.
 */
export function scannerNote(a: Activity, rows: readonly Activity[], now = Date.now()): string | null {
  if (a.scanner) return a.summary?.startsWith("Likely a scanner") ? a.summary : "Likely a scanner";
  if (a.type !== "investor.link_opened") return null;
  const at = Date.parse(a.occurredAt);
  if (now - at < PAGE_LOAD_AFTER_OPEN_MS) return null;
  const followed = rows.some((r) => {
    if (r.type !== "investor.visit" || r.scanner || r.campaignSlug !== a.campaignSlug) return false;
    const t = Date.parse(r.occurredAt);
    return t >= at && t - at <= PAGE_LOAD_AFTER_OPEN_MS;
  });
  return followed ? null : "Likely a scanner: no page load followed";
}
