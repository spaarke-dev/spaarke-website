import { NextResponse } from "next/server";
import { fail, json, who } from "@/lib/market/admin-api";
import { planError, planRequest } from "@/lib/plan/api";
import { getPlan, savePlan } from "@/lib/plan/store";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ planId: string }> };

/** One plan: the latest version, or ?version=N. */
export async function GET(request: Request, { params }: Params) {
  const ctx = await planRequest(request, { body: false });
  if (ctx instanceof NextResponse) return ctx;
  const { planId } = await params;
  const raw = new URL(request.url).searchParams.get("version");
  const version = raw === null ? undefined : Number(raw);
  if (version !== undefined && !Number.isInteger(version)) return fail(400, "A version is a whole number");
  try {
    return json(await getPlan(planId, version));
  } catch (err) {
    return planError(err, "read");
  }
}

/**
 * Save as a new draft version: { baseVersion, inputs, scenarios, name? } with
 * the head ETag in If-Match. A stale save is a 409 naming the latest version.
 */
export async function PUT(request: Request, { params }: Params) {
  const ctx = await planRequest(request, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  const { planId } = await params;
  const body = (ctx.body ?? {}) as { baseVersion?: unknown; inputs?: unknown; scenarios?: unknown; name?: unknown };
  try {
    const saved = await savePlan(
      planId,
      { baseVersion: body.baseVersion as number, headEtag: request.headers.get("if-match") ?? "", inputs: body.inputs, scenarios: body.scenarios, name: body.name },
      who(ctx.principal),
    );
    return json(saved);
  } catch (err) {
    return planError(err, "save");
  }
}
