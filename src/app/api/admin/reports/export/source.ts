/**
 * SERVER-ONLY. Where a static export's result comes from (BP-03 task 014):
 * a stored snapshot, verified against its hashes, or the served assumption
 * set calculated now (staff testing until releases exist, L4).
 *
 * Only investor-v5 exhibits export today; the exhibit names its engine and a
 * snapshot from another engine is refused, never converted.
 */
import { getCampaign } from "@/lib/market/campaigns";
import { getTable } from "@/lib/market/tables";
import { unpackJson } from "@/lib/scenario/pack";
import { servedInvestorLab } from "@/lib/scenario/served";
import { calculate, INVESTOR_V5_ENGINE_VERSION, type InvestorV5Inputs, type InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { versionLabel } from "@/lib/scenario/versions";
import { outputHash, readLineage, snapshotInputHash, verifySnapshot } from "@/lib/reports/snapshot";

/** A result ready to render, with its hashes and identity fields. */
export type ExportSource = {
  result: InvestorV5Outputs;
  inputHash: string;
  outputHash: string;
  snapshotId?: string;
  scenarioLabel: string;
  asOf: string;
  versionLine: string;
};

/** Why a source could not be produced: the route maps `status` to the response. */
export class ExportSourceError extends Error {
  constructor(
    readonly status: 400 | 404 | 409 | 503,
    message: string,
  ) {
    super(message);
    this.name = "ExportSourceError";
  }
}

/** Shared-scenario row ids (scenario/store.ts `snapId`). */
export const SNAPSHOT_ID_RE = /^[0-9]{13}[0-9a-f]{8}$/;
const PROGRAM_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;

const day = (iso: string | null | undefined): string => (iso ? iso.slice(0, 10) : new Date().toISOString().slice(0, 10));

/**
 * A stored shared snapshot by id, from any engagement (staff only: the route
 * checks before calling). Refused with 409 when it has no hashes (written
 * before L2), was saved under another engine version, or does not reproduce
 * its hashes on this engine (`verifySnapshot`).
 */
export async function snapshotSource(snapshotId: string, engine: string): Promise<ExportSource> {
  if (!SNAPSHOT_ID_RE.test(snapshotId)) throw new ExportSourceError(400, "Invalid snapshot id");
  const t = await getTable("scenarios");
  if (!t) throw new ExportSourceError(503, "Snapshots are not available right now");
  let row: Record<string, unknown> | null = null;
  for await (const r of t.listEntities<Record<string, unknown>>({ queryOptions: { filter: `RowKey eq 'snap:${snapshotId}'` } })) {
    row = r;
    break;
  }
  if (!row) throw new ExportSourceError(404, "Not found");
  if (row.engine !== engine || engine !== "investor-v5") throw new ExportSourceError(409, `This snapshot was calculated by ${String(row.engine)}; the exhibit reads ${engine}`);
  if (row.engineVersion !== INVESTOR_V5_ENGINE_VERSION) throw new ExportSourceError(409, "This snapshot was saved under another engine version; re-run it as a new snapshot first");
  const lineage = readLineage(row);
  if (!lineage.inputHash || !lineage.outputHash) throw new ExportSourceError(409, "This snapshot has no stored hashes, so it cannot be verified");
  const inputs = unpackJson("inputs", row) as InvestorV5Inputs;
  const stored = { inputs, inputHash: lineage.inputHash, outputHash: lineage.outputHash };
  if (!verifySnapshot(stored, calculate)) throw new ExportSourceError(409, "This snapshot does not reproduce its stored hashes");
  // The scenario's own title; never the author's name, which an exported slide would carry.
  const title = typeof row.title === "string" && row.title ? row.title : "Shared scenario";
  return {
    // Verified: the stored outputs and a recalculation hash the same, so render the recalculation.
    result: calculate(inputs),
    inputHash: lineage.inputHash,
    outputHash: lineage.outputHash,
    snapshotId,
    scenarioLabel: title,
    asOf: day(lineage.asOf),
    versionLine: versionLabel(INVESTOR_V5_ENGINE_VERSION, { modelVersion: lineage.modelVersion ?? undefined, version: lineage.setId ?? undefined }),
  };
}

/** The program's served investor set, opened on its default case and calculated now. */
export async function servedSetSource(programSlug: string, engine: string): Promise<ExportSource> {
  if (!PROGRAM_RE.test(programSlug)) throw new ExportSourceError(400, "Invalid program");
  const campaign = await getCampaign(programSlug);
  if (!campaign) throw new ExportSourceError(404, "Not found");
  const lab = await servedInvestorLab(campaign);
  if (!lab) throw new ExportSourceError(409, "This program has no served investor set");
  if (lab.edition !== "v5" || engine !== "investor-v5") throw new ExportSourceError(409, `The served set is not calculated by ${engine}`);
  const inputs = lab.opening;
  const result = calculate(inputs);
  const preset = (lab.set.presets ?? []).find((p) => p.id === lab.set.defaultPreset);
  return {
    result,
    inputHash: snapshotInputHash(inputs),
    outputHash: outputHash(result),
    scenarioLabel: preset ? `Served set, ${preset.label}` : "Served set",
    asOf: day(new Date().toISOString()),
    versionLine: versionLabel(INVESTOR_V5_ENGINE_VERSION, lab.set),
  };
}
