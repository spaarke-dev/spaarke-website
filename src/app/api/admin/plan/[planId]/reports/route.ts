import { NextResponse } from "next/server";
import { fail, json } from "@/lib/market/admin-api";
import { planError, planRequest } from "@/lib/plan/api";
import { ComparabilityError } from "@/lib/plan/compare";
import { buildReports } from "@/lib/plan/reports";
import { loadResultSet } from "@/lib/plan/results";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ planId: string }> };

/**
 * The report catalogue for a saved version and scenario (?version=N&scenario=id):
 * each report's tables by id, title and size, without their figures.
 */
export async function GET(request: Request, { params }: Params) {
  const ctx = await planRequest(request, { body: false });
  if (ctx instanceof NextResponse) return ctx;
  const { planId } = await params;
  const q = new URL(request.url).searchParams;
  const version = q.get("version") === null ? undefined : Number(q.get("version"));
  if (version !== undefined && !Number.isInteger(version)) return fail(400, "A version is a whole number");
  try {
    const set = await loadResultSet(planId, { version, scenarioId: q.get("scenario") ?? undefined });
    return json({
      plan: { planId: set.plan.planId, name: set.plan.name, version: set.plan.version, inputHash: set.plan.inputHash },
      scenario: set.scenario?.id ?? null,
      reports: buildReports(set).map((r) => ({ id: r.id, title: r.title, description: r.description, tables: r.tables.map((t) => ({ id: t.id, title: t.title, rows: t.rows.length, columns: t.columns.length })) })),
    });
  } catch (err) {
    if (err instanceof ComparabilityError) return fail(409, err.message);
    return planError(err, "report");
  }
}
