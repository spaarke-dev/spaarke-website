import { NextResponse } from "next/server";
import { adminStatus, readPrincipal } from "@/lib/market/principal";
import { canSeeInvestor } from "@/lib/market/visibility";
import type { StaffActor } from "@/lib/engagement/authorize";
import { assertCanSee, ReportNotFoundError } from "@/lib/reports/audience";
import { exhibitById } from "@/lib/reports/registry";
import { buildExhibitExport, exhibitPng, EXPORT_FORMATS, EXPORT_VARIANTS, type ExportFormat, type ExportVariant } from "@/components/reports/export";
import { ExportSourceError, servedSetSource, snapshotSource, type ExportSource } from "./source";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Static exhibit export (BP-03 task 014, contract L3, decision M18). Staff only.
 *
 *   GET /api/admin/reports/export
 *     ?exhibit=<exhibitId>[&version=N]
 *     &snapshot=<snapshotId>  | &set=current&program=<programSlug>
 *     &variant=card|exhibit|detailed   (default exhibit)
 *     &format=svg|png|json             (default svg)
 *
 * `snapshot=` renders a stored shared snapshot after `verifySnapshot` (409 if
 * its hashes do not reproduce, or it has none, or another engine made it).
 * `set=current` calculates the program's served investor set on its default
 * case, for staff testing until releases exist. Anyone but staff, and any
 * exhibit or variant the audience policy refuses, gets a 404.
 */

const HEADERS = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };

const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: HEADERS });
const notFound = () => fail(404, "Not found");

/** The staff actor behind the admin sign-in, as `actorFromRequest` builds it; null for anyone else. */
function staffActor(request: Request): StaffActor | null {
  const principal = readPrincipal(request.headers);
  if (principal && adminStatus(principal) === "ok" && canSeeInvestor(principal.roles)) return { kind: "staff", principal };
  return null;
}

export async function GET(request: Request) {
  const actor = staffActor(request);
  if (!actor) return notFound();

  const q = new URL(request.url).searchParams;
  const exhibitId = q.get("exhibit") ?? "";
  const rawVersion = q.get("version");
  const version = rawVersion === null ? undefined : Number(rawVersion);
  if (version !== undefined && (!Number.isInteger(version) || version < 1)) return fail(400, "A version is a positive whole number");
  const variant = (q.get("variant") ?? "exhibit") as ExportVariant;
  if (!EXPORT_VARIANTS.includes(variant)) return fail(400, `variant is one of ${EXPORT_VARIANTS.join(", ")}`);
  const format = (q.get("format") ?? "svg") as ExportFormat;
  if (!EXPORT_FORMATS.includes(format)) return fail(400, `format is one of ${EXPORT_FORMATS.join(", ")}`);

  const exhibit = exhibitById(exhibitId, version);
  if (!exhibit) return notFound();
  try {
    await assertCanSee(actor, exhibit, variant);
  } catch (err) {
    if (err instanceof ReportNotFoundError) return notFound();
    throw err;
  }

  const snapshot = q.get("snapshot");
  const set = q.get("set");
  if ((snapshot === null) === (set === null)) return fail(400, "Name either snapshot=<id> or set=current");
  if (set !== null && set !== "current") return fail(400, "set must be current");

  let source: ExportSource;
  try {
    source = snapshot !== null ? await snapshotSource(snapshot, exhibit.engine) : await servedSetSource(q.get("program") ?? "", exhibit.engine);
  } catch (err) {
    if (err instanceof ExportSourceError) return err.status === 404 ? notFound() : fail(err.status, err.message);
    throw err;
  }

  const { svg, sidecar } = await buildExhibitExport({
    exhibit,
    result: source.result,
    variant,
    identity: {
      scenarioLabel: source.scenarioLabel,
      ...(source.snapshotId ? { snapshotId: source.snapshotId } : {}),
      exhibitId: exhibit.exhibitId,
      exhibitVersion: exhibit.version,
      rendererVersion: "",
      asOf: source.asOf,
      versionLine: source.versionLine,
    },
    inputHash: source.inputHash,
    outputHash: source.outputHash,
  });

  const name = `${exhibit.exhibitId}-v${exhibit.version}-${variant}-${source.snapshotId ?? "current"}`;
  if (format === "json") return NextResponse.json(sidecar, { headers: HEADERS });
  if (format === "svg") {
    return new NextResponse(svg, {
      headers: { ...HEADERS, "Content-Type": "image/svg+xml; charset=utf-8", "Content-Disposition": `inline; filename="${name}.svg"` },
    });
  }
  const png = await exhibitPng(svg);
  return new NextResponse(new Uint8Array(png), {
    headers: { ...HEADERS, "Content-Type": "image/png", "Content-Disposition": `inline; filename="${name}.png"` },
  });
}
