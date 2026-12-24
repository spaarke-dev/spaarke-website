import { NextResponse } from "next/server";
import { adminRequest, json, who } from "@/lib/market/admin-api";
import { etagOf, feeError } from "@/lib/fee-calculator/api";
import { getVersion, restore } from "@/lib/fee-calculator/store";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ version: string }> };

/** One published version, in full. */
export async function GET(request: Request, { params }: Props) {
  const ctx = await adminRequest(request, { body: false });
  if (ctx instanceof NextResponse) return ctx;
  try {
    return json(await getVersion(Number((await params).version)));
  } catch (err) {
    return feeError(err, "read version");
  }
}

/** Copy it into the draft: { etag }. */
export async function POST(request: Request, { params }: Props) {
  const ctx = await adminRequest(request, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  try {
    return json(await restore(Number((await params).version), etagOf(ctx.body), who(ctx.principal)));
  } catch (err) {
    return feeError(err, "restore");
  }
}
