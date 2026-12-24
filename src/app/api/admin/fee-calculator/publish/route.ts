import { NextResponse } from "next/server";
import { adminRequest, json, who } from "@/lib/market/admin-api";
import { etagOf, feeError } from "@/lib/fee-calculator/api";
import { dropPublishedFees } from "@/lib/fee-calculator/published";
import { publish } from "@/lib/fee-calculator/store";

export const dynamic = "force-dynamic";

/** Publish the saved draft: { etag, note }. */
export async function POST(request: Request) {
  const ctx = await adminRequest(request, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const version = await publish(etagOf(ctx.body) ?? "", (ctx.body as { note?: unknown } | null)?.note, who(ctx.principal));
    dropPublishedFees();
    return json(version, 201);
  } catch (err) {
    return feeError(err, "publish");
  }
}
