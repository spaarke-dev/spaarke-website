// Investor raise admin from the command line: the steps the admin pages take,
// for the admin skills in .claude/skills (campaign-create-new,
// campaign-create-emails, update-pitch-materials, campaign-health-check,
// investor-follow-up). Each command calls the same library functions as the
// admin pages, so the same rules and audit entries apply.
//
//   npx tsx scripts/raise-admin.mts <command> [args] [--yes] [--who "<name>"]
//
// Read-only (never writes):
//   status [<slug>]                  every open raise campaign (or one): model, releases,
//                                    deck, files, texts and members; exits 1 on a problem
//   pipeline <slug>                  each member's stage, fit, open requests and status
//   material-get <slug> <name> [--out <file>]
//                                    one investor text as investors see it
//
// Writes (preview only, unless --yes):
//   create <slug> --name "<name>" [--notes ".."] [--start YYYY-MM-DD] [--end YYYY-MM-DD] [--utm ".."]
//                                    a raise campaign, investor role only, with the investor stages
//   copy-setup <from> <to>           model sets, deck, photo, slides and texts (approval kept)
//   publish-releases <slug>          publish the live model to both investor audiences
//   add-members <slug> --file <csv> [--group ".."]
//                                    CSV with Email and optional Name (or First name, Last name),
//                                    Organization, Job title, LinkedIn, Group; missing contacts
//                                    are created first (kind investor, investor role only)
//   codes <slug>                     give uncoded members a code and their personal link
//   links <slug> --out <file.csv>    the links export (Personal link first), for build_eml.py
//                                    and personalize.py; audited like the admin export
//   material-set <slug> <name> --file <file> [--approve]
//                                    save an investor text (a draft unless --approve)
//
// The connection string comes from the environment only and is never printed:
//   STORAGE_ACCOUNT_CONNECTION="$(az storage account show-connection-string -n stspaarkewebsite -g rg-spaarke-website -o tsv)"
//
// Every write names who asked in the audit log (default "claude (asked by Ralph)").
// Writes reach production: run them only after Ralph approves that step.
// The output can hold names and emails; it never prints figures from a set.

/* eslint-disable @typescript-eslint/no-explicit-any -- the site's libraries are loaded dynamically, as in check-engagement.mts */
import { readFileSync, writeFileSync } from "node:fs";

const imp = async (p: string) => {
  const m = await import(p);
  return (m.default ?? m) as Record<string, any>;
};

const argv = process.argv.slice(2);
const command = argv[0];
const VALUE_FLAGS = new Set(["--name", "--notes", "--start", "--end", "--utm", "--file", "--group", "--out", "--who"]);
const positional: string[] = [];
for (let i = 1; i < argv.length; i++) {
  if (VALUE_FLAGS.has(argv[i])) i++;
  else if (!argv[i].startsWith("--")) positional.push(argv[i]);
}
function opt(name: string): string | undefined {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
}
const yes = argv.includes("--yes");
const who = opt("who") ?? "claude (asked by Ralph)";
const ROLES = ["authenticated", "admin", "investor"];
// Texts the page does without: an empty tagline uses the home page's line, empty fit
// questions keep the standard wording, and no career highlights leaves that block out.
const OPTIONAL_TEXTS = new Set(["tagline", "fit_questions", "founder_highlights"]);
const PRINCIPAL = { userId: "claude", userDetails: who, identityProvider: "claude", roles: ROLES };

function fail(msg: string, code = 2): never {
  console.error(`raise-admin: ${msg}`);
  process.exit(code);
}
function need<T>(v: T | undefined | null, what: string): T {
  if (v === undefined || v === null || v === "") fail(`missing ${what}`);
  return v as T;
}
function preview(lines: string[]): boolean {
  for (const l of lines) console.log(l);
  if (!yes) console.log("\nPreview only. Add --yes to do it.");
  return yes;
}

if (!process.env.STORAGE_ACCOUNT_CONNECTION?.trim()) fail("STORAGE_ACCOUNT_CONNECTION is not set");

const camp = await imp("@/lib/market/campaigns");

async function raise(slug: string) {
  const c = await camp.getCampaign(slug);
  if (!c) fail(`no campaign ${slug}`);
  if (c.kind !== "raise") fail(`${slug} is not an investor raise campaign`);
  return c;
}

// ---------------------------------------------------------------------------

async function status(only?: string) {
  const sets = await imp("@/lib/scenario/assumption-sets");
  const files = await imp("@/lib/market/investor-files");
  const decks = await imp("@/lib/reports/deck-versions");
  const rel = await imp("@/lib/reports/releases");
  const resolve = await imp("@/app/admin/reports/releases/resolve");
  const rs = await imp("@/lib/reports/release-status");
  const mat = await imp("@/lib/market/investor-material");
  const setup = await imp("@/lib/market/investor-setup-copy");
  const crypto = await import("node:crypto");

  const all = (await camp.listCampaigns()).filter((c: any) => c.kind === "raise" && !c.closedAt);
  const list = only ? [await raise(only)] : all;
  const relDeps = rel.blobReleaseStore() ? { store: rel.blobReleaseStore() } : null;
  const deckStore = decks.blobDeckStore();
  const problems: string[] = [];
  const textHash = new Map<string, Map<string, string>>(); // name -> slug -> hash

  for (const c of list) {
    const p = (msg: string) => problems.push(`${c.slug}: ${msg}`);
    const test = setup.isStaffTestCampaign(c.slug);
    console.log(`\n== ${c.name} (${c.slug})${test ? " [staff test]" : ""}`);
    if (c.visibility !== "investor") p("visible to all admins, not investor role only");

    const v5 = await sets.currentSet(c.slug, "investor-v5");
    const v4 = await sets.currentSet(c.slug, "investor");
    const dil = await sets.currentSet(c.slug, "investor-dilution");
    const approved = v5 ? sets.isApprovedV5(v5) : false;
    console.log(`  model     v5 ${v5 ? `${v5.version} (${approved ? "approved, served" : "NOT approved"})` : "none"}; v4 ${v4?.version ?? "none"}; dilution ${dil?.version ?? "none"}`);
    if (!v5) p("no investor-v5 model set");
    else if (!approved) p("investor-v5 set is not approved, so investors get the v4 model");

    const live = await resolve.liveModel(c);
    for (const audience of ["investor", "investor-plan"]) {
      const { release, pinned } = relDeps ? await resolve.publishedWithSet(relDeps, c.slug, audience) : { release: null, pinned: null };
      const st = rs.releaseStatus(release, pinned, live);
      console.log(`  release   ${audience.padEnd(13)} ${st.state.padEnd(7)} ${release?.releaseId ?? "-"}`);
      if (st.state === "none") p(`no release for ${audience}: investors see the live model's default case`);
      if (st.state === "behind") p(`${audience} release is behind the live model`);
      if (st.state === "other") p(`${audience} release is not on the live model's default case`);
    }

    const deck = await files.fileInfo(c.slug, "deck");
    const photo = await files.fileInfo(c.slug, "photo");
    const pub = deckStore ? await decks.publishedDeck({ store: deckStore }, c.slug) : null;
    console.log(`  deck      slides ${pub ? `${pub.pointer.version} (${pub.manifest.slides?.length ?? "?"} slides)` : "none"}; pdf ${deck ? deck.uploadedAt?.slice(0, 10) : "none"}; photo ${photo ? "yes" : "none"}`);
    if (!pub) p("no slides published");
    if (!deck) p("no deck PDF");
    if (!photo) p("no photo");

    const m = await mat.getMaterial(c.slug);
    const empty: string[] = [];
    const optionalEmpty: string[] = [];
    const drafts: string[] = [];
    for (const name of mat.MATERIAL_NAMES as string[]) {
      const t = m[name];
      const live = mat.liveText(t);
      if (!live.trim()) (OPTIONAL_TEXTS.has(name) ? optionalEmpty : empty).push(name);
      if (t.status === "draft") drafts.push(name);
      if (!test) {
        if (!textHash.has(name)) textHash.set(name, new Map());
        textHash.get(name)!.set(c.slug, crypto.createHash("sha256").update(live).digest("hex").slice(0, 10));
      }
    }
    console.log(
      `  texts     ${mat.MATERIAL_NAMES.length - empty.length - optionalEmpty.length}/${mat.MATERIAL_NAMES.length} live${drafts.length ? `; drafts waiting: ${drafts.join(", ")}` : ""}${empty.length ? `; EMPTY: ${empty.join(", ")}` : ""}${optionalEmpty.length ? `; optional, empty: ${optionalEmpty.join(", ")}` : ""}`,
    );
    if (empty.length) p(`empty investor texts: ${empty.join(", ")}`);

    const members = await camp.listMembers(c.slug);
    const coded = members.filter((x: any) => x.code).length;
    const keyed = members.filter((x: any) => x.briefKeyHash).length;
    console.log(`  members   ${members.length}; coded ${coded}; personal links ${keyed}`);
    if (coded > keyed) p(`${coded - keyed} coded members have no personal link (run codes)`);
    if (members.length && (!v5 || !pub || empty.length)) p("has members but the investor pages are incomplete");
  }

  // Texts that differ between open batches (staff tests left out): often a missed update.
  if (!only) {
    const differ: string[] = [];
    for (const [name, bySlug] of textHash) if (new Set(bySlug.values()).size > 1) differ.push(`${name} (${[...bySlug].map(([s, h]) => `${s}:${h}`).join(" ")})`);
    if (differ.length) {
      console.log(`\nTexts that differ between open batches:\n  ${differ.join("\n  ")}`);
      problems.push(...differ.map((d) => `texts differ: ${d}`));
    }
  }

  console.log(problems.length ? `\n${problems.length} problem(s):\n- ${problems.join("\n- ")}` : "\nNo problems found.");
  process.exit(problems.length ? 1 : 0);
}

async function pipeline(slug: string) {
  const c = await raise(slug);
  const stagesLib = await imp("@/lib/market/stages");
  const pl = await imp("@/lib/market/pipeline");
  const q = await imp("@/lib/market/queries");
  const res = await imp("@/lib/market/results");
  const members = await camp.listMembers(slug);
  const contacts = new Map((await q.loadContacts(ROLES)).map((x: any) => [x.id, x]));
  const rows = members.map((m: any) => ({ ...m, contactEmail: contacts.get(m.contactId)?.email }));
  const stages = await stagesLib.listStages(slug);
  const p = await pl.campaignPipeline(c, rows, stages);
  console.log(["Name", "Email", "Organization", "Code", "Stage", "Status", "Fit", "Timing", "More info open", "Not now", "Referred by", "Last activity"].join("\t"));
  for (const m of rows) {
    const ct: any = contacts.get(m.contactId) ?? {};
    const mp: any = p.byContact.get(m.contactId) ?? {};
    console.log(
      [ct.name ?? "", ct.email ?? "", ct.organizationName ?? "", m.code ?? "", mp.currentName ?? "", res.effectiveStatus(m), mp.fit ?? "", mp.timing ?? "", mp.moreInfoOpen ? "yes" : "", mp.notNow ? "yes" : "", mp.referredBy ?? "", ct.lastActivityAt ?? ""].join("\t"),
    );
  }
}

async function materialGet(slug: string, name: string) {
  await raise(slug);
  const mat = await imp("@/lib/market/investor-material");
  if (!mat.isMaterialName(name)) fail(`unknown text ${name}; one of ${mat.MATERIAL_NAMES.join(", ")}`);
  const t = (await mat.getMaterial(slug))[name];
  const text = mat.liveText(t);
  const out = opt("out");
  if (out) {
    writeFileSync(out, text, "utf-8");
    console.log(`${name}: ${t.status}, ${text.length} characters, written to ${out}`);
  } else console.log(text);
}

// ---------------------------------------------------------------------------

async function create(slug: string) {
  const admin = await imp("@/lib/market/campaign-admin");
  const name = need(opt("name"), "--name");
  if (!camp.isCampaignSlug(slug)) fail("the short name must be lowercase letters, digits and dashes");
  if (await camp.getCampaign(slug)) fail(`${slug} exists already`);
  const input = { slug, name, kind: "raise", visibility: "investor", notes: opt("notes"), startDate: opt("start"), endDate: opt("end"), utmCampaign: opt("utm") };
  if (!preview([`Create raise campaign ${slug} "${name}", investor role only, with the investor stages.`])) return;
  const c = await admin.createCampaign(input, who);
  console.log(`created ${c.slug}`);
}

async function copySetup(from: string, to: string) {
  const setup = await imp("@/lib/market/investor-setup-copy");
  await raise(from);
  await raise(to);
  if (!preview([`Copy the investor setup (model sets, deck, photo, slides, texts with approval) from ${from} to ${to}.`])) return;
  const r = await setup.copyInvestorSetup(from, to, who);
  console.log(`sets: ${r.sets.map((s: any) => `${s.engine} ${s.version}`).join(", ") || "none"}`);
  if (r.setsFailed.length) console.log(`sets NOT copied: ${r.setsFailed.map((s: any) => `${s.engine}: ${s.error}`).join("; ")}`);
  console.log(`files: ${r.files.length}; texts: ${r.texts.length}`);
}

async function publishReleases(slug: string) {
  const c = await raise(slug);
  const rel = await imp("@/lib/reports/releases");
  const resolve = await imp("@/app/admin/reports/releases/resolve");
  const audit = (await imp("@/lib/market/audit")).audit;
  const store = rel.blobReleaseStore();
  if (!store) fail("release storage is not configured");
  const live = await resolve.liveModel(c);
  if (!live) fail("no approved investor-v5 model is served for this campaign");
  if (!preview([`Publish the live model (version ${live.version}, ${live.caseLabel ?? "default case"}) to both investor audiences of ${slug}.`])) return;
  const deps = { store, isApprover: () => true };
  for (const audience of ["investor", "investor-plan"]) {
    const r = await resolve.publishLiveModel(deps, c, audience, PRINCIPAL, who, live.version);
    await audit({ who, action: "release.publish", entity: "release-pointer", entityId: `${slug}/${audience}`, after: { releaseId: r.release.releaseId } });
    console.log(`${audience}: published ${r.release.releaseId}`);
  }
}

function readCsv(path: string): Record<string, string>[] {
  const text = readFileSync(path, "utf-8").replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const [head, ...body] = rows.filter((r) => r.some((x) => x.trim()));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

async function addMembersCmd(slug: string) {
  await raise(slug);
  const admin = await imp("@/lib/market/campaign-admin");
  const add = await imp("@/lib/market/contact-add");
  const contacts = await imp("@/lib/market/contacts");
  const rows = readCsv(need(opt("file"), "--file"));
  // One group per run: --group, or the CSV's Group column when every row has the same one.
  const groups = [...new Set(rows.map((r) => r.Group ?? ""))];
  const group = opt("group") ?? (groups.length === 1 && groups[0] ? groups[0] : undefined);
  if (!opt("group") && groups.length > 1) fail(`the CSV has several groups (${groups.join(", ")}); split it or pass --group`);
  const nameOf = (r: Record<string, string>) => r.Name || [r["First name"], r["Last name"]].filter(Boolean).join(" ") || undefined;
  const missing: Record<string, string>[] = [];
  for (const r of rows) {
    const email = need(r.Email ?? r.email, `Email in every row`);
    if (!(await contacts.findContactByEmail(email))) missing.push(r);
  }
  if (!preview([`Add ${rows.length} member(s) to ${slug}${group ? ` in group "${group}"` : ""}.`, `Contacts to create first: ${missing.length}${missing.length ? ` (${missing.map((r) => r.Email ?? r.email).join(", ")})` : ""}.`])) return;
  for (const r of missing) {
    const res = await add.addContactByHand(
      add.parseNewContact({ email: r.Email ?? r.email, name: nameOf(r), title: r["Job title"] || undefined, linkedinUrl: r.LinkedIn || undefined, organization: r.Organization || undefined, kind: "investor", visibility: "investor" }),
      ROLES,
      who,
    );
    console.log(`contact ${r.Email ?? r.email}: ${res.status}`);
  }
  const result = await admin.addMembers(slug, { contacts: rows.map((r) => r.Email ?? r.email), group }, ROLES, who);
  console.log(`added ${result.added}, updated ${result.updated}${result.notFound.length ? `, not found: ${result.notFound.join(", ")}` : ""}`);
}

async function codes(slug: string) {
  const c = await raise(slug);
  const codesLib = await imp("@/lib/market/codes");
  const brief = await imp("@/lib/market/campaign-brief");
  const uncoded = (await camp.listMembers(slug)).filter((m: any) => !m.code).length;
  if (!preview([`Give ${uncoded} uncoded member(s) of ${slug} a code (prefix ${codesLib.codePrefixOf(c)}) and a personal link.`])) return;
  let total = 0;
  for (;;) {
    const r = await codesLib.assignCodes(c, ROLES, who);
    if (r.status === "prefix-in-use") fail("another campaign uses this code prefix; set a different one under Edit details");
    total += r.coded;
    if (!r.more) break;
  }
  const keys = await brief.fillBriefRows(await camp.getCampaign(slug));
  console.log(`coded ${total}; new personal links ${keys}`);
}

async function links(slug: string) {
  const c = await raise(slug);
  const cl = await imp("@/lib/market/campaign-links");
  const csv = await imp("@/lib/market/links-csv");
  const out = need(opt("out"), "--out");
  const rows = await cl.campaignLinks(c, ROLES, null, who, new Date(), "https://www.spaarke.com");
  writeFileSync(out, csv.linksCsv(rows), "utf-8");
  const noLink = rows.filter((r: any) => !r.investorUrl).length;
  console.log(`${rows.length} member(s) written to ${out}${noLink ? `; ${noLink} without a personal link (run codes)` : ""}. The file holds personal keys: keep it private.`);
}

async function materialSet(slug: string, name: string) {
  await raise(slug);
  const mat = await imp("@/lib/market/investor-material");
  if (!mat.isMaterialName(name)) fail(`unknown text ${name}; one of ${mat.MATERIAL_NAMES.join(", ")}`);
  const text = mat.parseMaterialText(name, { text: readFileSync(need(opt("file"), "--file"), "utf-8") });
  const before = mat.liveText((await mat.getMaterial(slug))[name]);
  const approve = argv.includes("--approve");
  if (!preview([`Save ${name} on ${slug}: ${before.length} -> ${text.length} characters${before === text ? " (unchanged)" : ""}, ${approve ? "approved (investors see it at their next page load)" : "as a draft"}.`])) return;
  const t = await mat.saveMaterial(slug, name, text, who, new Date(), { approve });
  console.log(`${name}: ${t.status}`);
}

// ---------------------------------------------------------------------------

switch (command) {
  case "status":
    await status(positional[0]);
    break;
  case "pipeline":
    await pipeline(need(positional[0], "<slug>"));
    break;
  case "material-get":
    await materialGet(need(positional[0], "<slug>"), need(positional[1], "<name>"));
    break;
  case "create":
    await create(need(positional[0], "<slug>"));
    break;
  case "copy-setup":
    await copySetup(need(positional[0], "<from>"), need(positional[1], "<to>"));
    break;
  case "publish-releases":
    await publishReleases(need(positional[0], "<slug>"));
    break;
  case "add-members":
    await addMembersCmd(need(positional[0], "<slug>"));
    break;
  case "codes":
    await codes(need(positional[0], "<slug>"));
    break;
  case "links":
    await links(need(positional[0], "<slug>"));
    break;
  case "material-set":
    await materialSet(need(positional[0], "<slug>"), need(positional[1], "<name>"));
    break;
  default:
    fail("usage: see the comment at the top of scripts/raise-admin.mts");
}
