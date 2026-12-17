import { NextResponse } from "next/server";
import { ownOrganization } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { isInvestorTab, isVisitId, logBrowserVisit, logTab } from "@/lib/market/investor-tracking";

export const dynamic = "force-dynamic";

/**
 * The browser's visit and tab events (investor-tracking.ts).
 * Body: `{ kind: "visit", visit, webdriver? }` or `{ kind: "tab", visit, tab }`.
 */
export async function POST(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "track", perMinute: 60, action: "write", resource: (a) => ownOrganization(a) });
  if (ctx instanceof NextResponse) return ctx;
  const b = (ctx.body ?? {}) as { kind?: unknown; visit?: unknown; tab?: unknown; webdriver?: unknown };
  if (!isVisitId(b.visit)) return investorFail(400, "Unknown visit");
  if (b.kind === "visit") {
    const r = await logBrowserVisit(ctx.access, b.visit, { userAgent: request.headers.get("user-agent"), webdriver: b.webdriver === true });
    return investorJson({ ok: true, logged: r.status === "recorded" });
  }
  if (b.kind === "tab" && isInvestorTab(b.tab)) {
    const r = await logTab(ctx.access, b.visit, b.tab);
    return investorJson({ ok: true, logged: r.status === "recorded" });
  }
  return investorFail(400, "Unknown event");
}
