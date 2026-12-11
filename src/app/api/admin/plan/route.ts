import { NextResponse } from "next/server";
import { json, who } from "@/lib/market/admin-api";
import { planError, planRequest } from "@/lib/plan/api";
import { parseSource, seedPlan } from "@/lib/plan/seeding";
import { createPlan, listPlans } from "@/lib/plan/store";

export const dynamic = "force-dynamic";

/** The plans (Business Planning Lab, task 043). Records only; no figures. */
export async function GET(request: Request) {
  const ctx = await planRequest(request, { body: false });
  if (ctx instanceof NextResponse) return ctx;
  try {
    return json({ plans: await listPlans() });
  } catch (err) {
    return planError(err, "list");
  }
}

/** A new plan from the approved assumption set, the reference or another plan: { name, source }. */
export async function POST(request: Request) {
  const ctx = await planRequest(request, { body: true });
  if (ctx instanceof NextResponse) return ctx;
  const body = (ctx.body ?? {}) as { name?: unknown; source?: unknown };
  try {
    const seeded = await seedPlan(parseSource(body.source));
    const plan = await createPlan({ name: body.name, seed: seeded.seed, inputs: seeded.inputs, scenarios: seeded.scenarios }, who(ctx.principal));
    return json({ ...plan, warnings: seeded.warnings }, 201);
  } catch (err) {
    return planError(err, "create");
  }
}
