import { NextResponse } from "next/server";
import { adminRequest, fail, json, type AdminRequest } from "@/lib/market/admin-api";
import { staffCanReadPlans } from "./access";
import { PlanStoreError } from "./store";

/**
 * The checks every plan route runs (NFR-42): the admin role, same site for a
 * change, storage and a JSON body (adminRequest), plus the investor role or
 * the caller's own Business Plan access (2026-12-12), because a plan holds the
 * raise and salaries. Without either the route answers 404, so it does not
 * reveal that plans exist.
 */
export async function planRequest(request: Request, opts: { body: boolean }): Promise<AdminRequest | NextResponse> {
  const ctx = await adminRequest(request, opts);
  if (ctx instanceof NextResponse) return ctx;
  if (!(await staffCanReadPlans(ctx.principal))) return fail(404, "Not found");
  return ctx;
}

/** A store error as its response; anything else is logged by name only and answered 500. */
export function planError(err: unknown, action: string): NextResponse {
  if (err instanceof PlanStoreError) {
    return json({ error: err.message, code: err.code, ...(err.latestVersion !== undefined ? { latestVersion: err.latestVersion } : {}) }, err.status);
  }
  console.error(`[plan] ${action} failed:`, (err as Error).name);
  return fail(500, action === "save" || action === "create" ? "The plan was not saved" : "That could not be done; try again");
}
