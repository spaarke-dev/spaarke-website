import { test } from "node:test";
import assert from "node:assert/strict";
import { isInvestorTab, isVisitId, scannerNote, scannerReason, tabForPath } from "./investor-tracking-rules";
import { withoutScanners } from "./results";
import { digestActivities } from "@/lib/reports/investors";
import type { Activity } from "./types";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function act(type: Activity["type"], at: string, extra: Partial<Activity> = {}): Activity {
  return { id: `${type}-${at}`, contactId: "c1", type, source: "investor", sourceId: `${type}:${at}`, occurredAt: at, recordedAt: at, visibility: "investor", campaignSlug: "raise", ...extra };
}

test("each investor address maps to its tab; other addresses to none", () => {
  assert.equal(tabForPath("/investor"), "overview");
  assert.equal(tabForPath("/investor/"), "overview");
  assert.equal(tabForPath("/investor/lab"), "lab");
  assert.equal(tabForPath("/investor/diligence"), "diligence");
  assert.equal(tabForPath("/investor/lab/print"), null);
  assert.equal(tabForPath("/investor/builder"), null, "the Builder has no address; the page reports it");
  assert.equal(tabForPath("/investor/nope"), null);
  assert.equal(tabForPath("/blog"), null);
  assert.ok(isInvestorTab("builder") && isInvestorTab("website") && !isInvestorTab("admin"));
  assert.ok(isVisitId("abc123def456") && !isVisitId("short") && !isVisitId("ABC123DEF456") && !isVisitId(7));
});

test("a regular browser is a person; scanners, scripts and automation are flagged", () => {
  assert.equal(scannerReason(CHROME), null);
  assert.ok(scannerReason(""));
  assert.ok(scannerReason(null));
  assert.ok(scannerReason("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0 Safari/537.36"));
  assert.ok(scannerReason("python-requests/2.31"));
  assert.ok(scannerReason("Mimecast URL Protect"));
  assert.ok(scannerReason(CHROME, true), "navigator.webdriver marks automation");
});

test("a link open with no page load after it is flagged; one followed by a visit is not", () => {
  const now = Date.parse("2026-12-17T12:00:00.000Z");
  const open = act("investor.link_opened", "2026-12-17T10:00:00.000Z");
  assert.equal(scannerNote(open, [open], now), "Likely a scanner: no page load followed");
  const visit = act("investor.visit", "2026-12-17T10:00:20.000Z");
  assert.equal(scannerNote(open, [visit, open], now), null);
  const late = act("investor.visit", "2026-12-17T10:30:00.000Z");
  assert.ok(scannerNote(open, [late, open], now), "a visit half an hour later is a separate visit");
  const flaggedVisit = act("investor.visit", "2026-12-17T10:00:20.000Z", { scanner: true, summary: "Likely a scanner: the browser was automated" });
  assert.ok(scannerNote(open, [flaggedVisit, open], now), "a flagged visit does not clear the open");
  assert.equal(scannerNote(flaggedVisit, [flaggedVisit], now), "Likely a scanner: the browser was automated");
  const fresh = act("investor.link_opened", "2026-12-17T11:59:30.000Z");
  assert.equal(scannerNote(fresh, [fresh], now), null, "too soon to tell");
  assert.equal(scannerNote(visit, [visit], now), null);
});

test("flagged visits count toward no stage and no report", () => {
  const rows = [
    act("investor.visit", "2026-12-17T10:00:00.000Z", { scanner: true }),
    act("investor.visit", "2026-12-17T11:00:00.000Z"),
    act("investor.link_opened", "2026-12-17T09:59:00.000Z", { scanner: true }),
    act("investor.tab", "2026-12-17T11:01:00.000Z", { subject: "Scenario Lab" }),
  ];
  assert.deepEqual(withoutScanners(rows).map((a) => a.type), ["investor.visit", "investor.tab"]);
  const d = digestActivities(rows);
  assert.equal(d.totals["investor.visit"], 1);
  assert.equal(d.totals["investor.tab"], 1);
});
