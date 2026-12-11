#!/usr/bin/env -S npx tsx
// Convert saved investor-v4 scenarios to investor-v5 (BP-02 task 081, FR-77).
//
//   STORAGE_ACCOUNT_CONNECTION="..." npm run scenarios:convert-v5            (dry run: counts only, nothing written)
//   STORAGE_ACCOUNT_CONNECTION="..." npm run scenarios:convert-v5 -- --write (writes the v5 rows)
//   ... -- --program <slug>                                                    (one program only)
//
// Every investor working copy, named scenario and shared scenario is opened
// through the investor-v4 engine (over the program's v4 set, for rows saved
// under an older version), converted by the contract C4 mapping
// (src/lib/scenario/commercial/convert.ts), checked by the investor-v5 engine
// and written beside the original:
//
//   work:<contactId>:investor       ->  work:<contactId>:investor-v5
//   named:<contactId>:investor:<id> ->  named:<contactId>:investor-v5:<id>
//   snap:<id> (engine investor)     ->  snap:<convertedSnapId(id)> (engine investor-v5, outputs recalculated)
//
// The v4 rows are never changed. A row whose v5 copy exists is skipped, so a
// rerun writes nothing. Each v5 row records convertedFrom, convertedAt and the
// fee decline it dropped. Output is counts only: never an input, an output, a
// name or an id. Production runs only on Ralph's go-ahead.

import type { InvestorInputs } from "../src/lib/scenario/investor";

// Dynamic imports, as the other scripts use: the TypeScript modules load as CommonJS under tsx.
const { getTable } = await import("../src/lib/market/tables");
const { currentSet } = await import("../src/lib/scenario/assumption-sets");
const { investorEngine } = await import("../src/lib/scenario/investor");
const { investorV5Engine } = await import("../src/lib/scenario/investor-v5");
const { INVESTOR_V5_ENGINE_VERSION } = await import("../src/lib/scenario/commercial/types");
const { convertedSnapId, convertV4Inputs } = await import("../src/lib/scenario/commercial/convert");
const { packJson, unpackJson } = await import("../src/lib/scenario/store");

const args = process.argv.slice(2);
const write = args.includes("--write");
const only = args.includes("--program") ? args[args.indexOf("--program") + 1] : null;

type Row = { partitionKey: string; rowKey: string; engine?: string; engineVersion?: string } & Record<string, unknown>;
type Kind = "work" | "named" | "shared";
const counts: Record<Kind, Record<string, number>> = { work: {}, named: {}, shared: {} };
const tally = (k: Kind, what: string) => void (counts[k][what] = (counts[k][what] ?? 0) + 1);

/** The v5 row key for a v4 row, or null when the row is not an investor-v4 scenario. */
function target(row: Row): { kind: Kind; rowKey: string } | null {
  const work = /^work:([A-Za-z0-9_-]{1,64}):investor$/.exec(row.rowKey);
  if (work) return { kind: "work", rowKey: `work:${work[1]}:investor-v5` };
  const named = /^named:([A-Za-z0-9_-]{1,64}):investor:([0-9a-f]{8})$/.exec(row.rowKey);
  if (named) return { kind: "named", rowKey: `named:${named[1]}:investor-v5:${named[2]}` };
  const snap = /^snap:([0-9]{13}[0-9a-f]{8})$/.exec(row.rowKey);
  if (snap && row.engine === "investor") return { kind: "shared", rowKey: `snap:${convertedSnapId(snap[1])}` };
  return null;
}

const t = await getTable("scenarios");
if (!t) {
  console.error("Storage is not configured (STORAGE_ACCOUNT_CONNECTION).");
  process.exit(1);
}

const baselines = new Map<string, InvestorInputs | null>();
async function v4Baseline(program: string): Promise<InvestorInputs | null> {
  if (!baselines.has(program)) baselines.set(program, (await currentSet<InvestorInputs>(program, "investor").catch(() => null))?.inputs ?? null);
  return baselines.get(program)!;
}

async function exists(partitionKey: string, rowKey: string): Promise<boolean> {
  try {
    await t!.getEntity(partitionKey, rowKey);
    return true;
  } catch (err) {
    if ((err as { statusCode?: number }).statusCode === 404) return false;
    throw err;
  }
}

const now = new Date().toISOString();
for await (const row of t.listEntities<Row>()) {
  const to = target(row);
  if (!to) continue;
  const program = row.partitionKey.split(":")[0];
  if (only && program !== only) continue;
  if (await exists(row.partitionKey, to.rowKey)) {
    tally(to.kind, "already converted");
    continue;
  }
  // Open the v4 scenario as the lab would: through migrate, over the program's v4 set.
  let v4: InvestorInputs;
  try {
    const raw = unpackJson("inputs", row);
    const baseline = await v4Baseline(program);
    if (baseline) v4 = investorEngine.migrate(row.engineVersion ?? "", raw, baseline);
    else {
      investorEngine.validate(raw as InvestorInputs);
      v4 = raw as InvestorInputs;
    }
  } catch {
    tally(to.kind, "skipped: does not open on investor-v4");
    continue;
  }
  let converted: ReturnType<typeof convertV4Inputs>;
  try {
    converted = convertV4Inputs(v4);
    investorV5Engine.validate(converted.inputs);
  } catch {
    tally(to.kind, "skipped: does not pass investor-v5");
    continue;
  }
  if (converted.droppedFeeDecline > 0) tally(to.kind, "with a fee decline dropped");
  if (!write) {
    tally(to.kind, "would convert");
    continue;
  }
  // Every property but the packed inputs and outputs carries over; engine and version are v5.
  const carried = Object.fromEntries(Object.entries(row).filter(([k]) => !/^(inputs|outputs)(Parts|\d+)$/.test(k) && !["partitionKey", "rowKey", "etag", "timestamp", "odata.etag"].includes(k)));
  let entity: Record<string, unknown>;
  try {
    entity = {
    ...carried,
    partitionKey: row.partitionKey,
    rowKey: to.rowKey,
    engine: "investor-v5",
    engineVersion: INVESTOR_V5_ENGINE_VERSION,
    convertedFrom: row.rowKey,
    convertedFromVersion: row.engineVersion ?? "",
    convertedAt: now,
    droppedFeeDecline: converted.droppedFeeDecline,
    ...packJson("inputs", converted.inputs),
    ...(to.kind === "shared" ? packJson("outputs", investorV5Engine.calculate(converted.inputs)) : {}),
    };
  } catch {
    tally(to.kind, "skipped: too large to store");
    continue;
  }
  try {
    await t.createEntity(entity as { partitionKey: string; rowKey: string });
    tally(to.kind, "converted");
  } catch (err) {
    // Written by a concurrent run: counts as converted, never as a second copy.
    if ((err as { statusCode?: number }).statusCode === 409) tally(to.kind, "already converted");
    else {
      tally(to.kind, "failed to write");
    }
  }
}

console.log(`${write ? "Converted" : "Dry run (nothing written)"}${only ? ` for ${only}` : ""}:`);
for (const k of ["work", "named", "shared"] as Kind[]) {
  const c = Object.entries(counts[k]);
  console.log(`  ${k}: ${c.length ? c.map(([w, n]) => `${n} ${w}`).join(", ") : "none"}`);
}
