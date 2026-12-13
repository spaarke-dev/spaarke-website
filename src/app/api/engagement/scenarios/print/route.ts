import { NextResponse } from "next/server";
import { ownOrganization } from "@/lib/engagement/authorize";
import { investorFail, investorJson, investorRequest } from "@/lib/market/investor-api";
import { requestedEngine, shareScenario } from "@/lib/scenario/store";
import { ownerOf, scenarioFail } from "@/lib/scenario/route-context";
import { isPrintMode, printAddress, printRecord } from "@/lib/reports/print-plan";
import { RENDERER_VERSION } from "@/components/reports/ExhibitView";

export const dynamic = "force-dynamic";

/**
 * Store a Print Analysis (BP-03 task 051). Body: `{ engine, inputs, mode,
 * selection? }`. The scenario is stored first as an exploratory snapshot
 * (makeSnapshot, through the shared snapshot rows), with the mode, the
 * exhibit versions the investor print shows and the renderer version; the
 * outputs are calculated here, never taken from the browser. The answer is
 * the snapshot id and the print page's address. The stored print is the
 * participant's own: it is not listed with the scenarios shared in the
 * engagement, and only its author can open it.
 */
export async function POST(request: Request) {
  const ctx = await investorRequest(request, { body: true, bucket: "scn-print", perMinute: 10, action: "share", resource: (a) => ownOrganization(a) });
  if (ctx instanceof NextResponse) return ctx;
  const body = (ctx.body ?? {}) as { engine?: unknown; inputs?: unknown; mode?: unknown; selection?: unknown };
  const engine = await requestedEngine(ctx.access.campaign, body.engine);
  if (!engine) return investorFail(404, "Not found");
  if (engine.engine !== "investor-v5") return investorFail(400, "Print Analysis needs the current model");
  if (!isPrintMode(body.mode)) return investorFail(400, "Choose Executive, Standard or Detailed");
  try {
    const s = await shareScenario(ownerOf(ctx), engine, body.inputs, new Date(), undefined, {
      kind: "print",
      selection: body.selection,
      print: printRecord(body.mode, "investor", RENDERER_VERSION),
    });
    return investorJson({ ok: true, snapshot: { id: s.id, asOf: s.lineage.asOf, url: printAddress(s.id) } });
  } catch (err) {
    return scenarioFail(err, "print");
  }
}
