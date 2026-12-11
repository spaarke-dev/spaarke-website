import { NextResponse } from "next/server";
import { ownDraft } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { createNamed, deleteNamed, listNamed, requestedEngine, updateNamed } from "@/lib/scenario/store";
import { ownerOf, scenarioFail } from "@/lib/scenario/route-context";

export const dynamic = "force-dynamic";

/**
 * The participant's named scenarios (Engagement Method FR-41, task 032): up
 * to five, private to them like the working copy, the same on every device.
 * `GET ?engine=investor` lists them.
 */
export async function GET(request: Request) {
  const ctx = await investorRequest(request, { body: false, bucket: "scn-named", perMinute: 60, action: "read", resource: (a) => ownDraft(a) });
  if (ctx instanceof NextResponse) return ctx;
  const engine = await requestedEngine(ctx.access.campaign, new URL(request.url).searchParams.get("engine"));
  if (!engine) return investorFail(404, "Not found");
  try {
    return investorJson({ scenarios: await listNamed(ownerOf(ctx), engine) });
  } catch (err) {
    return scenarioFail(err, "named list");
  }
}

/** Save under a new name. Body: `{ engine, name, inputs }`. A sixth is a 409. */
export async function POST(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "scn-named", perMinute: 30, action: "write", resource: (a) => ownDraft(a) });
  if (ctx instanceof NextResponse) return ctx;
  const body = (ctx.body ?? {}) as { engine?: unknown; name?: unknown; inputs?: unknown };
  const engine = await requestedEngine(ctx.access.campaign, body.engine);
  if (!engine) return investorFail(404, "Not found");
  try {
    return investorJson({ ok: true, scenario: await createNamed(ownerOf(ctx), engine, body.name, body.inputs) });
  } catch (err) {
    return scenarioFail(err, "named save");
  }
}

/** Rename, or save the lab's inputs into it. Body: `{ engine, id, name?, inputs? }`. */
export async function PATCH(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "scn-named", perMinute: 60, action: "write", resource: (a) => ownDraft(a) });
  if (ctx instanceof NextResponse) return ctx;
  const body = (ctx.body ?? {}) as { engine?: unknown; id?: unknown; name?: unknown; inputs?: unknown };
  const engine = await requestedEngine(ctx.access.campaign, body.engine);
  if (!engine || typeof body.id !== "string") return investorFail(404, "Not found");
  if (body.name === undefined && body.inputs === undefined) return investorFail(400, "Nothing to change");
  try {
    return investorJson({ ok: true, ...(await updateNamed(ownerOf(ctx), engine, body.id, { name: body.name, inputs: body.inputs })) });
  } catch (err) {
    return scenarioFail(err, "named update");
  }
}

/** Delete one. Body: `{ engine, id }`. */
export async function DELETE(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "scn-named", perMinute: 30, action: "write", resource: (a) => ownDraft(a) });
  if (ctx instanceof NextResponse) return ctx;
  const body = (ctx.body ?? {}) as { engine?: unknown; id?: unknown };
  const engine = await requestedEngine(ctx.access.campaign, body.engine);
  if (!engine || typeof body.id !== "string") return investorFail(404, "Not found");
  try {
    await deleteNamed(ownerOf(ctx), engine, body.id);
    return investorJson({ ok: true });
  } catch (err) {
    return scenarioFail(err, "named delete");
  }
}
