import { NextResponse } from "next/server";
import { ownOrganization } from "@/lib/engagement/authorize";
import { newConnectorKey, turnOffConnector } from "@/lib/engagement/connector-keys";
import { investorFail, investorJson, investorRequest, siteBase } from "@/lib/market/investor-api";

export const dynamic = "force-dynamic";

/**
 * The connector card's controls (Engagement Method FR-07). Body:
 * `{ action: "off" | "new" }`. Off stops the connector address at once; new
 * gives a fresh address (and turns it back on). The personal link is
 * untouched either way. The key is in the response only, never logged.
 */
export async function POST(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "connector", perMinute: 5, action: "write", resource: (a) => ownOrganization(a) });
  if (ctx instanceof NextResponse) return ctx;
  const action = (ctx.body as { action?: unknown } | null)?.action;
  if (action !== "off" && action !== "new") return investorFail(400, "The request was not valid");
  try {
    if (action === "off") {
      await turnOffConnector(ctx.access);
      return investorJson({ ok: true, url: null });
    }
    const key = await newConnectorKey(ctx.access);
    if (!key) return investorFail(503, "This is not available right now");
    return investorJson({ ok: true, url: `${siteBase(request)}/mcp/i/${key}` });
  } catch (err) {
    console.error("[investor] connector change failed:", (err as Error).message);
    return investorFail(500, "That did not work. Please try again.");
  }
}
