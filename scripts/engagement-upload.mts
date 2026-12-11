#!/usr/bin/env -S npx tsx
// Upload an approved assumption set for a program's lab (Engagement Method
// FR-11, task 008). The figures never go in this repository.
//
//   STORAGE_ACCOUNT_CONNECTION="..." npm run engagement:upload -- <program> assumptions <file.json>
//   npm run engagement:upload -- <program> assumptions <file.json> --check     (check only, no upload)
//
// The file is one set, for example:
//
//   { "engine": "investor", "engineVersion": "investor-v4", "version": "2026-12-08",
//     "status": "unreconciled", "activationCase": "phased", "disclosure": "...",
//     "presets": [...], "reference": { "roles": [...], "indirect": [...] }, "inputs": { ... } }
//
// "engine" is investor, investor-dilution (staff only), investor-v5 (served to
// investors only once "status" is "reconciled" with "approvedAt") or member; a member set
// also names "audience": law or corporate. The set is checked with the
// engine before anything is written: every input present and in range, the
// engine version the site runs, presets that stay valid. It goes to
// private-investor/<program>/assumptions/<set>/<version>.json, and last
// current.json points the site at it (within five minutes).
//
// The connection string comes from the environment only and is never printed.
// Figures are never printed either: the script says what it stored, not what
// is in it. Get the connection string with:
//
//   az storage account show-connection-string -n stspaarkewebsite -g rg-spaarke-website --query connectionString -o tsv

import { readFile } from "node:fs/promises";
import type { SetEngine } from "../src/lib/scenario/assumption-sets";
import type { Audience } from "../src/lib/scenario/types";

// A dynamic import: tsx does not link named exports of the site's modules statically.
const { parseAssumptionSet, putAssumptionSet, SetError } = await import("../src/lib/scenario/assumption-sets");

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
const ENGINES: readonly SetEngine[] = ["investor", "investor-dilution", "investor-v5", "member"];

function fail(message: string, code = 2): never {
  console.error(`engagement-upload: ${message}`);
  process.exit(code);
}

const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const [program, what, file] = args.filter((a) => a !== "--check");
if (!program || what !== "assumptions" || !file) fail("usage: engagement-upload <program> assumptions <file.json> [--check]");
if (!SLUG_RE.test(program)) fail("the program must be a campaign slug");

let raw: unknown;
try {
  raw = JSON.parse(await readFile(file, "utf8"));
} catch (err) {
  fail(`could not read ${file} as JSON: ${(err as Error).message}`);
}
const r = raw as { engine?: unknown; audience?: unknown };
if (!ENGINES.includes(r.engine as SetEngine)) fail(`"engine" must be one of ${ENGINES.join(", ")}`);
const engine = r.engine as SetEngine;
const audience = engine === "member" ? (r.audience as Audience) : undefined;
if (engine === "member" && audience !== "law" && audience !== "corporate") fail('a member set needs "audience": "law" or "corporate"');

try {
  if (checkOnly) {
    const set = await parseAssumptionSet(raw, engine, audience);
    console.log(`ok: ${engine}${audience ? ` (${audience})` : ""} set ${set.version}, ${set.status}, passes the ${set.engineVersion} engine. Nothing uploaded.`);
  } else {
    if (!process.env.STORAGE_ACCOUNT_CONNECTION?.trim()) fail("set STORAGE_ACCOUNT_CONNECTION (see the comment at the top of this script)");
    const set = await putAssumptionSet(program, raw, engine, audience);
    console.log(`uploaded: ${program} ${engine}${audience ? ` (${audience})` : ""} set ${set.version}, ${set.status}; it is now current.`);
    if (set.status === "unreconciled") console.log("note: the lab shows an unreconciled banner until a reconciled version is uploaded.");
  }
} catch (err) {
  if (err instanceof SetError) fail(`the set was not accepted: ${err.message}`, 1);
  fail(`upload failed: ${(err as Error).message}`, 1);
}
