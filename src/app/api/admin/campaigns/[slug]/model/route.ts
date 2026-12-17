import { NextResponse } from "next/server";
import { fail, json, raiseRequest, who } from "@/lib/market/admin-api";
import { audit } from "@/lib/market/audit";
import { publishToOpenRaises } from "@/lib/market/investor-setup-copy";
import { canApprove } from "@/lib/plan/approval";
import { clearSetCache, currentSet, listSetVersions, parseAssumptionSet, putAssumptionSet, SetError, type AssumptionSet } from "@/lib/scenario/assumption-sets";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { versionLabel } from "@/lib/scenario/versions";
import {
  applyModelWorkbook,
  buildModelWorkbook,
  casesOf,
  headlineImpact,
  modelChanges,
  nextSetVersion,
  readModelWorkbook,
  WorkbookError,
  type V5Set,
} from "@/lib/reports/model-workbook";
import { XLSX_CONTENT_TYPE } from "@/lib/reports/table-export";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ slug: string }> };

const MAX_BYTES = 5 * 1024 * 1024;
const HEADERS = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };

/** The live investor-v5 set, read past the five-minute cache so a check never compares against a stale copy. */
async function liveSet(slug: string): Promise<AssumptionSet<InvestorV5Inputs> | null> {
  clearSetCache();
  return currentSet(slug, "investor-v5");
}

const today = () => new Date().toISOString().slice(0, 10);

/**
 * The financial model workbook (Ralph, 2026-12-15). Staff with the investor
 * role, on a raise campaign; anyone else gets a 404.
 *
 *   GET  /api/admin/campaigns/<slug>/model
 *        The workbook, generated now from the live set: assumptions to edit
 *        and the results of the Plan, Downside and Upside Cases.
 *
 *   POST /api/admin/campaigns/<slug>/model   (multipart: file, action)
 *        action=check    reads the workbook and returns every change and the
 *                        headline effect on each case. Saves nothing.
 *        action=publish  the same, then saves the changes as a new approved
 *                        set version that investors see at their next page
 *                        load. Approvers only (PLAN_APPROVERS); `confirm` must
 *                        repeat the number of changes the person reviewed, and
 *                        the workbook must come from the live version.
 *                        The same version is then put on every other open
 *                        raise campaign, staff test campaigns ("uat-...")
 *                        aside (Ralph, 2026-12-17); a publish on a staff test
 *                        campaign stays there.
 */
export async function GET(request: Request, { params }: Ctx) {
  const { slug } = await params;
  const ctx = await raiseRequest(request, slug, { body: false });
  if (ctx instanceof NextResponse) return ctx;
  const set = await liveSet(ctx.campaign.slug);
  if (!set) return fail(404, "This program has no current model set");
  const asOf = new Date().toISOString();
  let payload: Buffer;
  try {
    payload = await buildModelWorkbook(set, { campaignName: ctx.campaign.name, versionLine: versionLabel(set.engineVersion, set), asOf });
  } catch (err) {
    console.error("[model] workbook build failed:", (err as Error).message);
    return fail(500, "The workbook was not generated. Please try again.");
  }
  await audit({ who: who(ctx.principal), action: "model.workbook-download", entity: "campaign", entityId: ctx.campaign.slug, after: { version: set.version } }).catch(
    (err: Error) => console.warn("[model] audit failed:", err.name),
  );
  return new NextResponse(new Uint8Array(payload), {
    status: 200,
    headers: {
      ...HEADERS,
      "Content-Type": XLSX_CONTENT_TYPE,
      "Content-Disposition": `attachment; filename="spaarke-model-${set.version}.xlsx"`,
    },
  });
}

export async function POST(request: Request, { params }: Ctx) {
  const { slug } = await params;
  const ctx = await raiseRequest(request, slug, { body: false });
  if (ctx instanceof NextResponse) return ctx;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "Send the workbook as a file upload");
  }
  const file = form.get("file");
  const action = form.get("action");
  if (action !== "check" && action !== "publish") return fail(400, "action is check or publish");
  if (!(file instanceof Blob) || file.size === 0) return fail(400, "Choose the workbook to upload");
  if (file.size > MAX_BYTES) return fail(413, "The workbook is larger than 5 MB");

  const source = await liveSet(ctx.campaign.slug);
  if (!source) return fail(404, "This program has no current model set");

  let values;
  try {
    values = await readModelWorkbook(Buffer.from(await file.arrayBuffer()));
  } catch (err) {
    if (err instanceof WorkbookError) return json({ ok: false, problems: err.problems }, 422);
    throw err;
  }
  const stale = values.sourceVersion !== source.version;

  let versions: string[];
  try {
    versions = await listSetVersions(ctx.campaign.slug, "investor-v5");
  } catch (err) {
    console.error("[model] version list failed:", (err as Error).message);
    return fail(503, "The model store is not available right now");
  }
  const version = nextSetVersion(today(), versions);
  const raw = applyModelWorkbook(source, values, { version, approvedAt: today() });
  let next: V5Set;
  try {
    next = (await parseAssumptionSet(raw, "investor-v5")) as V5Set;
  } catch (err) {
    // The engine's message names an input, never a value.
    if (err instanceof SetError) return json({ ok: false, problems: [err.message] }, 422);
    throw err;
  }

  const changes = modelChanges(source, next);
  const impact = casesOf(next).map((caseId) => ({ caseId, rows: headlineImpact(source, next, caseId) }));
  const mayPublish = canApprove(ctx.principal);
  const summary = { ok: true, sourceVersion: values.sourceVersion, liveVersion: source.version, stale, nextVersion: version, changes, impact, mayPublish };

  if (action === "check") return json(summary);

  if (!mayPublish) return fail(403, "Only a plan approver can publish model changes");
  if (stale) return fail(409, `This workbook was made from version ${values.sourceVersion}; the live model is now ${source.version}. Download a fresh workbook and make the changes again.`);
  if (!changes.length) return fail(400, "The workbook changes nothing");
  if (Number(form.get("confirm")) !== changes.length) return fail(409, "The changes differ from the ones you reviewed. Check the workbook again before publishing.");

  try {
    await putAssumptionSet(ctx.campaign.slug, raw, "investor-v5");
  } catch (err) {
    if (err instanceof SetError) return fail(409, err.message);
    console.error("[model] publish failed:", (err as Error).message);
    return fail(500, "The model was not published");
  }
  clearSetCache();
  await audit({
    who: who(ctx.principal),
    action: "model.publish",
    entity: "campaign",
    entityId: ctx.campaign.slug,
    before: { version: source.version },
    // Which inputs changed, never their values (figures stay out of logs).
    after: { version, changes: changes.length, inputs: [...new Set(changes.map((c) => c.key))].join(" ").slice(0, 900) },
  }).catch((err: Error) => console.warn("[model] audit failed:", err.name));
  // Every open investor campaign shows the same model, so a new batch never goes out on an old one.
  const sync = await publishToOpenRaises(ctx.campaign.slug, raw, "investor-v5", version, who(ctx.principal));
  return json({ ...summary, published: version, appliedTo: [{ slug: ctx.campaign.slug, name: ctx.campaign.name }, ...sync.applied], failedOn: sync.failed });
}
