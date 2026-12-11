import { NextResponse } from "next/server";
import { fail, who } from "@/lib/market/admin-api";
import { audit } from "@/lib/market/audit";
import { planError, planRequest } from "@/lib/plan/api";
import { ComparabilityError } from "@/lib/plan/compare";
import { exportFilename, toCsv } from "@/lib/plan/csv";
import { findTable } from "@/lib/plan/reports";
import { loadResultSet } from "@/lib/plan/results";
import { buildWorkbook, XLSX_CONTENT_TYPE } from "@/lib/plan/xlsx";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ planId: string }> };

const TABLE_RE = /^[a-z][a-z0-9-]{0,60}$/;

/**
 * One report table as CSV (?table=<id>&format=csv), or the whole values-only
 * workbook (?format=xlsx), each with [&version=N][&scenario=id].
 * The server recalculates the saved version; the export is audited by plan,
 * version, table and hash only.
 */
export async function GET(request: Request, { params }: Params) {
  const ctx = await planRequest(request, { body: false });
  if (ctx instanceof NextResponse) return ctx;
  const { planId } = await params;
  const q = new URL(request.url).searchParams;
  const table = q.get("table") ?? "";
  const format = q.get("format") ?? "csv";
  if (format !== "csv" && format !== "xlsx") return fail(400, "Choose CSV or XLSX");
  if (format === "csv" && !TABLE_RE.test(table)) return fail(400, "Name a report table");
  const version = q.get("version") === null ? undefined : Number(q.get("version"));
  if (version !== undefined && !Number.isInteger(version)) return fail(400, "A version is a whole number");
  try {
    const set = await loadResultSet(planId, { version, scenarioId: q.get("scenario") ?? undefined });
    if (format === "xlsx") {
      const body = await buildWorkbook(set);
      await audit({
        who: who(ctx.principal),
        action: "plan.export",
        entity: "plan",
        entityId: `${planId}:v${set.plan.version}`,
        after: { format: "xlsx", table: "workbook", scenario: set.scenario?.id ?? "base", inputHash: set.plan.inputHash },
      });
      return new NextResponse(new Uint8Array(body), {
        status: 200,
        headers: {
          "Content-Type": XLSX_CONTENT_TYPE,
          "Content-Disposition": `attachment; filename="${exportFilename(set.plan, "workbook", set.scenario?.id ?? null, "xlsx")}"`,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    const t = findTable(set, table);
    if (!t) return fail(404, "No such report table");
    await audit({
      who: who(ctx.principal),
      action: "plan.export",
      entity: "plan",
      entityId: `${planId}:v${set.plan.version}`,
      after: { format: "csv", table, scenario: set.scenario?.id ?? "base", inputHash: set.plan.inputHash },
    });
    const name = exportFilename(set.plan, table, set.scenario?.id ?? null);
    return new NextResponse(toCsv(t), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof ComparabilityError) return fail(409, err.message);
    return planError(err, "export");
  }
}
