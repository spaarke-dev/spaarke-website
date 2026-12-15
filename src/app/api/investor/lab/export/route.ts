import { NextResponse } from "next/server";
import { introductory, type Actor, type StaffActor } from "@/lib/engagement/authorize";
import { hashIp } from "@/lib/ip-hash";
import { fail as adminFail, sameSite } from "@/lib/market/admin-api";
import { audit } from "@/lib/market/audit";
import { investorFail, investorRequest } from "@/lib/market/investor-api";
import { adminStatus, readPrincipal } from "@/lib/market/principal";
import { canSeeInvestor } from "@/lib/market/visibility";
import { checkRateLimit } from "@/lib/rate-limit";
import { audiencesFor, serverAudienceContext } from "@/lib/reports/audience";
import { snapshotInputHash } from "@/lib/reports/snapshot";
import { planExport } from "@/lib/reports/table-export-plan";
import {
  cleanLabel,
  CSV_CONTENT_TYPE,
  exportFileName,
  TABLE_EXPORT_FORMATS,
  tablesToCsv,
  tablesToWorkbook,
  XLSX_CONTENT_TYPE,
  type TableExportFormat,
} from "@/lib/reports/table-export";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { calculate, migrate } from "@/lib/scenario/investor-v5";
import { INVESTOR_V5_ENGINE_VERSION } from "@/lib/scenario/commercial/types";
import { servedInvestorLab } from "@/lib/scenario/served";
import { participantFeatures } from "@/lib/engagement/features";
import { getCampaign, type Campaign } from "@/lib/market/campaigns";
import { versionLabel } from "@/lib/scenario/versions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * CSV and XLSX export of a report's supporting data tables (BP-03 task 104).
 *
 *   POST /api/investor/lab/export
 *   { inputs, reportId?, tableIds?, format: "csv" | "xlsx", scenarioLabel, program? }
 *
 * The caller is an investor participant (session cookie) or staff (admin
 * sign-in; `program` names the investor program whose served set to use).
 * The posted inputs are merged over the served investor-v5 set and checked
 * by the engine (`migrate`, as the scenario store does), then recalculated
 * here; no figure is taken from the browser. Tables come from `planExport`:
 * a table outside the caller's audiences is a 403, never dropped silently.
 * The export is audited by program, report, table ids and input hash only.
 */

const PROGRAM_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
const PER_MINUTE = 10;
const HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" };

type Body = { inputs?: unknown; reportId?: unknown; tableIds?: unknown; format?: unknown; scenarioLabel?: unknown; program?: unknown };

/** The staff actor behind the admin sign-in, as `actorFromRequest` builds it; null for anyone else. */
function staffActor(request: Request): StaffActor | null {
  const principal = readPrincipal(request.headers);
  if (principal && adminStatus(principal) === "ok" && canSeeInvestor(principal.roles)) return { kind: "staff", principal };
  return null;
}

type Caller = { actor: Actor; body: Body; campaign: Pick<Campaign, "kind" | "slug"> | null; who: string; entityId: string };

async function callerFor(request: Request): Promise<Caller | NextResponse> {
  const staff = staffActor(request);
  if (staff) {
    if (!sameSite(request.headers)) return adminFail(403, "Cross-site request refused");
    const ipHash = hashIp(request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown");
    if (!checkRateLimit(ipHash, { bucket: "staff-lab-export", max: PER_MINUTE }).allowed) return adminFail(429, "Too many requests. Please wait a minute and try again.");
    if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return adminFail(415, "Send JSON");
    let body: Body;
    try {
      body = ((await request.json()) ?? {}) as Body;
    } catch {
      return adminFail(400, "The request was not valid");
    }
    const programSlug = typeof body.program === "string" && PROGRAM_RE.test(body.program) ? body.program : "";
    if (!programSlug) return adminFail(400, "Name the investor program");
    const who = staff.principal.userDetails || staff.principal.userId;
    let campaign: Campaign | null = null;
    try {
      campaign = await getCampaign(programSlug);
    } catch (err) {
      console.error("[reports] table export program read failed:", (err as Error).name);
      return adminFail(503, "This is not available right now");
    }
    return { actor: staff, body, campaign, who, entityId: programSlug };
  }
  // A participant: the same session, same-site, rate limit and authorize steps as every investor route.
  const ctx = await investorRequest(request, { body: true, bucket: "lab-export", perMinute: PER_MINUTE, action: "read", resource: (a) => introductory(a.access) });
  if (ctx instanceof NextResponse) return ctx;
  return {
    actor: ctx.actor,
    body: (ctx.body ?? {}) as Body,
    campaign: ctx.access.campaign,
    who: `participant:${ctx.access.member.contactId}`,
    entityId: `${ctx.access.campaign.slug}/${ctx.actor.engagement.id}`,
  };
}

export async function POST(request: Request) {
  const caller = await callerFor(request);
  if (caller instanceof NextResponse) return caller;
  const { actor, body } = caller;

  const format = body.format as TableExportFormat;
  if (!TABLE_EXPORT_FORMATS.includes(format)) return investorFail(400, "Choose CSV or Excel");

  const held = await audiencesFor(actor, serverAudienceContext());
  const plan = planExport<InvestorV5Outputs>({ held, reportId: body.reportId, tableIds: body.tableIds });
  if (!plan.ok) return investorFail(plan.status, plan.error);

  if (!caller.campaign) return investorFail(404, "No such program");
  // Not when an admin hid the lab for the campaign or the engagement (features.ts).
  if (actor.kind === "participant" && !participantFeatures(actor).lab) return investorFail(404, "The Scenario Lab is not part of this workspace");
  // The served lab applies the approval gate: v5 only once Ralph approves its set (BP-02 FR-80).
  let lab: Awaited<ReturnType<typeof servedInvestorLab>>;
  try {
    lab = await servedInvestorLab(caller.campaign);
  } catch (err) {
    console.error("[reports] table export set load failed:", (err as Error).name);
    return investorFail(503, "This is not available right now");
  }
  if (!lab) return investorFail(404, "No such program");
  if (lab.edition !== "v5") return investorFail(409, "Data tables need the current model");
  const set = lab.set;

  if (!body.inputs || typeof body.inputs !== "object" || Array.isArray(body.inputs)) return investorFail(400, "Send the scenario's inputs");
  let inputs;
  try {
    inputs = migrate(INVESTOR_V5_ENGINE_VERSION, body.inputs, set.inputs);
  } catch (err) {
    // The engine's message names a field, never a value.
    return investorFail(400, (err as Error).message);
  }

  const result = calculate(inputs);
  const asOf = new Date().toISOString();
  const inputHash = snapshotInputHash(inputs);
  const meta = {
    scenarioLabel: cleanLabel(body.scenarioLabel),
    versionLine: versionLabel(set.engineVersion, set),
    engineVersion: set.engineVersion,
    asOf,
    inputHash,
    ...(plan.reportTitle ? { reportTitle: plan.reportTitle } : {}),
  };

  let payload: BodyInit;
  try {
    payload = format === "csv" ? tablesToCsv(plan.tables, result, meta) : new Uint8Array(await tablesToWorkbook(plan.tables, result, meta));
  } catch (err) {
    console.error("[reports] table export build failed:", (err as Error).name);
    return investorFail(500, "The export did not complete. Please try again.");
  }

  await audit({
    who: caller.who,
    action: "reports.table-export",
    entity: "scenario",
    entityId: caller.entityId,
    after: { format, report: plan.reportId, tables: plan.tables.map((t) => `${t.tableId}@${t.version}`).join(" "), inputHash: inputHash.slice(0, 16) },
  }).catch((err: Error) => console.warn("[reports] table export audit failed:", err.name));

  return new NextResponse(payload, {
    status: 200,
    headers: {
      ...HEADERS,
      "Content-Type": format === "csv" ? CSV_CONTENT_TYPE : XLSX_CONTENT_TYPE,
      "Content-Disposition": `attachment; filename="${exportFileName(plan.reportId, asOf, format)}"`,
    },
  });
}
