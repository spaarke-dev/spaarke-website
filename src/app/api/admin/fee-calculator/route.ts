import { NextResponse } from "next/server";
import { adminRequest, json, who } from "@/lib/market/admin-api";
import { etagOf, feeAdminState, feeError } from "@/lib/fee-calculator/api";
import { discardDraft, saveDraft } from "@/lib/fee-calculator/store";

export const dynamic = "force-dynamic";

/** The draft, the live fees and the version list. */
export async function GET(request: Request) {
  const ctx = await adminRequest(request, { body: false });
  if (ctx instanceof NextResponse) return ctx;
  try {
    return json(await feeAdminState());
  } catch (err) {
    return feeError(err, "read");
  }
}

/** Save the draft: { doc, etag }. */
export async function PUT(request: Request) {
  const ctx = await adminRequest(request, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  try {
    return json(await saveDraft((ctx.body as { doc?: unknown } | null)?.doc, etagOf(ctx.body), who(ctx.principal)));
  } catch (err) {
    return feeError(err, "save");
  }
}

/** Discard the draft: { etag }. */
export async function DELETE(request: Request) {
  const ctx = await adminRequest(request, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  try {
    return json(await discardDraft(etagOf(ctx.body) ?? "", who(ctx.principal)));
  } catch (err) {
    return feeError(err, "discard");
  }
}
