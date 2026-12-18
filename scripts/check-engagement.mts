// Checks for the investor raise (projects/investor-raise, tasks 010 onward) and the
// Engagement Method (projects/engagement-method), which builds on it.
//
//   npm run engagement:check     (investor:check is the same suite)
//
// The pure checks always run. The storage checks run only when both
// STORAGE_ACCOUNT_CONNECTION and MA_TABLE_SUFFIX are set, so they can never
// write to the live tables. Locally, against the Azurite emulator:
//
//   npx -p azurite azurite-table --inMemoryPersistence &
//   STORAGE_ACCOUNT_CONNECTION="UseDevelopmentStorage=true" MA_TABLE_SUFFIX=Inv npm run investor:check
//
// Use a suffix of its own (Inv, not Check): the market check counts rows in
// its tables, and the rows these checks leave behind would upset it. For the
// upload and signed-link checks, also run the blob emulator:
//
//   npx -p azurite azurite-blob --inMemoryPersistence &
//
// Every address is made up, under example.test, with a per-run tag so runs do
// not collide. Nothing here is real round material.

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

const types = await import("@/lib/market/types");
const camp = await import("@/lib/market/campaigns");
const campAdmin = await import("@/lib/market/campaign-admin");
const results = await import("@/lib/market/results");
const format = await import("@/components/admin/format");
const stagesLib = await import("@/lib/market/stages");
const access = await import("@/lib/market/investor-access");
const linksCsvLib = await import("@/lib/market/links-csv");
const material = await import("@/lib/market/investor-material");

let passed = 0;
function ok(name: string) {
  passed++;
  console.log(`  ok  ${name}`);
}

console.log("Pure checks");

// ----- Task 010 -----

const INVESTOR_TYPES = [
  "investor.visit",
  "investor.video",
  "investor.overview",
  "investor.deck",
  "investor.chat",
  "investor.fit",
  "investor.more_info",
  "investor.not_now",
  "investor.resumed",
  "investor.shared",
  "investor.invited_by",
  "investor.connector",
  "stage.marked",
  "email.opted_out",
] as const;

{
  for (const t of INVESTOR_TYPES) {
    assert.ok(types.isActivityType(t), `${t} is an activity type`);
    assert.notEqual(format.activityLabel(t), t, `${t} has a timeline label`);
  }
  // The icons module is a client component; read its map as text rather than render it.
  const { readFileSync } = await import("node:fs");
  const icons = readFileSync(new URL("../src/components/admin/icons.tsx", import.meta.url), "utf8");
  for (const t of INVESTOR_TYPES) assert.ok(icons.includes(`"${t}": [`), `${t} has an icon`);
  ok("each new activity type has a label and an icon (task 010)");
}

{
  assert.ok((camp.CAMPAIGN_KINDS as readonly string[]).includes("raise"));
  assert.equal(camp.visibilityFor("raise", "general"), "investor");
  assert.equal(camp.visibilityFor("outreach", "general"), "general");
  assert.equal(camp.visibilityFor("outreach", "investor"), "investor");
  assert.deepEqual(campAdmin.parseCampaign({ closed: true }), { closed: true });
  assert.throws(() => campAdmin.parseCampaign({ closed: "yes" }), /closed must be true or false/);
  assert.throws(() => campAdmin.parseCampaign({ closedAt: "2026-01-01" }), /closedAt cannot be set/);
  ok("raise is a campaign kind, always investor-only, and closed parses as a boolean (campaign close)");
}

// ----- Engagement Method task 002 -----

const records = await import("@/lib/engagement/records");

{
  for (const k of ["member", "corporate"]) assert.ok((camp.CAMPAIGN_KINDS as readonly string[]).includes(k), `${k} is a campaign kind`);
  assert.equal(records.programType({ kind: "raise" }), "investor");
  assert.equal(records.programType({ kind: "member" }), "member");
  assert.equal(records.programType({ kind: "corporate" }), "corporate");
  assert.equal(records.programType({ kind: "outreach" }), null);
  assert.ok(camp.isProgramKind("raise") && camp.isProgramKind("member") && camp.isProgramKind("corporate"));
  assert.ok(!camp.isProgramKind("event"));
  assert.equal(camp.visibilityFor("member", "general"), "general", "member programs keep the visibility asked for");
  assert.equal(camp.visibilityFor("corporate", "investor"), "investor");
  ok("member and corporate are program kinds; raise is the investor program (EM FR-01)");
}

{
  assert.equal(records.initialsFor({ name: "Ada Lovelace", email: "x@y.test" }), "AL");
  assert.equal(records.initialsFor({ name: "Ada King Lovelace", email: "x@y.test" }), "AL");
  assert.equal(records.initialsFor({ name: "ada", email: "x@y.test" }), "A");
  assert.equal(records.initialsFor({ name: "  ", email: "zed@y.test" }), "Z");
  assert.equal(records.initialsFor({ email: "zed@y.test" }), "Z");
  assert.equal(records.initialsFor({ name: "Émile Zola", email: "x@y.test" }), "ÉZ");
  assert.ok(records.isEngagementId("0123456789ab"));
  assert.ok(!records.isEngagementId("0123456789AB") && !records.isEngagementId("firm.com"));
  const m = (over: object) => ({ reached: [] as never[], status: "sent" as const, ...over });
  assert.equal(records.isActiveMember(m({})), false, "invited but never opened");
  assert.equal(records.isActiveMember(m({ reached: ["engaged"] })), true);
  assert.equal(records.isActiveMember(m({ reached: ["engaged"], notNow: true })), false, "Not right now is inactive");
  ok("initials, engagement IDs and the active rule (EM FR-03)");
}

// ----- Engagement Method task 003 -----

const authz = await import("@/lib/engagement/authorize");

{
  const at = "2026-12-08T00:00:00.000Z";
  const eng = (id: string, extra: object = {}) => ({ programSlug: "p", id, type: "investor" as const, name: "Firm", createdAt: at, updatedAt: at, ...extra });
  const part = (contactId: string, e: ReturnType<typeof eng>) =>
    ({
      kind: "participant",
      access: { campaign: { slug: "p", kind: "raise" }, member: { campaignSlug: "p", contactId, engagementId: e.id }, contact: { id: contactId }, key: "k" },
      engagement: e,
    }) as never as import("@/lib/engagement/authorize").ParticipantActor;
  const A = eng("aaaaaaaaaaaa");
  const B = eng("bbbbbbbbbbbb");
  const ann = part("ann", A);
  const can = authz.authorize;

  assert.ok(can(ann, "read", { class: "introductory", programSlug: "p" }));
  assert.ok(!can(ann, "write", { class: "introductory", programSlug: "p" }), "introductory is read-only");
  assert.ok(!can(ann, "read", { class: "introductory", programSlug: "other" }), "another program's material");
  assert.ok(can(ann, "write", { class: "organization", programSlug: "p", engagementId: A.id }));
  assert.ok(!can(ann, "read", { class: "organization", programSlug: "p", engagementId: B.id }), "another engagement's records");
  assert.ok(!can(ann, "read", { class: "diligence", programSlug: "p", engagementId: A.id }), "diligence before it opens");
  const open = part("ann", eng(A.id, { stage: "diligence-stage", diligence: { openedAt: at, openedBy: "staff", reason: "r" } }));
  assert.ok(can(open, "read", { class: "diligence", programSlug: "p", engagementId: A.id }), "diligence once Spaarke opens it");
  assert.ok(!can(open, "write", { class: "diligence", programSlug: "p", engagementId: A.id }));
  assert.ok(!can(open, "read", { class: "diligence", programSlug: "p", engagementId: B.id }), "never another engagement's diligence");
  const closed = part("ann", eng(A.id, { diligence: { openedAt: at, openedBy: "s", reason: "r", closedAt: at, closedBy: "s" } }));
  assert.ok(!can(closed, "read", { class: "diligence", programSlug: "p", engagementId: A.id }), "closed diligence");
  const staged = part("ann", eng(A.id, { stage: "anything" }));
  assert.ok(!can(staged, "read", { class: "diligence", programSlug: "p", engagementId: A.id }), "a stage never grants access");
  assert.ok(can(ann, "write", { class: "private-draft", programSlug: "p", engagementId: A.id, ownerContactId: "ann" }));
  assert.ok(!can(part("bob", A), "read", { class: "private-draft", programSlug: "p", engagementId: A.id, ownerContactId: "ann" }), "a colleague's draft");
  assert.ok(!can(ann, "read", { class: "internal", programSlug: "p" }), "internal never");
  // A member whose engagement is not the one in hand (moved, or a stale object) gets nothing.
  const stale = { ...ann, access: { ...ann.access, member: { ...ann.access.member, engagementId: B.id } } } as typeof ann;
  assert.ok(!can(stale, "read", { class: "introductory", programSlug: "p" }));

  const staff = (roles: string[]) => ({ kind: "staff" as const, principal: { userId: "u", userDetails: "s@example.test", identityProvider: "aad", roles: ["authenticated", ...roles] } });
  assert.ok(can(staff(["admin", "investor"]), "read", { class: "internal", programSlug: "p" }), "staff preview");
  assert.ok(can(staff(["admin", "investor"]), "read", { class: "diligence", programSlug: "p", engagementId: B.id }));
  assert.ok(!can(staff(["admin"]), "read", { class: "introductory", programSlug: "p" }), "staff without the investor role");
  ok("authorize: own program, own engagement, diligence only when open, own drafts, never internal; staff with both roles (EM FR-04)");
}

{
  // No investor route bypasses the check: each one goes through investorRequest, whose
  // options require an action and a resource, or is an entry route that starts a session.
  const { existsSync, readdirSync, readFileSync } = await import("node:fs");
  const root = new URL("../src/app/api/investor/", import.meta.url);
  const ENTRY = new Set(["access", "claim", "link", "request", "session"]);
  // A folder with no route of its own (lab) holds routes one level down (lab/export).
  const dirs = readdirSync(root).flatMap((d) =>
    existsSync(new URL(`${d}/route.ts`, root)) ? [d] : readdirSync(new URL(`${d}/`, root)).map((sub) => `${d}/${sub}`),
  );
  for (const dir of dirs) {
    const text = readFileSync(new URL(`${dir}/route.ts`, root), "utf8");
    if (ENTRY.has(dir)) {
      assert.ok(!/investor-files|getMaterial|deckSlides/.test(text), `entry route ${dir} serves no material`);
      continue;
    }
    const calls = text.match(/investorRequest\(request, \{[^}]*\}\)/g) ?? [];
    assert.ok(calls.length > 0, `${dir} uses investorRequest`);
    for (const c of calls) assert.ok(/action: "(read|write|share)"/.test(c) && /resource: /.test(c), `${dir} names its action and resource`);
  }
  const mcp = readFileSync(new URL("../src/lib/mcp/investor.ts", import.meta.url), "utf8");
  // The page and the layout share one check, in investorWorkspace (task 010).
  const ws = readFileSync(new URL("../src/components/engagement/investor-workspace.ts", import.meta.url), "utf8");
  // Every view goes through investorGate, which loads investorWorkspace (task 011).
  const gate = readFileSync(new URL("../src/components/engagement/investor-gate.tsx", import.meta.url), "utf8");
  assert.ok(/investorWorkspace\(\)/.test(gate), "the views load through investorWorkspace");
  for (const [name, text] of [["connector", mcp], ["workspace", ws]] as const) assert.ok(/authorize\(actor, "read", introductory\(/.test(text), `the ${name} asks authorize`);
  // The connector card shows the connector key, never the personal link's key (EM FR-07).
  const assistant = readFileSync(new URL("../src/components/engagement/InvestorAssistant.tsx", import.meta.url), "utf8");
  assert.ok(assistant.includes("view.connectorKey") && !/mcp\/i\/\$\{view\.key\}/.test(assistant), "the connector address uses the connector key");
  ok("every investor API route, the page and the connector go through the access check (EM task 003)");
}

{
  const campaign = { slug: "r", startDate: undefined, endDate: undefined };
  const member = { contactId: "x", createdAt: "2026-01-01T00:00:00.000Z" };
  const act = (type: string, at: string, slug = "r") =>
    ({ id: at, contactId: "x", type, source: "check", sourceId: at, occurredAt: at, recordedAt: at, visibility: "investor", campaignSlug: slug }) as never;
  const visit = [act("investor.visit", "2026-02-01T00:00:00.000Z")];
  assert.equal(results.deriveMemberStatus(member, results.memberActivities(campaign, member, visit)).status, "engaged");
  const fit = [...visit, act("investor.fit", "2026-02-02T00:00:00.000Z")];
  assert.equal(results.deriveMemberStatus(member, results.memberActivities(campaign, member, fit)).status, "replied");
  const shared = [act("investor.shared", "2026-02-01T00:00:00.000Z"), act("stage.marked", "2026-02-01T00:00:01.000Z")];
  assert.equal(results.deriveMemberStatus(member, results.memberActivities(campaign, member, shared)).status, "planned");
  const other = [act("investor.visit", "2026-02-01T00:00:00.000Z", "other")];
  assert.equal(results.deriveMemberStatus(member, results.memberActivities(campaign, member, other)).status, "planned");
  ok("investor page use counts as engaged and an answer as replied, only in its own campaign (task 010)");
}

// ----- Task 011 -----

type StageT = import("@/lib/market/stages").Stage;
const STAGES: StageT[] = stagesLib.INVESTOR_TEMPLATE.map((t, i) => ({
  ...t,
  campaignSlug: "r",
  id: `${"0".repeat(10)}${String(i).padStart(2, "0")}`,
  order: i,
  enabled: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
}));
const sid = (trigger: string, nth = 0) => STAGES.filter((s) => s.trigger === trigger)[nth].id;
function act(type: string, at: string, extra: Record<string, unknown> = {}) {
  return { id: at, contactId: "x", type, source: "check", sourceId: at, occurredAt: at, recordedAt: at, visibility: "investor", campaignSlug: "r", ...extra } as never;
}
const MEMBER = { contactId: "x", createdAt: "2026-01-01T00:00:00.000Z", code: "C-001", briefLabel: "r:C-001" };
const CAMPAIGN = { slug: "r", startDate: undefined, endDate: undefined };
const doneOf = (p: ReturnType<typeof stagesLib.stageProgress>, trigger: string, nth = 0) =>
  p.stages.find((s) => s.stage.id === sid(trigger, nth))!.done;

{
  assert.equal(stagesLib.INVESTOR_TEMPLATE.length, 12);
  assert.equal(stagesLib.INVESTOR_TEMPLATE.filter((s) => s.audience === "spaarke").length, 3);
  assert.equal(stagesLib.INVESTOR_TEMPLATE.filter((s) => s.audience === "investor").length, 9);
  const cases: [string, string][] = [
    ["invited", "email.sent"],
    ["invited", "investor.invited_by"],
    ["first_visit", "investor.visit"],
    ["content_viewed", "investor.video"],
    ["content_viewed", "investor.overview"],
    ["content_viewed", "investor.deck"],
    ["content_viewed", "investor.chat"],
    ["content_viewed", "investor.connector"],
    ["call_booked", "meeting.booked"],
    ["call_booked", "calendar.booked"],
    ["call_held", "calendar.held"],
    ["call_held", "meeting.in_person"],
    ["fit_answered", "investor.fit"],
  ];
  for (const [trigger, type] of cases) {
    const p = stagesLib.stageProgress(CAMPAIGN, MEMBER, [act(type, "2026-02-01T00:00:00.000Z")], STAGES);
    assert.equal(doneOf(p, trigger), true, `${type} completes ${trigger}`);
  }
  const none = stagesLib.stageProgress(CAMPAIGN, { ...MEMBER, code: undefined }, [], STAGES);
  assert.equal(doneOf(none, "added"), true, "added is done for every member");
  assert.equal(doneOf(none, "coded"), false, "coded needs a code and a brief");
  assert.equal(doneOf(stagesLib.stageProgress(CAMPAIGN, MEMBER, [], STAGES), "coded"), true);
  assert.equal(doneOf(none, "more_info_answered"), false, "a request alone does not answer it");
  const asked = stagesLib.stageProgress(CAMPAIGN, MEMBER, [act("investor.more_info", "2026-02-01T00:00:00.000Z")], STAGES);
  assert.equal(doneOf(asked, "more_info_answered"), false);
  // Untagged mail inside the window counts; another campaign's activity never does.
  const untagged = stagesLib.stageProgress(CAMPAIGN, MEMBER, [act("email.sent", "2026-02-01T00:00:00.000Z", { campaignSlug: undefined })], STAGES);
  assert.equal(doneOf(untagged, "invited"), true);
  const elsewhere = stagesLib.stageProgress(CAMPAIGN, MEMBER, [act("investor.visit", "2026-02-01T00:00:00.000Z", { campaignSlug: "other" })], STAGES);
  assert.equal(doneOf(elsewhere, "first_visit"), false);
  ok("each trigger completes its stage, and nothing else does (FR-13)");
}

{
  const p = stagesLib.stageProgress(CAMPAIGN, MEMBER, [act("meeting.booked", "2026-02-03T00:00:00.000Z")], STAGES);
  assert.equal(doneOf(p, "call_booked"), true, "a later stage is done out of order");
  assert.equal(doneOf(p, "first_visit"), false, "an earlier one stays open");
  assert.equal(p.current?.trigger, "first_visit");
  assert.equal(p.stages.find((s) => s.stage.id === sid("call_booked"))!.at, "2026-02-03T00:00:00.000Z", "with the date");
  const visited = stagesLib.stageProgress(
    CAMPAIGN,
    MEMBER,
    [act("investor.visit", "2026-02-01T00:00:00.000Z"), act("meeting.booked", "2026-02-03T00:00:00.000Z")],
    STAGES,
  );
  assert.equal(visited.current?.trigger, "content_viewed", "booked before watching: stage 3 checked, stage 2 current (FR-10)");
  assert.equal(visited.investorDone, 2);
  assert.equal(visited.investorTotal, 9);

  const off = STAGES.map((s) => (s.trigger === "first_visit" ? { ...s, enabled: false } : s));
  const pOff = stagesLib.stageProgress(CAMPAIGN, MEMBER, [], off);
  assert.ok(!pOff.stages.some((s) => s.stage.trigger === "first_visit"), "a switched-off stage leaves progress");
  assert.equal(pOff.current?.trigger, "content_viewed");
  assert.equal(pOff.investorTotal, 8);
  ok("stages complete out of order, the current stage is the first open one, and a switched-off stage is skipped (FR-10, FR-13)");
}

{
  const held = sid("call_held");
  const mark = (seq: number, done: boolean, at: string) =>
    act("stage.marked", at, { source: stagesLib.MARK_SOURCE, sourceId: `r:${held}:${seq}:${done ? "done" : "undo"}` });
  const marked = stagesLib.stageProgress(CAMPAIGN, MEMBER, [mark(1, true, "2026-02-05T00:00:00.000Z")], STAGES);
  const st = marked.stages.find((s) => s.stage.id === held)!;
  assert.equal(st.done, true);
  assert.equal(st.marked, true);
  const undone = stagesLib.stageProgress(CAMPAIGN, MEMBER, [mark(2, false, "2026-02-06T00:00:00.000Z"), mark(1, true, "2026-02-05T00:00:00.000Z")], STAGES);
  assert.equal(undone.stages.find((s) => s.stage.id === held)!.done, false, "the latest entry wins");
  const fallback = stagesLib.stageProgress(
    CAMPAIGN,
    MEMBER,
    [mark(2, false, "2026-02-06T00:00:00.000Z"), mark(1, true, "2026-02-05T00:00:00.000Z"), act("calendar.held", "2026-02-07T00:00:00.000Z")],
    STAGES,
  );
  assert.equal(fallback.stages.find((s) => s.stage.id === held)!.done, true, "an undo falls back to the trigger");
  const other = stagesLib.stageProgress(CAMPAIGN, MEMBER, [act("stage.marked", "2026-02-05T00:00:00.000Z", { source: stagesLib.MARK_SOURCE, sourceId: `other:${held}:1:done` })], STAGES);
  assert.equal(other.stages.find((s) => s.stage.id === held)!.done, false, "a mark in another campaign does not count");
  ok("a mark completes a stage, an undo reverses it, and the latest entry wins (FR-13)");
}

{
  assert.deepEqual(stagesLib.parseStagePatch({ name: "  Meet  Ralph ", text: " Book a call. ", enabled: false }), {
    name: "Meet Ralph",
    text: "Book a call.",
    enabled: false,
  });
  assert.throws(() => stagesLib.parseStagePatch({ trigger: "added" }), /trigger cannot be set/);
  assert.throws(() => stagesLib.parseStagePatch({ name: " " }), /needs a name/);
  assert.throws(() => stagesLib.parseStagePatch({ text: "x".repeat(401) }), /longer than 400/);
  ok("a stage edit takes name, text and on or off only; triggers are fixed (FR-13)");
}

// ----- Task 012 -----

process.env.INVESTOR_SESSION_SECRET = randomBytes(32).toString("base64url");

{
  const now = new Date("2026-03-01T00:00:00.000Z");
  const p = { slug: "r", contactId: "a".repeat(64), key: "K".repeat(32) };
  const token = access.sealSession(p, now)!;
  assert.ok(token.startsWith("1."));
  assert.ok(!token.includes(p.key) && !token.includes(p.contactId), "the cookie does not show the key or the member");
  const opened = access.openSession(token, now)!;
  assert.deepEqual({ slug: opened.slug, contactId: opened.contactId, key: opened.key }, p);
  assert.equal(opened.expires, now.getTime() + 90 * 86_400_000);
  assert.ok(access.openSession(token, new Date(now.getTime() + 89 * 86_400_000)), "valid on day 89");
  assert.equal(access.openSession(token, new Date(now.getTime() + 90 * 86_400_000 + 1)), null, "expired after 90 days");
  const renewed = access.sealSession(p, new Date(now.getTime() + 80 * 86_400_000))!;
  assert.ok(access.openSession(renewed, new Date(now.getTime() + 120 * 86_400_000)), "a renewal resets the 90 days");
  const raw = Buffer.from(token.slice(2), "base64url");
  raw[raw.length - 1] ^= 1;
  assert.equal(access.openSession(`1.${raw.toString("base64url")}`, now), null, "a tampered cookie fails");
  assert.equal(access.openSession("1.garbage", now), null);
  assert.equal(access.openSession(undefined, now), null);
  const saved = process.env.INVESTOR_SESSION_SECRET;
  process.env.INVESTOR_SESSION_SECRET = randomBytes(32).toString("base64url");
  assert.equal(access.openSession(token, now), null, "a new secret signs everyone out");
  process.env.INVESTOR_SESSION_SECRET = "short";
  assert.equal(access.sealSession(p, now), null, "no session without a proper secret");
  process.env.INVESTOR_SESSION_SECRET = saved;
  const c = access.sessionCookie(token);
  assert.deepEqual([c.name, c.httpOnly, c.secure, c.sameSite, c.path, c.maxAge], ["inv_s", true, true, "lax", "/", 90 * 86_400]);
  ok("the session seals, opens, expires after 90 days, renews, and refuses tampering or a new secret (FR-02)");
}

{
  assert.equal(access.firstName({ name: "Jane Q. Doe", email: "x@example.test" }), "Jane");
  assert.equal(access.firstName({ name: undefined, email: "pat.lee@example.test" }), "Pat");
  const { isUnrecordedPath } = await import("@/components/analytics/ClarityScript");
  for (const pth of ["/investor", "/investor/x", "/i/abc"]) assert.equal(isUnrecordedPath(pth), true, pth);
  for (const pth of ["/", "/meet", "/investors", "/ideas"]) assert.equal(isUnrecordedPath(pth), false, pth);
  // The pages get their headers from the middleware (Azure drops route headers for Next pages; the
  // page metadata carries the same rules). /i/<key>, /mcp/i and the investor API set their own.
  const { middleware } = await import("../middleware");
  const { NextRequest } = await import("next/server");
  for (const pth of ["/investor", "/investor/x", "/email/opt-out"]) {
    const h = middleware(new NextRequest(`https://site.test${pth}`)).headers;
    assert.equal(h.get("X-Robots-Tag"), "noindex, nofollow", pth);
    assert.equal(h.get("Referrer-Policy"), "no-referrer", pth);
    assert.equal(h.get("Cache-Control"), "no-store", pth);
  }
  assert.equal(middleware(new NextRequest("https://site.test/investors")).headers.get("X-Robots-Tag"), null, "public pages keep theirs");
  const { readFileSync } = await import("node:fs");
  const swa = JSON.parse(readFileSync(new URL("../staticwebapp.config.json", import.meta.url), "utf8")) as { routes: { route: string; headers?: Record<string, string> }[] };
  for (const route of ["/investor", "/i/*", "/api/investor/*", "/mcp/i/*"]) {
    assert.equal(swa.routes.find((r) => r.route === route)?.headers?.["Referrer-Policy"], "no-referrer", route);
  }
  const sitemap = (await import("@/app/sitemap")).default();
  assert.ok(!sitemap.some((e) => /\/investor|\/i\//.test(e.url)), "not in the sitemap");
  const robots = (await import("@/app/robots")).default();
  assert.ok(!JSON.stringify(robots).includes("investor"), "not listed in robots.txt");
  assert.ok(!readFileSync(new URL("../public/llms.txt", import.meta.url), "utf8").includes("/investor"), "not in llms.txt");
  ok("the investor paths send noindex and no-referrer, skip Clarity, and stay out of the sitemap, robots and llms.txt (FR-05)");
}

{
  const row = {
    contactId: "x",
    email: "a@example.test",
    code: "R-001",
    ask: { claude: "c", chatgpt: "g", gemini: "m" },
    investorUrl: "https://www.spaarke.com/i/KEY",
  };
  const csv = linksCsvLib.linksCsv([row]);
  assert.ok(csv.split("\r\n")[0].startsWith("\uFEFFPersonal link,Email"), "the personal link is the first column");
  assert.ok(csv.split("\r\n")[1].startsWith("https://www.spaarke.com/i/KEY,"));
  const plain = linksCsvLib.linksCsv([{ ...row, investorUrl: undefined }]);
  assert.ok(plain.split("\r\n")[0].startsWith("\uFEFFEmail"), "other campaigns keep their columns");
  ok("a raise campaign's link export leads with the personal link (FR-01)");
  const flagged = linksCsvLib.linksCsv([row, { ...row, email: "b@example.test", emailOptOut: true }]).split("\r\n");
  assert.ok(flagged[0].endsWith(",No email"));
  assert.ok(flagged[1].endsWith(",") && flagged[2].endsWith(",yes"), "an opted-out member is flagged");
  ok("the links export flags opted-out members (FR-16)");
}

{
  const share = await import("@/lib/market/share");
  const parsed = share.parseShare({ people: [{ name: " Ann  Lee ", email: "Ann@Example.test" }, { name: "", email: "" }, { name: "Ann", email: "ann@example.test" }], note: " hi " });
  assert.deepEqual(parsed, { people: [{ name: "Ann Lee", email: "ann@example.test" }], note: "hi" }, "blank rows and repeats drop out");
  assert.throws(() => share.parseShare({ people: [] }), /at least one/);
  assert.throws(() => share.parseShare({ people: [{ name: "A", email: "nope" }] }), /email address/);
  assert.throws(() => share.parseShare({ people: [{ name: "", email: "a@example.test" }] }), /name/);
  const six = Array.from({ length: 6 }, (_, i) => ({ name: `P${i}`, email: `p${i}@example.test` }));
  assert.throws(() => share.parseShare({ people: six }), /up to 5/);
  assert.throws(() => share.parseShare({ people: [six[0]], note: "x".repeat(501) }), /500/);
  const parts = { recipient: "Ann", sharer: "Jordan Lee", note: "Worth a look.", link: "https://x.test/i/K", code: "R-002", site: "https://x.test" };
  const text = share.invitationText("", parts);
  assert.ok(text.startsWith("Hello Ann,") && text.includes("Jordan Lee added a note:\n\nWorth a look.") && text.includes("https://x.test/i/K") && text.includes("R-002"));
  assert.ok(!text.includes("{") && !text.includes("\u2014"), "every placeholder is filled, no em dash");
  const noNote = share.invitationText("", { ...parts, note: "" });
  assert.ok(!/\n{3}/.test(noNote) && !noNote.includes("added a note"));
  assert.equal(share.invitationText("Hi {recipient}, from {sharer}. {link} {code}", parts), "Hi Ann, from Jordan Lee. https://x.test/i/K R-002", "Ralph's template wins");
  const html = share.invitationHtml("A <b> line\nnext\n\nhttps://x.test/i/K", "https://x.test/email/opt-out?t=a.b");
  assert.ok(html.includes("&lt;b&gt;") && html.includes('<a href="https://x.test/i/K"') && html.includes("Don't email me about this"));
  ok("the share form's input is checked and the invitation fills its template (FR-14, FR-15)");

  const optOut = await import("@/lib/market/opt-out");
  const id = "a".repeat(64);
  const tok = optOut.optOutToken(id)!;
  assert.ok(tok, "INVESTOR_SESSION_SECRET is set for the checks");
  assert.equal(optOut.readOptOutToken(tok), id);
  assert.equal(optOut.readOptOutToken(`${"b".repeat(64)}.${tok.split(".")[1]}`), null, "a token cannot be moved to another contact");
  assert.equal(optOut.readOptOutToken(`${id}.x`), null);
  assert.equal(optOut.readOptOutToken(`${tok}.x`), null);
  ok("an opt-out token names one contact and cannot be forged (FR-16)");
}

// ----- Task 013 -----

{
  const empty = Object.fromEntries(material.MATERIAL_NAMES.map((n) => [n, { name: n, text: "" }])) as never as Parameters<typeof material.materialBrief>[0];
  assert.equal(material.materialBrief(empty), "");
  const m = { ...empty, overview: { name: "overview", text: "Overview text." }, qa: { name: "qa", text: "Q and A." }, deck_text: { name: "deck_text", text: "Deck words." } } as typeof empty;
  const brief = material.materialBrief(m);
  assert.ok(brief.includes("### Investor overview\n\nOverview text."));
  assert.ok(brief.includes("### Questions and answers"));
  assert.ok(!brief.includes("About the founder"), "an empty text is left out");
  assert.ok(!brief.includes("Deck words"), "the brief serves the overview, bio, memo and Q&A only");
  const q = material.suggestedQuestions({ questions: { name: "questions", text: "1. First?\n- Second?\n\n Third? \n4) Fourth?\nFifth?\nSixth?" } });
  assert.deepEqual(q, ["First?", "Second?", "Third?", "Fourth?", "Fifth?"]);
  assert.equal(material.parseMaterialText("bio", { text: " a\r\nb " }), "a\nb");
  assert.throws(() => material.parseMaterialText("questions", { text: "x".repeat(2001) }), /longer than 2000/);
  ok("the material brief, suggested questions and text limits (FR-20, FR-22)");
}

{
  const { mkdirSync, mkdtempSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { spawnSync } = await import("node:child_process");
  const up = await import("./investor-upload.mjs");
  const dir = mkdtempSync(join(tmpdir(), "inv-up-"));
  const txt = join(dir, "notes.pdf");
  writeFileSync(txt, "just text, not a pdf");
  const pdf = join(dir, "deck.pdf");
  writeFileSync(pdf, "%PDF-1.7\n% check\n");
  // An MP4 with the index first, and one with it last.
  const box = (type: string, body = Buffer.alloc(0)) => {
    const b = Buffer.alloc(8 + body.length);
    b.writeUInt32BE(8 + body.length, 0);
    b.write(type, 4, "latin1");
    body.copy(b, 8);
    return b;
  };
  const ftyp = box("ftyp", Buffer.from("isom0000isomiso2", "latin1"));
  const fast = join(dir, "fast.mp4");
  writeFileSync(fast, Buffer.concat([ftyp, box("moov", Buffer.alloc(16)), box("mdat", Buffer.alloc(32))]));
  const slow = join(dir, "slow.mp4");
  writeFileSync(slow, Buffer.concat([ftyp, box("mdat", Buffer.alloc(32)), box("moov", Buffer.alloc(16))]));
  assert.equal(up.looksLikePdf(Buffer.from("%PDF-1.4")), true);
  assert.equal(up.looksLikeMp4(ftyp), true);
  assert.equal(up.looksLikeMp4(Buffer.from("%PDF-1.4 and more")), false);
  assert.equal(await up.moovFirst(fast, 8 + 16 + 24 + 40), true);
  assert.equal(await up.moovFirst(slow, 8 + 16 + 40 + 24), false);
  const run = (...args: string[]) => {
    const env = { ...process.env };
    delete env.STORAGE_ACCOUNT_CONNECTION;
    return spawnSync(process.execPath, ["scripts/investor-upload.mjs", ...args], { encoding: "utf8", env });
  };
  let r = run("seed-check", "deck", txt);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /is not a PDF/);
  r = run("seed-check", "video", pdf);
  assert.match(r.stderr, /is not an MP4/);
  r = run("Bad Slug", "deck", pdf);
  assert.match(r.stderr, /short name/);
  r = run("seed-check", "deck", pdf);
  assert.match(r.stderr, /set STORAGE_ACCOUNT_CONNECTION/, "a good file gets as far as the connection");
  // Slides (task 055): the folder's slides.json and PNGs.
  assert.equal(up.looksLikePng(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), true);
  assert.equal(up.looksLikePng(Buffer.from("%PDF-1.4")), false);
  const okSpec = up.parseSlidesJson({ version: "2026-12-08", slides: [{ file: "01-cover.png", alt: " Cover  line " }, { file: "02-next.png", alt: "Next" }] });
  assert.deepEqual(okSpec.slides[0], { n: 1, file: "01-cover.png", alt: "Cover line" });
  assert.deepEqual(up.slideNames(3), { full: "03.webp", thumb: "03-thumb.webp" });
  const withAppendix = up.parseSlidesJson({ version: "2026-12-08", slides: [{ file: "01-a.png", alt: "A" }, { file: "02-b.png", alt: "B", appendix: true }] });
  assert.equal(withAppendix.slides[1].appendix, true, "an appendix slide keeps its flag");
  assert.equal("appendix" in withAppendix.slides[0], false, "a core slide has none");
  assert.throws(() => up.parseSlidesJson({ version: "2026-12-08", slides: [{ file: "01-a.png", alt: "A", appendix: true }] }), /core slides before/);
  assert.throws(() => up.parseSlidesJson({ version: "2026-12-08", slides: [{ file: "01-a.png", alt: "A" }, { file: "02-b.png", alt: "B", appendix: true }, { file: "03-c.png", alt: "C" }] }), /after the core/);
  for (const [bad, why] of [
    [{ version: "Dec 8", slides: [{ file: "01-a.png", alt: "A" }] }, /version/],
    [{ version: "2026-12-08", slides: [] }, /1 to 60/],
    [{ version: "2026-12-08", slides: [{ file: "cover.png", alt: "A" }] }, /named like/],
    [{ version: "2026-12-08", slides: [{ file: "01-a.png", alt: "" }] }, /alt text/],
    [{ version: "2026-12-08", slides: [{ file: "01-a.png", alt: "A" }, { file: "01-a.png", alt: "B" }] }, /twice/],
  ] as const) {
    assert.throws(() => up.parseSlidesJson(bad), why as RegExp);
  }
  const slideDir = join(dir, "slides");
  mkdirSync(slideDir);
  writeFileSync(join(slideDir, "slides.json"), JSON.stringify({ version: "2026-12-08", slides: [{ file: "01-a.png", alt: "A" }] }));
  writeFileSync(join(slideDir, "01-a.png"), "not a png");
  r = run("seed-check", "slides", slideDir);
  assert.match(r.stderr, /not a PNG/);
  const files = await import("@/lib/market/investor-files");
  const manifest = files.parseSlideManifest({ version: "2026-12-08", slides: [{ n: 2, full: "02.webp", thumb: "02-thumb.webp", alt: "B" }, { n: 1, full: "01.webp", thumb: "01-thumb.webp" }] });
  assert.deepEqual(manifest?.slides.map((x) => [x.n, x.alt]), [[1, "Slide 1"], [2, "B"]], "sorted, with a stand-in alt");
  assert.equal(files.parseSlideManifest({ version: "2026-12-08", slides: [{ n: 1, full: "../x.webp", thumb: "01-thumb.webp" }] }), null, "no paths outside the version");
  assert.equal(files.parseSlideManifest({ version: "x", slides: [] }), null);
  const flagged = files.parseSlideManifest({ version: "2026-12-08", slides: [{ n: 1, full: "01.webp", thumb: "01-thumb.webp", alt: "A" }, { n: 2, full: "02.webp", thumb: "02-thumb.webp", alt: "B", appendix: true }] })!;
  assert.deepEqual(flagged.slides.map((x) => x.appendix ?? false), [false, true], "the manifest keeps the appendix flag");
  r = run("seed-check", "video", slow);
  assert.match(r.stderr, /index is at the end/);
  ok("the upload script refuses a non-PDF deck and a non-MP4 video, and warns on a slow-start video (FR-23)");
}

{
  const actions = await import("@/lib/market/investor-actions");
  const page = await import("@/lib/market/investor-page");
  const stepRun = await import("@/lib/market/step-run");
  assert.deepEqual(actions.parseFit({ answer: "yes", note: "  fine \r\n " }), { answer: "yes", note: "fine" });
  assert.throws(() => actions.parseFit({ answer: "maybe" }), /three answers/);
  assert.throws(() => actions.parseFit({ answer: "no", note: 5 }), /must be text/);
  assert.throws(() => actions.parseFit({ answer: "no", note: "x".repeat(1001) }), /1,000/);
  assert.throws(() => actions.parseMoreInfo({ text: "   " }), /would like/);
  assert.equal(actions.parseMoreInfo({ text: " data room " }).text, "data room");
  const chosen = actions.parseMoreInfo({ wants: ["financials", "call", "bogus", "call"], text: "By Friday." });
  assert.deepEqual(chosen.wants, ["financials", "call"], "unknown items drop out and repeats collapse");
  assert.equal(chosen.text, "Would help: Financials, A call with Ralph.\n\nBy Friday.");
  assert.equal(actions.parseMoreInfo({ wants: ["demo"] }).text, "Would help: A product demo.", "the items alone are enough");
  assert.throws(() => actions.parseMoreInfo({ wants: "demo" }), /list/);
  assert.equal(actions.parseTiming({ timing: "quarter" }), "quarter");
  assert.throws(() => actions.parseTiming({ timing: "someday" }), /Pick/);
  assert.equal(actions.parseNotNow({}), "");
  {
    // The investor sees four phases (owner feedback at UAT); the stages roll up into them.
    const step = (trigger: string, done: boolean, at?: string) => ({ id: trigger, n: 0, name: trigger, text: "", done, at, current: false, trigger }) as never;
    const ph = page.investorPhases([
      step("first_visit", true, "2026-04-01T00:00:00.000Z"),
      step("content_viewed", true, "2026-04-02T00:00:00.000Z"),
      step("call_booked", true, "2026-04-03T00:00:00.000Z"),
      step("call_held", false),
      step("fit_answered", false),
      step("more_info_answered", false),
      step("marked", false),
    ]);
    assert.deepEqual(ph.map((p) => p.name), ["Explore", "Establish fit", "Discuss", "Next steps"]);
    assert.deepEqual(ph.map((p) => p.done), [true, false, true, false], "a meeting booked before the fit question still counts");
    assert.equal(ph[0].at, "2026-04-02T00:00:00.000Z", "a phase is dated by its last stage");
    assert.equal(ph.find((p) => p.current)?.id, "fit", "the current phase is the first not done");
    const noFit = page.investorPhases([step("first_visit", true), step("content_viewed", false), step("call_booked", false)]);
    assert.deepEqual(noFit.map((p) => [p.n, p.id]), [[1, "briefing"], [2, "meeting"]], "a phase with no stages is left out and the rest renumber");
  }
  assert.equal(actions.isPageEvent("deck"), true);
  assert.equal(actions.isPageEvent("toString"), false, "only own keys count as events");
  const fit = page.latestFit(
    [
      act("investor.fit", "2026-04-01T00:00:00.000Z", { subject: "no" }),
      act("investor.fit", "2026-04-03T00:00:00.000Z", { subject: "possibly", summary: "talk" }),
      act("investor.fit", "2026-04-05T00:00:00.000Z", { campaignSlug: "other", subject: "yes" }),
    ],
    "r",
  );
  assert.deepEqual(fit, { answer: "possibly", note: "talk", at: "2026-04-03T00:00:00.000Z" }, "the latest answer in this campaign counts");
  const base = { status: "sent", reached: [] } as never as Parameters<typeof stepRun.audienceVerdict>[1];
  assert.equal(stepRun.audienceVerdict("no-reply", base), "match");
  assert.equal(stepRun.audienceVerdict("no-reply", { ...base, notNow: true }), "stop", "not right now stops step follow-ups");
  ok("the page's inputs are checked, the latest fit answer counts, and not right now stops follow-ups (FR-11, FR-12)");
}

{
  const prompt = await import("@/lib/insights/prompt");
  const citations = await import("@/lib/insights/citations");
  const req = { question: "What does Spaarke do?", articleSlug: null, history: [] };
  const article = prompt.buildMessageRequest({ model: "m", request: req });
  assert.equal(article.system.length, 2, "the article assistant keeps its two blocks");
  assert.equal(article.system[1].text, prompt.INSTRUCTIONS);
  const inv = prompt.buildMessageRequest({ model: "m", request: req, investor: { material: { overview: "Overview text.", memo: "Memo text.", bio: "  " } } });
  assert.equal(inv.system.length, 3);
  assert.equal(inv.system[0].text, article.system[0].text, "the index block is the same as the article assistant's");
  assert.ok(inv.system[1].text.includes("[[cite:investor-overview]]") && inv.system[1].text.includes("Memo text."));
  assert.ok(!inv.system[1].text.includes('name="bio"'), "an empty text is left out");
  assert.ok(!inv.system[1].cache_control && inv.system[2].cache_control, "the breakpoint is after the instructions");
  assert.equal(inv.system[2].text, prompt.INVESTOR_INSTRUCTIONS);
  assert.ok(!/—/.test(prompt.INVESTOR_INSTRUCTIONS), "no em dash in the instructions");
  const userTurn = String(inv.messages[inv.messages.length - 1].content);
  assert.ok(userTurn.includes("What does Spaarke do?") && !userTurn.includes("@"), "nothing about the member in the turn");
  const v = citations.verifyCitation({ slug: "investor-memo" });
  assert.equal(v.verdict, "verified");
  assert.equal(v.citation!.href, "/investor#round");
  assert.equal(citations.verifyCitation({ slug: "investor-overview", anchor: "x" }).corrected, true);
  assert.equal(citations.verifyCitation({ slug: "investor-nope" }).verdict, "unknown-slug");
  const parsed = citations.parseAnswer("[[provenance:corpus]]\nSpaarke raises a seed round. [[cite:investor-memo]]\n[[next]] What is the use of funds?");
  assert.equal(parsed.provenance, "corpus");
  assert.equal(parsed.citations[0].citation!.title, "The round");
  ok("investor mode adds the material as a cached block with its own instructions; the article request is unchanged (FR-17)");
}

{
  const tools = await import("@/lib/mcp/tools");
  const empty = tools.investorMaterialText({}, undefined, "https://x.test/investor");
  assert.equal(empty.found, false, "no material yet is said plainly");
  const m = { overview: "Overview body.", memo: "Memo body.", disclaimer: "Not an offer.", qa: "Q and A." };
  const start = tools.investorMaterialText(m, undefined, "https://x.test/investor");
  assert.ok(start.found && start.text.includes("Overview body.") && start.text.includes("Memo body.") && !start.text.includes("Q and A."));
  assert.ok(start.text.includes("- qa: Questions and answers") && !start.text.includes("- bio"), "the contents list only the parts that exist");
  assert.ok(start.text.includes('url="https://x.test/investor#round"') && start.text.includes("Not an offer."), "the round carries its URL and the disclaimer");
  const qa = tools.investorMaterialText(m, "qa", "https://x.test/investor");
  assert.ok(qa.found && qa.text.includes("Q and A.") && !qa.text.includes("Overview body."));
  assert.equal(tools.investorMaterialText(m, "bio", "https://x.test/investor").found, false);
  const big = tools.investorMaterialText({ overview: "x".repeat(tools.MAX_INVESTOR_PART_CHARS + 10) }, "overview", "u");
  assert.ok(big.text.includes("truncated"), "a part is capped");
  assert.ok(!/—/.test(tools.investorInstructions("u")), "no em dash in the connector instructions");
  ok("read_investor_material shapes the material: contents, the overview and the round first, one part on request, capped (FR-21)");
}

{
  const rep = await import("@/lib/reports/investors");
  const act = (type: string, contactId: string, extra: Record<string, string> = {}) =>
    ({ type, contactId, campaignSlug: "r1", occurredAt: "2026-06-01T10:00:00.000Z", visibility: "investor", source: "investor", sourceId: "x", ...extra }) as never;
  const d = rep.digestActivities([
    act("investor.visit", "c1"),
    act("investor.video", "c1"),
    act("investor.chat", "c1"),
    act("investor.chat", "c1"),
    act("investor.visit", "c2"),
    act("investor.fit", "c2", { subject: "no" }),
    act("investor.fit", "c3", { subject: "yes" }),
    act("email.sent", "c4", { summary: "Sent from the fallback sender" }),
    { ...(act("investor.visit", "c9") as object), campaignSlug: undefined } as never,
  ]);
  assert.equal(d.totals["investor.visit"], 2, "an activity without a campaign is not counted");
  assert.equal(d.totals["investor.chat"], 2);
  assert.equal(d.notAtThisLevel, 1);
  assert.equal(d.fallbackSends, 1);
  const shared = rep.countsSection(d);
  const sharedText = shared.lines.join("\n");
  assert.ok(sharedText.includes("2 visits") && sharedText.includes("2 chat questions") && sharedText.includes('"Not at this level"'));
  assert.ok(!/c1|c2|Avery/.test(sharedText), "the shared report names no investor");
  const names = new Map([["c1", "Avery Check <avery@example.test>"], ["c2", "Blake Check <blake@example.test>"]]);
  const mine = rep.renderInvestorReport(d, names, [{ contactId: "c1", question: "What is the valuation?", at: "2026-06-01" }], { date: "2026-06-02", days: 1, base: "https://x.test" });
  assert.ok(mine.text.includes("Avery Check <avery@example.test>: 1 visit, 1 video play, 2 chat questions"));
  assert.ok(mine.text.includes('Blake Check <blake@example.test>: 1 visit; answered "Not at this level"'));
  assert.ok(mine.text.includes("https://x.test/admin/contacts/c1") && mine.text.includes("What is the valuation?"));
  assert.ok(!mine.text.includes("c3"), "a Yes was alerted already and has no page activity to report");
  assert.equal(rep.renderInvestorReport(rep.digestActivities([]), new Map(), null, { date: "d", days: 1, base: "b" }).quiet, true);
  assert.equal(rep.isWeeklyDay(new Date("2026-06-01T07:00:00Z")), true, "Mondays carry the week's handed-off questions");
  assert.equal(rep.isWeeklyDay(new Date("2026-06-02T07:00:00Z")), false);
  const alerts = await import("@/lib/market/alerts");
  assert.equal(alerts.alertSubject({ event: "fit", fit: "possibly" }, "Avery"), "Investor: Avery: Possibly, I'd like to talk it through");
  assert.equal(alerts.alertSubject({ event: "call_booked" }, "Avery"), "Investor: Avery booked a call");
  ok("the investor report counts by investor for Ralph and only counts in the shared report (FR-18, FR-26)");
}

{
  const red = await import("@/lib/telemetry-redact");
  const key = "fAm3n0g4BzPqtzzKPUGyX-R9q2QqQjEl".replace(/./g, (c, i) => (i % 2 ? c : "x"));
  assert.equal(red.redactKeys(`/i/${key}`), "/i/[key]");
  assert.equal(red.redactKeys(`/mcp/i/${key}?a=1`), "/mcp/i/[key]?a=1");
  assert.equal(red.redactKeys(`RowKey='${key}'`), "RowKey='[key]'");
  assert.equal(red.redactKeys(`/admin/contacts/${"a".repeat(64)}`), `/admin/contacts/${"a".repeat(64)}`, "a 64-character contact ID is left alone");
  const span = { name: `GET /brief/${key}`, attributes: { "url.full": `https://www.spaarke.com/brief/${key}`, "http.method": "GET" } as Record<string, unknown> };
  new red.RedactKeysSpanProcessor().onEnd(span);
  assert.equal(span.name, "GET /brief/[key]");
  assert.equal(span.attributes["url.full"], "https://www.spaarke.com/brief/[key]");
  ok("link keys are blanked in telemetry span names and URLs (NFR-01)");
}

{
  const si = await import("@/lib/market/shared-inbox");
  assert.equal(si.looksShared("Contact@Firm.com"), true);
  assert.equal(si.looksShared("investors+deals@firm.com"), true, "a plus tag does not hide a shared name");
  assert.equal(si.looksShared("jane.doe@firm.com"), false);
  assert.equal(si.isSharedInbox({}, "info@firm.com"), true, "unset, the address decides");
  assert.equal(si.isSharedInbox({ sharedInbox: "no" }, "info@firm.com"), false, "a hand setting wins");
  assert.equal(si.isSharedInbox({ sharedInbox: "yes" }, "jane@firm.com"), true);
  assert.equal(si.orgDomain("us.firm.com"), "firm.com");
  assert.equal(si.orgDomain("mail.firm.co.uk"), "firm.co.uk");
  assert.equal(si.sameOrganization("jane@us.firm.com", "contact@firm.com"), true);
  assert.equal(si.sameOrganization("jane@firm.co.uk", "contact@other.co.uk"), false, "two firms under co.uk are not one");
  assert.equal(si.sameOrganization("jane@firmcapital.com", "contact@firm.com"), false);
  assert.equal(si.isPersonalEmail("someone@gmail.com"), true);
  assert.equal(si.isPersonalEmail("someone@Hotmail.co.uk"), true);
  assert.equal(si.isPersonalEmail("jane@firm.com"), false);
  const ar = await import("@/lib/market/access-requests");
  const code = (body: unknown) => {
    try {
      ar.parseClaim(body);
      return "ok";
    } catch (e) {
      return (e as InstanceType<typeof ar.ClaimError>).code;
    }
  };
  assert.equal(code({ name: "Jane", email: "jane@firm.com" }), "ok");
  assert.equal(code({ name: "", email: "jane@firm.com" }), "NAME");
  assert.equal(code({ name: "Jane", email: "not an address" }), "INVALID");
  assert.equal(code({ name: "Jane", email: "jane@gmail.com" }), "PERSONAL_EMAIL");
  assert.equal(code({ name: "Jane", email: "info@firm.com" }), "SHARED_ADDRESS");
  const text = ar.grantText({ recipient: "Jane", shared: "contact@firm.com", link: "https://site.test/i/KEY", code: "X-001", site: "https://site.test" });
  assert.ok(text.includes("https://site.test/i/KEY") && text.includes("X-001") && text.includes("contact@firm.com"));
  assert.ok(!/\u2014/.test(text), "no em dash in the email");
  ok("shared-inbox addresses, personal domains, same organization, and the request form's checks (FR-27)");
}

{
  // Signing in without the code (FR-28 to FR-30): the messages and the form checks.
  const ar = await import("@/lib/market/access-requests");
  const sg = await import("@/lib/market/investor-signin");
  const link = sg.linkText({ recipient: "Jane", link: "https://site.test/i/KEY", code: "X-001" });
  assert.ok(link.startsWith("Hello Jane,") && link.includes("https://site.test/i/KEY") && link.includes("X-001") && link.includes("on your phone"));
  const none = sg.noAccessText({ site: "https://site.test" });
  assert.ok(none.includes("https://site.test/investor#request") && !none.includes("Hello Jane"));
  const got = sg.requestReceivedText({ recipient: "Jane" });
  assert.ok(got.includes("Ralph will review it"));
  const approved = ar.grantText({ recipient: "Jane", link: "https://site.test/i/KEY", code: "X-001", site: "https://site.test", how: "approved" });
  assert.ok(approved.includes("is approved") && approved.includes("X-001") && !approved.includes("undefined"));
  const joined = ar.grantText({ recipient: "Jane", link: "https://site.test/i/KEY", code: "X-001", site: "https://site.test", how: "joined" });
  assert.ok(joined.includes("You asked for a link") && !joined.includes("undefined"));
  for (const t of [link, none, got, approved, joined]) assert.ok(!/\u2014/.test(t), "no em dash in the emails");
  assert.equal(sg.parseLinkRequest({ email: "  Jane@Firm.com " }), "jane@firm.com");
  assert.throws(() => sg.parseLinkRequest({ email: "nope" }), (e: Error) => e instanceof sg.SigninError && e.code === "INVALID");
  const req = sg.parseOpenRequest({ name: " Jane   Doe ", email: "jane@gmail.com", firm: "  Doe   Capital ", note: "Sent by Bob.\nThanks." });
  assert.deepEqual(req, { name: "Jane Doe", email: "jane@gmail.com", firm: "Doe Capital", note: "Sent by Bob.\nThanks." }, "a personal address may ask; Ralph decides");
  assert.equal(sg.parseOpenRequest({ name: "Jane", email: "jane@firm.com" }).firm, undefined);
  assert.throws(() => sg.parseOpenRequest({ name: "", email: "jane@firm.com" }), (e: Error) => e instanceof sg.SigninError && e.code === "NAME");
  assert.throws(() => sg.parseOpenRequest({ name: "Jane", email: "x" }), (e: Error) => e instanceof sg.SigninError && e.code === "INVALID");
  assert.equal(sg.parseOpenRequest({ name: "Jane", email: "jane@firm.com", note: "x".repeat(5000) }).note!.length, 1000);
  assert.equal(sg.tenMinutes(new Date("2026-08-01T12:07:00.000Z")), "2026-08-01T12:0");
  ok("the sign-in messages, the link request and the request form's checks (FR-28 to FR-30)");
}

// ----- Business Planning Lab (BP-01 task 061): isolation and confidentiality -----

/** Every plan route handler, with the params its folder names. Discovered, so a new route is covered too. */
async function planHandlers() {
  const { readdirSync } = await import("node:fs");
  const { pathToFileURL, fileURLToPath } = await import("node:url");
  const root = fileURLToPath(new URL("../src/app/api/admin/plan/", import.meta.url));
  const files = readdirSync(root, { recursive: true })
    .map(String)
    .map((f) => f.replace(/\\/g, "/"))
    .filter((f) => f.endsWith("route.ts"));
  const out: { file: string; method: string; call: (r: Request, id?: string) => Promise<Response> }[] = [];
  for (const f of files) {
    const mod = (await import(pathToFileURL(root + f).href)) as Record<string, unknown>;
    const names = [...f.matchAll(/\[(\w+)\]/g)].map((m) => m[1]);
    for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
      const h = mod[method];
      if (typeof h === "function")
        out.push({ file: f, method, call: (r, id = "0123456789ab") => (h as (r: Request, c: unknown) => Promise<Response>)(r, { params: Promise.resolve(Object.fromEntries(names.map((n) => [n, id]))) }) });
    }
  }
  return out;
}
const planPrincipal = (roles: string[], userId = "u1") =>
  Buffer.from(JSON.stringify({ identityProvider: "aad", userId, userDetails: "planner@example.test", userRoles: ["anonymous", "authenticated", ...roles] })).toString("base64");
const planRequestFor = (h: { file: string; method: string }, roles: string[] | null, init: { body?: unknown; ifMatch?: string; userId?: string; id?: string; query?: string } = {}) => {
  const headers: Record<string, string> = { "sec-fetch-site": "same-origin" };
  if (roles) headers["x-ms-client-principal"] = planPrincipal(roles, init.userId);
  if (h.method !== "GET") headers["content-type"] = "application/json";
  if (init.ifMatch) headers["if-match"] = init.ifMatch;
  const path = h.file.replace(/route\.ts$/, "").replace(/\[\w+\]/g, init.id ?? "0123456789ab");
  return new Request(`https://www.spaarke.com/api/admin/plan/${path}${init.query ?? ""}`, { method: h.method, headers, body: h.method === "GET" ? undefined : JSON.stringify(init.body ?? {}) });
};

{
  const handlers = await planHandlers();
  assert.ok(handlers.length >= 10, "every plan route handler is found");
  for (const h of handlers) {
    const out = await h.call(planRequestFor(h, null));
    assert.equal(out.status, 401, `${h.method} ${h.file} signed out`);
    for (const roles of [["investor"], [], ["member"]]) {
      const res = await h.call(planRequestFor(h, roles));
      assert.equal(res.status, 403, `${h.method} ${h.file} as ${roles.join(",") || "no role"}`);
    }
  }
  const { readFileSync, readdirSync } = await import("node:fs");
  const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  // Every route starts with planRequest; every page checks plan access (the investor role or the contact's grant) before it reads.
  for (const h of handlers) {
    const text = src(`app/api/admin/plan/${h.file}`);
    const body = text.slice(text.indexOf(`export async function ${h.method}(`));
    assert.ok(/^export async function \w+\([^)]*\)[^{]*\{\s*const ctx = await planRequest\(/.test(body), `${h.method} ${h.file} starts with planRequest`);
  }
  const pages = readdirSync(new URL("../src/app/admin/plan/", import.meta.url), { recursive: true }).map(String).map((f) => f.replace(/\\/g, "/")).filter((f) => f.endsWith("page.tsx"));
  assert.ok(pages.length >= 3, "the plan pages are found");
  for (const p of pages) {
    const text = src(`app/admin/plan/${p}`);
    const gate = text.search(/if \(!isMarketConfigured\(\) \|\| !\(await staffCanReadPlans\(access\.principal\)\)\) notFound\(\);/);
    assert.ok(/await requireAdmin\(/.test(text) && gate > 0, `${p} checks admin and plan access`);
    for (const read of ["getPlan(", "listPlans(", "loadResultSet("]) {
      const at = text.indexOf(read, text.indexOf("export default"));
      assert.ok(at === -1 || at > gate, `${p} reads plans only after the check`);
    }
  }
  ok(`plan routes refuse signed-out (401) and investor, member or no-role sessions (403): ${handlers.length} handlers; pages gate before reading (BP-01 NFR-42, task 061)`);
}

{
  // No plan figures, salaries or reference values in git. The private files stay outside the
  // repository; the check reads them locally and reports file names and counts, never values.
  const { readFileSync, existsSync, readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { spawnSync } = await import("node:child_process");
  const pkg = process.env.PLAN_REFERENCE_PACKAGE?.trim();
  const priv = process.env.PLAN_PRIVATE_SOURCE?.trim();
  const sources: string[] = [];
  if (pkg && existsSync(join(pkg, "inputs.json"))) sources.push(join(pkg, "inputs.json"), join(pkg, "expected.json"));
  const commercial = process.env.COMMERCIAL_V2_PACKAGE?.trim();
  const walk = (p: string): string[] => (statSync(p).isDirectory() ? readdirSync(p).filter((n) => !n.startsWith(".") && n !== "node_modules" && n !== "__pycache__").flatMap((n) => walk(join(p, n))) : /\.(json|ts|js|md|py|csv)$/.test(p) ? [p] : []);
  if (priv && existsSync(priv)) sources.push(...walk(priv));
  // BP-02: the revision 02 package and its private fixtures (task 071).
  if (commercial && existsSync(commercial)) sources.push(...walk(commercial));
  if (!sources.length) {
    console.log("  --  private-value scan skipped: set PLAN_REFERENCE_PACKAGE, PLAN_PRIVATE_SOURCE or COMMERCIAL_V2_PACKAGE to run it");
  } else {
    // Distinctive numbers only: five or more significant digits, or at least three decimals.
    // Round figures (one or two leading digits, then zeros) are too common to scan.
    const distinctive = new Set<string>();
    for (const f of sources) {
      for (const m of readFileSync(f, "utf8").matchAll(/(?<![\w.])-?\d{1,3}(?:[,_]?\d{3})*(?:\.\d+)?(?![\w.])/g)) {
        const plain = m[0].replace(/[,_-]/g, "");
        const [int, dec = ""] = plain.split(".");
        const sig = int.replace(/^0+/, "").replace(/0+$/, "");
        if (sig.length >= 3 && int.length >= 5) distinctive.add(int.replace(/^0+/, ""));
        else if (dec.replace(/0+$/, "").length >= 3) distinctive.add(`${int}.${dec.replace(/0+$/, "")}`);
      }
    }
    const tracked = spawnSync("git", ["ls-files", "-z"], { encoding: "utf8" }).stdout.split("\0").filter((f) => f && !/\.(png|jpe?g|gif|webp|avif|ico|pdf|mp4|webm|mov|woff2?|ttf|otf|xlsx|docx|pptx|zip|lock)$/i.test(f) && f !== "package-lock.json");
    const hits = new Map<string, number>();
    const forms = (n: string) => {
      const [int, dec] = n.split(".");
      const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      return [n, dec ? `${grouped}.${dec}` : grouped];
    };
    const patterns = [...distinctive].map((n) => new RegExp(`(?<![\\w.])(?:${forms(n).map((x) => x.replace(/\./g, "\\.")).join("|")})(?![\\w]|\\.\\d)`));
    for (const f of tracked) {
      let text: string;
      try {
        text = readFileSync(f, "utf8");
      } catch {
        continue;
      }
      const n = patterns.filter((re) => re.test(text)).length;
      if (n) hits.set(f, n);
    }
    assert.deepEqual([...hits].map(([f, n]) => `${f} (${n})`), [], "no private plan value appears in a tracked file");
    ok(`no reference, plan, salary or commercial package value in git: ${distinctive.size} distinctive values from ${sources.length} private files, ${tracked.length} tracked files scanned (tasks 061, 071)`);
  }
}

// ----- Report library (BP-03 task 003): one audience policy -----

{
  // Pure: the same functions the exhibit and export routes call. Out-of-audience requests become 404s.
  const { audiencesFor, canSee, assertCanSee, ReportNotFoundError } = await import("@/lib/reports/audience");
  type Actor = import("@/lib/engagement/authorize").Actor;
  const slug = "check-program";
  const investorActor = (contactId: string) =>
    ({
      kind: "participant",
      access: { campaign: { slug }, member: { contactId, engagementId: "e1" }, contact: { email: "p@example.test" }, key: "k" },
      engagement: { programSlug: slug, id: "e1", type: "investor", name: "Example" },
    }) as unknown as Actor;
  const staffActor: Actor = { kind: "staff", principal: { userId: "u1", userDetails: "staff@example.test", identityProvider: "aad", roles: ["authenticated", "admin", "investor"] } };
  const ctx = { planGrant: (id: string) => id === "c-plan" };
  const staffOnly = { audiences: ["staff"] as const };
  const planOnly = { audiences: ["investor-plan"] as const };

  assert.equal(await canSee(investorActor("c-1"), staffOnly, undefined, ctx), false, "an investor is refused a staff-only exhibit");
  await assert.rejects(assertCanSee(investorActor("c-1"), staffOnly, undefined, ctx), (e: unknown) => e instanceof ReportNotFoundError && e.status === 404);
  assert.equal(await canSee(investorActor("c-1"), planOnly, undefined, ctx), false, "no plan grant, no plan exhibit");
  assert.equal(await canSee(investorActor("c-plan"), planOnly, undefined, ctx), true, "the plan grant opens investor-plan");
  assert.equal(await canSee(investorActor("c-plan"), staffOnly, undefined, ctx), false, "the plan grant does not open staff exhibits");
  assert.equal(await canSee(null, { audiences: ["investor"] }), false, "signed out sees public only");
  assert.deepEqual([...(await audiencesFor(staffActor))].sort(), ["corporate", "investor", "investor-plan", "member", "public", "staff"]);
  await assertCanSee(staffActor, staffOnly);
  ok("report audience policy: investors refused staff-only exhibits (404), the plan grant opens investor-plan only, staff see all (BP-03 task 003)");
}

// --- BP-03 task 071: R6 exhibits are staff-only (decision M6) -----------------
{
  const { readFileSync: rd, readdirSync: ls, statSync: st } = await import("node:fs");
  const { join: pj } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const root = fileURLToPath(new URL("../src/", import.meta.url));
  const walk = (p: string): string[] => (st(p).isDirectory() ? ls(p).flatMap((n) => walk(pj(p, n))) : /\.(ts|tsx)$/.test(p) && !/\.test\.tsx?$/.test(p) ? [p] : []);
  const { R6_EXHIBIT_IDS } = await import("@/lib/reports/staff-exhibits");
  const { INVESTOR_REPORTS } = await import("@/lib/reports/reports");
  const { reportsFor } = await import("@/components/scenario/investor/shell-state");
  // The investor lab and Our Pitch: the lab pages, the workspace page, the scenario routes and the pitch sources.
  const files = [
    ...walk(pj(root, "app", "investor", "lab")),
    pj(root, "app", "investor", "page.tsx"),
    ...walk(pj(root, "app", "api", "engagement")),
    pj(root, "components", "engagement", "InvestorLabWorkspace.tsx"),
    pj(root, "components", "engagement", "investor-workspace.ts"),
    pj(root, "lib", "engagement", "pitch.ts"),
    pj(root, "lib", "engagement", "pitch-source.ts"),
    pj(root, "lib", "engagement", "view-context.ts"),
  ];
  assert.ok(files.length > 5, "the investor lab and Our Pitch routes were found");
  for (const f of files) {
    const text = rd(f, "utf8");
    for (const id of R6_EXHIBIT_IDS) assert.ok(!text.includes(id), `${f} references ${id}`);
    assert.doesNotMatch(text, /reports\/staff-exhibits|reports\/r6\/|scenario\/investment["']/, `${f} imports a staff-only R6 module`);
  }
  // The only report naming them is staff-only, and investors are never listed it.
  const naming = INVESTOR_REPORTS.filter((r) => R6_EXHIBIT_IDS.some((id) => r.exhibits.includes(id)));
  assert.deepEqual(naming.map((r) => [r.reportId, r.audiences]), [["investment-value", ["staff"]]]);
  assert.ok(!reportsFor("investor").some((r) => r.reportId === "investment-value"), "investors are not listed R6");
  // The server policy: an investor (with or without the plan grant) gets the 404 for every R6 exhibit and variant; staff see them.
  const { STAFF_EXHIBITS } = await import("@/lib/reports/staff-exhibits");
  const { canSee: see } = await import("@/lib/reports/audience");
  type Actor = import("@/lib/engagement/authorize").Actor;
  const investor = (contactId: string) =>
    ({
      kind: "participant",
      access: { campaign: { slug: "check-program" }, member: { contactId, engagementId: "e1" }, contact: { email: "p@example.test" }, key: "k" },
      engagement: { programSlug: "check-program", id: "e1", type: "investor", name: "Example" },
    }) as unknown as Actor;
  const staff: Actor = { kind: "staff", principal: { userId: "u1", userDetails: "staff@example.test", identityProvider: "aad", roles: ["authenticated", "admin", "investor"] } };
  const grant = { planGrant: (id: string) => id === "c-plan" };
  for (const e of STAFF_EXHIBITS) {
    for (const v of [undefined, ...e.variants]) {
      for (const who of [investor("c-1"), investor("c-plan"), null]) assert.equal(await see(who, e, v, grant), false, `${e.exhibitId} ${v ?? ""} refused`);
    }
    assert.ok(await see(staff, e, "exhibit") && (await see(staff, e, "detailed")), `staff see ${e.exhibitId}`);
  }
  ok("the investor lab and Our Pitch routes never reference the R6 exhibit ids or the staff-only R6 modules; only the staff-only report names them; investors are refused every R6 exhibit and variant (BP-03 task 071)");
}

const cs = process.env.STORAGE_ACCOUNT_CONNECTION?.trim();
const suffix = process.env.MA_TABLE_SUFFIX?.trim();

if (!cs || !suffix) {
  console.log("\nStorage checks skipped: set STORAGE_ACCOUNT_CONNECTION and MA_TABLE_SUFFIX to run them.");
  console.log(`\n${passed} checks passed.`);
  process.exit(0);
}

console.log(`\nStorage checks (tables suffixed "${suffix}")`);

const contacts = await import("@/lib/market/contacts");
const contactAdmin = await import("@/lib/market/contact-admin");

const run = randomBytes(3).toString("hex");
const addr = (local: string, domain = `inv-${run}.example.test`) => `${local}@${domain}`;
const who = "check@example.test";

async function newContact(local: string) {
  const r = await contacts.resolveContact({ email: addr(local), name: `Check ${local}` }, { source: "contact.added" });
  assert.ok(r.status === "created" || r.status === "found");
  return r.contact;
}

{
  // Investor batch sync (2026-12-17): a model publish reaches every open investor campaign,
  // and Copy investor setup brings a new batch up to the same setup. Synthetic figures only.
  const sets = await import("@/lib/scenario/assumption-sets");
  const setup = await import("@/lib/market/investor-setup-copy");
  const { syntheticV5 } = await import("@/lib/scenario/commercial/fixtures");
  const { BlobServiceClient } = await import("@azure/storage-blob");
  const blobs = BlobServiceClient.fromConnectionString(cs).getContainerClient("private-investor");
  await blobs.createIfNotExists();

  const src = `sync-a-${run}`;
  const open = `sync-b-${run}`;
  const closed = `sync-c-${run}`;
  const uat = `uat-sync-${run}`;
  const plain = `sync-o-${run}`;
  for (const [slug, kind] of [[src, "raise"], [open, "raise"], [closed, "raise"], [uat, "raise"], [plain, "outreach"]] as const) {
    await campAdmin.createCampaign({ slug, name: `Check ${slug}`, kind, visibility: "investor" }, who);
  }
  await campAdmin.updateCampaign(closed, { closed: true }, who);

  const targets = setup.syncTargets(src, await camp.listCampaigns()).map((c) => c.slug);
  assert.ok(targets.includes(open), "an open raise campaign is a target");
  assert.ok(!targets.includes(src) && !targets.includes(closed) && !targets.includes(uat) && !targets.includes(plain), "never the source, a closed one, a staff test one, or another kind");
  assert.deepEqual(setup.syncTargets(uat, await camp.listCampaigns()), [], "a staff test campaign syncs nowhere");

  // The multi-campaign publish: the same set version on the source and every open raise campaign.
  const version = `2026-12-17-${run}`;
  const v5 = { engine: "investor-v5", engineVersion: "investor-v5", version, status: "unreconciled", illustrative: ["costPersonnel"], inputs: syntheticV5 };
  await sets.putAssumptionSet(src, v5, "investor-v5");
  const sync = await setup.publishToOpenRaises(src, v5, "investor-v5", version, who);
  assert.ok(sync.applied.some((c) => c.slug === open), "applied to the open batch");
  assert.ok(!sync.failed.some((c) => [src, open].includes(c.slug)), "no failure on the campaigns of this run");
  sets.clearSetCache();
  assert.equal((await sets.currentSet(open, "investor-v5"))?.version, version, "the open batch now serves the published version");
  for (const s of [closed, uat, plain]) assert.equal(await sets.currentSet(s, "investor-v5"), null, `${s} is left alone`);
  const uatOnly = await setup.publishToOpenRaises(uat, v5, "investor-v5", version, who);
  assert.deepEqual([uatOnly.applied, uatOnly.failed], [[], []], "a publish on a staff test campaign stays there");
  const routeSrc = (await import("node:fs")).readFileSync("src/app/api/admin/campaigns/[slug]/model/route.ts", "utf8");
  assert.ok(/publishToOpenRaises\(ctx\.campaign\.slug, raw, "investor-v5", version/.test(routeSrc) && /appliedTo/.test(routeSrc) && /failedOn/.test(routeSrc), "model publish applies to the open campaigns and reports where");

  // A source campaign with the whole setup, plus things that must never be copied.
  await sets.putAssumptionSet(src, { engine: "investor-dilution", engineVersion: "investor-v4", version: "2026-12-17", status: "unreconciled", inputs: { investorOwnership: 20, memberEquityPool: 10 } }, "investor-dilution");
  const put = async (name: string, body: string, headers: { blobContentType: string; blobCacheControl?: string; blobContentDisposition?: string }) =>
    blobs.getBlockBlobClient(name).upload(body, Buffer.byteLength(body), { blobHTTPHeaders: headers });
  await put(`${src}/deck.pdf`, "%PDF synthetic", { blobContentType: "application/pdf", blobContentDisposition: 'inline; filename="deck.pdf"' });
  await put(`${src}/photo.jpg`, "jpeg synthetic", { blobContentType: "image/jpeg", blobCacheControl: "private, max-age=300" });
  await put(`${src}/slides/2026-12-17/manifest.json`, JSON.stringify({ version: "2026-12-17", slides: [{ n: 1, full: "01.webp", thumb: "01-thumb.webp", alt: "Slide 1" }] }), { blobContentType: "application/json", blobCacheControl: "no-store" });
  await put(`${src}/slides/2026-12-17/01.webp`, "webp", { blobContentType: "image/webp", blobCacheControl: "private, max-age=31536000, immutable" });
  await put(`${src}/slides/2026-12-17/01-thumb.webp`, "webp-thumb", { blobContentType: "image/webp" });
  await put(`${src}/slides/current.json`, JSON.stringify({ version: "2026-12-17" }), { blobContentType: "application/json", blobCacheControl: "no-store" });
  for (const dir of ["held", "saved", "scenarios", "releases", "snapshots"]) await put(`${src}/${dir}/x.json`, "{}", { blobContentType: "application/json" });
  await material.saveMaterial(src, "bio", "Synthetic bio.", who, new Date(), { approve: true });
  await material.saveMaterial(src, "summary", "Synthetic summary.", who, new Date(), { approve: true });
  await material.saveMaterial(src, "summary", "Synthetic summary, edited.", who);
  await material.setMaterialAudience(src, "summary", "diligence", who);
  const member = await newContact("sync-member");
  await camp.addMember({ campaignSlug: src, contactId: member.id });

  // The route: investor role, an approver, a confirmed source.
  const principalFor = (roles: string[]) =>
    Buffer.from(JSON.stringify({ identityProvider: "aad", userId: "setup-approver", userDetails: who, userRoles: ["anonymous", "authenticated", ...roles] })).toString("base64");
  const setupRoute = await import("@/app/api/admin/campaigns/[slug]/investor-setup/route");
  const copy = (to: string, roles: string[], from: string) =>
    setupRoute.POST(
      new Request(`http://localhost/api/admin/campaigns/${to}/investor-setup`, {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", "x-ms-client-principal": principalFor(roles) },
        body: JSON.stringify({ from }),
      }),
      { params: Promise.resolve({ slug: to }) },
    );
  const target = `sync-d-${run}`;
  await campAdmin.createCampaign({ slug: target, name: "Check new batch", kind: "raise", visibility: "investor" }, who);
  const approversBefore = process.env.PLAN_APPROVERS;
  process.env.PLAN_APPROVERS = "aad:setup-approver";
  try {
    assert.equal((await copy(target, ["admin"], src)).status, 404, "an admin without the investor role gets 404");
    process.env.PLAN_APPROVERS = "aad:someone-else";
    assert.equal((await copy(target, ["admin", "investor"], src)).status, 403, "only an approver copies");
    process.env.PLAN_APPROVERS = "aad:setup-approver";
    assert.equal((await copy(target, ["admin", "investor"], target)).status, 400, "not from itself");
    assert.equal((await copy(target, ["admin", "investor"], plain)).status, 404, "only from a raise campaign");
    const res = await copy(target, ["admin", "investor"], src);
    assert.equal(res.status, 200, "the copy runs");
    const body = (await res.json()) as setup.SetupCopyResult;
    assert.deepEqual(body.sets.map((s) => `${s.engine}@${s.version}`).sort(), [`investor-dilution@2026-12-17`, `investor-v5@${version}`].sort(), "the sets that exist are copied");
    assert.deepEqual(body.setsFailed, []);
    assert.deepEqual(body.files.sort(), ["deck.pdf", "photo.jpg", "slides/2026-12-17/01-thumb.webp", "slides/2026-12-17/01.webp", "slides/2026-12-17/manifest.json", "slides/current.json"]);
    assert.deepEqual(body.texts.sort(), ["bio", "summary"]);
  } finally {
    if (approversBefore === undefined) delete process.env.PLAN_APPROVERS;
    else process.env.PLAN_APPROVERS = approversBefore;
  }
  sets.clearSetCache();
  for (const engine of ["investor-v5", "investor-dilution"] as const) {
    const a = await blobs.getBlobClient(`${src}/assumptions/${engine}/current.json`).downloadToBuffer();
    const b = await blobs.getBlobClient(`${target}/assumptions/${engine}/current.json`).downloadToBuffer();
    assert.equal(b.toString(), a.toString(), `current.json of ${engine} names the same version`);
  }
  assert.equal(await sets.currentSet(target, "investor"), null, "a set the source lacks is not invented");
  const props = await blobs.getBlobClient(`${target}/deck.pdf`).getProperties();
  assert.deepEqual([props.contentType, props.contentDisposition], ["application/pdf", 'inline; filename="deck.pdf"'], "the deck keeps its headers");
  const slide = await blobs.getBlobClient(`${target}/slides/2026-12-17/01.webp`).getProperties();
  assert.deepEqual([slide.contentType, slide.cacheControl], ["image/webp", "private, max-age=31536000, immutable"], "a slide keeps its headers");
  assert.equal((await blobs.getBlobClient(`${target}/slides/current.json`).downloadToBuffer()).toString(), JSON.stringify({ version: "2026-12-17" }));
  for (const dir of ["held", "saved", "scenarios", "releases", "snapshots"]) assert.equal(await blobs.getBlobClient(`${target}/${dir}/x.json`).exists(), false, `${dir}/ is never copied`);
  const texts = await material.getMaterial(target);
  assert.deepEqual([texts.bio.status, texts.bio.text], ["approved", "Synthetic bio."], "an approved text arrives approved");
  assert.deepEqual([texts.summary.status, material.liveText(texts.summary), texts.summary.text, texts.summary.audience.class], ["draft", "Synthetic summary.", "Synthetic summary, edited.", "diligence"], "a draft keeps its live text, its pending draft and its audience");
  assert.equal(texts.memo.updatedAt, undefined, "a text never written stays unwritten");
  assert.deepEqual(await camp.listMembers(target), [], "members are never copied");
  const month = new Date().toISOString().slice(0, 7);
  const log = await (await import("@/lib/market/audit")).listAudit(month, 100_000);
  assert.ok(log.some((e) => e.action === "campaign.copy_investor_setup" && e.entityId === target), "the copy is audited");
  assert.ok(log.some((e) => e.action === "model.publish_sync" && e.entityId === open), "each synced campaign is audited");
  ok("a model publish reaches every open investor campaign but closed and staff test ones; Copy investor setup brings sets, deck, photo, slides and texts, and nothing else (2026-12-17)");
}

{
  // What investors see (2026-12-17): the campaign page's one-click publish stages the served set on its
  // default case, approves it as the signed-in approver and publishes it. Synthetic figures only.
  const sets = await import("@/lib/scenario/assumption-sets");
  const releases = await import("@/lib/reports/releases");
  const status = await import("@/lib/reports/release-status");
  const resolve = await import("@/app/admin/reports/releases/resolve");
  const { syntheticV5 } = await import("@/lib/scenario/commercial/fixtures");
  const slug = `rel-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check releases", kind: "raise", visibility: "investor" }, who);
  const setFile = (version: string) => ({
    engine: "investor-v5",
    engineVersion: "investor-v5",
    version,
    modelVersion: "09.01",
    status: "reconciled",
    illustrative: [],
    approvedAt: "2026-12-17",
    defaultPreset: "synthetic",
    presets: [{ id: "synthetic", label: "Synthetic Case", inputs: {}, investors: true }],
    inputs: syntheticV5,
  });
  const v1 = `2026-12-17-${run}`;
  await sets.putAssumptionSet(slug, setFile(v1), "investor-v5");
  sets.clearSetCache();
  const store = releases.blobReleaseStore();
  assert.ok(store, "the release store opens on the emulator");
  const deps = { store: store! };
  const approverP = { identityProvider: "aad", userId: "release-approver", userDetails: who, roles: ["admin", "investor"] };
  const otherP = { ...approverP, userId: "someone-else" };
  const campaign = (await camp.getCampaign(slug))!;
  const live = await resolve.liveModel(campaign);
  assert.deepEqual(live, { version: v1, modelVersion: "09.01", caseLabel: "Synthetic Case" }, "the live model is the served set and its default case");
  let seen = await resolve.publishedWithSet(deps, slug, "investor");
  assert.equal(status.releaseStatus(seen.release, seen.pinned, live).state, "none");
  const approversBefore = process.env.PLAN_APPROVERS;
  process.env.PLAN_APPROVERS = "aad:release-approver";
  try {
    await assert.rejects(resolve.publishLiveModel(deps, campaign, "investor", otherP, who, v1), releases.ReleaseError, "only an approver publishes");
    assert.equal(await releases.readPointer(deps, slug, "investor"), null, "a refused publish writes nothing");
    await assert.rejects(resolve.publishLiveModel(deps, campaign, "investor", approverP, who, "2026-01-01"), /changed/, "a stale page is refused");
    const first = await resolve.publishLiveModel(deps, campaign, "investor", approverP, who, v1, new Date(Date.UTC(2026, 11, 17, 9)));
    assert.equal(first.pointer.releaseId, first.release.releaseId, "the release is published");
    assert.equal(first.release.approvedBy, who, "approved as the signed-in approver");
    seen = await resolve.publishedWithSet(deps, slug, "investor");
    assert.equal(seen.pinned?.version, v1, "the published pointer names the served set's version");
    assert.equal(status.releaseStatus(seen.release, seen.pinned, live).state, "matches");
    assert.equal(await releases.readPointer(deps, slug, "investor-plan"), null, "the other audience is untouched");

    // A new model version: the release is behind until it is published again.
    const v2 = `2026-12-18-${run}`;
    await sets.putAssumptionSet(slug, { ...setFile(v2), modelVersion: "09.02" }, "investor-v5");
    sets.clearSetCache();
    const live2 = await resolve.liveModel(campaign);
    assert.equal(status.releaseStatus(seen.release, seen.pinned, live2).state, "behind");
    const second = await resolve.publishLiveModel(deps, campaign, "investor", approverP, who, v2, new Date(Date.UTC(2026, 11, 18, 9)));
    assert.equal(second.release.supersedes, first.release.releaseId, "the new release supersedes the old one");
    seen = await resolve.publishedWithSet(deps, slug, "investor");
    assert.equal(seen.pinned?.version, v2);
    assert.ok(status.isOlderRelease(first.release, second.release), "publishing the first one again is a rollback");
  } finally {
    if (approversBefore === undefined) delete process.env.PLAN_APPROVERS;
    else process.env.PLAN_APPROVERS = approversBefore;
  }
  const actionSrc = (await import("node:fs")).readFileSync("src/app/admin/reports/releases/actions.ts", "utf8");
  const oneClick = actionSrc.slice(actionSrc.indexOf("export async function publishLiveModelAction"));
  assert.ok(/action: "release\.approve"/.test(oneClick) && /action: "release\.publish"/.test(oneClick), "the one-click publish is audited as an approve and a publish");
  ok("the campaign page's one-click publish stages the served set, approves it as the signed-in approver and publishes it; others are refused before any write (2026-12-17)");
}

{
  // Remove from campaign: the member, its code, link and lone engagement go; the contact stays and can come back.
  const brief = await import("@/lib/private-brief");
  const cb = await import("@/lib/market/campaign-brief");
  const slug = `rm-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check remove", kind: "raise", visibility: "investor" }, who);
  const gone = await newContact("rm-gone");
  const stays = (await contacts.resolveContact({ email: addr("rm-stays", `rm-${run}.example.test`), name: "Check stays" }, { source: "contact.added" })).contact;
  const peer = (await contacts.resolveContact({ email: addr("rm-peer", `rm-${run}.example.test`), name: "Check peer" }, { source: "contact.added" })).contact;
  const key = cb.newBriefKey();
  const code = `RM${run}-1`;
  await brief.putBrief(key, { label: `rm-${run}-gone`, text: "", active: true, campaign: slug, audience: "investor" });
  await camp.addMember({ campaignSlug: slug, contactId: gone.id, code, briefKey: key, briefLabel: `rm-${run}-gone` });
  await camp.addMember({ campaignSlug: slug, contactId: stays.id });
  await camp.addMember({ campaignSlug: slug, contactId: peer.id });
  const before = (await camp.getMember(slug, gone.id))!;
  assert.ok(before.engagementId, "a raise member gets an engagement");
  assert.ok(await access.accessForKey(key), "the personal link works before removal");

  const removed = await campAdmin.removeMember(slug, gone.id, who);
  assert.equal(removed?.contactId, gone.id);
  assert.equal(await camp.getMember(slug, gone.id), null, "the member row is gone");
  assert.equal(await camp.findMemberByCode(code), null, "the code no longer resolves");
  assert.equal(await camp.findMemberByBriefLabel(`rm-${run}-gone`), null, "the label no longer resolves");
  assert.equal(await access.accessForKey(key), null, "the personal link stops working");
  assert.equal((await brief.listCampaignBriefRows(slug)).filter((r) => r.label === `rm-${run}-gone`).length, 0, "the link row is deleted");
  assert.equal(await records.getEngagement(slug, before.engagementId!), null, "an empty, untouched engagement is dropped");
  assert.deepEqual((await camp.listMembers(slug)).map((m) => m.contactId).sort(), [stays.id, peer.id].sort(), "the other members stay");
  const shared = (await camp.getMember(slug, peer.id))!.engagementId!;
  await campAdmin.removeMember(slug, peer.id, who);
  assert.ok(await records.getEngagement(slug, shared), "an engagement with someone left in it stays");
  assert.ok(await contacts.getContact(gone.id), "the contact stays");
  assert.equal(await campAdmin.removeMember(slug, gone.id, who), null, "removing twice finds nothing");

  const back = await camp.addMember({ campaignSlug: slug, contactId: gone.id });
  assert.ok(back?.engagementId && back.engagementId !== before.engagementId, "the contact can be added again, in a fresh engagement");
  console.log("ok - remove from campaign");
}

{
  const slug = `raise-${run}`;
  const created = await campAdmin.createCampaign({ slug, name: "Check raise", kind: "raise", visibility: "general" }, who);
  assert.equal(created.kind, "raise");
  assert.equal(created.visibility, "investor", "a raise campaign is created investor-only");
  const edited = await campAdmin.updateCampaign(slug, { visibility: "general" }, who);
  assert.equal(edited!.visibility, "investor", "a raise campaign cannot be made general");

  const closed = await campAdmin.updateCampaign(slug, { closed: true }, who);
  assert.ok(closed!.closedAt, "close sets closedAt");
  const again = await campAdmin.updateCampaign(slug, { closed: true }, who);
  assert.equal(again!.closedAt, closed!.closedAt, "closing twice keeps the first time");
  const reopened = await campAdmin.updateCampaign(slug, { closed: false }, who);
  assert.equal(reopened!.closedAt, undefined, "reopen clears closedAt");
  assert.equal((await camp.getCampaign(slug))!.closedAt, undefined);

  const general = await campAdmin.createCampaign({ slug: `plain-${run}`, name: "Check plain", kind: "outreach", visibility: "general" }, who);
  assert.equal(general.visibility, "general", "other kinds keep their visibility");
  assert.equal(general.closedAt, undefined);
  ok("a raise campaign stays investor-only, and close and reopen work (campaign close)");
}

{
  const slug = `raise-${run}`;
  const ann = await newContact("ann");
  const ben = await newContact("ben");
  await camp.addMember({ campaignSlug: slug, contactId: ann.id, code: `CHK${run}-001` });
  await camp.addMember({ campaignSlug: slug, contactId: ben.id, referredBy: ann.id });
  assert.equal((await camp.getMember(slug, ben.id))!.referredBy, ann.id);

  const r = await camp.setNotNow(slug, ann.id, true, "  timing  ");
  assert.equal(r!.after.notNow, true);
  assert.equal(r!.after.notNowReason, "timing");
  // Re-adding keeps notNow and referredBy; a second referrer does not replace the first.
  await camp.addMember({ campaignSlug: slug, contactId: ann.id, group: "A" });
  await camp.addMember({ campaignSlug: slug, contactId: ben.id, referredBy: (await newContact("cat")).id });
  const annAfter = (await camp.getMember(slug, ann.id))!;
  assert.equal(annAfter.notNow, true, "re-adding keeps not right now");
  assert.equal(annAfter.notNowReason, "timing");
  assert.ok(annAfter.notNowAt);
  assert.equal((await camp.getMember(slug, ben.id))!.referredBy, ann.id, "the first referrer stays");

  await camp.setNotNow(slug, ann.id, false);
  const cleared = (await camp.getMember(slug, ann.id))!;
  assert.equal(cleared.notNow, undefined);
  assert.equal(cleared.notNowAt, undefined);
  assert.equal(cleared.notNowReason, undefined);
  ok("not right now and referred by are kept on re-add, and not right now clears (FR-12, FR-16)");
}

{
  const slug = `raise-${run}`;
  const survivor = await newContact("dee");
  const other = await newContact("dee.other");
  await camp.addMember({ campaignSlug: slug, contactId: other.id });
  await camp.setNotNow(slug, other.id, true, "later");
  await contactAdmin.setContactOptOut(other.id, true, who);
  await contactAdmin.mergeContacts(survivor.id, other.id, who);
  const m = (await camp.getMember(slug, survivor.id))!;
  assert.equal(m.notNow, true, "merge moves not right now");
  const c = (await contacts.getContact(survivor.id))!;
  assert.equal(c.emailOptOut, true, "an opt-out on the merged record holds");
  assert.ok(c.emailOptOutAt);
  ok("merge keeps the member's not right now and the contact's opt-out (FR-12, FR-16)");
}

{
  const eve = await newContact("eve");
  const set = await contactAdmin.setContactOptOut(eve.id, true, who);
  assert.equal(set!.emailOptOut, true);
  const first = set!.emailOptOutAt;
  assert.ok(first);
  assert.equal((await contacts.getContact(eve.id))!.emailOptOut, true);
  const twice = await contactAdmin.setContactOptOut(eve.id, true, who);
  assert.equal(twice!.emailOptOutAt, first, "setting it again keeps the first time");
  const cleared = await contactAdmin.setContactOptOut(eve.id, false, who);
  assert.equal(cleared!.emailOptOut, undefined);
  const read = (await contacts.getContact(eve.id))!;
  assert.equal(read.emailOptOut, undefined);
  assert.equal(read.emailOptOutAt, undefined);
  ok("the email opt-out sets and clears by hand (FR-16)");
}

{
  const slug = `stg-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check stages", kind: "raise" }, who);
  const first = await stagesLib.listStages(slug);
  assert.equal(first.length, 12, "a new raise campaign gets the template");
  assert.deepEqual(first.map((s) => s.order), [...Array(12).keys()]);
  assert.deepEqual(await stagesLib.applyInvestorTemplate(slug, who), [], "the template never applies twice");
  await campAdmin.updateCampaign(slug, { name: "Check stages again" }, who);
  assert.equal((await stagesLib.listStages(slug)).length, 12);

  const plain = `stg-plain-${run}`;
  await campAdmin.createCampaign({ slug: plain, name: "Check plain stages", kind: "outreach" }, who);
  assert.equal((await stagesLib.listStages(plain)).length, 0, "other kinds get no stages");
  await campAdmin.updateCampaign(plain, { kind: "raise" }, who);
  assert.equal((await stagesLib.listStages(plain)).length, 12, "becoming a raise campaign applies the template");
  ok("the investor template is applied once, on create or on becoming a raise campaign (FR-13)");

  const book = first.find((s) => s.trigger === "call_booked")!;
  const renamed = await stagesLib.editStage(slug, book.id, { name: "Book a call", text: "Pick a time that suits you." }, who);
  assert.equal(renamed!.name, "Book a call");
  assert.equal((await stagesLib.getStage(slug, book.id))!.text, "Pick a time that suits you.");
  await stagesLib.editStage(slug, book.id, { enabled: false }, who);
  assert.equal((await stagesLib.getStage(slug, book.id))!.enabled, false);
  const ids = first.map((s) => s.id).reverse();
  await stagesLib.reorderStages(slug, ids, who);
  assert.deepEqual((await stagesLib.listStages(slug)).map((s) => s.id), ids);
  await assert.rejects(stagesLib.reorderStages(slug, ids.slice(1), who), /every stage once/);
  const { getTable } = await import("@/lib/market/tables");
  const auditTable = await getTable("audit");
  const actions: string[] = [];
  for await (const e of auditTable!.listEntities<{ action: string; entityId: string }>()) {
    if (String(e.entityId).startsWith(slug)) actions.push(e.action);
  }
  for (const a of ["stage.template", "stage.edit", "stage.switch", "stage.order"]) assert.ok(actions.includes(a), `${a} is audited`);
  ok("stage edits, switches and order are saved and audited (FR-13, NFR-06)");

  const zed = await newContact("zed");
  await camp.addMember({ campaignSlug: slug, contactId: zed.id });
  const campaign = (await camp.getCampaign(slug))!;
  const member = (await camp.getMember(slug, zed.id))!;
  const held = first.find((s) => s.trigger === "call_held")!;
  assert.equal(await stagesLib.markStage(campaign, member, held, true, who), true);
  assert.equal(await stagesLib.markStage(campaign, member, held, true, who), false, "a repeat adds nothing");
  const activityLib = await import("@/lib/market/activity");
  const log = await activityLib.listContactActivities(zed.id, 500);
  const stagesNow = await stagesLib.listStages(slug);
  let p = stagesLib.stageProgress(campaign, member, log, stagesNow);
  assert.equal(p.stages.find((s) => s.stage.id === held.id)!.done, true);
  assert.equal(await stagesLib.markStage(campaign, member, held, false, who), true);
  p = stagesLib.stageProgress(campaign, member, await activityLib.listContactActivities(zed.id, 500), stagesNow);
  assert.equal(p.stages.find((s) => s.stage.id === held.id)!.done, false);
  const entries = (await activityLib.listContactActivities(zed.id, 500)).filter((a) => a.type === "stage.marked");
  assert.equal(entries.length, 2, "a mark and its undo are both on the timeline");
  assert.ok(entries.every((a) => a.visibility === "investor" && a.campaignSlug === slug));
  ok("marking and undoing a stage log stage.marked entries, and a repeat adds nothing (FR-13, NFR-03)");
}

{
  const slug = `acc-${run}`;
  const campaign = await campAdmin.createCampaign({ slug, name: "Check access", kind: "raise" }, who);
  await campAdmin.updateCampaign(slug, { codePrefix: `A${run.toUpperCase()}` }, who);
  const inv = await newContact("ivy");
  const other = await newContact("oscar");
  await camp.addMember({ campaignSlug: slug, contactId: inv.id });
  await camp.addMember({ campaignSlug: slug, contactId: other.id });
  const codes = await import("@/lib/market/codes");
  const fresh = (await camp.getCampaign(slug))!;
  await codes.assignCodes(fresh, ["admin", "investor"], who);
  const briefLib = await import("@/lib/market/campaign-brief");
  const made = await briefLib.fillBriefRows(fresh);
  assert.equal(made, 2, "a raise campaign's coded members get keys before any brief text");
  const privateBrief = await import("@/lib/private-brief");
  const rows = await privateBrief.listCampaignBriefRows(slug);
  const ivy = (await camp.getMember(slug, inv.id))!;
  const ivyKey = rows.find((r) => r.label === ivy.briefLabel)!.key;
  assert.ok(ivy.code && ivyKey);

  const a = (await access.accessForKey(ivyKey))!;
  assert.equal(a.member.contactId, inv.id);
  assert.equal(a.campaign.slug, slug);
  assert.equal(await access.accessForKey(ivy.code!), null, "a code in the link signs no one in");
  assert.equal(await access.accessForKey(randomBytes(24).toString("base64url")), null, "a guessed key signs no one in");
  assert.equal(await access.accessForKey("../etc"), null);

  // The links export.
  const linksLib = await import("@/lib/market/campaign-links");
  const links = await linksLib.campaignLinks(fresh, ["admin", "investor"], null, who);
  assert.equal(links.find((l) => l.contactId === inv.id)!.investorUrl?.endsWith(`/i/${ivyKey}`), true);
  ok("a raise member's key resolves to them, and a code or a guessed key resolves to no one (FR-01)");

  // Email and code.
  assert.equal((await access.accessForCode(addr("ivy").toUpperCase(), ivy.code))!.member.contactId, inv.id, "case does not matter");
  assert.equal((await access.accessForCode(` ${addr("ivy")} `, ivy.code!.toLowerCase()))!.member.contactId, inv.id);
  assert.equal(await access.accessForCode(addr("oscar"), ivy.code), null, "a right code with another member's email fails");
  assert.equal(await access.accessForCode(addr("nobody"), ivy.code), null, "a right code with an unknown email fails");
  assert.equal(await access.accessForCode(addr("ivy"), `${ivy.code}9`), null, "a wrong code fails");
  assert.equal(await access.accessForCode("not an email", ivy.code), null);
  await contacts.addAlternateEmail(inv.id, addr("ivy.alt"));
  assert.ok(await access.accessForCode(addr("ivy.alt"), ivy.code), "an alternate email works");
  ok("email and code sign in only as a matching pair (FR-03)");

  // Sessions and the visit.
  const token = access.sealSession({ slug, contactId: inv.id, key: ivyKey })!;
  assert.equal((await access.accessForSession(token))!.member.contactId, inv.id);
  const forged = access.sealSession({ slug, contactId: other.id, key: ivyKey })!;
  assert.equal(await access.accessForSession(forged), null, "a session must name the key's own member");
  const tracking = await import("@/lib/market/investor-tracking");
  const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  const day = new Date("2026-04-02T10:00:00.000Z");
  await tracking.logBrowserVisit(a, "visitaaaa0001", { userAgent: CHROME }, day);
  await tracking.logBrowserVisit(a, "visitaaaa0001", { userAgent: CHROME }, new Date("2026-04-02T10:05:00.000Z"));
  await tracking.logBrowserVisit(a, "visitaaaa0002", { userAgent: CHROME }, new Date("2026-04-02T18:00:00.000Z"));
  await tracking.logBrowserVisit(a, "visitaaaa0003", { userAgent: CHROME, webdriver: true }, new Date("2026-04-03T09:00:00.000Z"));
  await tracking.logTab(a, "visitaaaa0002", "lab", new Date("2026-04-02T18:01:00.000Z"));
  await tracking.logTab(a, "visitaaaa0002", "lab", new Date("2026-04-02T18:02:00.000Z"));
  const activityLib = await import("@/lib/market/activity");
  const mine = await activityLib.listContactActivities(inv.id, 500);
  const visits = mine.filter((x) => x.type === "investor.visit");
  assert.equal(visits.length, 3, "each visit logs once, however often the browser reports it");
  assert.ok(visits.every((v) => v.campaignSlug === slug && v.visibility === "investor"));
  assert.equal(visits.filter((v) => v.scanner).length, 1, "an automated browser's visit is marked");
  const tabs = mine.filter((x) => x.type === "investor.tab");
  assert.equal(tabs.length, 1, "a tab logs once per visit");
  assert.equal(tabs[0].subject, "Scenario Lab");
  ok("a session works for its own member; each visit and its tabs log, and automation is marked (FR-01, FR-02)");

  // The route: cookie, relative redirect, no key in the address.
  const route = await import("@/app/i/[key]/route");
  const res = await route.GET(new Request(`http://localhost/i/${ivyKey}`), { params: Promise.resolve({ key: ivyKey }) });
  const opens = (await activityLib.listContactActivities(inv.id, 500)).filter((x) => x.type === "investor.link_opened");
  assert.equal(opens.length, 1, "opening the link is logged as a link open, not a visit");
  assert.equal(opens[0].scanner, true, "a request with no browser identified is marked");
  assert.equal(res.status, 303);
  assert.equal(res.headers.get("location"), "/investor");
  assert.equal(res.headers.get("referrer-policy"), "no-referrer");
  assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
  const set = res.headers.get("set-cookie") ?? "";
  assert.ok(/^inv_s=1\./.test(set) && /HttpOnly/i.test(set) && /Secure/i.test(set) && /SameSite=lax/i.test(set), set.replace(/=.*?;/, "=…;"));
  const bad = await route.GET(new Request("http://localhost/i/x"), { params: Promise.resolve({ key: ivy.code! }) });
  assert.equal(bad.headers.get("location"), "/investor?link=unknown");
  assert.equal(bad.headers.get("set-cookie"), null, "an unknown key sets no cookie");
  ok("/i/<key> sets the cookie and goes to /investor; any other key goes to the form (FR-01)");

  // Switched off, closed, removed.
  await privateBrief.setBriefActive(ivyKey, false);
  assert.equal(await access.accessForKey(ivyKey), null, "a switched-off key fails");
  assert.equal(await access.accessForSession(token), null, "and so does its session");
  assert.equal(await access.accessForCode(addr("ivy"), ivy.code), null);
  await privateBrief.setBriefActive(ivyKey, true);
  assert.ok(await access.accessForSession(token));
  await campAdmin.updateCampaign(slug, { closed: true }, who);
  assert.equal(await access.accessForSession(token), null, "closing the campaign ends sessions");
  assert.equal(await access.accessForCode(addr("ivy"), ivy.code), null);
  await campAdmin.updateCampaign(slug, { closed: false }, who);
  assert.ok(await access.accessForSession(token));
  await contactAdmin.deleteContact(inv.id, who);
  assert.equal(await access.accessForSession(token), null, "a removed member's session fails");
  assert.equal(await access.accessForKey(ivyKey), null);
  void campaign;
  ok("a switched-off key, a closed campaign or a removed member ends access (FR-02)");
}

{
  const slug = `mat-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check material", kind: "raise" }, who);
  const first = await material.saveMaterial(slug, "overview", "Version one.", who);
  assert.equal(first.previous, "", "the first save's previous version is the blank text");
  await material.saveMaterial(slug, "overview", "Version two.", who);
  let all = await material.getMaterial(slug);
  assert.equal(all.overview.text, "Version two.");
  assert.equal(all.overview.previous, "Version one.");
  assert.equal(all.bio.text, "", "an unwritten text is empty");
  const same = await material.saveMaterial(slug, "overview", "Version two.", who);
  assert.equal(same.previous, "Version one.", "saving the same text changes nothing");
  await material.undoMaterial(slug, "overview", who);
  all = await material.getMaterial(slug);
  assert.equal(all.overview.text, "Version one.");
  assert.equal(all.overview.previous, "Version two.", "undo keeps what it replaced, so it toggles");
  await assert.rejects(material.undoMaterial(slug, "bio", who), /no earlier version/);
  await material.saveMaterial(slug, "memo", "First memo.", who);
  await material.undoMaterial(slug, "memo", who);
  assert.equal((await material.getMaterial(slug)).memo.text, "", "undo of a first save puts back the blank text");
  ok("a saved text reads back at once, and undo restores the previous version (FR-22)");

  // The brief: a raise member's key serves the material; other campaigns are unchanged.
  const m1 = await newContact("mia");
  await camp.addMember({ campaignSlug: slug, contactId: m1.id });
  await campAdmin.updateCampaign(slug, { codePrefix: `M${run.toUpperCase()}` }, who);
  const codes = await import("@/lib/market/codes");
  const briefLib = await import("@/lib/market/campaign-brief");
  const privateBrief = await import("@/lib/private-brief");
  const fresh = (await camp.getCampaign(slug))!;
  await codes.assignCodes(fresh, ["admin", "investor"], who);
  await briefLib.fillBriefRows(fresh);
  const key = (await privateBrief.listCampaignBriefRows(slug))[0].key;
  let brief = (await privateBrief.getPrivateBrief(key))!;
  assert.ok(!brief.text.includes("Version one."), "a draft never reaches the brief (EM FR-10)");
  await material.approveMaterial(slug, "overview", who);
  brief = (await privateBrief.getPrivateBrief(key))!;
  assert.equal(brief.audience, "investor");
  assert.ok(brief.text.includes("Version one."), "the brief serves the approved material");
  await material.saveMaterial(slug, "qa", "Prepared answers.", who, new Date(), { approve: true });
  brief = (await privateBrief.getPrivateBrief(key))!;
  assert.ok(brief.text.includes("Prepared answers."), "an approved edit shows on the next request");
  await campAdmin.updateCampaign(slug, { closed: true }, who);
  assert.equal(await privateBrief.getPrivateBrief(key), null, "a closed campaign's brief ends");
  await campAdmin.updateCampaign(slug, { closed: false }, who);

  const gslug = `gen-${run}`;
  const gen = await campAdmin.createCampaign({ slug: gslug, name: "Check general brief", kind: "outreach", visibility: "general" }, who);
  const g1 = await newContact("gus");
  await camp.addMember({ campaignSlug: gslug, contactId: g1.id });
  await campAdmin.updateCampaign(gslug, { codePrefix: `G${run.toUpperCase()}` }, who);
  await codes.assignCodes((await camp.getCampaign(gslug))!, ["admin"], who);
  assert.equal(await briefLib.fillBriefRows((await camp.getCampaign(gslug))!), 0, "a general campaign still waits for brief text");
  await briefLib.saveCampaignBrief((await camp.getCampaign(gslug))!, "A general note.", who);
  const gkey = (await privateBrief.listCampaignBriefRows(gslug))[0].key;
  const gb = (await privateBrief.getPrivateBrief(gkey))!;
  assert.equal(gb.text, "A general note.");
  assert.equal(gb.audience, "general");
  void gen;
  ok("a raise member's brief serves the material and ends on close; other briefs are unchanged (FR-20)");

  // The admin routes: investor role only.
  const principalFor = (roles: string[]) =>
    Buffer.from(JSON.stringify({ identityProvider: "aad", userId: "u1", userDetails: who, userRoles: ["anonymous", "authenticated", ...roles] })).toString("base64");
  const routeMod = await import("@/app/api/admin/investor-material/[slug]/[name]/route");
  const put = (roles: string[], name = "bio") =>
    routeMod.PUT(
      new Request(`http://localhost/api/admin/investor-material/${slug}/${name}`, {
        method: "PUT",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", "x-ms-client-principal": principalFor(roles) },
        body: JSON.stringify({ text: "Founder bio." }),
      }),
      { params: Promise.resolve({ slug, name }) },
    );
  assert.equal((await put(["admin"])).status, 404, "an admin without the investor role gets nothing");
  assert.equal((await put(["admin", "investor"], "nope")).status, 404);
  assert.equal((await put(["admin", "investor"])).status, 200);
  assert.equal((await material.getMaterial(slug)).bio.text, "Founder bio.");
  ok("the material routes need the investor role (FR-22, NFR-02)");

  // Engagement Method task 006: drafts, approval and audience.
  {
    const s2 = `appr-${run}`;
    await campAdmin.createCampaign({ slug: s2, name: "Check approval", kind: "raise" }, who);
    const live = async (cls?: "introductory" | "diligence") => (await material.approvedMaterial(s2, cls)).overview.text;
    await material.saveMaterial(s2, "overview", "Approved one.", who, new Date(), { approve: true });
    assert.equal(await live(), "Approved one.");
    const draft = await material.saveMaterial(s2, "overview", "Draft two.", who);
    assert.equal(draft.status, "draft");
    assert.equal(await live(), "Approved one.", "a draft never replaces what investors see");
    assert.equal((await material.getMaterial(s2)).overview.text, "Draft two.", "the editor shows the draft");
    await material.saveMaterial(s2, "overview", "Draft three.", who);
    assert.equal(await live(), "Approved one.", "a second draft keeps the last approved text");
    await material.approveMaterial(s2, "overview", who);
    assert.equal(await live(), "Draft three.");
    await material.undoMaterial(s2, "overview", who);
    assert.equal((await material.getMaterial(s2)).overview.text, "Draft two.", "undo still toggles");
    assert.equal(await live(), "Draft three.", "an undo is a draft until approved");
    await material.saveMaterial(s2, "bio", "Never approved.", who);
    assert.equal((await material.approvedMaterial(s2)).bio.text, "", "a text never approved shows nothing");
    await material.setMaterialAudience(s2, "overview", "diligence", who);
    assert.equal(await live(), "", "a diligence text is not introductory");
    assert.equal(await live("diligence"), "Draft three.");
    // A legacy row (no status) counts as approved, introductory, investor.
    const tables = await import("@/lib/market/tables");
    await (await tables.getTable("investorMaterial"))!.upsertEntity({ partitionKey: s2, rowKey: "memo", text: "Legacy memo." }, "Replace");
    // A raw table write skips the 60-second read cache (ttl-cache.ts); the app's own writes clear it.
    (await import("@/lib/ttl-cache")).dropCached(`material:${s2}:`);
    const legacy = (await material.getMaterial(s2)).memo;
    assert.deepEqual([legacy.status, legacy.audience.program, legacy.audience.class], ["approved", "investor", "introductory"]);
    assert.equal((await material.approvedMaterial(s2)).memo.text, "Legacy memo.");
    const draftBrief = material.materialBrief(await material.approvedMaterial(s2));
    assert.ok(!draftBrief.includes("Never approved") && !draftBrief.includes("Draft two"), "the chat and brief text hold no draft");
    ok("only approved material reaches readers; drafts keep the last approved text; undo works; legacy rows are approved (EM FR-10)");
  }
  {
    // Every reader of the material goes through approvedMaterial (EM task 006).
    const { readFileSync } = await import("node:fs");
    for (const f of ["src/lib/market/investor-page.ts", "src/app/api/investor/chat/route.ts", "src/lib/mcp/investor.ts", "src/lib/market/share.ts", "src/lib/private-brief.ts"]) {
      const text = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
      assert.ok(!/\bgetMaterial\(/.test(text) && /approvedMaterial\(/.test(text), `${f} reads approved material only`);
    }
    ok("the page, chat, connector, share email and brief read approved material only (EM FR-10)");
  }

  // Files: absent, then uploaded through the script, with a signed link.
  const files = await import("@/lib/market/investor-files");
  let blobUp = false;
  try {
    const { BlobServiceClient } = await import("@azure/storage-blob");
    await BlobServiceClient.fromConnectionString(cs!).getContainerClient(files.INVESTOR_CONTAINER).createIfNotExists();
    blobUp = true;
  } catch {
    console.log("  --  blob checks skipped: no blob emulator on 10000");
  }
  if (blobUp) {
    assert.equal(await files.fileInfo(slug, "deck"), null);
    assert.equal(await files.signedFileUrl(slug, "deck"), null);
    const { mkdtempSync, writeFileSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { spawnSync } = await import("node:child_process");
    const pdf = join(mkdtempSync(join(tmpdir(), "inv-up-")), "deck.pdf");
    writeFileSync(pdf, "%PDF-1.7\n% check deck\n");
    const r = spawnSync(process.execPath, ["scripts/investor-upload.mjs", slug, "deck", pdf], { encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Uploaded PDF/);
    assert.ok(!r.stdout.includes("AccountKey") && !r.stderr.includes("AccountKey"), "the connection string is never printed");
    const info = (await files.fileInfo(slug, "deck"))!;
    assert.equal(info.size, 22);
    assert.ok(info.uploadedAt);
    const url = (await files.signedFileUrl(slug, "deck", { download: "Spaarke deck.pdf" }))!;
    assert.ok(url.includes(`/${files.INVESTOR_CONTAINER}/${slug}/deck.pdf?`) && url.includes("sp=r") && url.includes("se="));
    const got = await fetch(url);
    assert.equal(got.status, 200);
    assert.equal(got.headers.get("content-type"), "application/pdf");
    assert.match(got.headers.get("content-disposition") ?? "", /attachment/);
    const anon = await fetch(url.split("?")[0]);
    assert.notEqual(anon.status, 200, "no read without the signature");
    ok("an uploaded deck shows its size and date, and a signed read link fetches it (FR-08, FR-22, FR-23)");
  }
}

{
  const slug = `pg-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check page", kind: "raise" }, who);
  await campAdmin.updateCampaign(slug, { codePrefix: `P${run.toUpperCase()}` }, who);
  const pat = await newContact("pat");
  await camp.addMember({ campaignSlug: slug, contactId: pat.id });
  const codesLib = await import("@/lib/market/codes");
  const fresh = (await camp.getCampaign(slug))!;
  await codesLib.assignCodes(fresh, ["admin", "investor"], who);
  await (await import("@/lib/market/campaign-brief")).fillBriefRows(fresh);
  const privateBrief = await import("@/lib/private-brief");
  const key = (await privateBrief.listCampaignBriefRows(slug))[0].key;
  const a = (await access.accessForKey(key))!;
  const actions = await import("@/lib/market/investor-actions");
  const page = await import("@/lib/market/investor-page");
  const activityLib = await import("@/lib/market/activity");
  const mine = async (type: string) => (await activityLib.listContactActivities(pat.id, 500)).filter((x) => x.type === type);

  let view = await page.loadInvestorView(a);
  assert.equal(view.steps.length, 9, "the nine investor stages");
  assert.equal(view.firstName, "Check");
  assert.equal(view.current?.trigger, "first_visit", "no visit yet, so the first visit is next");
  assert.equal(view.fit, undefined);
  assert.equal(view.hasVideo, false);

  const d1 = new Date("2026-04-02T10:00:00.000Z");
  assert.equal(await actions.logPageEvent(a, "deck", d1), true);
  assert.equal(await actions.logPageEvent(a, "deck", new Date("2026-04-02T15:00:00.000Z")), false, "once a day");
  assert.equal(await actions.logPageEvent(a, "deck", new Date("2026-04-03T15:00:00.000Z")), true);
  assert.equal((await mine("investor.deck")).length, 2);

  assert.equal(await actions.answerFit(a, { answer: "possibly", note: "talk first" }, d1), true);
  assert.equal(await actions.answerFit(a, { answer: "possibly", note: "talk first" }, d1), false, "the same answer again changes nothing");
  assert.equal(await actions.answerFit(a, { answer: "yes", note: "" }, new Date("2026-04-04T10:00:00.000Z")), true);
  assert.equal(await actions.answerFit(a, { answer: "possibly", note: "talk first" }, new Date("2026-04-05T10:00:00.000Z")), true, "changing back logs again");
  const fits = await mine("investor.fit");
  assert.equal(fits.length, 3);
  assert.ok(fits.every((f) => f.visibility === "investor" && f.campaignSlug === slug));
  const m = (await camp.getMember(slug, pat.id))!;
  assert.equal(m.fitAnswer, "possibly");
  assert.equal(m.fitNote, "talk first");

  assert.equal(await actions.answerTiming(a, "quarter", d1), true);
  assert.equal(await actions.answerTiming(a, "quarter", d1), false, "the same timing again changes nothing");
  assert.equal(await actions.answerTiming(a, "month", new Date("2026-04-06T10:00:00.000Z")), true);
  const timings = await mine("investor.timing");
  assert.equal(timings.length, 2);
  assert.equal(timings.find((t) => t.subject === "month")?.summary, "Within a month");
  assert.equal((await camp.getMember(slug, pat.id))!.timing, "month");

  const long = "Please send the data room. ".repeat(40).trim();
  assert.equal(await actions.requestMoreInfo(a, long, d1), true);
  assert.equal(await actions.requestMoreInfo(a, long, d1), false, "the same request twice adds nothing");
  const more = await mine("investor.more_info");
  assert.equal(more.length, 1);
  assert.ok((more[0].summary ?? "").length <= 280, "the log holds a clipped summary");
  assert.equal((await camp.getMember(slug, pat.id))!.moreInfoText, long, "the member row holds the full text");

  assert.equal(await actions.sayNotNow(a, "timing", d1), true);
  assert.equal(await actions.sayNotNow(a, "timing", d1), false);
  assert.equal((await camp.getMember(slug, pat.id))!.notNowReason, "timing");
  assert.equal(await actions.pickUpAgain(a, d1), true);
  assert.equal(await actions.pickUpAgain(a, d1), false);
  assert.equal((await mine("investor.not_now")).length, 1);
  assert.equal((await mine("investor.resumed")).length, 1);

  view = await page.loadInvestorView((await access.accessForKey(key))!);
  assert.equal(view.fit?.answer, "possibly");
  assert.equal(view.moreInfoSent, 1);
  assert.equal(view.timing, "month", "the page shows the latest timing");
  assert.equal(view.notNow, undefined);
  assert.ok(view.steps.find((s) => s.trigger === "content_viewed")!.done, "viewing the deck completes the content step");
  assert.ok(view.steps.find((s) => s.trigger === "fit_answered")!.done);
  ok("page events, the fit answer, more info and not right now log once and show on the page (FR-07 to FR-12, NFR-03)");
}

{
  const slug = `sh-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check share", kind: "raise" }, who);
  await campAdmin.updateCampaign(slug, { codePrefix: `S${run.toUpperCase()}` }, who);
  const sharer = await newContact("sharer");
  const already = await newContact("already");
  const quiet = await newContact("quiet");
  const uncoded = await newContact("uncoded");
  await camp.addMember({ campaignSlug: slug, contactId: sharer.id });
  await camp.addMember({ campaignSlug: slug, contactId: already.id });
  const codesLib = await import("@/lib/market/codes");
  await codesLib.assignCodes((await camp.getCampaign(slug))!, ["admin", "investor"], who);
  await camp.addMember({ campaignSlug: slug, contactId: uncoded.id });
  await contactAdmin.setContactOptOut(quiet.id, true, who);
  await (await import("@/lib/market/campaign-brief")).fillBriefRows((await camp.getCampaign(slug))!);
  const privateBrief = await import("@/lib/private-brief");
  const sm = (await camp.getMember(slug, sharer.id))!;
  const sharerKey = (await privateBrief.listCampaignBriefRows(slug)).find((r) => r.label === sm.briefLabel)!.key;
  const a = (await access.accessForKey(sharerKey))!;
  const share = await import("@/lib/market/share");
  const activityLib = await import("@/lib/market/activity");

  const mails: { to: string; text: string; unsubscribe: string | null }[] = [];
  const fakeSend: typeof share.sendInvitation = async (to, _subject, text, _html, unsubscribe) => {
    mails.push({ to, text, unsubscribe });
    return { sent: true, fallback: false };
  };
  const day = new Date("2026-05-01T12:00:00.000Z");
  const r = await share.shareWith(
    a,
    share.parseShare({
      people: [
        { name: "New Person", email: addr("newbie") },
        { name: "Already", email: addr("already") },
        { name: "Quiet", email: addr("quiet") },
      ],
      note: "Have a look.",
    }),
    "https://site.test",
    day,
    fakeSend,
  );
  assert.deepEqual(r.outcomes, ["added", "member", "opted-out"]);
  assert.equal(r.sent, 1);
  assert.equal(mails.length, 1, "one invitation, to the new person only");
  const newbie = (await contacts.findContactByEmail(addr("newbie")))!;
  assert.equal(newbie.visibility, "investor");
  const nm = (await camp.getMember(slug, newbie.id))!;
  assert.equal(nm.group, "Referred");
  assert.equal(nm.referredBy, sharer.id);
  assert.ok(nm.code && nm.briefLabel, "the new member has a code and a key");
  assert.equal((await camp.getMember(slug, uncoded.id))!.code, undefined, "nobody else is given a code");
  const nkey = (await privateBrief.listCampaignBriefRows(slug)).find((x) => x.label === nm.briefLabel)!.key;
  assert.equal((await access.accessForKey(nkey))!.member.contactId, newbie.id, "the emailed link signs the new member in");
  assert.ok(mails[0].text.includes(`https://site.test/i/${nkey}`) && mails[0].text.includes(nm.code!) && mails[0].text.includes("Have a look."));
  assert.ok(mails[0].text.includes("https://site.test/email/opt-out?t="));
  assert.ok(mails[0].unsubscribe?.startsWith("https://site.test/api/email/opt-out?t="));
  assert.equal(await camp.getMember(slug, quiet.id), null, "an opted-out address is not added");
  const nlog = await activityLib.listContactActivities(newbie.id, 100);
  assert.equal(nlog.filter((x) => x.type === "investor.invited_by").length, 1);
  assert.equal(nlog.filter((x) => x.type === "email.sent").length, 1);
  ok("sharing adds a coded Referred member and invites only them; members and opted-out addresses get nothing (FR-14 to FR-16)");

  // A repeat adds nothing, sends nothing and does not count again.
  const again = await share.shareWith(a, share.parseShare({ people: [{ name: "New Person", email: addr("newbie") }] }), "https://site.test", day, fakeSend);
  assert.deepEqual(again.outcomes, ["member"]);
  assert.equal(mails.length, 1);
  assert.equal(await share.sharedToday(a, day), 3);
  // The daily limit: 3 used, 7 more fit, an 11th is refused before anyone is added.
  const seven = Array.from({ length: 5 }, (_, i) => ({ name: `Lim ${i}`, email: addr(`lim${i}`) }));
  await share.shareWith(a, share.parseShare({ people: seven }), "https://site.test", day, fakeSend);
  await share.shareWith(a, share.parseShare({ people: seven.slice(0, 2).map((p, i) => ({ ...p, email: addr(`lim-b${i}`) })) }), "https://site.test", day, fakeSend);
  assert.equal(await share.sharedToday(a, day), 10);
  await assert.rejects(
    share.shareWith(a, share.parseShare({ people: [{ name: "Eleven", email: addr("eleven") }] }), "https://site.test", day, fakeSend),
    (e: Error) => e instanceof share.ShareError && /10 people today/.test(e.message),
  );
  assert.equal(await contacts.findContactByEmail(addr("eleven")), null, "the refused person is not created");
  assert.equal(await share.sharedToday(a, new Date("2026-05-02T08:00:00.000Z")), 0, "the limit resets the next day");
  ok("a repeat share adds nothing, and the 11th person in a day is refused (FR-16, NFR-03)");

  // The opt-out link.
  const optOut = await import("@/lib/market/opt-out");
  const t = new URL(mails[0].text.match(/https:\/\/site\.test\/email\/opt-out\?t=\S+/)![0]).searchParams.get("t")!;
  assert.equal(await optOut.applyOptOut("bad.token"), null);
  const out = (await optOut.applyOptOut(t))!;
  assert.equal(out.emailOptOut, true);
  await optOut.applyOptOut(t);
  const outLog = (await activityLib.listContactActivities(newbie.id, 100)).filter((x) => x.type === "email.opted_out");
  assert.equal(outLog.length, 1, "opting out twice logs once");
  ok("the opt-out link works without signing in, and logs once (FR-16)");
}

{
  const slug = `chat-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check chat", kind: "raise" }, who);
  await campAdmin.updateCampaign(slug, { codePrefix: `H${run.toUpperCase()}` }, who);
  const viv = await newContact("viv");
  await camp.addMember({ campaignSlug: slug, contactId: viv.id });
  const codesLib = await import("@/lib/market/codes");
  await codesLib.assignCodes((await camp.getCampaign(slug))!, ["admin", "investor"], who);
  await (await import("@/lib/market/campaign-brief")).fillBriefRows((await camp.getCampaign(slug))!);
  const privateBrief = await import("@/lib/private-brief");
  const vm = (await camp.getMember(slug, viv.id))!;
  const vkey = (await privateBrief.listCampaignBriefRows(slug)).find((r) => r.label === vm.briefLabel)!.key;
  const a = (await access.accessForKey(vkey))!;
  const chat = await import("@/lib/market/investor-chat-log");
  const tables = await import("@/lib/market/tables");
  assert.ok(tables.tableName("investorChat").startsWith("MaInvestorChat"), "transcripts have their own table");

  const day = new Date("2026-06-01T10:00:00.000Z");
  await chat.saveChat(a, { question: "What is the round?", answer: "A seed round.", provenance: "corpus", sources: [{ title: "The round", href: "/investor#round" }] }, day);
  await chat.saveChat(a, { question: "What will the valuation be at exit?", answer: "That one is for Ralph.", provenance: "contact", sources: [] }, new Date("2026-06-01T11:00:00.000Z"));
  const rows = await chat.listChats(viv.id);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].question, "What will the valuation be at exit?", "newest first");
  assert.equal(rows[0].answerable, false);
  assert.deepEqual(rows[1].sources, [{ title: "The round", href: "/investor#round" }]);
  assert.equal(await chat.chatsToday(viv.id, slug, new Date("2026-06-01T23:00:00.000Z")), 2);
  assert.equal(await chat.chatsToday(viv.id, slug, new Date("2026-06-02T01:00:00.000Z")), 0, "the count resets each day");
  const activityLib = await import("@/lib/market/activity");
  const logged = (await activityLib.listContactActivities(viv.id, 100)).filter((x) => x.type === "investor.chat");
  assert.equal(logged.length, 2);
  assert.ok(logged.some((x) => x.subject === "What is the round?" && x.summary === "A seed round." && x.visibility === "investor"));
  const handed = await chat.unanswerableSince(new Date("2026-05-31T00:00:00.000Z"));
  assert.ok(handed.some((r) => r.contactId === viv.id && r.question.startsWith("What will")), "handed-off questions are listed for the report");

  // Retention: 12 months after the campaign closes.
  await campAdmin.updateCampaign(slug, { closed: true }, who);
  const closedAt = (await camp.getCampaign(slug))!.closedAt!;
  const elevenMonths = new Date(new Date(closedAt).getTime() + 335 * 86_400_000);
  const thirteenMonths = new Date(new Date(closedAt).getTime() + 400 * 86_400_000);
  assert.equal(await chat.purgeClosedCampaignChats(elevenMonths), 0, "kept within 12 months of close");
  assert.equal((await chat.listChats(viv.id)).length, 2);
  assert.ok((await chat.purgeClosedCampaignChats(thirteenMonths)) >= 2);
  assert.equal((await chat.listChats(viv.id)).length, 0, "purged after 12 months");
  ok("a chat turn is kept on the contact, counted per day, listed when handed to Ralph, and purged 12 months after close (FR-18)");
}

{
  const slug = `conn-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check connector", kind: "raise" }, who);
  await campAdmin.updateCampaign(slug, { codePrefix: `K${run.toUpperCase()}` }, who);
  const kim = await newContact("kim");
  await camp.addMember({ campaignSlug: slug, contactId: kim.id });
  const codesLib = await import("@/lib/market/codes");
  await codesLib.assignCodes((await camp.getCampaign(slug))!, ["admin", "investor"], who);
  await (await import("@/lib/market/campaign-brief")).fillBriefRows((await camp.getCampaign(slug))!);
  const privateBrief = await import("@/lib/private-brief");
  const km = (await camp.getMember(slug, kim.id))!;
  const kkey = (await privateBrief.listCampaignBriefRows(slug)).find((r) => r.label === km.briefLabel)!.key;
  await material.saveMaterial(slug, "overview", "Connector overview text.", who, new Date(), { approve: true });
  await material.saveMaterial(slug, "memo", "Connector memo text.", who, new Date(), { approve: true });

  const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
  const { StreamableHTTPClientTransport } = await import("@modelcontextprotocol/sdk/client/streamableHttp.js");
  const route = await import("../src/app/mcp/i/[key]/route");
  async function connect(key: string) {
    const send = async (input: string | URL | Request, init?: RequestInit) => {
      const req = new Request(input, init);
      const ctx = { params: Promise.resolve({ key }) };
      if (req.method === "POST") return route.POST(req, ctx);
      if (req.method === "GET") return route.GET(req);
      return route.OPTIONS();
    };
    const client = new Client({ name: "investor-check", version: "1.0.0" });
    await client.connect(new StreamableHTTPClientTransport(new URL(`https://www.spaarke.com/mcp/i/${key}`), { fetch: send }));
    return client;
  }
  const textOf = (r: unknown) => ((r as { content?: Array<{ text?: string }> }).content ?? []).map((c) => c.text ?? "").join("\n");

  // The connector has its own key (EM FR-07); the personal link's key no longer opens it.
  const connectorKeys = await import("@/lib/engagement/connector-keys");
  const kimAccess = (await access.accessForKey(kkey))!;
  const ckey = (await connectorKeys.ensureConnectorKey(kimAccess))!;
  assert.match(ckey, /^[A-Za-z0-9_-]{32}$/);
  assert.notEqual(ckey, kkey);
  assert.equal(await connectorKeys.ensureConnectorKey(kimAccess), ckey, "the same key on every page load");
  const good = await connect(ckey);
  const names = (await good.listTools()).tools.map((t) => t.name).sort();
  assert.ok(names.includes("read_investor_material") && names.includes("read_article"), "the personal address has the public tools and the material");
  assert.ok((good.getInstructions() ?? "").includes("read_investor_material"));
  const first = textOf(await good.callTool({ name: "read_investor_material", arguments: {} }));
  assert.ok(first.includes("Connector overview text.") && first.includes("Connector memo text."));
  assert.ok(first.includes("https://www.spaarke.com/investor#round"), "citations point at the investor page");
  await good.callTool({ name: "read_investor_material", arguments: { part: "overview" } });
  await good.close();

  for (const bad of ["not-a-key", "A".repeat(32), kkey]) {
    const c = await connect(bad);
    const n = (await c.listTools()).tools.map((t) => t.name);
    assert.ok(!n.includes("read_investor_material") && n.includes("read_article"), "a bad key gets the public tools only");
    await c.close();
  }

  const activityLib = await import("@/lib/market/activity");
  const used = (await activityLib.listContactActivities(kim.id, 100)).filter((x) => x.type === "investor.connector");
  assert.equal(used.length, 1, "use is logged once a day");
  assert.equal(used[0].campaignSlug, slug);

  // Turn off: the connector stops at once; the personal link keeps working (EM FR-07).
  const hasMaterial = async (k: string) => {
    const c = await connect(k);
    const yes = (await c.listTools()).tools.some((t) => t.name === "read_investor_material");
    await c.close();
    return yes;
  };
  await connectorKeys.turnOffConnector(kimAccess);
  assert.equal(await hasMaterial(ckey), false, "a turned-off key fails at once");
  assert.ok(await access.accessForKey(kkey), "the personal link still works");
  const offAccess = (await access.accessForKey(kkey))!;
  assert.equal(await connectorKeys.ensureConnectorKey(offAccess), null, "the page shows no address while it is off");
  const ckey2 = (await connectorKeys.newConnectorKey(offAccess))!;
  assert.notEqual(ckey2, ckey);
  assert.equal(await hasMaterial(ckey2), true, "a new key turns it back on");
  assert.equal(await hasMaterial(ckey), false, "the old key stays dead");
  const ckey3 = (await connectorKeys.newConnectorKey((await access.accessForKey(kkey))!))!;
  assert.equal(await hasMaterial(ckey2), false, "a new key ends the previous one");
  assert.equal(await hasMaterial(ckey3), true);
  ok("the connector key is separate from the link; turn off stops it at once, a new key replaces it (EM FR-07)");

  // The transfer code (EM FR-06): once, ten minutes, never the personal key.
  const transfer = await import("@/lib/engagement/transfer");
  const tRoute = await import("../src/app/i/t/[code]/route");
  const scan = async (code: string) => {
    const res = await tRoute.GET(new Request(`https://www.spaarke.com/i/t/${code}`), { params: Promise.resolve({ code }) });
    return { location: res.headers.get("location"), cookie: res.headers.get("set-cookie") ?? "" };
  };
  const tcode = (await transfer.createTransferCode({ slug, contactId: kim.id, key: kkey }))!;
  assert.match(tcode, /^[A-Za-z0-9_-]{32}$/);
  const firstScan = await scan(tcode);
  assert.equal(firstScan.location, "/investor");
  assert.ok(firstScan.cookie.includes("inv_s="), "the first scan signs in");
  const opened = access.openSession(decodeURIComponent(firstScan.cookie.split("inv_s=")[1].split(";")[0]));
  assert.equal(opened!.contactId, kim.id);
  const again = await scan(tcode);
  assert.equal(again.location, "/investor?link=unknown", "a second scan shows the sign-in page");
  assert.ok(!again.cookie.includes("inv_s=") || again.cookie.includes("inv_s=;"), "and sets no session");
  const old = (await transfer.createTransferCode({ slug, contactId: kim.id, key: kkey }, new Date(Date.now() - 11 * 60_000)))!;
  assert.equal((await scan(old)).location, "/investor?link=unknown", "an expired code shows the sign-in page");
  assert.equal((await scan("x".repeat(32))).location, "/investor?link=unknown");
  const race = (await transfer.createTransferCode({ slug, contactId: kim.id, key: kkey }))!;
  const both = await Promise.all([transfer.redeemTransferCode(race), transfer.redeemTransferCode(race)]);
  assert.equal(both.filter(Boolean).length, 1, "two scans at once open one session at most");
  assert.ok((await transfer.purgeTransferCodes(new Date(Date.now() + 2 * 86_400_000))) >= 3, "the daily purge removes old codes");
  // The page's QR code draws the transfer URL, not the personal key.
  const { readFileSync } = await import("node:fs");
  const pageSrc = readFileSync(new URL("../src/components/engagement/investor-sections.tsx", import.meta.url), "utf8");
  const qrBlock = pageSrc.slice(pageSrc.indexOf("async function OtherDevice"), pageSrc.indexOf("QRCode.toString"));
  // The key goes to createTransferCode only, which stores its hash; the encoded URL is built from the code alone.
  const linkLine = qrBlock.split("\n").find((l) => l.includes("const link ="))!;
  assert.ok(linkLine.includes("/i/t/${code}") && !linkLine.includes("key"), "the QR encodes the transfer code, never the personal key");
  assert.ok(!/\/i\/\$\{view\.key\}/.test(qrBlock));
  const QR = (await import("qrcode")).default;
  const svg = await QR.toString(`https://www.spaarke.com/i/t/${tcode}`, { type: "svg" });
  assert.ok(!svg.includes(kkey));
  ok("a transfer code works once, expires after ten minutes, and the QR never carries the personal key (EM FR-06)");

  // The sharing alert (EM FR-08): more than three devices, or two countries, in seven days; once a week.
  const sharing = await import("@/lib/engagement/sharing");
  const alerts: Array<{ event: string; contactId: string; detail?: string }> = [];
  const stubAlert = (async (input: { event: string; contactId: string; detail?: string }) => {
    alerts.push(input);
    return "sent";
  }) as unknown as Parameters<typeof sharing.recordDevice>[4];
  const shareRef = { campaign: { slug }, member: { contactId: kim.id }, key: `share-check-${run}-`.padEnd(32, "x") };
  const devs = [1, 2, 3, 4, 5].map(() => sharing.newDeviceId());
  for (const d of devs.slice(0, 3)) assert.equal(await sharing.recordDevice(shareRef, d, null, new Date(), stubAlert), "recorded");
  assert.equal(alerts.length, 0, "three devices are fine");
  assert.equal(await sharing.recordDevice(shareRef, devs[0], null, new Date(), stubAlert), "quiet", "a device seen within the hour is not written again");
  assert.equal(await sharing.recordDevice(shareRef, devs[3], null, new Date(), stubAlert), "alerted", "the fourth device alerts");
  assert.equal(await sharing.recordDevice(shareRef, devs[4], null, new Date(), stubAlert), "recorded", "a fifth device the same week does not alert again");
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].event, "sharing");
  assert.equal(alerts[0].contactId, kim.id, "the alert names the person");
  assert.ok(alerts[0].detail!.includes("4 devices") && !alerts[0].detail!.includes(shareRef.key), "it counts devices and never carries the key");
  const twoRef = { ...shareRef, key: `share-two-${run}-`.padEnd(32, "y") };
  await sharing.recordDevice(twoRef, devs[0], "US", new Date(), stubAlert);
  assert.equal(await sharing.recordDevice(twoRef, devs[1], "GB", new Date(), stubAlert), "alerted", "two countries alert");
  assert.ok(alerts[1].detail!.includes("2 countries (GB, US)"));
  assert.equal(await sharing.recordDevice(twoRef, "short", null, new Date(), stubAlert), "skipped", "a malformed device ID is ignored");
  assert.equal(sharing.countryOf(new Headers({ "cf-ipcountry": "de" })), "DE");
  assert.equal(sharing.countryOf(new Headers({ "cf-ipcountry": "XX" })), null);
  assert.equal(sharing.countryOf(new Headers()), null);
  assert.equal(sharing.alertWeek(new Date("2026-12-08T12:00:00Z")), "2026-12-07", "the week starts on Monday");
  assert.equal(sharing.alertWeek(new Date("2026-12-13T23:00:00Z")), "2026-12-07");
  assert.ok((await sharing.purgeDevices(new Date(Date.now() + 8 * 86_400_000))) >= 7, "the daily purge removes devices not seen for seven days");
  // The session renewal sets the device cookie once.
  const sessionRoute = await import("../src/app/api/investor/session/route");
  assert.ok(/recordDevice\(access, deviceId, countryOf\(request\.headers\)\)/.test(readFileSync(new URL("../src/app/api/investor/session/route.ts", import.meta.url), "utf8")));
  assert.equal(typeof sessionRoute.POST, "function");
  ok("a fourth device or a second country alerts once a week, naming the person and never the key (EM FR-08)");

  // Key reset (EM FR-08): the old link, session, transfer code and connector stop; the new link is emailed.
  const kimToken = access.sealSession({ slug, contactId: kim.id, key: kkey })!;
  assert.ok(await access.accessForSession(kimToken));
  const pendingCode = (await transfer.createTransferCode({ slug, contactId: kim.id, key: kkey }))!;
  const mails: Array<{ to: string; subject: string; text: string }> = [];
  const stubSend = async (to: string, subject: string, text: string) => {
    mails.push({ to, subject, text });
    return { sent: true, fallback: false };
  };
  const reset = await sharing.resetMemberKey((await camp.getCampaign(slug))!, kim.id, who, "https://x.test", new Date(), stubSend);
  assert.deepEqual(reset, { ok: true, emailed: true });
  const kmAfter = (await camp.getMember(slug, kim.id))!;
  const rowsAfter = (await privateBrief.listCampaignBriefRows(slug)).filter((r) => r.label === kmAfter.briefLabel);
  assert.equal(rowsAfter.length, 1, "the old row is gone, so turning briefs back on cannot revive it");
  const newKey = rowsAfter[0].key;
  assert.notEqual(newKey, kkey);
  assert.equal(await access.accessForKey(kkey), null, "the old link fails");
  assert.equal(await access.accessForSession(kimToken), null, "the old session fails");
  assert.equal((await scan(pendingCode)).location, "/investor?link=unknown", "a transfer code made under the old key fails");
  assert.equal(await hasMaterial(ckey3), false, "the old connector address fails");
  const fresh = (await access.accessForKey(newKey))!;
  assert.ok(fresh, "the new link works");
  const ckey4 = (await connectorKeys.ensureConnectorKey(fresh))!;
  assert.ok(ckey4 && ckey4 !== ckey3 && (await hasMaterial(ckey4)), "the page makes a new connector address");
  assert.equal(mails.length, 1);
  assert.equal(mails[0].subject, "Your new link to Spaarke's investor page");
  assert.ok(mails[0].text.includes(`https://x.test/i/${newKey}`) && !mails[0].text.includes(kkey), "the email carries the new link, not the old");
  assert.ok(!/—/.test(mails[0].text), "no em dash in the email");
  const { listAudit } = await import("@/lib/market/audit");
  const resetAudit = (await listAudit(new Date().toISOString().slice(0, 7), 1000)).find(
    (a) => a.action === "member.key_reset" && a.entityId === `${slug}/${kim.id}`,
  );
  assert.ok(resetAudit && !JSON.stringify(resetAudit).includes(newKey) && !JSON.stringify(resetAudit).includes(kkey), "audited, without either key");
  // A turned-off connector stays off through a reset.
  await connectorKeys.turnOffConnector(fresh);
  await sharing.resetMemberKey((await camp.getCampaign(slug))!, kim.id, who, "https://x.test", new Date(), stubSend);
  const afterOff = (await camp.getMember(slug, kim.id))!;
  assert.equal(afterOff.connectorKeyOff, true, "an off connector stays off");
  assert.equal(await hasMaterial(ckey4), false);
  ok("a new key stops the old link, sessions, transfer codes and connector, and emails the new link (EM FR-08)");

  await campAdmin.updateCampaign(slug, { closed: true }, who);
  const closed = await connect(ckey3);
  assert.ok(!(await closed.listTools()).tools.some((t) => t.name === "read_investor_material"), "a closed campaign's key gets the public tools only");
  await closed.close();
  ok("the personal connector adds the material for a good key, logs use once a day, and serves a bad or closed key the public tools only (FR-21)");
}

{
  const slug = `chatdel-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check chat delete", kind: "raise" }, who);
  await campAdmin.updateCampaign(slug, { codePrefix: `D${run.toUpperCase()}` }, who);
  const a1 = await newContact("del-one");
  const a2 = await newContact("del-two");
  await camp.addMember({ campaignSlug: slug, contactId: a1.id });
  const codesLib = await import("@/lib/market/codes");
  await codesLib.assignCodes((await camp.getCampaign(slug))!, ["admin", "investor"], who);
  await (await import("@/lib/market/campaign-brief")).fillBriefRows((await camp.getCampaign(slug))!);
  const privateBrief = await import("@/lib/private-brief");
  const m1 = (await camp.getMember(slug, a1.id))!;
  const k1 = (await privateBrief.listCampaignBriefRows(slug)).find((r) => r.label === m1.briefLabel)!.key;
  const acc = (await access.accessForKey(k1))!;
  const chat = await import("@/lib/market/investor-chat-log");
  await chat.saveChat(acc, { question: "Q one?", answer: "A one.", provenance: "corpus", sources: [] });
  await chat.saveChat(acc, { question: "Q two?", answer: "A two.", provenance: "corpus", sources: [] });
  const contactAdmin = await import("@/lib/market/contact-admin");
  const merged = await contactAdmin.mergeContacts(a2.id, a1.id, who);
  assert.equal(merged.chats, 2, "a merge moves the transcripts to the survivor");
  assert.equal((await chat.listChats(a1.id)).length, 0);
  const moved = await chat.listChats(a2.id);
  assert.equal(moved.length, 2);
  assert.ok(moved.some((r) => r.question === "Q one?" && r.campaignSlug === slug));
  const deleted = await contactAdmin.deleteContact(a2.id, who);
  assert.equal(deleted!.chats, 2, "a contact delete removes its transcripts");
  assert.equal((await chat.listChats(a2.id)).length, 0);
  ok("transcripts follow a contact merge and go with a contact delete (FR-18, FR-19)");
}

{
  const slug = `pipe-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check pipeline", kind: "raise" }, who);
  await campAdmin.updateCampaign(slug, { codePrefix: `N${run.toUpperCase()}` }, who);
  const stages = (await stagesLib.listStages(slug)).length ? await stagesLib.listStages(slug) : await stagesLib.applyInvestorTemplate(slug, who);
  const p1 = await newContact("pipe-one");
  const p2 = await newContact("pipe-two");
  const p3 = await newContact("pipe-three");
  for (const c of [p1, p2, p3]) await camp.addMember({ campaignSlug: slug, contactId: c.id });
  const codesLib = await import("@/lib/market/codes");
  await codesLib.assignCodes((await camp.getCampaign(slug))!, ["admin", "investor"], who);
  await (await import("@/lib/market/campaign-brief")).fillBriefRows((await camp.getCampaign(slug))!);
  const activityLib = await import("@/lib/market/activity");
  const when = new Date();
  // p2 has been sent the invitation and visited; p3 also answered the fit question.
  for (const c of [p2, p3]) {
    await activityLib.recordActivity({ type: "email.sent", source: "check", sourceId: `sent-${c.id}`, occurredAt: when, contactId: c.id, campaignSlug: slug });
    await activityLib.recordActivity({ type: "investor.visit", source: "check", sourceId: `visit-${c.id}`, occurredAt: when, contactId: c.id, campaignSlug: slug });
  }
  const actions = await import("@/lib/market/investor-actions");
  const acc3 = { campaign: (await camp.getCampaign(slug))!, member: (await camp.getMember(slug, p3.id))!, contact: p3, key: "" };
  await actions.answerFit(acc3 as never, { answer: "yes", note: "" });

  const pipeLib = await import("@/lib/market/pipeline");
  const members = (await camp.listMembers(slug))!;
  const pipe = await pipeLib.campaignPipeline((await camp.getCampaign(slug))!, members, stages);
  const name = (id: string) => pipe.stages.find((s) => s.id === id)!.name;
  assert.equal(name(pipe.byContact.get(p1.id)!.current), "Invited", "coded but not sent: at Invited");
  assert.equal(name(pipe.byContact.get(p2.id)!.current), "Get to know Spaarke");
  assert.equal(name(pipe.byContact.get(p3.id)!.current), "Get to know Spaarke", "a later stage done leaves the earlier one current");
  assert.equal(pipe.byContact.get(p3.id)!.fit, "yes");
  assert.equal(pipe.fit.yes, 1);
  const sum = pipe.stages.reduce((n, s) => n + s.at, 0) + pipe.done;
  assert.equal(sum, 3, "every member is counted once");
  const visited = pipe.stages.find((s) => s.trigger === "first_visit")!;
  assert.equal(visited.reached, 2, "reached counts match the timelines");
  assert.deepEqual(pipeLib.filterPipeline(members, pipe, { fit: "yes" }).map((m) => m.contactId), [p3.id]);
  assert.equal(pipeLib.filterPipeline(members, pipe, { fit: "none" }).length, 2);
  assert.equal(pipeLib.filterPipeline(members, pipe, { stage: visited.id }).length, 0);

  // Mark stage 7 (Review the documents) through the route: investor role only, shows on the timeline, undo.
  const review = stages.find((s) => s.name === "Review the documents")!;
  assert.ok(pipe.byContact.get(p3.id)!.marks.some((m) => m.id === review.id && !m.done), "the closing stages are markable from the list");
  const principalFor = (roles: string[]) =>
    Buffer.from(JSON.stringify({ identityProvider: "aad", userId: "u1", userDetails: who, userRoles: ["anonymous", "authenticated", ...roles] })).toString("base64");
  const markRoute = await import("@/app/api/admin/campaigns/[slug]/members/[contactId]/stages/route");
  const post = (roles: string[], done: boolean) =>
    markRoute.POST(
      new Request(`http://localhost/api/admin/campaigns/${slug}/members/${p3.id}/stages`, {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", "x-ms-client-principal": principalFor(roles) },
        body: JSON.stringify({ stageId: review.id, done }),
      }),
      { params: Promise.resolve({ slug, contactId: p3.id }) },
    );
  assert.equal((await post(["admin"], true)).status, 404, "an admin without the investor role cannot mark");
  assert.equal((await post(["admin", "investor"], true)).status, 200);
  const view = await (await import("@/lib/market/investor-page")).loadInvestorView({ ...acc3, campaign: (await camp.getCampaign(slug))!, member: (await camp.getMember(slug, p3.id))! } as never);
  assert.ok(view.steps.some((s) => s.id === review.id && s.done), "a marked stage shows on the investor's timeline");
  const again = await pipeLib.campaignPipeline((await camp.getCampaign(slug))!, (await camp.listMembers(slug))!, stages);
  assert.ok(again.byContact.get(p3.id)!.marks.some((m) => m.id === review.id && m.done && m.marked));
  assert.equal((await post(["admin", "investor"], false)).status, 200);
  const undone = await pipeLib.campaignPipeline((await camp.getCampaign(slug))!, (await camp.listMembers(slug))!, stages);
  assert.ok(undone.byContact.get(p3.id)!.marks.some((m) => m.id === review.id && !m.done), "undo puts it back");
  ok("the pipeline counts each member once at their first open stage, filters, and marks stage 7 for the investor role only (FR-24)");
}

{
  const slug = `alert-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check alerts", kind: "raise" }, who);
  const al = await newContact("alert-one");
  await camp.addMember({ campaignSlug: slug, contactId: al.id });
  const alerts = await import("@/lib/market/alerts");
  const sent: { to: string; subject: string; text: string }[] = [];
  const send = async (m: { to: string; subject: string; text: string }) => {
    sent.push(m);
    return true;
  };
  const before = process.env.INVESTOR_ALERT_TO;
  delete process.env.INVESTOR_ALERT_TO;
  const savedFrom = process.env.INVESTOR_FROM_EMAIL;
  delete process.env.INVESTOR_FROM_EMAIL;
  assert.equal(await alerts.sendInvestorAlert({ event: "share", campaignSlug: slug, contactId: al.id }, new Date(), send), "skipped", "no recipient, no alert");
  process.env.INVESTOR_ALERT_TO = "ralph@example.test";
  const hour = new Date("2026-06-01T10:05:00.000Z");
  for (const event of alerts.ALERT_EVENTS) {
    assert.equal(await alerts.sendInvestorAlert({ event, campaignSlug: slug, contactId: al.id, fit: "yes", detail: `Detail for ${event}.` }, hour, send), "sent");
  }
  assert.equal(sent.length, alerts.ALERT_EVENTS.length, "each event sends one email");
  assert.ok(sent.every((m) => m.to === "ralph@example.test" && m.text.includes(`/admin/contacts/${al.id}`) && m.text.includes("Check alerts")));
  assert.ok(sent.some((m) => m.subject.includes("said not right now") && m.text.includes("Detail for not_now.")));
  for (const event of alerts.ALERT_EVENTS) {
    assert.equal(await alerts.sendInvestorAlert({ event, campaignSlug: slug, contactId: al.id }, new Date("2026-06-01T10:55:00.000Z"), send), "duplicate");
  }
  const n = alerts.ALERT_EVENTS.length;
  assert.equal(sent.length, n, "a repeat within the hour sends none");
  assert.equal(await alerts.sendInvestorAlert({ event: "more_info", campaignSlug: slug, contactId: al.id }, new Date("2026-06-01T11:01:00.000Z"), send), "sent");
  assert.equal(sent.length, n + 1, "the next hour sends again");
  assert.equal(await alerts.sendInvestorAlert({ event: "access_request", campaignSlug: slug, contactId: al.id, guardKey: "other-person" }, new Date("2026-06-01T10:58:00.000Z"), send), "sent");
  assert.equal(sent.length, n + 2, "a second person's access request in the same hour sends its own alert");
  const failing = async () => false;
  assert.equal(await alerts.sendInvestorAlert({ event: "fit", campaignSlug: slug, contactId: al.id }, new Date("2026-06-01T12:00:00.000Z"), failing), "failed");
  const found = await alerts.raiseMemberForBooking(al.email);
  assert.deepEqual(found, { campaignSlug: slug, contactId: al.id }, "a booking by a member's email belongs to the open raise");
  assert.equal(await alerts.raiseMemberForBooking("nobody-at-all@example.test"), null);
  if (before === undefined) delete process.env.INVESTOR_ALERT_TO;
  else process.env.INVESTOR_ALERT_TO = before;
  if (savedFrom !== undefined) process.env.INVESTOR_FROM_EMAIL = savedFrom;
  ok("each alert event sends one email to the alert address, a repeat within the hour sends none (FR-26, NFR-03)");
}

{
  const slug = `reopen-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check reopen", kind: "raise" }, who);
  const ro = await newContact("reopen");
  await camp.addMember({ campaignSlug: slug, contactId: ro.id });
  const stages = await stagesLib.listStages(slug);
  const deeper = stages.find((s) => s.trigger === "more_info_answered")!;
  const camp1 = (await camp.getCampaign(slug))!;
  const actions = await import("@/lib/market/investor-actions");
  const acc = () => camp.getMember(slug, ro.id).then((m) => ({ campaign: camp1, member: m!, contact: ro, key: "" }) as never);
  const pipeLib = await import("@/lib/market/pipeline");
  const open = async () => (await pipeLib.campaignPipeline(camp1, (await camp.listMembers(slug))!, stages)).byContact.get(ro.id)!;
  await actions.requestMoreInfo(await acc(), "First question.", new Date("2026-06-01T10:00:00.000Z"));
  assert.equal((await open()).moreInfoOpen, true);
  assert.equal(await stagesLib.markStage(camp1, (await camp.getMember(slug, ro.id))!, deeper, true, who, new Date("2026-06-02T10:00:00.000Z")), true);
  assert.equal((await open()).moreInfoOpen, false, "answered");
  await actions.requestMoreInfo(await acc(), "A second question.", new Date("2026-06-03T10:00:00.000Z"));
  const again = await open();
  assert.equal(again.moreInfoOpen, true, "a newer request reopens it");
  assert.ok(again.marks.some((m) => m.id === deeper.id && !m.done), "and offers Mark answered again");
  assert.equal(await stagesLib.markStage(camp1, (await camp.getMember(slug, ro.id))!, deeper, true, who, new Date("2026-06-04T10:00:00.000Z")), true, "marking it answered again writes");
  assert.equal((await open()).moreInfoOpen, false);
  ok("a more-information request after an answered one reopens it in the pipeline (FR-12, FR-24)");
}

{
  // Shared inboxes (FR-27). Separate top-level domains, so the organizations differ.
  const slug = `si-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check shared inbox", kind: "raise" }, who);
  await campAdmin.updateCampaign(slug, { codePrefix: `I${run.toUpperCase()}` }, who);
  const firm = `firm${run}.test`;
  const other = `other${run}.test`;
  const r0 = await contacts.resolveContact({ email: `contact@${firm}`, name: "Firm inbox" }, { source: "contact.added" });
  const inbox = (r0 as { contact: { id: string; email: string } }).contact;
  await camp.addMember({ campaignSlug: slug, contactId: inbox.id });
  const codesLib = await import("@/lib/market/codes");
  await codesLib.assignCodes((await camp.getCampaign(slug))!, ["admin", "investor"], who);
  await (await import("@/lib/market/campaign-brief")).fillBriefRows((await camp.getCampaign(slug))!);
  const privateBrief = await import("@/lib/private-brief");
  const keyOf = async (contactId: string) => {
    const m = (await camp.getMember(slug, contactId))!;
    return (await privateBrief.listCampaignBriefRows(slug)).find((x) => x.label === m.briefLabel)!.key;
  };
  const inboxKey = await keyOf(inbox.id);
  const shared = (await access.accessForKey(inboxKey))!;
  assert.equal(access.isSharedAccess(shared), true, "contact@ is a shared inbox without a hand setting");
  const ref = { slug, contactId: inbox.id, key: inboxKey };
  assert.equal(await access.accessForSession(access.sealSession(ref)!), null, "a shared inbox never has a session");
  assert.equal((await access.accessForClaim(access.sealClaim(ref)!))!.member.contactId, inbox.id, "it has a claim");
  assert.equal(await access.accessForClaim(access.sealSession(ref)!), null, "a session token does not pass as a claim");
  assert.equal(await access.accessForClaim(access.sealClaim(ref, new Date(Date.now() - 3 * 3_600_000))!), null, "a claim ends after two hours");
  const mcpInv = await import("@/lib/mcp/investor");
  assert.equal(await mcpInv.investorConnectorFor(inboxKey, "https://site.test"), null, "the shared key gets no investor tools");
  ok("a shared inbox's link gives a two-hour claim, never a session or the connector (FR-27)");

  const ar = await import("@/lib/market/access-requests");
  const activityLib = await import("@/lib/market/activity");
  const mails: { to: string; text: string }[] = [];
  const fakeSend = async (to: string, _s: string, text: string) => {
    mails.push({ to, text });
    return { sent: true, fallback: false };
  };
  const alerts: { detail?: string; guardKey?: string }[] = [];
  const fakeAlert = (async (input: { detail?: string; guardKey?: string }) => {
    alerts.push(input);
    return "sent";
  }) as never;
  const day = new Date("2026-07-01T12:00:00.000Z");

  // Same organization: their own member and their link, at once.
  const jane = { name: "Jane Firm", email: `jane@us.${firm}` };
  assert.equal(await ar.requestAccess(shared, jane, "https://site.test", day, fakeSend, fakeAlert), "sent");
  const janeC = (await contacts.findContactByEmail(jane.email))!;
  const jm = (await camp.getMember(slug, janeC.id))!;
  assert.equal(jm.group, "Referred");
  assert.equal(jm.referredBy, inbox.id);
  assert.equal(janeC.visibility, "investor");
  const janeKey = await keyOf(janeC.id);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, jane.email);
  assert.ok(mails[0].text.includes(`https://site.test/i/${janeKey}`) && mails[0].text.includes(jm.code!));
  const janeAccess = (await access.accessForKey(janeKey))!;
  assert.equal(access.isSharedAccess(janeAccess), false, "the person's own link is a normal one");
  assert.ok(await access.accessForSession(access.sealSession({ slug, contactId: janeC.id, key: janeKey })!));
  // Again: the same link, no second member.
  assert.equal(await ar.requestAccess(shared, jane, "https://site.test", day, fakeSend, fakeAlert), "sent");
  assert.equal(mails.length, 2);
  assert.ok(mails[1].text.includes(`/i/${janeKey}`), "a repeat sends the same link");
  assert.equal((await camp.listMembers(slug)).length, 2);
  assert.equal(alerts.length, 0, "same organization needs no approval");
  ok("an address at the shared inbox's organization gets its own member and link by email (FR-27)");

  // Another organization: waits for approval, alerted once.
  const bob = { name: "Bob Other", email: `bob@${other}` };
  assert.equal(await ar.requestAccess(shared, bob, "https://site.test", day, fakeSend, fakeAlert), "pending");
  assert.equal(await contacts.findContactByEmail(bob.email), null, "nobody is created before approval");
  assert.equal(await ar.requestAccess(shared, bob, "https://site.test", day, fakeSend, fakeAlert), "pending");
  assert.equal(alerts.length, 1, "one alert per pending request");
  assert.ok(alerts[0].detail!.includes(bob.email) && alerts[0].guardKey, "the alert names the person and has its own guard");
  const pending = await ar.listAccessRequests(slug);
  assert.equal(pending.length, 1);
  assert.equal(pending[0].reason, "domain");
  const sentBefore = mails.length;
  const approved = (await ar.decideAccessRequest(slug, pending[0].id, true, who, "https://site.test", day, fakeSend))!;
  assert.equal(approved.outcome, "sent");
  assert.equal(approved.request.status, "approved");
  assert.equal(mails.length, sentBefore + 1);
  const bobC = (await contacts.findContactByEmail(bob.email))!;
  assert.equal((await camp.getMember(slug, bobC.id))!.referredBy, inbox.id);
  assert.equal((await ar.listAccessRequests(slug)).length, 0, "approved requests leave the list");

  const carol = { name: "Carol Other", email: `carol@${other}` };
  assert.equal(await ar.requestAccess(shared, carol, "https://site.test", day, fakeSend, fakeAlert), "pending");
  const cid = ar.requestId(carol.email);
  assert.equal((await ar.decideAccessRequest(slug, cid, false, who, "https://site.test", day, fakeSend))!.request.status, "declined");
  const alertsBefore = alerts.length;
  assert.equal(await ar.requestAccess(shared, carol, "https://site.test", day, fakeSend, fakeAlert), "pending", "a declined person sees the same answer");
  assert.equal(alerts.length, alertsBefore, "and Ralph is not alerted again");
  assert.equal(await contacts.findContactByEmail(carol.email), null);
  ok("another organization's address waits for approval; approving sends the link, declining sends nothing (FR-27)");

  // The daily limit: jane, bob and carol so far (repeats count once).
  const log = (await activityLib.listContactActivities(inbox.id, 200)).filter((x) => x.type === "investor.access_requested");
  assert.equal(log.length, 3);
  await ar.requestAccess(shared, { name: "Dan", email: `dan@${other}` }, "https://site.test", day, fakeSend, fakeAlert);
  await ar.requestAccess(shared, { name: "Eve", email: `eve@${other}` }, "https://site.test", day, fakeSend, fakeAlert);
  await assert.rejects(
    ar.requestAccess(shared, { name: "Fay", email: `fay@${other}` }, "https://site.test", day, fakeSend, fakeAlert),
    (e: Error) => e instanceof ar.ClaimError && e.code === "DAILY_LIMIT",
  );
  await assert.rejects(
    ar.requestAccess(shared, { name: "Inbox", email: `contact@${firm}` }, "https://site.test", new Date("2026-07-02T12:00:00.000Z"), fakeSend, fakeAlert),
    (e: Error) => e instanceof ar.ClaimError && e.code === "SHARED_ADDRESS",
  );
  ok("five requests a day per shared inbox, and the inbox's own address is refused (FR-27)");

  // The pipeline leaves the shared inbox out; a hand setting turns it into a normal member.
  const stages = await stagesLib.listStages(slug);
  const pipeLib = await import("@/lib/market/pipeline");
  const rows = await Promise.all((await camp.listMembers(slug)).map(async (m) => ({ ...m, contactEmail: (await contacts.getContact(m.contactId))!.email })));
  const pipe = await pipeLib.campaignPipeline((await camp.getCampaign(slug))!, rows, stages);
  assert.equal(pipe.byContact.get(inbox.id)!.sharedInbox, true);
  assert.equal(pipe.stages.reduce((n, s) => n + s.at, 0) + pipe.done, rows.length - 1, "the counts leave the shared inbox out");
  await camp.setSharedInbox(slug, inbox.id, "no");
  const plain = (await access.accessForKey(inboxKey))!;
  assert.equal(access.isSharedAccess(plain), false);
  assert.ok(await access.accessForSession(access.sealSession(ref)!), "marked not shared, its link signs in");
  await camp.setSharedInbox(slug, inbox.id, "yes");
  assert.equal(await access.accessForSession(access.sealSession(ref)!), null, "marked shared again, the session ends");
  ok("the pipeline leaves shared inboxes out, and the hand setting decides (FR-24, FR-27)");
}

{
  // The sign-in page (FR-28 to FR-30). Created last, so it is the newest open raise.
  const slug = `sg-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check sign-in", kind: "raise" }, who);
  await campAdmin.updateCampaign(slug, { codePrefix: `W${run.toUpperCase()}` }, who);
  const firm = `signin${run}.test`;
  const r0 = await contacts.resolveContact({ email: `ann@${firm}`, name: "Ann Signin" }, { source: "contact.added" });
  const ann = (r0 as { contact: { id: string; email: string } }).contact;
  await camp.addMember({ campaignSlug: slug, contactId: ann.id });
  await (await import("@/lib/market/codes")).assignCodes((await camp.getCampaign(slug))!, ["admin", "investor"], who);
  await (await import("@/lib/market/campaign-brief")).fillBriefRows((await camp.getCampaign(slug))!);
  const privateBrief = await import("@/lib/private-brief");
  const keyOf = async (contactId: string) => {
    const m = (await camp.getMember(slug, contactId))!;
    return (await privateBrief.listCampaignBriefRows(slug)).find((x) => x.label === m.briefLabel)!.key;
  };
  const annKey = await keyOf(ann.id);
  const annCode = (await camp.getMember(slug, ann.id))!.code!;
  const sg = await import("@/lib/market/investor-signin");
  const ar = await import("@/lib/market/access-requests");
  const base = "https://site.test";
  const mails: { to: string; subject: string; text: string }[] = [];
  const fakeSend = async (to: string, subject: string, text: string) => {
    mails.push({ to, subject, text });
    return { sent: true, fallback: false };
  };
  const alerts: { event: string; contactId: string; person?: { email: string }; detail?: string }[] = [];
  const fakeAlert = (async (input: { event: string; contactId: string; person?: { email: string }; detail?: string }) => {
    alerts.push(input);
    return "sent";
  }) as never;
  const t0 = new Date("2026-08-01T12:00:00.000Z");

  // A member: their link and code.
  assert.equal(await sg.emailMeALink(ann.email, base, t0, fakeSend, fakeAlert), "link");
  assert.equal(mails.length, 1);
  assert.ok(mails[0].to === ann.email && mails[0].text.includes(`${base}/i/${annKey}`) && mails[0].text.includes(annCode));
  assert.equal(await sg.emailMeALink(ann.email, base, new Date("2026-08-01T12:05:00.000Z"), fakeSend, fakeAlert), "repeat");
  assert.equal(mails.length, 1, "one link per ten minutes");
  assert.equal(await sg.emailMeALink(ann.email, base, new Date("2026-08-01T12:15:00.000Z"), fakeSend, fakeAlert), "link");
  assert.equal(mails.length, 2);
  ok("a member who asks on the sign-in page gets their link and code, once per ten minutes (FR-28)");

  // Someone else at the same firm: their own member and link, and an alert.
  const ben = `ben@${firm}`;
  assert.equal(await sg.emailMeALink(ben, base, t0, fakeSend, fakeAlert), "joined");
  const benC = (await contacts.findContactByEmail(ben))!;
  const bm = (await camp.getMember(slug, benC.id))!;
  assert.equal(bm.group, "Referred");
  assert.equal(bm.referredBy, ann.id, "the firm's member is recorded as who brought them");
  assert.equal(benC.visibility, "investor");
  assert.ok(mails.at(-1)!.to === ben && mails.at(-1)!.text.includes(`/i/${await keyOf(benC.id)}`));
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].event, "joined");
  ok("an address at an invited firm joins and gets its own link; Ralph is alerted (FR-28)");

  // Not recognized: a note with the request link; nothing stored.
  const stranger = `someone${run}@gmail.com`;
  const sent0 = mails.length;
  assert.equal(await sg.emailMeALink(stranger, base, t0, fakeSend, fakeAlert), "unknown");
  assert.ok(mails.at(-1)!.to === stranger && mails.at(-1)!.text.includes("/investor#request"));
  assert.equal(await contacts.findContactByEmail(stranger), null, "no contact for an unknown address");
  assert.equal(await sg.emailMeALink(stranger, base, new Date("2026-08-01T18:00:00.000Z"), fakeSend, fakeAlert), "repeat");
  assert.equal(mails.length, sent0 + 1, "one note a day");
  const personal = `ann${run}@gmail.com`;
  assert.equal(await sg.emailMeALink(personal, base, t0, fakeSend, fakeAlert), "unknown", "a personal address is never a firm");
  assert.ok((await sg.purgeSigninGuards(new Date("2026-08-04T12:00:00.000Z"))) >= 4, "guard rows go after two days");
  assert.equal(await sg.emailMeALink(stranger, base, new Date("2026-08-04T12:00:00.000Z"), fakeSend, fakeAlert), "unknown", "and the note can go again");
  ok("an address that is not recognized gets a note with the request link, once a day, and only a hash is kept, for two days (FR-28)");

  // Request access: waits for Ralph, with the firm and note; approving sends the link.
  const cara = { name: "Cara Fund", email: `cara@fund${run}.test`, firm: "Cara Fund", note: "Ann's colleague sent me the page." };
  const alerts0 = alerts.length;
  assert.equal(await sg.requestAccessOpen(cara, base, t0, fakeSend, fakeAlert), "requested");
  assert.equal(await contacts.findContactByEmail(cara.email), null, "nobody is created before approval");
  assert.ok(mails.at(-1)!.to === cara.email && mails.at(-1)!.text.includes("Ralph will review it"));
  assert.equal(alerts.length, alerts0 + 1);
  const ra = alerts.at(-1)!;
  assert.ok(ra.event === "access_request" && ra.contactId === "" && ra.person?.email === cara.email && ra.detail!.includes(cara.note));
  const waiting = await ar.listAccessRequests(slug);
  assert.equal(waiting.length, 1);
  assert.equal(waiting[0].via, "signin");
  assert.equal(waiting[0].reason, "open");
  assert.equal(waiting[0].sharedContactId, "");
  assert.equal(waiting[0].firm, cara.firm);
  assert.equal(await sg.requestAccessOpen(cara, base, t0, fakeSend, fakeAlert), "requested");
  assert.equal(alerts.length, alerts0 + 1, "a repeat does not alert again");
  const decided = (await ar.decideAccessRequest(slug, waiting[0].id, true, who, base, t0, fakeSend))!;
  assert.equal(decided.outcome, "sent");
  const caraC = (await contacts.findContactByEmail(cara.email))!;
  const cm = (await camp.getMember(slug, caraC.id))!;
  assert.equal(cm.referredBy, undefined, "an approved request has no referrer");
  assert.ok(mails.at(-1)!.text.includes("is approved") && mails.at(-1)!.text.includes(`/i/${await keyOf(caraC.id)}`));
  // A member using the request form just gets their link.
  assert.equal(await sg.requestAccessOpen({ name: "Ann", email: ann.email }, base, new Date("2026-08-01T13:00:00.000Z"), fakeSend, fakeAlert), "link");
  ok("a request from the sign-in page waits for approval with its firm and note; approving sends the link (FR-30)");

  // The cap: past ten referred people from one firm, requests wait for Ralph.
  for (let i = 0; i < 9; i++) {
    assert.equal(await sg.emailMeALink(`p${i}@${firm}`, base, t0, fakeSend, fakeAlert), "joined");
  }
  assert.equal(await sg.emailMeALink(`over@${firm}`, base, t0, fakeSend, fakeAlert), "requested");
  const capped = (await ar.listAccessRequests(slug)).find((r) => r.email === `over@${firm}`)!;
  assert.equal(capped.reason, "limit");
  assert.equal(capped.sharedContactId, ann.id);
  ok("past ten referred people from one firm, a sign-in request waits for approval (FR-28)");

  // The alert names a person who is not a contact yet, and links to the requests.
  const alertsLib = await import("@/lib/market/alerts");
  const saved = process.env.INVESTOR_ALERT_TO;
  process.env.INVESTOR_ALERT_TO = "ralph@example.test";
  const out: { subject: string; text: string }[] = [];
  const outcome = await alertsLib.sendInvestorAlert(
    { event: "access_request", campaignSlug: slug, contactId: "", person: { name: "Dee Person", email: "dee@example.test" }, guardKey: "dee" },
    t0,
    async (m) => {
      out.push(m);
      return true;
    },
  );
  assert.equal(outcome, "sent");
  assert.ok(out[0].subject.includes("Dee Person") && out[0].text.includes(`/admin/campaigns/${slug}#requests`) && out[0].text.includes("Approve or decline"));
  if (saved === undefined) delete process.env.INVESTOR_ALERT_TO;
  else process.env.INVESTOR_ALERT_TO = saved;
  ok("a sign-in request's alert names the person and links to the campaign's requests (FR-26, FR-30)");
}

{
  // Slides (task 055): the upload script into storage, and the links the page gets.
  const slug = `deck-${run}`;
  const sharp = (await import("sharp")).default;
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { spawnSync } = await import("node:child_process");
  const dir = mkdtempSync(join(tmpdir(), "inv-slides-"));
  for (const [file, color] of [["01-cover.png", "#123456"], ["02-next.png", "#654321"]] as const) {
    writeFileSync(join(dir, file), await sharp({ create: { width: 1920, height: 1080, channels: 3, background: color } }).png().toBuffer());
  }
  writeFileSync(join(dir, "slides.json"), JSON.stringify({ version: "2026-12-08", slides: [{ file: "01-cover.png", alt: "Cover" }, { file: "02-next.png", alt: "Next" }] }));
  const up = spawnSync(process.execPath, ["scripts/investor-upload.mjs", slug, "slides", dir], { encoding: "utf8", env: process.env });
  assert.equal(up.status, 0, up.stderr);
  assert.match(up.stdout, /Uploaded 2 slides, version 2026-12-08/);
  const files = await import("@/lib/market/investor-files");
  const deck = (await files.deckSlides(slug))!;
  assert.equal(deck.version, "2026-12-08");
  assert.deepEqual(deck.slides.map((x) => [x.n, x.alt]), [[1, "Cover"], [2, "Next"]]);
  assert.ok(deck.slides[0].src.includes(`${slug}/slides/2026-12-08/01.webp`) && deck.slides[0].src.includes("sig="), "a signed link to the version's file");
  const got = await fetch(deck.slides[1].thumb);
  assert.equal(got.status, 200);
  assert.equal(got.headers.get("content-type"), "image/webp");
  const meta = await sharp(Buffer.from(await got.arrayBuffer())).metadata();
  assert.equal(meta.width, 480, "the thumbnail is 480 wide");
  const unsigned = await fetch(deck.slides[1].thumb.split("?")[0]);
  assert.notEqual(unsigned.status, 200, "without the signature the slide is not served");
  assert.equal(await files.deckSlides(`none-${run}`), null, "a campaign without slides has none");
  ok("the upload script stores the slides as WebP under their version; the page gets signed links, and nothing without them (task 055)");
}

{
  // Engagement Method task 002: one engagement per organization, one per personal address.
  const slug = `em-${run}`;
  await campAdmin.createCampaign({ slug, name: "Check program", kind: "raise", visibility: "general" }, who);
  const ann = await newContact("em-ann");
  const bob = await newContact("em-bob");
  const r = await contacts.resolveContact({ email: `em-solo-${run}@gmail.com`, name: "Solo Person" }, { source: "contact.added" });
  assert.ok(r.status === "created" || r.status === "found");
  const solo = r.contact;
  const o = await contacts.resolveContact({ email: addr("em-oz", `other-${run}.example.test`), name: "Oz Other" }, { source: "contact.added" });
  assert.ok(o.status === "created" || o.status === "found");
  const oz = o.contact;
  for (const c of [ann, bob, solo, oz]) await camp.addMember({ campaignSlug: slug, contactId: c.id });

  const idOf = async (id: string) => (await camp.getMember(slug, id))!.engagementId;
  const [ea, eb, es, eo] = [await idOf(ann.id), await idOf(bob.id), await idOf(solo.id), await idOf(oz.id)];
  assert.ok(ea && records.isEngagementId(ea), "a program member gets an engagement");
  assert.equal(eb, ea, "two people at one firm share an engagement");
  assert.ok(es && es !== ea, "a personal address gets its own engagement");
  assert.ok(eo && eo !== ea && eo !== es, "a person at another domain never joins by grouping");

  const firm = (await records.getEngagement(slug, ea!))!;
  assert.equal(firm.type, "investor");
  assert.equal(firm.organizationId, ann.organizationId, "grouped by the organization record");
  assert.equal(firm.soloContactId, undefined);
  assert.ok(!/^[0-9a-f]{12}$/.test(firm.name) && firm.name.length > 0, "named for the firm, not the ID");
  const one = (await records.getEngagement(slug, es!))!;
  assert.equal(one.soloContactId, solo.id);
  assert.equal(one.organizationId, undefined);
  assert.equal(one.domain, undefined);
  assert.equal(one.name, "Solo Person");

  const people = await records.participantsOf(firm);
  assert.deepEqual(people.map((p) => p.contactId).sort(), [ann.id, bob.id].sort());
  assert.ok(people.every((p) => p.initials === "CE" && p.active === false), "initials from the name; invited but not yet active");
  assert.equal((await records.listEngagements(slug)).length, 3);

  // Re-adding keeps the engagement; a plain campaign's members get none.
  await camp.addMember({ campaignSlug: slug, contactId: ann.id, group: "A" });
  assert.equal(await idOf(ann.id), ea);
  await camp.addMember({ campaignSlug: `plain-${run}`, contactId: ann.id });
  assert.equal((await camp.getMember(`plain-${run}`, ann.id))!.engagementId, undefined, "outreach members have no engagement");
  ok("program members group into engagements by organization; a personal address and another domain stay apart (EM FR-02)");
}

{
  // The backfill: a member from before engagements gets its firm's engagement, once.
  const slug = `em-${run}`;
  const tables = await import("@/lib/market/tables");
  const old = await newContact("em-old");
  await camp.addMember({ campaignSlug: slug, contactId: old.id });
  const t = (await tables.getTable("members"))!;
  const row = await t.getEntity<Record<string, unknown>>(slug, old.id);
  delete row.engagementId;
  delete row.etag;
  delete row.timestamp;
  await t.updateEntity(row as never, "Replace");
  assert.equal((await camp.getMember(slug, old.id))!.engagementId, undefined, "set up a member from before engagements");

  const first = await records.backfillEngagements(new Date(), slug);
  assert.deepEqual([first.programs, first.assigned, first.skipped], [1, 1, 0]);
  const ann = (await camp.getMember(slug, (await contacts.findContactByEmail(addr("em-ann")))!.id))!;
  assert.equal((await camp.getMember(slug, old.id))!.engagementId, ann.engagementId, "joins the firm's engagement");
  const again = await records.backfillEngagements(new Date(), slug);
  assert.equal(again.assigned, 0, "the backfill is idempotent");
  assert.equal((await records.listEngagements(slug)).length, 3, "no new engagement for a colleague");

  // Two colleagues at a new firm arriving at once end up together.
  const campaign = (await camp.getCampaign(slug))!;
  const x = await contacts.resolveContact({ email: addr("em-x", `race-${run}.example.test`) }, { source: "contact.added" });
  const y = await contacts.resolveContact({ email: addr("em-y", `race-${run}.example.test`) }, { source: "contact.added" });
  assert.ok((x.status === "created" || x.status === "found") && (y.status === "created" || y.status === "found"));
  const [ex, ey] = await Promise.all([records.engagementFor(campaign, x.contact), records.engagementFor(campaign, y.contact)]);
  assert.equal(ex!.id, ey!.id, "a race still gives one engagement");
  await assert.rejects(records.engagementFor((await camp.getCampaign(`plain-${run}`))!, x.contact), /not an engagement program/);
  ok("the backfill assigns once and is idempotent; simultaneous colleagues share one engagement (EM task 002)");

  // Task 003 on stored records: the actor carries the member's own engagement, and
  // a member from before engagements gets one on first use.
  const annC = (await contacts.findContactByEmail(addr("em-ann")))!;
  const ozC = (await contacts.findContactByEmail(addr("em-oz", `other-${run}.example.test`)))!;
  const annM = (await camp.getMember(slug, annC.id))!;
  const ozM = (await camp.getMember(slug, ozC.id))!;
  const actor = (await authz.actorFor({ campaign, member: annM, contact: annC, key: "unused" }))!;
  assert.equal(actor.engagement.id, annM.engagementId);
  assert.ok(authz.authorize(actor, "write", authz.ownOrganization(actor)));
  assert.ok(!authz.authorize(actor, "read", { class: "organization", programSlug: slug, engagementId: ozM.engagementId! }), "engagement A cannot read B");
  const late = await newContact("em-late");
  await camp.addMember({ campaignSlug: slug, contactId: late.id });
  const lateRow = await t.getEntity<Record<string, unknown>>(slug, late.id);
  delete lateRow.engagementId;
  delete lateRow.etag;
  delete lateRow.timestamp;
  await t.updateEntity(lateRow as never, "Replace");
  const lateActor = (await authz.actorFor({ campaign, member: (await camp.getMember(slug, late.id))!, contact: late, key: "unused" }))!;
  assert.equal(lateActor.engagement.id, annM.engagementId, "assigned on first use, to the firm's engagement");
  assert.equal((await camp.getMember(slug, late.id))!.engagementId, annM.engagementId, "and stored");
  ok("the actor carries the member's own engagement; engagement A is refused B's records (EM task 003)");
}

{
  // Task 008: assumption sets and the scenario store. All figures here are synthetic
  // (Track B's test fixture), never the approved assumptions.
  const sets = await import("@/lib/scenario/assumption-sets");
  const store = await import("@/lib/scenario/store");
  const { investorEngine } = await import("@/lib/scenario/investor");
  const synthetic = {
    firmRevenue: 12345, partnerProfit: 4000, partners: 8, transferable: 3000, discount: 12, baselineGrowth: 1, feeDecline: 2,
    initialMargin: 18, costDecline: 6, directLaborShare: 50, techShare: 12, workflowVolume: 10000, beforeMinutes: 10, afterMinutes: 5,
    hourly: 50, techPerUnit: 0.5, realization: 80, small: 10, mid: 12, large: 6, smallFee: 700, largeFee: 4000, portfolioMargin: 25,
    targetFirms: 5000, scaleMembers: 12, scaleBudget: 3600, incrementalOverhead: 120, initialCapital: 250, direct1: 1500, direct2: 2200,
    indirectShare: 35, centralGrowth: 15, launches1: 1, launches2: 3, launches3: 6, launches4: 9, launches5: 12, qualified: 25,
    designRate: 50, signRate: 40, acquisitionSpend: 800, baseCapacity: 5, capacityIncrement: 6, capacityCost: 700, capacityMode: 0,
    activationRamp: 1, launchDelay: 0, deliveryFloor: 0, launchExpense: 100, otherWorkingCapital: 0, collectionLag: 1, reserve: 10, openingCash: 0,
  };
  investorEngine.validate(synthetic as never);
  const setFile = {
    engine: "investor",
    engineVersion: "investor-v4",
    version: "2026-12-08",
    status: "unreconciled",
    activationCase: "phased",
    disclosure: "Synthetic disclosure.",
    presets: [{ id: "slow", label: "Slower launches", inputs: { launches5: 6 } }],
    reference: { roles: [["Role A", "Team A", 1, 2]], indirect: [["Line A", 3, 4]] },
    inputs: synthetic,
  };
  const parsed = await sets.parseAssumptionSet(setFile, "investor");
  assert.equal(parsed.status, "unreconciled");
  assert.equal(parsed.presets![0].id, "slow");
  const refuse = async (raw: unknown, re: RegExp, engine: "investor" | "member" = "investor", audience?: "law" | "corporate") => {
    const err = await sets.parseAssumptionSet(raw, engine, audience).then(() => null, (e: Error) => e);
    assert.ok(err instanceof sets.SetError, `refused: ${re}`);
    assert.match(err.message, re);
    assert.ok(!err.message.includes("12345"), "an error never shows a figure");
  };
  await refuse({ ...setFile, engineVersion: "investor-v3" }, /engine version/);
  await refuse({ ...setFile, inputs: { ...synthetic, extra: 1 } }, /unknown fields: extra/);
  await refuse({ ...setFile, inputs: { ...synthetic, discount: 140 } }, /inputs:/);
  await refuse({ ...setFile, presets: [{ id: "bad", label: "Bad", inputs: { discount: 140 } }] }, /preset bad/);
  await refuse({ ...setFile, status: "approved" }, /status/);
  await refuse({ ...setFile, audience: "law" }, /member sets only/);
  await refuse({ ...setFile, engine: "member", engineVersion: "mlo-v3" }, /audience/, "member", "law");
  await refuse({ ...setFile, engine: "member", engineVersion: "mlo-v3", audience: "law" }, /investor sets only/, "member", "law");

  const program = `scn-${run}`;
  await campAdmin.createCampaign({ slug: program, name: "Check scenarios", kind: "raise" }, who);
  const campaign = (await camp.getCampaign(program))!;
  assert.equal(await sets.currentSet(program, "investor"), null, "no set before an upload");
  sets.clearSetCache();
  await sets.putAssumptionSet(program, setFile, "investor");
  const current = (await sets.currentSet<Record<string, number>>(program, "investor"))!;
  assert.equal(current.version, "2026-12-08");
  assert.equal(current.inputs.firmRevenue, 12345);
  ok("an assumption set is checked with the engine, refused with a reason that shows no figure, and loads from private storage (EM FR-11)");

  // BP-02 task 077: an investor-v5 set is served to investors only once approved (FR-76).
  const { syntheticV5 } = await import("@/lib/scenario/commercial/fixtures");
  const v5File = {
    engine: "investor-v5",
    engineVersion: "investor-v5",
    version: "2026-12-11",
    status: "unreconciled",
    illustrative: ["costPersonnel"],
    defaultPreset: "premium",
    presets: [
      { id: "neutral", label: "Neutral", inputs: { priceAdjustment: 0 } },
      { id: "premium", label: "Premium", inputs: { priceAdjustment: 8 }, investors: true },
    ],
    inputs: syntheticV5,
  };
  await sets.putAssumptionSet(program, v5File, "investor-v5");
  sets.clearSetCache();
  const staffV5 = await sets.currentSet(program, "investor-v5");
  assert.equal(staffV5?.engineVersion, "investor-v5", "staff read the unapproved v5 set");
  let served = await sets.servedInvestorSet(program);
  assert.equal(served.engine, "investor", "an unapproved v5 set is never served to an investor");
  assert.equal(served.set?.engineVersion, "investor-v4", "investors keep the v4 set");
  // BP-02 task 082: the routes and the workspace follow the same gate.
  const servedMod = await import("@/lib/scenario/served");
  assert.equal(await store.requestedEngine(campaign, "investor-v5"), null, "a crafted request never reaches an unapproved v5 set");
  assert.deepEqual(await store.requestedEngine(campaign, "investor"), { engine: "investor" });
  assert.equal((await servedMod.servedInvestorLab(campaign))?.edition, "v4");
  // BP-02 task 083: a commercial-mode plan seeds only from an approved v5 set.
  const seeding = await import("@/lib/plan/seeding");
  await assert.rejects(seeding.seedPlan({ kind: "assumption-set", program, engine: "investor-v5" }), (e: { status?: number }) => e.status === 409, "an unapproved v5 set seeds no plan");
  // A version never changes once uploaded: approving in place is refused, the same set again is accepted (Ralph, 2026-12-11).
  await assert.rejects(
    sets.putAssumptionSet(program, { ...v5File, status: "reconciled", illustrative: [], approvedAt: "2026-12-11" }, "investor-v5"),
    (e: Error) => e instanceof sets.SetError && /already uploaded and cannot change/.test(e.message),
    "a version cannot be replaced",
  );
  await sets.putAssumptionSet(program, v5File, "investor-v5");
  sets.clearSetCache();
  assert.equal((await sets.currentSet(program, "investor-v5"))?.status, "unreconciled", "the refused upload changed nothing; the same set again is accepted");
  await sets.putAssumptionSet(program, { ...v5File, version: "2026-12-11b", status: "reconciled", illustrative: [], approvedAt: "2026-12-11" }, "investor-v5");
  sets.clearSetCache();
  served = await sets.servedInvestorSet(program);
  assert.equal(served.engine, "investor-v5", "an approved v5 set is served");
  assert.deepEqual(sets.presetsFor(served.set!, "investor").map((p) => p.id), ["premium"]);
  assert.deepEqual(await store.requestedEngine(campaign, "investor-v5"), { engine: "investor-v5" }, "once approved the routes take v5");
  assert.equal(await store.requestedEngine(campaign, "investor"), null, "and no longer the v4 engine");
  const lab5 = (await servedMod.servedInvestorLab(campaign))!;
  assert.equal(lab5.edition, "v5");
  assert.deepEqual(lab5.cases.map((c) => c.id), ["premium"], "investors see only the presets marked for them");
  assert.equal(lab5.edition === "v5" && lab5.opening.priceAdjustment, 8, "the lab opens on the set's default case");
  assert.equal((await sets.currentSet(program, "investor"))?.version, "2026-12-08", "the v4 set is unchanged");
  const plan5 = await seeding.seedPlan(seeding.parseSource({ kind: "assumption-set", program, engine: "investor-v5" }));
  assert.equal(plan5.inputs.schemaVersion, 2, "the approved v5 set seeds a commercial-mode plan");
  assert.equal(plan5.seed.kind === "assumption-set" && plan5.seed.engine, "investor-v5");
  assert.deepEqual(plan5.scenarios.map((x) => x.id), ["base", "neutral", "premium"]);
  const { validatePlanInputs } = await import("@/lib/plan/validate");
  assert.deepEqual(validatePlanInputs(plan5.inputs), plan5.inputs, "the seeded plan validates");
  assert.equal((await seeding.seedPlan({ kind: "assumption-set", program })).inputs.schemaVersion, 1, "the v4 set still seeds a legacy-mode plan");
  ok("an assumption set version cannot change once uploaded; the same set can be uploaded again, and approval takes a new version (BP-02 fixture 7)");
  ok("an approved v5 set seeds a commercial-mode plan and an unapproved one seeds none; the v4 set still seeds legacy mode (BP-02 FR-78)");
  ok("an investor-v5 set uploads and validates; investors, the scenario routes and the assistant are served it only once approved, and keep v4 until then (BP-02 FR-76, FR-80)");

  // The store, with console output watched: inputs and outputs must never be logged.
  const logged: string[] = [];
  const keep = { log: console.log, warn: console.warn, error: console.error };
  for (const k of ["warn", "error"] as const) console[k] = (...a: unknown[]) => void logged.push(a.map(String).join(" "));
  try {
    const e1 = randomBytes(6).toString("hex");
    const e2 = randomBytes(6).toString("hex");
    const ann = { programSlug: program, engagementId: e1, contactId: `ann${run}`, authorName: "Ann Check" };
    const bob = { programSlug: program, engagementId: e1, contactId: `bob${run}`, authorName: "Bob Check" };
    const eve = { programSlug: program, engagementId: e2, contactId: `eve${run}`, authorName: "Eve Check" };
    const inv = { engine: "investor" as const };
    assert.equal(await store.getWork(ann, inv), null, "nothing before the first save");

    // Laptop saves, phone reads the same copy and saves on top, the laptop's stale save is refused.
    const laptop = await store.saveWork(ann, inv, { ...synthetic, discount: 20, junk: 9 }, null);
    const phone = (await store.getWork(ann, inv))!;
    assert.equal(phone.inputs.discount, 20, "the same working copy on another device");
    assert.ok(!("junk" in phone.inputs), "unknown fields are dropped");
    const phoneSave = await store.saveWork(ann, inv, { ...phone.inputs, discount: 22 }, phone.etag);
    assert.notEqual(phoneSave.etag, laptop.etag);
    await assert.rejects(store.saveWork(ann, inv, { ...synthetic, discount: 25 }, laptop.etag), (e: Error) => e instanceof store.StoreError && e.code === "CONFLICT");
    await assert.rejects(store.saveWork(ann, inv, synthetic, null), (e: Error) => e instanceof store.StoreError && e.code === "CONFLICT", "a second first save conflicts");
    assert.equal((await store.getWork(ann, inv))!.inputs.discount, 22, "the newer save stands");
    await assert.rejects(store.saveWork(ann, inv, { ...synthetic, discount: -5 }, phoneSave.etag), (e: Error) => e instanceof store.StoreError && e.code === "INVALID");
    assert.equal(await store.getWork(bob, inv), null, "a colleague never sees another's working copy");

    // A held change (FR-40, task 031): the participant's own, for 24 hours, the patch only.
    const heldId = await store.holdChange(ann, inv, { discount: 23 });
    assert.match(heldId, /^[0-9a-f]{16}$/);
    assert.deepEqual(await store.heldChange(ann, inv, heldId), { discount: 23 }, "the participant opens their own held change");
    assert.equal(await store.heldChange(bob, inv, heldId), null, "a colleague's id opens nothing");
    assert.equal(await store.heldChange(ann, inv, heldId, new Date(Date.now() + 25 * 3_600_000)), null, "gone after 24 hours");
    assert.equal(await store.heldChange(ann, inv, "../work"), null, "only an id opens a held change");
    assert.equal((await store.getWork(ann, inv))!.inputs.discount, 22, "holding a change never touches the working copy");
    // Lab use for the staff dashboard (task 033): counts only.
    const use = await store.scenarioUse(ann, "2000-01-01");
    assert.equal(use.workingCopies, 1, "Ann's working copy is counted once; held changes are not working copies");
    assert.equal(use.changedSince, 1);
    assert.deepEqual(Object.keys(use).sort(), ["changedSince", "shared", "sharedSince", "workingCopies"], "nothing but counts");
    await assert.rejects(store.saveWork({ ...ann, programSlug: `none-${run}` }, inv, synthetic, null), (e: Error) => e instanceof store.StoreError && e.code === "NO_SET");
    ok("the working copy is private, the same on every device, and a stale save is refused (EM FR-12)");

    // Share: colleagues in the engagement see it, with outputs calculated on the server; another engagement sees nothing.
    const shared = await store.shareScenario(ann, inv, { ...synthetic, discount: 30, outputs: { forged: true } });
    const seen = await store.listShared(bob, inv);
    assert.equal(seen.length, 1);
    assert.equal(seen[0].id, shared.id);
    assert.equal(seen[0].author.name, "Ann Check");
    assert.equal(seen[0].visibility, "engagement");
    const expected = JSON.parse(JSON.stringify(investorEngine.calculate({ ...synthetic, discount: 30 } as never)));
    assert.deepEqual(seen[0].outputs, expected, "stored outputs equal a fresh server calculation");
    assert.ok(!JSON.stringify(seen[0].inputs).includes("forged"), "outputs from the browser are ignored");
    assert.deepEqual(await store.listShared(eve, inv), [], "another engagement sees none of them");
    await new Promise((r) => setTimeout(r, 5));
    await store.shareScenario(bob, inv, synthetic);
    assert.deepEqual((await store.listShared(ann, inv)).map((s) => s.author.name), ["Bob Check", "Ann Check"], "newest first");

    // A scenario from an older engine opens through migrate; the stored row is not touched.
    const tables = await import("@/lib/market/tables");
    const t = (await tables.getTable("scenarios"))!;
    const oldInputs = JSON.stringify({ discount: 15, retired: 3 });
    await t.createEntity({
      partitionKey: `${program}:${e1}`, rowKey: "snap:0000000000001aaaaaaaa", engine: "investor", engineVersion: "investor-v3",
      authorId: `ann${run}`, authorName: "Ann Check", visibility: "engagement", createdAt: "2026-01-01T00:00:00.000Z",
      inputsParts: 1, inputs0: oldInputs, outputsParts: 1, outputs0: "{}",
    });
    const before = await t.getEntity<Record<string, unknown>>(`${program}:${e1}`, "snap:0000000000001aaaaaaaa");
    const older = (await store.listShared(ann, inv)).find((s) => s.id === "0000000000001aaaaaaaa")!;
    assert.ok(older.olderEngine && older.engineVersion === "investor-v3");
    assert.equal(older.openInputs!.discount, 15, "its own values over today's assumptions");
    assert.equal(older.openInputs!.firmRevenue, 12345);
    assert.deepEqual(older.inputs, { discount: 15, retired: 3 }, "returned as stored");
    const after = await t.getEntity<Record<string, unknown>>(`${program}:${e1}`, "snap:0000000000001aaaaaaaa");
    assert.equal(after.etag, before.etag, "opening it leaves the stored snapshot unchanged");
    ok("a shared scenario reaches the engagement only, with server-calculated outputs; an older one opens through migrate, unchanged (EM FR-12)");

    // Named scenarios (FR-41, task 032): five per participant, theirs alone.
    const made = [];
    for (let i = 1; i <= 5; i++) made.push(await store.createNamed(ann, inv, `  Case	${i}  `, { ...synthetic, discount: 10 + i }));
    assert.equal(made[0].name, "Case 1", "names are one trimmed line");
    await assert.rejects(store.createNamed(ann, inv, "Sixth", synthetic), (e: Error) => e instanceof store.StoreError && e.code === "LIMIT" && e.status === 409, "a sixth is refused");
    await assert.rejects(store.createNamed(bob, inv, "   ", synthetic), (e: Error) => e instanceof store.StoreError && e.code === "INVALID", "a blank name is refused");
    await assert.rejects(store.createNamed(bob, inv, "x".repeat(61), synthetic), (e: Error) => e instanceof store.StoreError && e.code === "INVALID");
    const annList = await store.listNamed(ann, inv);
    assert.deepEqual(annList.map((n) => n.name), ["Case 1", "Case 2", "Case 3", "Case 4", "Case 5"], "oldest first");
    assert.equal(annList[2].inputs!.discount, 13);
    assert.equal(annList[2].inputs!.firmRevenue, 12345, "opened over the approved assumptions");
    assert.deepEqual(await store.listNamed(bob, inv), [], "a colleague in the same engagement sees none of Ann's");
    assert.deepEqual(await store.listNamed(eve, inv), [], "another engagement sees none");
    // Bob cannot rename, overwrite or delete Ann's, even knowing the id.
    await assert.rejects(store.updateNamed(bob, inv, made[0].id, { name: "Mine now" }), (e: Error) => e instanceof store.StoreError && e.code === "NOT_FOUND");
    await store.deleteNamed(bob, inv, made[0].id);
    await assert.rejects(store.updateNamed(ann, inv, "not-an-id", { name: "x" }), (e: Error) => e instanceof store.StoreError && e.code === "NOT_FOUND");
    assert.equal((await store.listNamed(ann, inv)).length, 5, "still Ann's five");
    await store.updateNamed(ann, inv, made[0].id, { name: "Our base", inputs: { ...synthetic, discount: 25 } });
    const renamed = (await store.listNamed(ann, inv)).find((n) => n.id === made[0].id)!;
    assert.equal(renamed.name, "Our base");
    assert.equal(renamed.inputs!.discount, 25, "saving writes the lab's inputs");
    await store.deleteNamed(ann, inv, made[4].id);
    assert.equal((await store.listNamed(ann, inv)).length, 4);
    await store.createNamed(ann, inv, "Fast growth", synthetic);
    assert.equal((await store.listNamed(ann, inv)).length, 5, "deleting one makes room");
    const titled = await store.shareScenario(ann, inv, synthetic, new Date(), "Our base");
    assert.equal((await store.listShared(bob, inv)).find((x) => x.id === titled.id)!.title, "Our base", "sharing a named scenario carries its name");
    assert.equal((await store.scenarioUse(ann, "2000-01-01")).workingCopies, 1, "named scenarios are not working copies");
    ok("named scenarios: five per participant, private to them, renamed, saved and deleted only by them (EM FR-41, task 032)");

    // BP-02 task 081: saved v4 scenarios convert to investor-v5 beside the originals; a rerun writes nothing.
    {
      const { spawnSync } = await import("node:child_process");
      const v5 = { engine: "investor-v5" as const };
      const sharedV4 = (await store.listShared(ann, inv)).length;
      const convert = (...extra: string[]) =>
        spawnSync(process.execPath, ["--import", "tsx", "scripts/convert-scenarios-v5.mts", "--program", program, ...extra], { encoding: "utf8", env: process.env });
      const dry = convert();
      assert.equal(dry.status, 0, "the dry run completes");
      assert.match(dry.stdout, /Dry run \(nothing written\)/);
      assert.equal(await store.getWork(ann, v5), null, "a dry run writes nothing");
      const first = convert("--write");
      assert.equal(first.status, 0, "the conversion completes");
      assert.match(first.stdout, /work: [^\n]*\b1 converted/);
      assert.match(first.stdout, /named: [^\n]*\b5 converted/);
      for (const out of [dry.stdout, first.stdout]) {
        assert.ok(!out.includes("12345") && !out.includes(`ann${run}`) && !out.includes("Our base"), "the script prints counts only");
      }
      const work = (await store.getWork(ann, v5))!;
      assert.equal(work.engineVersion, "investor-v5");
      assert.equal(work.inputs.priceAdjustment, -22, "the converted working copy opens on v5 with its price");
      assert.equal((await store.listNamed(ann, v5)).length, 5, "the named scenarios open on v5");
      const sharedV5 = await store.listShared(bob, v5);
      assert.ok(sharedV5.length > 0 && sharedV5.length <= sharedV4, "shared scenarios convert for colleagues too");
      assert.ok(sharedV5.every((x) => x.engineVersion === "investor-v5" && x.openInputs !== null));
      assert.equal((await store.getWork(ann, inv))!.inputs.discount, 22, "the v4 original still opens unchanged");
      assert.equal((await store.listNamed(ann, inv)).length, 5);
      assert.equal((await store.listShared(ann, inv)).length, sharedV4);
      const again = convert("--write");
      assert.equal(again.status, 0);
      assert.doesNotMatch(again.stdout, /\d+ converted/, "a rerun converts nothing");
      assert.match(again.stdout, /work: [^\n]*\b1 already converted/);
      ok("saved v4 scenarios convert to investor-v5 beside the originals, open on v5, and a rerun writes nothing (BP-02 FR-77)");
    }
  } finally {
    console.warn = keep.warn;
    console.error = keep.error;
  }
  assert.ok(!logged.some((l) => /12345|discount|firmRevenue/.test(l)), `nothing about inputs logged:\n${logged.join("\n")}`);

  // Who may use which engine, and the routes' access checks.
  assert.deepEqual(store.engineForProgram(campaign), { engine: "investor" });
  assert.deepEqual(store.engineForProgram({ kind: "member" }), { engine: "member", audience: "law" });
  assert.deepEqual(store.engineForProgram({ kind: "corporate" }), { engine: "member", audience: "corporate" });
  assert.equal(store.engineForProgram({ kind: "event" } as never), null);
  assert.equal(await store.requestedEngine(campaign, "member"), null, "an investor program has no MLO lab without its own permission");
  assert.equal(await store.requestedEngine(campaign, "investor-dilution"), null, "the dilution set is never a participant engine");
  const ea = { kind: "participant" as const, access: { campaign, member: { contactId: "ann", engagementId: "aaaaaaaaaaaa" } }, engagement: { id: "aaaaaaaaaaaa", programSlug: program } } as unknown as Parameters<typeof authz.authorize>[0];
  const eb = { ...(ea as object), access: { campaign, member: { contactId: "bob", engagementId: "aaaaaaaaaaaa" } } } as unknown as typeof ea;
  const ec = { ...(ea as object), access: { campaign, member: { contactId: "eve", engagementId: "bbbbbbbbbbbb" } }, engagement: { id: "bbbbbbbbbbbb", programSlug: program } } as unknown as typeof ea;
  const annDraft = authz.ownDraft(ea as never);
  {
    // BP-02 task 082: the assistant's tools run the v5 catalog on the participant's converted copy, and a held change opens on v5 only.
    const servedMod = await import("@/lib/scenario/served");
    const wis = await import("@/lib/scenario/what-if-server");
    const lab5 = await servedMod.servedInvestorLab(campaign);
    const owner = { programSlug: program, engagementId: "aaaaaaaaaaaa", contactId: "ann", authorName: "Ann" };
    // ownerOf reads the contact's name: the check's actor gets one.
    const actor = { ...(ea as object), access: { ...(ea as { access: object }).access, contact: { name: "Ann", email: "ann@example.com" } } } as never;
    const runner = (await wis.participantScenarioRunner(actor, owner, lab5))!;
    const cur = await runner("current_figures", {});
    assert.equal(cur.isError, false, cur.content);
    assert.match(cur.content, /Auto-sized 24-month raise/);
    const wi = await runner("what_if", { changes: [{ lever: "price-adjustment", value: 5 }] });
    assert.equal(wi.isError, false, wi.content);
    assert.ok(wi.holdId, "the change is held for the lab");
    assert.deepEqual(await wis.heldChangeFor(actor, wi.holdId!, lab5), { priceAdjustment: 5 });
    const v4Lab = { edition: "v4" as const, engine: { engine: "investor" as const }, set: (await sets.currentSet(program, "investor"))!, cases: [] };
    assert.equal(await wis.heldChangeFor(actor, wi.holdId!, v4Lab as never), null, "a v5 change never opens on the v4 lab");
    const old = await runner("what_if", { changes: [{ lever: "initial-discount", value: 5 }] });
    assert.equal(old.isError, true, "v4 levers are refused on v5");
    ok("on an approved v5 set the assistant runs the v5 levers on a copy, holds the patch, and the held change opens only on v5 (BP-02 FR-81)");
  }
  assert.ok(authz.authorize(ea, "write", annDraft));
  assert.ok(!authz.authorize(eb, "read", annDraft), "a colleague cannot read another's working copy");
  assert.ok(authz.authorize(eb, "read", authz.ownOrganization(eb as never)));
  assert.ok(!authz.authorize(ec, "read", authz.ownOrganization(ea as never)), "another engagement is refused (the route answers 404)");
  const { readdirSync, readFileSync: readSrc } = await import("node:fs");
  for (const dir of readdirSync(new URL("../src/app/api/engagement/scenarios/", import.meta.url))) {
    const text = readSrc(new URL(`../src/app/api/engagement/scenarios/${dir}/route.ts`, import.meta.url), "utf8");
    const calls = text.match(/investorRequest\(request, \{[^}]*\}\)/g) ?? [];
    assert.ok(calls.length > 0 && calls.every((c) => /action: "(read|write|share)"/.test(c) && /resource: /.test(c)), `${dir} goes through the access check`);
    assert.ok(!/console\.\w+\([^)]*(inputs|outputs|body)/.test(text), `${dir} logs no inputs`);
  }
  ok("a program gets its own engine only; drafts are private, shares are the engagement's, and every scenario route asks authorize (EM FR-04, FR-12)");

  // ----- Isolation (task 009): real requests, as a participant of another engagement -----
  // Two firms in one raise: Ann and Cat at firm A, Bob at firm B. Each gets a real session.
  await campAdmin.updateCampaign(program, { codePrefix: `Q${run.toUpperCase()}` }, who);
  const person = async (local: string, domain: string) => {
    const r = await contacts.resolveContact({ email: addr(local, domain), name: `Iso ${local}` }, { source: "contact.added" });
    assert.ok(r.status === "created" || r.status === "found");
    await camp.addMember({ campaignSlug: program, contactId: r.contact.id });
    return r.contact;
  };
  const firmA = `firma-${run}.example.test`;
  const [isoAnn, isoCat, isoBob] = [await person("ann", firmA), await person("cat", firmA), await person("bob", `firmb-${run}.example.test`)];
  await (await import("@/lib/market/codes")).assignCodes((await camp.getCampaign(program))!, ["admin", "investor"], who);
  await (await import("@/lib/market/campaign-brief")).fillBriefRows((await camp.getCampaign(program))!);
  const briefRows = await (await import("@/lib/private-brief")).listCampaignBriefRows(program);
  const isoKey = async (c: { id: string }) => {
    const m = (await camp.getMember(program, c.id))!;
    return briefRows.find((r) => r.label === m.briefLabel)!.key;
  };
  const tokenFor = async (c: { id: string }) => access.sealSession({ slug: program, contactId: c.id, key: await isoKey(c) })!;
  const tok = { ann: await tokenFor(isoAnn), cat: await tokenFor(isoCat), bob: await tokenFor(isoBob) };
  let ip = 0;
  const call = (token: string, path: string, method = "GET", body?: unknown) =>
    new Request(`https://www.spaarke.com${path}`, {
      method,
      headers: {
        cookie: `inv_s=${encodeURIComponent(token)}`,
        "sec-fetch-site": "same-origin",
        "x-forwarded-for": `198.51.100.${(ip = (ip % 250) + 1)}`,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const api = await import("@/lib/market/investor-api");
  const annActor = (await authz.actorFor((await access.accessForSession(tok.ann))!))!;
  const bobActor = (await authz.actorFor((await access.accessForSession(tok.bob))!))!;
  assert.equal(annActor.engagement.id, (await authz.actorFor((await access.accessForSession(tok.cat))!))!.engagement.id, "Ann and Cat share firm A's engagement");
  assert.notEqual(annActor.engagement.id, bobActor.engagement.id, "Bob is in another engagement");

  // Every resource class in the contract, through the full request path, as Bob.
  const others: Array<[string, (a: typeof bobActor) => import("@/lib/engagement/authorize").Resource, "read" | "write"]> = [
    ["another program's introductory material", () => ({ class: "introductory", programSlug: `other-${run}` }), "read"],
    ["firm A's diligence", () => ({ class: "diligence", programSlug: program, engagementId: annActor.engagement.id }), "read"],
    ["firm A's records", () => ({ class: "organization", programSlug: program, engagementId: annActor.engagement.id }), "read"],
    ["Ann's private draft", () => ({ class: "private-draft", programSlug: program, engagementId: annActor.engagement.id, ownerContactId: isoAnn.id }), "read"],
    ["internal records", () => ({ class: "internal", programSlug: program }), "read"],
    ["public pages, written to", () => ({ class: "public" }), "write"],
  ];
  for (const [what, resource, action] of others) {
    const res = await api.investorRequest(call(tok.bob, "/api/x"), { body: false, bucket: "iso", perMinute: 1000, action, resource });
    assert.ok(res instanceof Response && res.status === 404, `Bob is refused ${what} with a 404`);
  }
  const own = await api.investorRequest(call(tok.bob, "/api/x"), { body: false, bucket: "iso", perMinute: 1000, action: "read", resource: (a) => authz.ownOrganization(a) });
  assert.ok(!(own instanceof Response), "and reaches his own");
  // A session naming Ann but sealed with Bob's key does not make Bob into Ann.
  const forged = access.sealSession({ slug: program, contactId: isoAnn.id, key: await isoKey(isoBob) })!;
  assert.equal(((await api.investorRequest(call(forged, "/api/x"), { body: false, bucket: "iso", perMinute: 1000, action: "read", resource: (a) => authz.ownOrganization(a) })) as Response).status, 401, "a session for Ann under Bob's key gets nothing");

  // BP-02 task 082: a newer unapproved v5 set withdraws v5 from investors; the routes below run on v4 again.
  {
    const { syntheticV5 } = await import("@/lib/scenario/commercial/fixtures");
    await sets.putAssumptionSet(program, { engine: "investor-v5", engineVersion: "investor-v5", version: "2026-12-11c", status: "unreconciled", inputs: syntheticV5 }, "investor-v5");
    sets.clearSetCache();
    assert.deepEqual(await store.requestedEngine(campaign, "investor"), { engine: "investor" }, "withdrawing approval returns investors to v4");
    assert.equal(await store.requestedEngine(campaign, "investor-v5"), null);
  }
  // The real routes, by people in and out of the engagement: nothing crosses.
  const workRoute = await import("../src/app/api/engagement/scenarios/work/route");
  const shareRoute = await import("../src/app/api/engagement/scenarios/share/route");
  const sharedRoute = await import("../src/app/api/engagement/scenarios/shared/route");
  const jsonOf = async (r: Response) => ({ status: r.status, body: (await r.json()) as Record<string, unknown> });
  assert.equal((await jsonOf(await workRoute.PUT(call(tok.ann, "/api/engagement/scenarios/work", "PUT", { engine: "investor", inputs: synthetic, etag: null })))).status, 200);
  assert.equal((await jsonOf(await shareRoute.POST(call(tok.ann, "/api/engagement/scenarios/share", "POST", { engine: "investor", inputs: synthetic })))).status, 200);
  const catWork = await jsonOf(await workRoute.GET(call(tok.cat, "/api/engagement/scenarios/work?engine=investor")));
  assert.equal(catWork.body.work, null, "a colleague's request never returns Ann's working copy");
  const catShared = await jsonOf(await sharedRoute.GET(call(tok.cat, "/api/engagement/scenarios/shared?engine=investor")));
  assert.equal((catShared.body.scenarios as unknown[]).length, 1, "the colleague sees what Ann shared");
  const bobShared = await jsonOf(await sharedRoute.GET(call(tok.bob, "/api/engagement/scenarios/shared?engine=investor")));
  assert.deepEqual(bobShared.body.scenarios, [], "Bob's engagement sees nothing of firm A's");
  assert.equal((await workRoute.GET(call(tok.bob, "/api/engagement/scenarios/work?engine=member"))).status, 404, "another program's engine is a 404");
  // Task 015: the staff-only dilution illustration is never a participant's, by any route (FR-27).
  assert.equal((await workRoute.GET(call(tok.ann, "/api/engagement/scenarios/work?engine=investor-dilution"))).status, 404, "the dilution working copy is a 404");
  assert.equal((await workRoute.PUT(call(tok.ann, "/api/engagement/scenarios/work", "PUT", { engine: "investor-dilution", inputs: {}, etag: null }))).status, 404, "saving a dilution scenario is a 404");
  assert.equal((await sharedRoute.GET(call(tok.ann, "/api/engagement/scenarios/shared?engine=investor-dilution"))).status, 404, "the dilution shared list is a 404");
  assert.equal((await shareRoute.POST(call(tok.ann, "/api/engagement/scenarios/share", "POST", { engine: "investor-dilution", inputs: {} }))).status, 404, "sharing a dilution scenario is a 404");
  assert.equal((await workRoute.GET(call("", "/api/engagement/scenarios/work?engine=investor"))).status, 401, "no session, nothing");
  // Named scenarios through the real route (task 032): Cat, in Ann's engagement, cannot list, change or delete hers.
  const namedRoute = await import("../src/app/api/engagement/scenarios/named/route");
  const annNamed = await jsonOf(await namedRoute.POST(call(tok.ann, "/api/engagement/scenarios/named", "POST", { engine: "investor", name: "Ann's case", inputs: synthetic })));
  assert.equal(annNamed.status, 200);
  const annNamedId = (annNamed.body.scenario as { id: string }).id;
  assert.deepEqual((await jsonOf(await namedRoute.GET(call(tok.cat, "/api/engagement/scenarios/named?engine=investor")))).body.scenarios, [], "a colleague lists none of Ann's");
  assert.equal((await namedRoute.PATCH(call(tok.cat, "/api/engagement/scenarios/named", "PATCH", { engine: "investor", id: annNamedId, name: "Cat's now" }))).status, 404, "a colleague cannot rename Ann's");
  assert.equal((await namedRoute.DELETE(call(tok.bob, "/api/engagement/scenarios/named", "DELETE", { engine: "investor", id: annNamedId }))).status, 200, "a delete of someone else's id touches nothing");
  const annStill = await jsonOf(await namedRoute.GET(call(tok.ann, "/api/engagement/scenarios/named?engine=investor")));
  assert.deepEqual((annStill.body.scenarios as { name: string }[]).map((n) => n.name), ["Ann's case"], "Ann's is still there, as she named it");
  assert.equal((await namedRoute.GET(call(tok.ann, "/api/engagement/scenarios/named?engine=investor-dilution"))).status, 404, "no named dilution scenarios");
  assert.equal((await namedRoute.GET(call("", "/api/engagement/scenarios/named?engine=investor"))).status, 401);
  // Published cases are the approved set's Base and presets: no participant route writes an assumption set.
  for (const f of ["named", "work", "share", "shared"]) {
    const text = (await import("node:fs")).readFileSync(new URL(`../src/app/api/engagement/scenarios/${f}/route.ts`, import.meta.url), "utf8");
    assert.ok(!/putAssumptionSet|assumption-sets/.test(text), `${f} cannot change a published case`);
  }
  const crossSite = new Request("https://www.spaarke.com/api/engagement/scenarios/share", { method: "POST", headers: { cookie: `inv_s=${encodeURIComponent(tok.ann)}`, "sec-fetch-site": "cross-site", "content-type": "application/json" }, body: "{}" });
  assert.equal((await shareRoute.POST(crossSite)).status, 403, "a cross-site write is refused");
  ok("isolation: every resource class refuses another engagement's participant with a 404, and the real routes leak nothing across engagements (EM FR-04, task 009)");
}

{
  // ----- The authorize search (task 009) -----
  // Anything that reads private material, signs a file link, builds the page or
  // reads figures must ask authorize, sit behind the admin area, or be on this
  // list with the reason it is safe.
  const { readdirSync: ls, readFileSync: rd } = await import("node:fs");
  const root = new URL("../src/", import.meta.url);
  const files = (ls(root, { recursive: true }) as string[]).filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f)).map((f) => f.replace(/\\/g, "/"));
  const SENSITIVE = /\b(signedFileUrl|deckSlides|fileInfo|loadInvestorView|approvedMaterial|getMaterial|currentSet|listShared|getWork|saveWork|shareScenario|listNamed|createNamed|updateNamed|deleteNamed)\(/;
  const GUARDED = /\b(investorRequest|authorizeAudited|authorize|raiseRequest|adminRequest|requireAdmin|requireInvestorAdmin|investorAdminRequest)\(/;
  const DEFINERS = new Set(["lib/market/investor-files.ts", "lib/market/investor-material.ts", "lib/market/investor-page.ts", "lib/scenario/assumption-sets.ts", "lib/scenario/store.ts"]);
  const SAFE: Record<string, string> = {
    "lib/private-brief.ts": "the /brief/<key> link: the key is the member's personal key, checked against the member",
    "lib/market/share.ts": "the invitation email, sent only from /api/investor/share, which goes through investorRequest",
    "lib/engagement/dashboard.ts": "the staff dashboard: material status only, loaded only by /admin/engagements after requireAdmin and the investor role (task 033 block)",
    "lib/plan/version-label.ts": "a plan's version line: the current set's version strings only, never inputs; used by the admin plan page after requireAdmin and plan access, and by /investor/plan after the gate and the contact's grant (checked below)",
  };
  const unguarded: string[] = [];
  for (const f of files) {
    const text = rd(new URL(f, root), "utf8");
    if (!SENSITIVE.test(text) || DEFINERS.has(f) || SAFE[f]) continue;
    if (/^app\/(admin|api\/admin)\//.test(f)) continue;
    if (!GUARDED.test(text)) unguarded.push(f);
  }
  assert.deepEqual(unguarded, [], `these read private material or figures without asking authorize:\n${unguarded.join("\n")}`);
  // The libraries on the safe list are only used from guarded routes.
  for (const f of files) {
    const text = rd(new URL(f, root), "utf8");
    // The staff dashboard (task 033) reads lab-use counts only; its page is staff-only, checked in the 033 block.
    if (f === "lib/engagement/dashboard.ts") continue;
    if (/from "@\/lib\/scenario\/store"/.test(text) && !/^lib\/scenario\//.test(f)) assert.ok(/investorRequest\(/.test(text), `${f} uses the scenario store without investorRequest`);
    if (/\bsendShare\w*\(|\binviteColleague\w*\(/.test(text) && /^app\/api\//.test(f)) assert.ok(/investorRequest\(/.test(text), `${f} sends an invitation without investorRequest`);
  }
  // Every participant route under /api/investor and /api/engagement goes through investorRequest (the entry routes excepted).
  const ENTRY = new Set(["access", "claim", "link", "request", "session"]);
  for (const f of files.filter((x) => /^app\/api\/(investor|engagement)\/.+\/route\.ts$/.test(x))) {
    const dir = f.split("/")[3];
    if (f.startsWith("app/api/investor/") && ENTRY.has(dir)) continue;
    assert.ok(/investorRequest\(request, \{[^}]*action: "(read|write|share)"[^}]*resource: /.test(rd(new URL(f, root), "utf8")), `${f} goes through investorRequest with an action and a resource`);
  }
  // The investor Business Plan page (2026-12-12): the gate, then the contact's own grant, before any plan is read.
  const planPage = rd(new URL("app/investor/plan/page.tsx", root), "utf8");
  const at = (s: string) => planPage.indexOf(s, planPage.indexOf("export default"));
  assert.ok(at("investorGate(") > 0 && at("investorGate(") < at("contactHasPlanAccess(") && at("contactHasPlanAccess(") < at("publishedPlan("), "/investor/plan checks the gate and the grant before it reads a plan");
  for (const f of files.filter((x) => /from "@\/lib\/plan\/version-label"/.test(rd(new URL(x, root), "utf8")))) {
    assert.ok(["app/admin/plan/[planId]/page.tsx", "app/investor/plan/page.tsx"].includes(f), `${f} uses the plan version line`);
  }
  ok("every reader of private material, file links, the page or figures asks authorize or is admin-only (task 009)");
}

// --- Task 011: investor navigation, Overview and Thesis -------------------------
{
  const { readFileSync: rd, existsSync } = await import("node:fs");
  const src = (f: string) => rd(new URL(`../src/${f}`, import.meta.url), "utf8");
  const VIEWS = ["", "thesis", "lab", "fit", "diligence", "meet", "share", "ai"];
  const view = (v: string) => src(`app/investor/${v ? `${v}/` : ""}page.tsx`);
  for (const v of VIEWS) {
    const text = view(v);
    assert.ok(/await investorGate\(/.test(text) && /if \(!gate\.ws\) return gate\.page;/.test(text), `/investor/${v} signs in through investorGate`);
    assert.ok(/export const metadata = investorMetadata\(/.test(text), `/investor/${v} is private (noindex, no referrer)`);
    assert.ok(/export const dynamic = "force-dynamic"/.test(text), `/investor/${v} is rendered per request`);
    // Approved material only: no view reads drafts (EM FR-10, content status).
    assert.ok(!/getMaterial\(|liveText\(|\.approvedText/.test(text), `/investor/${v} reads approved material only`);
  }
  const gate = src("components/engagement/investor-gate.tsx");
  assert.ok(/robots: \{ index: false, follow: false, nocache: true \}/.test(gate) && /referrer: "no-referrer"/.test(gate));
  const sections = src("components/engagement/investor-sections.tsx");
  assert.ok(!/getMaterial\(|liveText\(|\.approvedText/.test(sections), "the sections read approved material only");

  // Every function of the single page is reachable from a view (task 011 acceptance).
  const uses: [string, string, RegExp][] = [
    ["", "the primary actions", /INVESTOR_ROUTES\.thesis[\s\S]*INVESTOR_ROUTES\.meet/],
    ["", "Not you? Get your own access", /share-self/],
    ["", "old links to a section", /<LegacyHash map=\{LEGACY_HASHES\}/],
    ["thesis", "the Thesis TL;DR", /<ThesisBriefSection /],
    ["thesis", "Our Pitch Deck", /<PitchDeckSection /],
    ["thesis", "the video and the bio", /<FounderSection /],
    ["thesis", "The Investment Opportunity", /<OpportunitySection /],
    ["fit", "the fit questions", /<FitSection /],
    ["meet", "booking", /<BookSection /],
    ["share", "sharing", /<ShareSection /],
    ["share", "another device", /<OtherDevice /],
    ["ai", "the visitor's own AI", /<OwnAiSection /],
  ];
  for (const [v, what, re] of uses) assert.ok(re.test(view(v)), `${what} is on /investor/${v}`);
  for (const [name, re] of [
    ["PitchDeckSection", /<DeckViewer\s[\s\S]*<DeckActions \/>[\s\S]*/],
    ["FounderSection", /<Markdown text=\{bio\}[\s\S]*Career highlights[\s\S]*<VideoPlayer /],
    // The participant gets the outcome in words; the score stays on the server (Ralph, 2026-12-09).
    ["FitSection", /fitOutcome\(view\.answers, view\.fitResult\.band\)[\s\S]*<FitQuestions initial=\{view\.answers\} initialOutcome=\{outcome\} texts=\{fitTexts\(view\.material\.fit_questions\.text\)\}/],
    ["MoreInfoSection", /<MoreInfoCard sentBefore=\{view\.moreInfoSent\}/],
    ["BookSection", /<MeetBookingFlow[\s\S]*bookingsUrl/],
    ["ShareSection", /<ShareForm /],
    ["OtherDevice", /<EmailMyLink \/>/],
  ] as const) assert.ok(re.test(sections.slice(sections.indexOf(`function ${name}`))), `${name} keeps what it showed on the single page`);
  assert.ok(/<ReadTracker>/.test(sections), "reading the overview is still recorded");
  const layout = src("app/investor/layout.tsx");
  for (const [what, re] of [
    ["the stage card: phases, next step, Not right now, Pick up again", /<ProgressStrip[\s\S]*notNow=\{view\.notNow\}/],
    ["the assistant, kept across views", /assistant=\{<InvestorAssistant /],
    ["the navigation", /nav=\{investorNav\(shown\)\}/],
    ["Share and Use your own AI", /secondary=\{investorSecondary\(shown\)\}/],
    ["the phone bar", /<PhoneBar /],
    ["the session renewal", /<SessionRenew \/>/],
    ["the visit and tab tracking", /<VisitTracker \/>/],
  ] as const) assert.ok(re.test(layout), `the layout keeps ${what}`);
  assert.ok(/Sign out/.test(src("components/engagement/AccountMenu.tsx")) && /<SignOut \/>/.test(gate), "sign out is in the account menu and the page note");

  // Every in-app address points at a view that exists.
  const routeFile = (href: string) => {
    const path = href.split("#")[0];
    return path === "/investor" ? "app/investor/page.tsx" : `app${path}/page.tsx`;
  };
  const exists = (href: string) => existsSync(new URL(`../src/${routeFile(href)}`, import.meta.url));
  const ws = src("components/engagement/investor-workspace.ts");
  const routes = [...ws.slice(ws.indexOf("INVESTOR_ROUTES = {"), ws.indexOf("} as const;")).matchAll(/"(\/investor[^"]*)"/g)].map((m) => m[1]);
  assert.ok(routes.length >= 8);
  for (const r of routes.filter((r) => r !== "/investor/lab")) assert.ok(exists(r), `${r} has a view`);
  const pageLib = src("lib/market/investor-page.ts");
  const phaseHrefs = [...pageLib.matchAll(/href: "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(phaseHrefs, ["/investor/thesis", "/investor/fit", "/investor/meet"], "the phases point at views");
  for (const h of phaseHrefs) assert.ok(exists(h));
  // No link inside the workspace still points at a section of the single page.
  for (const f of ["components/investor/PhoneBar.tsx", "components/investor/ChatPanel.tsx", "components/investor/FitQuestions.tsx", "components/investor/MoreInfoCard.tsx", "components/investor/ProgressStrip.tsx", "app/investor/layout.tsx"]) {
    assert.ok(!/href="#(book|fit|round|share|overview|founder|ai)"/.test(src(f)), `${f} links to views, not sections`);
  }
  // Links in emails, citations and bookmarks keep working.
  const legacy = ws.slice(ws.indexOf("LEGACY_HASHES"), ws.indexOf("};", ws.indexOf("LEGACY_HASHES")));
  for (const k of ["overview", "founder", "video", "fit", "book", "share", "share-self", "ai"]) assert.ok(legacy.includes(`  ${k}:`) || legacy.includes(`  "${k}":`), `#${k} is redirected`);
  const sources = src("lib/insights/investor-sources.ts");
  for (const m of sources.matchAll(/href: "([^"]+)"/g)) {
    const [path, hash] = m[1].split("#");
    assert.ok(exists(path), `${m[1]} has a view`);
    if (hash) assert.ok(["round", "ask", "terms"].includes(hash), `${m[1]} lands on a section the overview keeps`);
  }
  // A deep link opens its view after signing in with a code.
  assert.ok(src("components/investor/InvestorSignIn.tsx").includes("window.location.replace(/^\\/investor"), "code sign-in returns to the view asked for");
  // An old link followed on the overview itself (a hash change only) also redirects.
  assert.ok(/addEventListener\("hashchange", go\)/.test(src("components/engagement/LegacyHash.tsx")), "old links redirect on a hash change too");
  // The navigation marks the current view.
  assert.ok(/aria-current=\{on \? "page" : undefined\}/.test(src("components/engagement/Nav.tsx")));
  ok("investor views: Overview, Thesis, Fit, Diligence, Meet, Share and own AI; every function reachable, approved material only (task 011)");
}

// --- Task 012: the fit questionnaire, six questions --------------------------------
{
  const ans = await import("@/lib/market/investor-answers");
  const actions = await import("@/lib/market/investor-actions");
  // The parts with no storage: parsing, the texts, resuming.
  assert.throws(() => actions.parseFitSave({ question: "salary", value: "x" }), /Unknown question/);
  assert.throws(() => actions.parseFitSave({ question: "range", value: "1m" }), /Pick one/);
  assert.throws(() => actions.parseFitSave({ question: "objectives", value: ["board", "yacht"] }), /Pick from/);
  assert.deepEqual(actions.parseFitSave({ question: "objectives", value: ["network", "board"] }), { question: "objectives", value: ["board", "network"] });
  assert.throws(() => actions.parseFitSave({ comments: "x".repeat(ans.COMMENTS_MAX + 1) }), /1,000 characters/);
  assert.deepEqual(ans.FIT_QUESTIONS, ["interests", "stage", "range", "comfort", "timing", "objectives"]);
  // The interests (Ralph, 2026-12-09): the standalone answers give way to the aspects, and set the fit answer.
  assert.deepEqual(actions.parseFitSave({ question: "interests", value: ["exploring", "mso", "ai"] }), { question: "interests", value: ["ai", "mso"] });
  assert.deepEqual(actions.parseFitSave({ question: "interests", value: ["not_focus", "exploring"] }), { question: "interests", value: ["exploring"] });
  assert.throws(() => actions.parseFitSave({ question: "interests", value: ["crypto"] }), /Pick from/);
  assert.throws(() => actions.parseFitSave({ question: "thesis", value: "yes" }), /Unknown question/, "the old thesis question is gone");
  assert.equal(ans.thesisFromInterests(["legal_market"]), "yes");
  assert.equal(ans.thesisFromInterests(["exploring"]), "possibly");
  assert.equal(ans.thesisFromInterests(["not_focus"]), "no");
  assert.equal(ans.thesisFromInterests([]), undefined);
  assert.deepEqual(ans.RANGE_ANSWERS.map((r) => ans.RANGE_LABELS[r]), ["Under $50K", "$50K to $100K", "$100K to $250K", "Over $250K", "Prefer not to say"]);
  const texts = ans.fitTexts("interests: Our interests?\nrange.under_50k: Tiny\nrange.hint: Information only.\nnonsense: x\ncomfort.questions: Open to it");
  assert.equal(texts.interests, "Our interests?");
  assert.equal(texts["comfort.questions"], "Open to it");
  assert.equal(ans.optionLabel(texts, "range", "under_50k"), "Under $50K", "the range bands cannot be edited");
  assert.equal(texts["range.hint"], "Information only.");
  assert.ok(!("nonsense" in texts));
  assert.match(ans.DEFAULT_FIT_TEXT["range.hint"], /not an offer of securities/, "the range question says it is informational");
  assert.deepEqual(ans.parseFitDetail('{"stage":"seed","range":"bogus","objectives":["board","x"],"extra":1}'), { interests: undefined, stage: "seed", range: undefined, comfort: undefined, objectives: ["board"] });
  assert.deepEqual(ans.parseFitDetail('{"interests":["exploring","ai","x"]}').interests, ["ai"]);
  assert.deepEqual(ans.parseFitDetail("not json"), {});
  assert.equal(ans.firstUnanswered({ interests: ["ai"], stage: "seed" }), "range");
  assert.equal(ans.firstUnanswered({ thesis: "yes", stage: "seed" }), "interests", "a fit answer alone does not answer the interests");
  assert.equal(ans.firstUnanswered({ interests: ["ai"], stage: "seed", range: "prefer_not", comfort: "questions", timing: "month", objectives: [] }), "objectives");
  assert.ok(ans.fitComplete({ interests: ["not_focus"], stage: "any", range: "prefer_not", comfort: "not_for_us", timing: "unsure", objectives: ["financial"] }));
  assert.ok(material.MATERIAL_NAMES.includes("fit_questions"), "the question texts are material Ralph edits and approves");

  // Real requests: Ann and Cat at one firm, each answering for themselves.
  const program = `fit-${run}`;
  await campAdmin.createCampaign({ slug: program, name: "Check fit", kind: "raise" }, who);
  await campAdmin.updateCampaign(program, { codePrefix: `F${run.toUpperCase()}` }, who);
  const firm = `fitfirm-${run}.example.test`;
  const person = async (local: string) => {
    const r = await contacts.resolveContact({ email: addr(local, firm), name: `Fit ${local}` }, { source: "contact.added" });
    await camp.addMember({ campaignSlug: program, contactId: r.contact.id });
    return r.contact;
  };
  const [fAnn, fCat] = [await person("ann"), await person("cat")];
  await (await import("@/lib/market/codes")).assignCodes((await camp.getCampaign(program))!, ["admin", "investor"], who);
  await (await import("@/lib/market/campaign-brief")).fillBriefRows((await camp.getCampaign(program))!);
  const rows = await (await import("@/lib/private-brief")).listCampaignBriefRows(program);
  const keyOf = async (c: { id: string }) => {
    const label = (await camp.getMember(program, c.id))!.briefLabel;
    return rows.find((r) => r.label === label)!.key;
  };
  const seal = async (c: { id: string }) => access.sealSession({ slug: program, contactId: c.id, key: await keyOf(c) })!;
  let n = 0;
  const post = (token: string, body: unknown) =>
    new Request("https://www.spaarke.com/api/investor/fit", {
      method: "POST",
      headers: { cookie: `inv_s=${encodeURIComponent(token)}`, "sec-fetch-site": "same-origin", "content-type": "application/json", "x-forwarded-for": `203.0.113.${(n = (n % 250) + 1)}` },
      body: JSON.stringify(body),
    });
  const fitRoute = await import("../src/app/api/investor/fit/route");
  const page = await import("@/lib/market/investor-page");
  const viewOf = async (token: string) => page.loadInvestorView((await access.accessForSession(token))!);
  const logged: string[] = [];
  const keep = { log: console.log, warn: console.warn, error: console.error };
  for (const k of ["log", "warn", "error"] as const) console[k] = (...a: unknown[]) => void logged.push(a.map(String).join(" "));
  try {
    const laptop = await seal(fAnn);
    const r1 = await fitRoute.POST(post(laptop, { question: "stage", value: "seed" }));
    assert.equal(r1.status, 200);
    assert.deepEqual(((await r1.json()) as { answers: unknown }).answers, { stage: "seed" }, "the saved answers come back");
    await fitRoute.POST(post(laptop, { question: "range", value: "100k_250k" }));
    // Another device: a new session, the same person, resumes where they left off.
    const phone = await seal(fAnn);
    const onPhone = await viewOf(phone);
    assert.deepEqual(onPhone.answers, { stage: "seed", range: "100k_250k" }, "partial answers persist across devices");
    assert.equal(ans.firstUnanswered(onPhone.answers), "interests");
    assert.deepEqual((await viewOf(await seal(fCat))).answers, {}, "a colleague's answers are their own");
    for (const [q, v] of [["interests", ["exploring"]], ["comfort", "questions"], ["timing", "quarter"], ["objectives", ["advice", "network"]]] as const) {
      assert.equal((await fitRoute.POST(post(phone, { question: q, value: v }))).status, 200);
    }
    assert.equal((await fitRoute.POST(post(phone, { comments: "Keen to hear more." }))).status, 200);
    assert.equal((await fitRoute.POST(post(phone, { question: "range", value: "1m" }))).status, 400, "a value outside the options is refused");
    const done = (await viewOf(laptop)).answers;
    assert.ok(ans.fitComplete(done), "complete");
    assert.deepEqual(done, { thesis: "possibly", interests: ["exploring"], stage: "seed", range: "100k_250k", comfort: "questions", timing: "quarter", objectives: ["advice", "network"], comments: "Keen to hear more." });
    assert.deepEqual((await viewOf(await seal(fCat))).answers, {}, "still nothing for the colleague");
    // Cat answers differently; Ann's stand.
    await fitRoute.POST(post(await seal(fCat), { question: "interests", value: ["not_focus"] }));
    assert.equal((await camp.getMember(program, fCat.id))!.fitAnswer, "no", "the interests set the fit answer");
    assert.equal((await viewOf(laptop)).answers.thesis, "possibly");

    // The pipeline and stages read thesis and timing as before; the private answers are not in the log.
    const annM = (await camp.getMember(program, fAnn.id))!;
    assert.equal(annM.fitAnswer, "possibly");
    assert.equal(annM.fitNote, "Keen to hear more.");
    assert.equal(annM.timing, "quarter");
    const pipe = (await import("@/lib/market/pipeline")).memberPipeline(annM, stagesLib.stageProgress((await camp.getCampaign(program))!, annM, [], STAGES as never));
    assert.equal(pipe.fit, "possibly");
    assert.equal(pipe.timing, "quarter");
    const acts = (await (await import("@/lib/market/activity")).listContactActivities(fAnn.id, 200)).filter((a) => a.campaignSlug === program);
    assert.ok(acts.some((a) => a.type === "investor.fit" && a.subject === "possibly"), "the interests write the fit entry");
    assert.ok(acts.some((a) => a.type === "investor.fit" && a.summary?.includes("Keen to hear more.")), "comments go with the fit answer");
    assert.ok(acts.some((a) => a.type === "investor.timing" && a.subject === "quarter"), "timing writes the timing entry");
    assert.ok(!JSON.stringify(acts).match(/100k_250k|\$100K|advice|questions"|seed"|exploring/), "interests, stage, range, comfort and objectives stay off the log");
    // The three-step card's body still saves.
    assert.equal((await fitRoute.POST(post(await seal(fCat), { answer: "yes", note: "" }))).status, 200);
    assert.equal((await camp.getMember(program, fCat.id))!.fitAnswer, "yes");

    // Task 013: the score, computed on the server, recomputed on each edit, and never an access change.
    const fs = await import("@/lib/engagement/fit-score");
    // The participant gets the outcome in words; the score never leaves the server (Ralph, 2026-12-09).
    const outcomeOf = async (r: Response) => {
      const text = await r.text();
      assert.ok(!/"score"|"band"/.test(text), "the fit response carries no score");
      return (JSON.parse(text) as { outcome: { tier: string; headline: string } | null }).outcome;
    };
    const before = await access.accessForSession(laptop);
    const later1 = await outcomeOf(await fitRoute.POST(post(phone, { question: "timing", value: "later" })));
    const later2 = await outcomeOf(await fitRoute.POST(post(laptop, { question: "timing", value: "later" })));
    assert.deepEqual(later1, later2, "the same answers give the same outcome");
    assert.equal((await viewOf(phone)).fitResult?.band, "timing", "deciding later is a timing mismatch");
    assert.equal(later1!.tier, "exploring");
    const back = (await outcomeOf(await fitRoute.POST(post(laptop, { question: "timing", value: "quarter" }))))!;
    assert.equal(back.tier, "exploring");
    const scored = (await viewOf(laptop)).fitResult!;
    assert.deepEqual([scored.score, scored.band], [78, "potential"], "an edit recomputes the score");
    const shownNow = (await viewOf(phone)).fitResult;
    assert.deepEqual([shownNow?.score, shownNow?.band], [78, "potential"], "the view carries the server's score");
    assert.equal((await viewOf(await seal(fCat))).fitResult, null, "no score until the questions are complete");
    // Ralph's rules: a stricter set moves the band.
    const stricter = JSON.parse(JSON.stringify(fs.DEFAULT_FIT_RULES)) as typeof fs.DEFAULT_FIT_RULES;
    stricter.bands.find((b) => b.id === "aligned")!.min = 90;
    stricter.bands.find((b) => b.id === "potential")!.min = 80;
    await fs.putFitRules(program, stricter, who);
    assert.equal((await fs.getFitRules(program)).stored, true);
    assert.equal((await viewOf(phone)).fitResult?.band, "not", "the saved rules apply");
    const annNow = (await camp.getMember(program, fAnn.id))!;
    const piped = (await (await import("@/lib/market/pipeline")).campaignPipeline((await camp.getCampaign(program))!, [annNow], STAGES as never)).byContact.get(fAnn.id)!;
    assert.deepEqual(piped.fitScore, { score: 78, band: "not", name: "Not aligned" }, "the pipeline shows the score");
    assert.equal(piped.answers?.range, "100k_250k", "with the answers, for Ralph");
    await assert.rejects(fs.putFitRules(program, { ...stricter, bands: stricter.bands.slice(1) }, who), /bands/, "an invalid set is never stored");
    assert.equal((await fs.getFitRules(program)).rules.bands.find((b) => b.id === "aligned")!.min, 90);
    // Nothing follows from a score: the same session, member and status.
    const after = await access.accessForSession(laptop);
    assert.ok(before && after, "still signed in");
    assert.deepEqual([after.campaign.slug, after.member.contactId, after.member.status], [before.campaign.slug, before.member.contactId, before.member.status]);
  } finally {
    console.log = keep.log;
    console.warn = keep.warn;
    console.error = keep.error;
  }
  assert.ok(!logged.some((l) => /100k_250k|Keen to hear|quarter|advice/.test(l)), `no answer is logged:\n${logged.join("\n")}`);
  ok("fit questionnaire: six questions saved one at a time, per participant, across devices; the interests set the fit answer and timing the timing, both feeding the pipeline; the rest stays private (task 012, EM FR-23)");
  ok("fit score: kept on the server for Spaarke, recomputed on each edit, Ralph's saved rules apply, shown on the pipeline; the participant gets the outcome only; no access change (task 013, EM FR-24)");
}

// --- Task 013: the fit score's rules, with no storage ------------------------------
{
  const fs = await import("@/lib/engagement/fit-score");
  const R = fs.DEFAULT_FIT_RULES;
  const best = { interests: ["ai"], stage: "seed", range: "prefer_not", comfort: "comfortable", timing: "month", objectives: ["advice"] } as const;
  const score = (a: object, rules = R) => fs.scoreFit(a as never, rules);
  assert.equal(score({ ...best, objectives: [] }), null, "no score before the questions are complete");
  assert.deepEqual(score(best), score({ ...best }), "deterministic");
  assert.deepEqual([score(best)!.score, score(best)!.band, score(best)!.name], [100, "aligned", "Aligned"]);
  assert.equal(score({ ...best, objectives: ["network", "advice"] })!.score, score({ ...best, objectives: ["advice", "network"] })!.score, "the order of goals does not matter");
  assert.deepEqual([score({ ...best, timing: "later" })!.band, score({ ...best, timing: "later" })!.name], ["timing", "Timing mismatch"]);
  assert.deepEqual([score({ ...best, interests: ["not_focus"] })!.score, score({ ...best, interests: ["not_focus"] })!.band], [40, "not"], "a stated mismatch caps the score");
  assert.equal(score({ ...best, interests: ["not_focus"], timing: "later" })!.band, "not", "not aligned, whatever the timing");
  assert.equal(score({ ...best, comfort: "not_for_us" })!.band, "not");
  assert.equal(score({ ...best, interests: ["exploring"], stage: "series_a", comfort: "questions", timing: "quarter", objectives: ["financial"] })!.band, "potential");
  assert.deepEqual(R.bands.map((b) => b.name), ["Aligned", "Potentially aligned", "Timing mismatch", "Not aligned"]);
  for (const range of ["under_50k", "over_250k", "prefer_not"]) assert.equal(score({ ...best, range })!.score, 100, "the range is informational and does not score by default");
  // Rules from the editor are checked; the error names the field.
  assert.deepEqual(fs.parseFitRules(JSON.parse(JSON.stringify(R))), R);
  const bad = (f: (r: typeof R) => void) => {
    const r = JSON.parse(JSON.stringify(R)) as typeof R;
    f(r);
    return () => fs.parseFitRules(r);
  };
  assert.throws(bad((r) => delete (r.weights.stage as Record<string, number>).seed), /weights\.stage\.seed/);
  assert.throws(bad((r) => (r.weights.interests.ai = 11)), /weights\.interests\.ai/);
  assert.throws(bad((r) => ((r.weights.interests as Record<string, number>).maybe = 3)), /unknown options/);
  // Rules stored before the interests question still load: the interests take their defaults, the thesis cap becomes theirs.
  const old = JSON.parse(JSON.stringify(R)) as Record<string, unknown> & typeof R;
  delete (old.weights as Record<string, unknown>).interests;
  (old.weights as Record<string, unknown>).thesis = { yes: 10, possibly: 5, no: 0 };
  old.caps = [{ question: "thesis" as never, option: "no", max: 40 }, R.caps[1]];
  const upgraded = fs.parseFitRules(old);
  assert.deepEqual(upgraded.weights.interests, R.weights.interests);
  assert.deepEqual(upgraded.caps.map((c) => `${c.question}.${c.option}`).sort(), ["comfort.not_for_us", "interests.not_focus"]);
  // The outcome the participant sees: three tiers in words, from the band (Ralph, 2026-12-09).
  const fo = await import("@/lib/engagement/fit-outcome");
  assert.deepEqual(
    (["aligned", "potential", "timing", "not"] as const).map((b) => fo.fitOutcome(best as never, b).headline),
    ["A promising fit.", "Worth exploring further.", "Worth exploring further.", "Perhaps a different opportunity or time."],
  );
  assert.ok(fo.fitOutcome(best as never, "aligned").align.includes("Interest in technology-enabled business models"));
  assert.ok(fo.fitOutcome({ ...best, comfort: "questions", timing: "later" } as never, "timing").explore.includes("Investment stage and timing"));
  for (const b of ["aligned", "potential", "not"] as const) {
    const text = JSON.stringify(fo.fitOutcome(best as never, b));
    assert.ok(!/\u2014|score|\d+ ?\/ ?100/.test(text), `the ${b} outcome has no score and no em dash`);
  }
  // The Investment Opportunity, 2 x 3 (Ralph, 2026-12-09): made-up sample lines, never the real material.
  const pitch = await import("@/lib/engagement/pitch");
  const opp = pitch.parseOpportunity(["raise: $1M", "lead: A lead.", "metric: Horizon | 9 months | A caption", "metric: Broken", "use: A | 60", "use: B | 40", "value: Growth | A line.", "note: A note."].join("\n"));
  assert.deepEqual(opp.metrics, [{ label: "Horizon", value: "9 months", caption: "A caption" }]);
  assert.deepEqual(opp.values, [{ headline: "Growth", text: "A line." }]);
  assert.equal(opp.lead, "A lead.");
  assert.equal(opp.note, "A note.");
  assert.ok(pitch.hasOpportunity(pitch.parseOpportunity("metric: X | 1")));
  assert.ok(!pitch.hasOpportunity(pitch.parseOpportunity("lead: only a lead")));
  // The directive revision (Ralph, 2026-12-10): status, amounts, the strategy and the card links. Made-up sample lines.
  const glance = pitch.parseOpportunity(
    [
      "raise_label: The round",
      "metric: Scale | $9M* | A caption | illustrative",
      "metric: Plan | pending | From the plan",
      "metric: Count | 3 | Launched",
      "use: A | 60 | $0.6M",
      "use: B | 40",
      "strategy_title: A title.",
      "phase: One. | First.",
      "uses_note: As it stands.",
    ].join("\n"),
  );
  assert.equal(glance.raiseLabel, "The round");
  assert.deepEqual(glance.metrics.map((m) => [m.value, m.status ?? "approved"]), [["$9M*", "illustrative"], ["", "pending"], ["3", "approved"]]);
  assert.deepEqual(glance.uses, [{ label: "A", pct: 60, amount: "$0.6M" }, { label: "B", pct: 40 }]);
  assert.deepEqual(glance.strategy.phases, [{ name: "One.", text: "First." }]);
  assert.equal(glance.usesNote, "As it stands.");
  assert.ok(pitch.hasOpportunity(pitch.parseOpportunity("strategy: Only a strategy line.")));
  const doc = pitch.parseThesisBriefDoc(
    ["heading: A heading.", "intro: An intro.", "footer: Read more | deck", "", "[scale] Card one.", "Its text.", "link: lab:network", "", "Card two.", "link: https://elsewhere.test"].join("\n"),
  );
  assert.equal(doc.heading, "A heading.");
  assert.deepEqual(doc.footer, { label: "Read more", link: { kind: "deck" } });
  assert.deepEqual(doc.points[0], { icon: "scale", headline: "Card one.", text: "Its text.", link: { kind: "lab", view: "network" } });
  assert.deepEqual(doc.points[1], { icon: "firms", headline: "Card two.", text: "" }, "an address is never a link");
  assert.equal(pitch.parseThesisBrief("heading: Only a frame.").length, 0);
  // Tiles drawn from the Scenario Lab's plan (Ralph, 2026-12-11): a token, never a typed figure.
  const planned = pitch.parseOpportunity(["metric: Scale | plan:revenue", "metric: Network | PLAN: members | A caption", "metric: Other | plan:cash"].join("\n"));
  assert.deepEqual(planned.metrics.map((m) => [m.plan ?? "", m.value, m.caption]), [["revenue", "", ""], ["members", "", "A caption"], ["", "plan:cash", ""]]);
  // The plan tokens are aliases for the shared revenue exhibit (BP-03 task 012); the parser's own tests are in test:reports.
  assert.deepEqual(planned.metrics.map((m) => m.exhibit?.variant ?? ""), ["card", "exhibit", ""]);
  const series = await import("@/lib/engagement/plan-series");
  assert.equal(series.planResult(null), null, "no set, no figures");
  assert.throws(bad((r) => (r.caps[0].option = "nope")), /caps\[0\]\.option/);
  assert.throws(bad((r) => (r.timingMismatch.timing = ["someday"])), /timingMismatch/);
  assert.throws(bad((r) => (r.bands[0].next.href = "https://elsewhere.test")), /next\.href/);
  assert.throws(bad((r) => (r.bands[0].min = 10)), /aligned must start above/);
  assert.throws(bad((r) => (r.bands = r.bands.slice(1))), /bands/);
  assert.throws(() => fs.parseFitRules(null), /object/);
  // Editing the rules recomputes from the same answers.
  const easier = JSON.parse(JSON.stringify(R)) as typeof R;
  easier.caps = [];
  assert.equal(score({ ...best, interests: ["not_focus"] }, easier)!.score, 80);
  // A score never grants or limits access: nothing that decides access reads it.
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const { join, relative } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const root = fileURLToPath(new URL("../src/", import.meta.url));
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  const users = walk(root)
    .filter((f) => /\.(ts|tsx)$/.test(f) && /fit-score|fitResult|fitScore/.test(readFileSync(f, "utf8")))
    .map((f) => relative(root, f).replace(/\\/g, "/"))
    .filter((f) => f !== "lib/engagement/fit-score.ts")
    .sort();
  assert.deepEqual(users, [
    "app/admin/campaigns/[slug]/fit-rules/page.tsx",
    "app/admin/campaigns/[slug]/page.tsx",
    "app/api/admin/campaigns/[slug]/fit-rules/route.ts",
    "app/api/investor/fit/route.ts",
    "components/engagement/investor-sections.tsx",
    "lib/engagement/dashboard.ts",
    "lib/engagement/fit-outcome.ts",
    "lib/market/investor-page.ts",
    "lib/market/pipeline.ts",
  ], "the score stays on the server and in admin (the browser gets the outcome only), never read by authorize, the gate, stages or the workspace's access");
  assert.ok(/raiseRequest\(/.test(readFileSync(join(root, "app/api/admin/campaigns/[slug]/fit-rules/route.ts"), "utf8")), "the rules editor needs the investor role");
  ok("fit score: four bands, caps, timing mismatch, deterministic, rules checked by field, informational range, read by nothing that decides access (task 013, EM FR-24)");
}

// --- Task 014: diligence activation and dispositions (EM FR-25, FR-26) -----------
{
  const { readFileSync: rd, readdirSync: ls } = await import("node:fs");
  const src = (f: string) => rd(new URL(`../src/${f}`, import.meta.url), "utf8");
  const files = await import("@/lib/market/investor-files");
  const wsLib = await import("@/components/engagement/investor-workspace");
  const up = await import("./investor-upload.mjs");

  // Parsing and names (pure).
  assert.equal(records.parseDiligenceReason({ reason: "  Agreed on the call.  " }), "Agreed on the call.");
  assert.throws(() => records.parseDiligenceReason({ reason: " " }), /Give the reason/);
  assert.throws(() => records.parseDiligenceReason({ reason: "x".repeat(501) }), /longer than 500/);
  assert.deepEqual(records.parseDisposition({ state: "deferred", rationale: "Timing.", nextAction: "" }), { state: "deferred", rationale: "Timing.", nextAction: undefined });
  assert.throws(() => records.parseDisposition({ state: "maybe", rationale: "x" }), /Choose aligned/);
  assert.throws(() => records.parseDisposition({ state: "aligned" }), /Give the rationale/);
  for (const [state, info] of [["aligned", false], ["potentially-aligned", false], ["deferred", true], ["not-aligned", true]] as const) {
    assert.equal(records.isInformational({ disposition: { state, rationale: "r", by: "x", at: "t" } }), info, `${state} informational: ${info}`);
  }
  assert.equal(records.isInformational({}), false);
  assert.equal(up.diligenceName("C:/tmp/Data Room: Index (v2).PDF"), "Data Room- Index (v2).pdf");
  assert.equal(up.diligenceName("../../etc/passwd"), null);
  assert.equal(up.diligenceName("model.xlsm"), null, "macro files are refused");
  assert.equal(up.diligenceName(".hidden.pdf"), "hidden.pdf", "a leading dot is tidied away");
  assert.equal(up.diligenceName("....pdf"), null, "a name of dots only is refused");
  for (const n of ["a.pdf", "Model v3.xlsx", "Index (v2).docx"]) {
    assert.ok(files.isDiligenceFileName(n), `${n} is a diligence name`);
    assert.equal(up.diligenceName(n), n, `the script keeps ${n}`);
  }
  for (const n of ["../x.pdf", "a/b.pdf", "a..pdf", "x.exe", "", ".pdf", "a%2f.pdf"]) assert.ok(!files.isDiligenceFileName(n), `${n} is refused`);
  assert.ok(up.looksLikeDiligence("a.pdf", Buffer.from("%PDF-1.7")) && up.looksLikeDiligence("a.xlsx", Buffer.from([0x50, 0x4b, 3, 4])));
  assert.ok(!up.looksLikeDiligence("a.docx", Buffer.from("%PDF-1.7")));
  ok("diligence reasons, dispositions and file names parse strictly; deferred and not aligned are informational (EM FR-25, FR-26)");

  // The informational view: no Fit, no fit or booking step, no round-pushing action; every view stays.
  const shown = { founder: true, video: true, overview: true, round: true, ai: true, chat: false, informational: false, lab: false };
  const info = { ...shown, informational: true };
  const ids = (s: typeof shown) => wsLib.investorNav(s).map((i) => i.id);
  assert.ok(ids(shown).includes("fit"));
  assert.deepEqual(ids(info), ["overview", "thesis", "diligence", "meet"], "the informational navigation drops Fit only");
  const phase = (href: string) => ({ phases: [{ current: true, href, name: "Phase", text: "Text.", cta: "Go" }] }) as unknown as Parameters<typeof wsLib.investorNextStep>[0];
  for (const href of ["/investor/fit", "/investor/meet", "/investor#round"]) {
    assert.ok(wsLib.investorNextStep(phase(href), shown)!.cta, `${href} is a step normally`);
    const step = wsLib.investorNextStep(phase(href), info)!;
    assert.ok(step.name && !step.cta && !step.href, `${href} has no button in the informational view`);
  }
  assert.equal(wsLib.investorNextStep(phase("/investor/thesis"), info)!.href, "/investor/thesis", "reading the thesis stays a step");
  assert.ok(/informational = isInformational\(actor\.engagement\)/.test(src("components/engagement/investor-workspace.ts")), "the workspace takes the flag from the engagement's disposition");
  const overview = src("app/investor/page.tsx");
  assert.ok(/!shown\.informational && \(\s*<StartCard\s+href=\{INVESTOR_ROUTES\.meet\}/.test(overview), "the overview drops the conversation card");
  assert.ok(/shown\.round && !shown\.informational && \(\s*<StartCard\s+href=\{INVESTOR_ROUTES\.fit\}/.test(overview), "and the investment fit card");
  // The raise left the overview (Ralph, 2026-12-09): its old addresses lead to The Investment Opportunity.
  assert.ok(!/<RoundSection /.test(overview), "no raise section on the overview");
  assert.equal(wsLib.LEGACY_HASHES.round, "/investor/thesis#opportunity");
  assert.equal(wsLib.LEGACY_HASHES.terms, "/investor/thesis#opportunity");
  assert.ok(/showBook=\{!shown\.informational\}/.test(src("app/investor/layout.tsx")), "the phone bar drops Book");
  assert.ok(!/informational[\s\S]{0,80}(investorGate|notFound|redirect)/.test(overview), "the informational view never removes access");
  ok("the informational view drops Fit, the fit and booking steps and the round's push, and keeps every view (EM FR-26)");

  // Only Spaarke opens diligence: no stage, fit answer or other code path calls it.
  const all = (ls(new URL("../src/", import.meta.url), { recursive: true }) as string[]).filter((f) => /\.(ts|tsx)$/.test(f)).map((f) => f.replace(/\\/g, "/"));
  const openers = all.filter((f) => /\bopenDiligence\(/.test(src(f)));
  assert.deepEqual(openers.sort(), ["app/api/admin/campaigns/[slug]/engagements/[id]/diligence/route.ts", "lib/engagement/records.ts"], "diligence opens from the admin route only");
  // Every reader of the diligence files or material asks authorize for the diligence class first.
  for (const f of all.filter((x) => /\b(listDiligenceFiles|signedDiligenceUrl)\(/.test(src(x)) && x !== "lib/market/investor-files.ts")) {
    const text = src(f);
    assert.ok(/ownDiligence\(/.test(text) && /\b(authorizeAudited|investorRequest)\(/.test(text), `${f} asks authorize for diligence before reading`);
  }
  const page = src("app/investor/diligence/page.tsx");
  assert.ok(page.indexOf("authorizeAudited(actor, \"read\", ownDiligence(actor))") < page.indexOf("approvedMaterial(slug, \"diligence\")"), "the view asks before it reads");
  assert.ok(!/getMaterial\(|liveText\(/.test(page), "approved diligence material only");
  ok("only the admin route opens diligence, and every diligence reader asks authorize first (EM FR-25)");

  // Storage: a raise with two firms, real sessions, a synthetic file.
  const program = `dil-${run}`;
  // Its codes take the default prefix, the slug, which no other run shares.
  await campAdmin.createCampaign({ slug: program, name: "Check diligence", kind: "raise" }, who);
  const person = async (local: string, domain: string) => {
    const r = await contacts.resolveContact({ email: addr(local, domain), name: `Dil ${local}` }, { source: "contact.added" });
    assert.ok(r.status === "created" || r.status === "found");
    await camp.addMember({ campaignSlug: program, contactId: r.contact.id });
    return r.contact;
  };
  const firmA = `dila-${run}.example.test`;
  const [dAnn, dCat, dBob] = [await person("ann", firmA), await person("cat", firmA), await person("bob", `dilb-${run}.example.test`)];
  await (await import("@/lib/market/codes")).assignCodes((await camp.getCampaign(program))!, ["admin", "investor"], who);
  await (await import("@/lib/market/campaign-brief")).fillBriefRows((await camp.getCampaign(program))!);
  const rows = await (await import("@/lib/private-brief")).listCampaignBriefRows(program);
  const tokenFor = async (c: { id: string }) => {
    const m = (await camp.getMember(program, c.id))!;
    return access.sealSession({ slug: program, contactId: c.id, key: rows.find((r) => r.label === m.briefLabel)!.key })!;
  };
  const tok = { ann: await tokenFor(dAnn), bob: await tokenFor(dBob) };
  const annActor = (await authz.actorFor((await access.accessForSession(tok.ann))!))!;
  const engagementId = annActor.engagement.id;
  assert.equal((await authz.actorFor((await access.accessForSession(await tokenFor(dCat)))!))!.engagement.id, engagementId, "Ann and Cat share firm A's engagement");

  const { BlobServiceClient } = await import("@azure/storage-blob");
  const container = BlobServiceClient.fromConnectionString(cs!).getContainerClient(files.INVESTOR_CONTAINER);
  await container.createIfNotExists();
  const fname = `check ${run}.pdf`;
  await container.getBlockBlobClient(files.diligenceBlobName(program, fname)).uploadData(Buffer.from("%PDF-1.7\n% synthetic\n"));

  let ip = 0;
  const call = (token: string, f: string) =>
    new Request(`https://www.spaarke.com/api/investor/diligence?f=${encodeURIComponent(f)}`, {
      headers: { cookie: `inv_s=${encodeURIComponent(token)}`, "sec-fetch-site": "same-origin", "x-forwarded-for": `203.0.113.${(ip = (ip % 250) + 1)}` },
    });
  const fileRoute = await import("@/app/api/investor/diligence/route");
  const get = (token: string, f = fname) => fileRoute.GET(call(token, f));

  // Before activation: a 404 by direct URL, the same as a file that does not exist.
  const before = await get(tok.ann);
  assert.equal(before.status, 404, "a diligence file is a 404 before activation, by direct URL");
  assert.equal(JSON.stringify(await before.json()), JSON.stringify(await (await get(tok.ann, "nothing.pdf")).json()), "and says no more than for a missing file");
  assert.ok(!authz.authorize(annActor, "read", authz.ownDiligence(annActor)));
  assert.deepEqual(await files.listDiligenceFiles(program), [{ name: fname, size: 21, uploadedAt: (await files.listDiligenceFiles(program))[0].uploadedAt }]);

  // The admin routes: the investor role only; open needs a reason.
  const principalFor = (roles: string[]) =>
    Buffer.from(JSON.stringify({ identityProvider: "aad", userId: "u1", userDetails: who, userRoles: ["anonymous", "authenticated", ...roles] })).toString("base64");
  const dilRoute = await import("@/app/api/admin/campaigns/[slug]/engagements/[id]/diligence/route");
  const dispRoute = await import("@/app/api/admin/campaigns/[slug]/engagements/[id]/disposition/route");
  const admin = (mod: { POST: (r: Request, c: { params: Promise<{ slug: string; id: string }> }) => Promise<Response> }, body: unknown, roles = ["admin", "investor"], id = engagementId) =>
    mod.POST(
      new Request(`http://localhost/api/admin/campaigns/${program}/engagements/${id}/x`, {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", "x-ms-client-principal": principalFor(roles) },
        body: JSON.stringify(body),
      }),
      { params: Promise.resolve({ slug: program, id }) },
    );
  assert.equal((await admin(dilRoute, { action: "open", reason: "Synthetic." }, ["admin"])).status, 404, "an admin without the investor role gets nothing");
  assert.equal((await admin(dilRoute, { action: "open", reason: "" })).status, 400, "opening needs a reason");
  assert.equal((await admin(dilRoute, { action: "open", reason: "Synthetic." }, undefined, "000000000000")).status, 404, "an unknown engagement is a 404");
  assert.equal((await admin(dilRoute, { action: "close" })).status, 409, "nothing to close yet");
  assert.equal((await admin(dilRoute, { action: "open", reason: "Synthetic reason for the check." })).status, 200);
  assert.equal((await admin(dilRoute, { action: "open", reason: "Again." })).status, 409, "opening twice is refused");
  const opened = (await records.getEngagement(program, engagementId))!;
  assert.ok(opened.diligence?.openedAt && opened.diligence.openedBy === who && opened.diligence.reason === "Synthetic reason for the check." && !opened.diligence.closedAt);

  // After activation: Ann reaches the file through a short signed link; Bob, at another firm, does not.
  const granted = await get(tok.ann);
  assert.equal(granted.status, 303, "the file opens once diligence is open");
  const loc = granted.headers.get("location")!;
  assert.ok(loc.includes(`/${files.INVESTOR_CONTAINER}/${program}/diligence/`) && loc.includes("sp=r"), "a read-only signed link");
  const se = new Date(decodeURIComponent(/[?&]se=([^&]+)/.exec(loc)![1])).getTime();
  assert.ok(se - Date.now() <= files.DILIGENCE_LINK_TTL_MS + 60_000, "the link is short-lived");
  assert.equal(granted.headers.get("cache-control"), "no-store");
  assert.equal((await fetch(loc)).status, 200);
  assert.equal((await get(tok.ann, "nothing.pdf")).status, 404, "a missing file is still a 404");
  assert.equal((await get(tok.ann, "../deck.pdf")).status, 404, "no way out of the diligence folder");
  assert.equal((await get(tok.bob)).status, 404, "another engagement is refused");
  const annNow = (await authz.actorFor((await access.accessForSession(tok.ann))!))!;
  assert.ok(authz.authorize(annNow, "read", authz.ownDiligence(annNow)));

  // Audit and activity.
  const { listAudit } = await import("@/lib/market/audit");
  const month = new Date().toISOString().slice(0, 7);
  const audits = (await listAudit(month, 100_000)).filter((a) => a.entityId === `${program}/${engagementId}`);
  const openAudit = audits.find((a) => a.action === "engagement.diligence_open");
  assert.ok(openAudit && openAudit.who === who, "activation is audited, with who");
  assert.ok(!JSON.stringify(openAudit).includes("Synthetic reason"), "the audit keeps the reason's length, not a copy");
  assert.ok(audits.some((a) => a.action === "access.refuse" && a.entity === "diligence"), "the refusal before activation is audited");
  assert.ok(audits.some((a) => a.action === "access.grant" && a.entity === "diligence"), "the grant after activation is audited");
  const { listContactActivities } = await import("@/lib/market/activity");
  for (const c of [dAnn, dCat]) assert.ok((await listContactActivities(c.id)).some((a) => a.type === "diligence.opened" && a.campaignSlug === program), "each participant's timeline shows it");
  assert.ok(!(await listContactActivities(dBob.id)).some((a) => a.type === "diligence.opened"), "another firm's timeline does not");

  // Closing removes access again, at once, for a link kept from before too.
  assert.equal((await admin(dilRoute, { action: "close" })).status, 200);
  assert.equal((await get(tok.ann)).status, 404, "closing removes access");
  const closedE = (await records.getEngagement(program, engagementId))!;
  assert.ok(closedE.diligence?.closedAt && closedE.diligence.closedBy === who && closedE.diligence.openedAt === opened.diligence.openedAt);
  assert.ok((await listAudit(month, 100_000)).some((a) => a.action === "engagement.diligence_close" && a.entityId === `${program}/${engagementId}`), "closing is audited");
  assert.ok((await listContactActivities(dCat.id)).some((a) => a.type === "diligence.closed"));
  // Reopening is a new period.
  const reopened = await records.openDiligence(program, engagementId, "A second look.", who);
  assert.ok(!reopened.diligence?.closedAt && reopened.diligence!.openedAt !== opened.diligence.openedAt);
  assert.equal((await get(tok.ann)).status, 303);
  await records.closeDiligence(program, engagementId, who);
  ok("diligence files are a 404 before activation by direct URL, open for the engagement only, and close again; each change is audited and logged (EM FR-25)");

  // Dispositions: Ralph's, audited, informational for deferred and not aligned, access kept.
  assert.equal((await admin(dispRoute, { state: "maybe", rationale: "x" })).status, 400);
  assert.equal((await admin(dispRoute, { state: "deferred", rationale: "Synthetic: timing.", nextAction: "Check in next quarter." }, ["admin"])).status, 404);
  assert.equal((await admin(dispRoute, { state: "deferred", rationale: "Synthetic: timing.", nextAction: "Check in next quarter." })).status, 200);
  const deferred = (await records.getEngagement(program, engagementId))!;
  assert.deepEqual(
    { ...deferred.disposition, at: undefined },
    { state: "deferred", rationale: "Synthetic: timing.", nextAction: "Check in next quarter.", by: who, at: undefined },
  );
  const deferredActor = (await authz.actorFor((await access.accessForSession(tok.ann))!))!;
  assert.ok(records.isInformational(deferredActor.engagement), "the workspace switches to the informational view");
  assert.ok(authz.authorize(deferredActor, "read", authz.introductory(deferredActor.access)), "and keeps its access");
  const { investorRequest } = await import("@/lib/market/investor-api");
  const kept = await investorRequest(call(tok.ann, "x"), { body: false, bucket: "dil-kept", perMinute: 1000, action: "read", resource: (a) => authz.introductory(a.access) });
  assert.ok(!(kept instanceof Response), "a deferred engagement's requests still pass");
  const dispAudit = (await listAudit(month, 100_000)).find((a) => a.action === "engagement.disposition" && a.entityId === `${program}/${engagementId}`);
  assert.ok(dispAudit && !JSON.stringify(dispAudit).includes("Synthetic: timing"), "the disposition is audited, the rationale by length");
  assert.ok((await listContactActivities(dAnn.id)).some((a) => a.type === "disposition.recorded" && /Deferred/.test(a.summary ?? "")));
  await records.recordDisposition(program, engagementId, { state: "aligned", rationale: "Synthetic." }, who);
  assert.equal(records.isInformational((await records.getEngagement(program, engagementId))!), false, "aligned returns the full view");
  assert.equal((await records.getEngagement(program, engagementId))!.disposition!.nextAction, undefined, "a new disposition replaces the old one whole");
  ok("a disposition is Ralph's, audited and logged; deferred and not aligned switch to the informational view and never remove access (EM FR-26)");
}


// --- After merging 014: the Fit view in the informational view (EM FR-26) --------
{
  const { readFileSync } = await import("node:fs");
  const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const page = src("app/investor/fit/page.tsx");
  assert.ok(/<FitSection view=\{view\} informational=\{shown\.informational\} \/>/.test(page), "the Fit view passes the informational flag");
  assert.ok(!/notFound\(\)|redirect\(/.test(page), "Fit stays reachable in the informational view");
  const questions = src("components/investor/FitQuestions.tsx");
  assert.ok(/!informational && \(answers\.thesis === "yes"/.test(questions), "no Talk it through with Ralph");
  assert.ok(/informational=\{informational\}/.test(questions));
  assert.ok(/outcome\.primary && !informational && \(/.test(src("components/investor/FitResult.tsx")), "no prompt to meet on the outcome");
  ok("the Fit view stays reachable in the informational view, with answers and score but no prompt to meet (EM FR-26)");
}

// --- Task 015: the Scenario Lab in the investor workspace (EM FR-27) -----------
{
  const { readFileSync: rd, readdirSync: ls, existsSync } = await import("node:fs");
  const src = (f: string) => rd(new URL(`../src/${f}`, import.meta.url), "utf8");
  const all = (ls(new URL("../src/", import.meta.url), { recursive: true }) as string[]).filter((f) => /\.(ts|tsx)$/.test(f)).map((f) => f.replace(/\\/g, "/"));
  const wsLib = await import("@/components/engagement/investor-workspace");
  const store = await import("@/lib/scenario/store");

  // The navigation: the lab once a set is published, the same for everyone, the informational view included.
  const base = { founder: true, video: false, overview: true, round: true, ai: true, chat: false, informational: false, lab: false };
  const ids = (s: typeof base) => wsLib.investorNav(s).map((i) => i.id);
  assert.ok(!ids(base).includes("lab"), "no lab before a set is published");
  assert.deepEqual(ids({ ...base, lab: true }), ["overview", "thesis", "lab", "fit", "diligence", "meet"], "the lab follows the thesis");
  assert.ok(ids({ ...base, lab: true, informational: true }).includes("lab"), "the informational view keeps the lab");
  assert.equal(wsLib.shownSections({ material: { overview: { text: "" }, bio: { text: "" }, summary: { text: "" }, memo: { text: "" }, qa: { text: "" }, deck_text: { text: "" }, thesis_brief: { text: "" }, founder_highlights: { text: "" }, opportunity: { text: "" } }, hasVideo: false, hasDeck: false, slides: null } as never, false, true).lab, true);
  const ws = src("components/engagement/investor-workspace.ts");
  assert.ok(/servedInvestorLab\(access\.campaign\)/.test(ws) && !/currentSet/.test(ws), "the workspace reads the served investor set only (BP-02: v5 once approved)");
  assert.ok(ws.indexOf('authorize(actor, "read", introductory(access))') < ws.indexOf("servedInvestorLab(access.campaign)"), "after authorize for the program's introductory material");
  assert.ok(!/investor-dilution/.test(ws));

  // The view: the set's status and disclosure, the participant's own copy and sharing through the guarded routes.
  const page = src("app/investor/lab/page.tsx");
  assert.ok(/status=\{lab\.set\.status\}/.test(page) && /disclosure=\{lab\.set\.disclosure\}/.test(page), "the unreconciled banner and the disclosure come from the set");
  assert.ok(/NOT_YET/.test(page), "before a set, the view says the lab is not open yet");
  const host = src("components/engagement/InvestorLabWorkspace.tsx");
  for (const r of ["/work?engine=${engine}", "/shared?engine=${engine}", "`${API}/share`", "`${API}/work`"]) assert.ok(host.includes(r), `the lab uses ${r}`);
  assert.ok(/const engine = edition === "v5" \? "investor-v5" : "investor";/.test(host), "the routes get the served engine (BP-02 FR-80)");
  assert.ok(/etag: etag\.current/.test(host) && /res\.status === 409/.test(host), "autosave sends the etag and handles another device's change");
  assert.ok(/role="dialog"/.test(host) && /Share with colleagues/.test(host), "sharing is a confirmed step");
  assert.ok(!/\bviews=|extraViews/.test(host), "no per-person view settings, no extra views for investors");
  assert.ok(!/console\.|localStorage|sessionStorage/.test(host), "assumptions are never logged or kept in the browser");
  assert.ok(/shown\.lab && \(\s*<StartCard[\s\S]{0,200}href=\{`\$\{INVESTOR_ROUTES\.lab\}\?guide=1`\}/.test(src("app/investor/page.tsx")), "the overview offers the lab, through the guided walkthrough");
  // FR-44: the walkthrough reads figures from the engine and sets assumptions through the levers; it saves only through the lab's onChange.
  const guide = src("components/scenario/investor/Walkthrough.tsx");
  assert.ok(/from "@\/lib\/scenario\/headlines"/.test(guide) && /from "@\/lib\/scenario\/levers"/.test(guide), "the walkthrough uses the engine's headline figures and the levers");
  assert.ok(!/fetch\(|console\.|localStorage|sessionStorage/.test(guide), "the walkthrough sends, logs and keeps nothing itself");
  assert.ok(/handOver\(draft\)/.test(guide) && /replaces your current scenario/.test(guide), "the walkthrough hands its draft to the lab, warning before it replaces changes");
  assert.ok(/startGuided=\{guide && !held\}/.test(src("app/investor/lab/page.tsx")), "the lab opens the walkthrough from ?guide=1");
  assert.ok(/lab\?\.set\.activationCase === "phased"/.test(src("app/investor/diligence/page.tsx")), "the diligence area discloses a phased activation case");

  // The dilution illustration: staff only, by import and by address.
  const importers = all.filter((f) => /from "@\/(lib\/scenario\/investor-dilution|components\/scenario\/investor\/InvestorDilution)"|from "\.\/InvestorDilution"/.test(src(f))).sort();
  assert.deepEqual(importers, ["app/admin/campaigns/[slug]/lab/page.tsx", "components/admin/AdminLabPreview.tsx", "components/scenario/investor/InvestorDilution.tsx"], "only the admin preview (and the illustration itself) imports the dilution illustration");
  assert.ok(!all.some((f) => /^app\/(investor|api\/investor|api\/engagement)\/.*dilution/i.test(f)), "no investor address for the dilution view");
  assert.ok(!existsSync(new URL("../src/app/investor/lab/dilution", import.meta.url)));
  for (const f of all.filter((x) => /^(app\/investor|app\/api\/(investor|engagement)|components\/(engagement|investor))\//.test(x))) {
    const specs = [...src(f).matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);
    assert.ok(!specs.some((x) => /dilution/i.test(x)), `${f} imports no dilution code`);
  }
  assert.equal(await store.requestedEngine({ kind: "raise", slug: "none" }, "investor-dilution"), null, "the store never takes the dilution engine from a participant");
  const admin = src("app/admin/campaigns/[slug]/lab/page.tsx");
  assert.ok(/requireAdmin\(/.test(admin) && /canSeeInvestor\(access\.principal\)/.test(admin) && /campaign\.kind !== "raise"/.test(admin), "the preview is the investor role's, for a raise");
  assert.ok(!/scenario\/store/.test(admin + src("components/admin/AdminLabPreview.tsx")), "the preview saves nothing");
  ok("the Scenario Lab: one set of views for every investor, own copy autosaved, sharing confirmed, dilution in the staff preview only (EM FR-27, task 015)");
}

// --- Task 016: the assistant knows the view (EM FR-28) -------------------------
{
  const { readFileSync } = await import("node:fs");
  const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const vc = await import("@/lib/engagement/view-context");
  const prompt = await import("@/lib/insights/prompt");
  const citations = await import("@/lib/insights/citations");
  const sources = await import("@/lib/insights/investor-sources");
  const mat = await import("@/lib/market/investor-material");
  const { INVESTOR_VIEW_IDS } = await import("@/components/scenario/investor/views");

  // The context is kept only for a view this participant may see.
  const all = { lab: true, diligence: true, slides: 12 };
  const none = { lab: false, diligence: false, slides: 0 };
  assert.deepEqual(vc.parseViewContext({ view: "overview" }, none), { view: "overview" });
  assert.equal(vc.parseViewContext({ view: "lab", labView: INVESTOR_VIEW_IDS[0] }, none), null, "no lab context before a set is published");
  assert.equal(vc.parseViewContext({ view: "diligence" }, none), null, "no diligence context before Spaarke opens it");
  assert.deepEqual(vc.parseViewContext({ view: "lab", labView: INVESTOR_VIEW_IDS[0] }, all), { view: "lab", labView: INVESTOR_VIEW_IDS[0] });
  assert.deepEqual(vc.parseViewContext({ view: "lab", labView: "dilution" }, all), { view: "lab" }, "the staff-only dilution view is never a context");
  assert.deepEqual(vc.parseViewContext({ view: "thesis", slide: 4 }, all), { view: "thesis", slide: 4 });
  assert.deepEqual(vc.parseViewContext({ view: "thesis", slide: 13 }, all), { view: "thesis" }, "a slide the deck does not have is dropped");
  assert.deepEqual(vc.parseViewContext({ view: "thesis", slide: 2.5 }, all), { view: "thesis" });
  assert.deepEqual(vc.parseViewContext({ view: "fit", slide: 2, labView: INVESTOR_VIEW_IDS[0] }, all), { view: "fit" }, "details belong to their own view");
  for (const bad of [null, "lab", [], { view: "admin" }, { view: "share" }, { view: "dilution" }]) assert.equal(vc.parseViewContext(bad, all), null);
  assert.equal(vc.viewOfPath("/investor"), "overview");
  assert.equal(vc.viewOfPath("/investor/lab"), "lab");
  assert.equal(vc.viewOfPath("/investor/share"), null);
  assert.equal(vc.viewOfPath("/investor/overview"), null);
  assert.equal(vc.viewOfPath("/admin/campaigns"), null);
  assert.ok(/Scenario Lab, on the ".+" view\. You do not see their assumptions or results\./.test(vc.describeViewContext({ view: "lab", labView: INVESTOR_VIEW_IDS[0] })));
  assert.equal(vc.describeViewContext({ view: "thesis", slide: 3 }, "The market"), "The reader is on the Our Pitch view, looking at slide 3 of the deck (The market).");
  assert.deepEqual(Object.keys(vc.labViewList()[0]).sort(), ["description", "id", "title"], "the model gets view names, never figures");

  // Citations open the slide or the lab view, inside the workspace.
  const slide = citations.verifyCitation({ slug: "investor-slide-4" });
  assert.equal(slide.verdict, "verified");
  assert.equal(slide.citation!.href, "/investor/thesis?slide=4");
  const lab = citations.verifyCitation({ slug: `investor-lab-${INVESTOR_VIEW_IDS[0]}` });
  assert.equal(lab.citation!.href, `/investor/lab?view=${INVESTOR_VIEW_IDS[0]}`);
  assert.ok(lab.citation!.title.startsWith("Scenario Lab: "));
  for (const bad of ["investor-lab-dilution", "investor-slide-0", "investor-slide-61", "investor-slide-04", "investor-lab-"]) assert.equal(citations.verifyCitation({ slug: bad }).verdict, "unknown-slug", `${bad} is refused`);
  assert.equal(sources.investorSource("investor-bio")!.href, "/investor/thesis");

  // The prompt: places in the cached block, the view in the reader's turn only.
  const req = { question: "What does this slide say?", articleSlug: null, history: [] };
  const workspace = { slides: [{ n: 1, alt: "Title slide" }, { n: 2, alt: "The market" }], labViews: vc.labViewList() };
  const withCtx = prompt.buildMessageRequest({ model: "m", request: req, investor: { material: { overview: "O." }, workspace, context: vc.describeViewContext({ view: "thesis", slide: 2 }, "The market") } });
  const plain = prompt.buildMessageRequest({ model: "m", request: req, investor: { material: { overview: "O." }, workspace } });
  assert.ok(withCtx.system[1].text.includes("[[cite:investor-slide-2]]") && withCtx.system[1].text.includes(`[[cite:investor-lab-${INVESTOR_VIEW_IDS[0]}]]`));
  assert.deepEqual(withCtx.system, plain.system, "the view never changes the cached system blocks");
  const turn = String(withCtx.messages[withCtx.messages.length - 1].content);
  assert.ok(turn.includes("looking at slide 2 of the deck (The market)"), "the reader's turn says where they are");
  assert.ok(!String(prompt.buildInvestorUserTurn("q", "a <script> b")).includes("<script>"), "the context cannot open a tag");
  const bare = prompt.buildMessageRequest({ model: "m", request: req, investor: { material: { overview: "O." } } });
  assert.ok(!bare.system[1].text.includes("<workspace>"), "no workspace block without slides or a lab");
  assert.ok(/you never see their assumptions or results, and you do no arithmetic/.test(prompt.INVESTOR_INSTRUCTIONS) && !/—/.test(prompt.INVESTOR_INSTRUCTIONS));

  // Suggested questions per view, from the approved material.
  const qs = { questions: { text: "What does Spaarke do?\nlab: Which view shows the funding need?\n- thesis: Why now?\nFit: is it a question?\n\nadmin: not a view" } } as never;
  assert.deepEqual(mat.suggestedQuestions(qs), ["What does Spaarke do?", "Fit: is it a question?", "admin: not a view"], "untagged lines stay general");
  assert.deepEqual(mat.questionsByView(qs), { lab: ["Which view shows the funding need?"], thesis: ["Why now?"] });

  // Wiring: the route checks the context with the participant's own records; the browser sends names only.
  const route = src("app/api/investor/chat/route.ts");
  assert.ok(/lab: Boolean\(labSet\)/.test(route) && /diligence: isDiligenceOpen\(ctx\.actor\.engagement\) && authorize\(ctx\.actor, "read", ownDiligence\(ctx\.actor\)\)/.test(route), "the route decides what the participant may see");
  assert.ok(/investor: \{ material, workspace, context, scenario: scenario \?\? undefined, edition: labSet \? \{ edition: labSet\.edition, cases: labSet\.cases \} : undefined \}/.test(route));
  // FR-40 (task 031): the scenario reaches the model only through the server-side runner, never as inputs in the route.
  assert.ok(!/getWork|listShared|saveWork|\binputs\b/.test(route), "the chat route reads no working copy itself");
  const panel = src("components/investor/ChatPanel.tsx");
  assert.ok(/body: \{ question: q, history, context \}/.test(panel) && /<Link\s+key=\{i\}\s+href=\{p\.citation\.href\}/.test(panel), "the panel sends the view and opens workspace citations in place");
  assert.ok(/export type ViewDetail = \{ slide\?: number; labView\?: string \};/.test(src("components/engagement/view-detail.ts")), "the shared view detail holds a slide number or a view id only");
  assert.ok(/setViewDetail\(\{ labView \}\)/.test(src("components/engagement/InvestorLabWorkspace.tsx")) && /setViewDetail\(\{ slide: slide\.n \}\)/.test(src("components/investor/DeckViewer.tsx")));
  ok("the assistant knows the view, slide and lab view the participant may see, suggests that view's questions, and cites places in the workspace (EM FR-28, task 016)");
}

// --- Task 031: the assistant's what-ifs (EM FR-40) ------------------------------
{
  const { readFileSync } = await import("node:fs");
  const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const wi = await import("@/lib/scenario/what-if");
  const tools = await import("@/lib/insights/scenario-tools");
  const prompt = await import("@/lib/insights/prompt");

  // A fixed catalog, two changes at most, and nothing outside it.
  const defs = tools.scenarioToolDefinitions();
  assert.deepEqual(defs.map((d) => d.name), ["what_if", "current_figures", "funding_risks", "approach_case"]);
  const wiDef = defs[0].input_schema as { properties: { changes: { maxItems: number; items: { properties: { lever: { enum: string[] } } } } } };
  assert.equal(wiDef.properties.changes.maxItems, 2, "two changes at most");
  assert.deepEqual(wiDef.properties.changes.items.properties.lever.enum, wi.LEVER_IDS, "levers from the catalog only");
  assert.equal(tools.MAX_WHAT_IFS_PER_QUESTION, 2);
  assert.equal(tools.WHAT_IFS_PER_HOUR, 30);

  // The instructions: figures only from the tools, the defaults, the redirects; scenario tools only with a lab.
  const rules = tools.SCENARIO_INSTRUCTIONS;
  for (const text of [rules, tools.SCENARIO_INSTRUCTIONS_V5]) {
    for (const r of [/Every figure about the model comes from these tools/, /one member firm is one Firm-MSO/i, /Guided walkthrough/, /conversation for Ralph/, /not a forecast/, /Never say you changed their scenario/]) assert.ok(r.test(text), `the rules say ${r}`);
    assert.ok(!/—/.test(text) && !/\bmoat\b/i.test(text) && !/Palantir/.test(text), "house voice");
  }
  // BP-02 FR-81: the v5 rules drop the automatic fee decline and keep the funding choice and the seed with Ralph.
  assert.ok(/no automatic fee decline/.test(tools.SCENARIO_INSTRUCTIONS_V5) && !/after the discount/.test(tools.SCENARIO_INSTRUCTIONS_V5));
  assert.ok(/The funding view \(a fixed seed or the auto-sized raise\), the seed[\s\S]{0,200}not levers/.test(tools.SCENARIO_INSTRUCTIONS_V5));
  const v5Req = prompt.buildMessageRequest({ model: "m", request: { question: "q", articleSlug: null, history: [] }, investor: { material: { overview: "O." }, scenario: async () => ({ content: "", isError: false }), edition: { edition: "v5", cases: [{ id: "premium", label: "Premium" }] } } });
  assert.ok(v5Req.system[2].text.includes(tools.SCENARIO_INSTRUCTIONS_V5), "a v5 program gets the v5 rules");
  assert.ok(v5Req.tools.some((t) => t.name === "what_if" && /price-adjustment/.test(t.description ?? "") && !/initial-discount/.test(t.description ?? "")), "and the v5 levers");
  const req = { question: "q", articleSlug: null, history: [] };
  const run = async () => ({ content: "", isError: false });
  const withLab = prompt.buildMessageRequest({ model: "m", request: req, investor: { material: { overview: "O." }, scenario: run } });
  const noLab = prompt.buildMessageRequest({ model: "m", request: req, investor: { material: { overview: "O." } } });
  assert.ok(withLab.tools.some((t) => t.name === "what_if") && !noLab.tools.some((t) => t.name === "what_if"), "the tools only where there is a lab");
  assert.ok(withLab.system[2].text.includes(rules) && !noLab.system[2].text.includes(rules));
  assert.ok(withLab.system[2].cache_control, "the rules sit inside the cached prefix");

  // The server runs the engine on a copy: the card's figures come from it, telemetry gets counts and lever ids.
  const server = src("lib/scenario/what-if-server.ts");
  assert.ok(/if \(!lab\) return null;/.test(server) && /authorize\(actor, "read", ownDraft\(actor\)\)/.test(server), "a served investor lab only, under the lab's own authorize");
  assert.ok(!/saveWork|shareScenario|putAssumptionSet|approvedAt/.test(server + src("lib/scenario/what-if.ts") + src("lib/scenario/what-if-v5.ts") + src("lib/insights/scenario-tools.ts")), "a what-if never saves the scenario, and never approves or publishes a set");
  const route = src("app/api/investor/chat/route.ts");
  assert.ok(/const \{ patch, \.\.\.shown \} = card;/.test(route), "the page gets the card's rows and a hold id, never the raw patch");
  assert.ok(/scenarioCards: String\(cards\.length\), scenarioRefused: String\(refused\), levers:/.test(route), "telemetry: counts and lever ids only");
  assert.ok(!/console\.(log|info)/.test(server + route), "nothing about a scenario is printed");

  // Open in the lab: an id in the link; the participant's own held change, 24 hours, unsaved until kept.
  const card = src("components/investor/ScenarioCard.tsx");
  assert.ok(/\?open=\$\{card\.open\}&\$\{viewParam\}/.test(card) && /not a forecast/.test(card), "the link carries the id only, and the card says the figures are illustrative");
  assert.ok(card.includes(`const LAB = "${(await import("@/components/engagement/investor-workspace")).INVESTOR_ROUTES.lab}"`), "the card's lab path is the workspace's");
  const store = src("lib/scenario/store.ts");
  assert.ok(/HELD_HOURS = 24/.test(store) && /held:\$\{contactId\}:\$\{id\}/.test(store), "held under the participant's own row, for 24 hours");
  const page = src("app/investor/lab/page.tsx");
  assert.ok(/heldChangeFor\(actor, params\.open, lab\)/.test(page) && /export async function heldChangeFor[\s\S]{0,300}authorize\(actor, "read", ownDraft\(actor\)\)/.test(server), "the lab reads the held change under the participant's own authorize");
  const host = src("components/engagement/InvestorLabWorkspace.tsx");
  assert.ok(/Keep this change/.test(host) && /Discard/.test(host) && /searchParams\.delete\("open"\)/.test(host), "keep or discard, and the id leaves the address");
  assert.ok(/save === "conflict" \|\| review\) return;/.test(host), "nothing is saved while the change is under review");

  // The personal connector offers the same tools under the same runner.
  const mcp = src("lib/mcp/investor.ts");
  assert.ok(/participantScenarioRunner\(actor, ownerOf\(\{ access, actor, body: null \}\), lab\)/.test(mcp), "the connector uses the same runner");
  assert.ok(/registerTool\(\s*WHAT_IF_TOOL/.test(src("lib/mcp/server.ts")), "the connector registers what_if");

  // The question bank exists and covers the catalog.
  const bank = readFileSync(new URL("../projects/engagement-method/notes/what-if-questions.md", import.meta.url), "utf8");
  const rows = bank.split("\n").filter((l) => /^\| \d+ \|/.test(l));
  assert.ok(rows.length >= 80, `the question bank has ${rows.length} questions`);
  for (const id of wi.LEVER_IDS) assert.ok(bank.includes(`\`${id}\``), `the bank asks about ${id}`);
  ok("the assistant's what-ifs: a fixed catalog on a copy of the participant's scenario, cards from the engine, guardrails, the lab handoff and the connector (EM FR-40, task 031)");
}

// --- Task 033: the staff dashboard (EM FR-42) ------------------------------------
{
  const { readFileSync } = await import("node:fs");
  const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const dash = await import("@/lib/engagement/dashboard");
  const chatLog = await import("@/lib/market/investor-chat-log");

  // Stage: the furthest any member came.
  const none = { visited: false, fitAnswered: false, diligence: false, meeting: false };
  assert.equal(dash.engagementStage(none), "invited");
  assert.equal(dash.engagementStage({ ...none, visited: true }), "active");
  assert.equal(dash.engagementStage({ ...none, visited: true, fitAnswered: true }), "fit");
  assert.equal(dash.engagementStage({ ...none, fitAnswered: true, diligence: true }), "diligence");
  assert.equal(dash.engagementStage({ ...none, meeting: true }), "meeting");
  assert.deepEqual([...dash.DASH_STAGES], ["invited", "active", "fit", "diligence", "meeting"], "the spec's stages, in order");

  // Topics: ids only, never text.
  assert.deepEqual(chatLog.chatTopics(["what-if:network-size", "reading:risks", "ralph", "What is your valuation?", "what-if:<script>", "ralph"]), ["what-if:network-size", "reading:risks", "ralph"]);
  assert.equal(dash.topicLabel("what-if:network-size"), "What-if: network size");
  assert.equal(dash.topicLabel("what-if:valuation"), "What-if");
  assert.equal(dash.topicLabel("anything"), "Other");
  const route = src("app/api/investor/chat/route.ts");
  assert.ok(/saveChat\(access, \{ question: input\.question, answer: answer\.text, provenance: answer\.provenance, sources, topics \}\)/.test(route), "the chat records its topics");

  // The facts for the summary: names of engagements, stages and counts; no people, emails or questions.
  const sample = {
    since: "2026-12-01T00:00:00.000Z",
    engagements: [
      {
        programSlug: "p", programName: "Seed", type: "investor", id: "0123456789ab", name: "Example Capital", stage: "fit",
        people: [{ contactId: "c1", name: "Pat Person" }], fit: { score: 82, band: "aligned", name: "Aligned" },
        signals: { visitDays: 3, views: 4, questions: 2, connector: false, lab: null, diligence: false, meetingsBooked: 0 },
        recent: { visits: 2, views: 1, questions: 2, fitAnswers: 1, meetings: 0, labChanged: 1, shared: 0 },
      },
    ],
    pipeline: dash.DASH_STAGES.map((stage) => ({ stage, byType: { investor: stage === "fit" ? 1 : 0, member: 0, corporate: 0 }, total: stage === "fit" ? 1 : 0 })),
    activity: { visits: 2, views: 1, questions: 2, fitAnswers: 1, meetings: 0, labChanged: 1, shared: 0, connector: 0 },
    topics: [{ id: "what-if:network-size", label: "What-if: network size", count: 2 }],
    todos: [],
  } as never;
  const facts = dash.summaryFacts(sample);
  assert.ok(facts.includes("Example Capital") && facts.includes("What-if: network size (2)"));
  assert.ok(!facts.includes("Pat Person") && !/@/.test(facts), "no person names or emails reach the summary");

  // The module reads no transcripts, scenarios or fit answers.
  const lib = src("lib/engagement/dashboard.ts");
  assert.ok(!/listChats|\.question\b|\.answer\b|getWork|listShared|unpackJson|\.inputs\b/.test(lib), "no transcripts or scenario inputs");
  assert.ok(/chatTopicsSince\(/.test(lib) && /scenarioUse\(/.test(lib), "topics and lab counts only");
  const sum = src("lib/engagement/dashboard-summary.ts");
  assert.ok(/messages: \[\{ role: "user", content: `<facts>\\n\$\{facts\}\\n<\/facts>` \}\]/.test(sum), "the summary sees the facts and nothing else");
  assert.ok(/ceilingState\(\)/.test(sum) && /recordSpend\(/.test(sum), "it shares the assistant's daily spend ceiling");
  assert.ok(!/—/.test(sum.match(/SUMMARY_INSTRUCTIONS = `[\s\S]*?`;/)![0]), "house voice");

  // Staff only: the page and the nav.
  const page = src("app/admin/engagements/page.tsx");
  assert.ok(/requireAdmin\("\/admin\/engagements"\)/.test(page) && /if \(!canSeeInvestor\(access\.principal\)\) notFound\(\);/.test(page), "admin with the investor role, else a 404");
  assert.ok(page.indexOf("notFound();") < page.indexOf("loadDashboard("), "the check comes before any read");
  const importers = (await import("node:fs")).readdirSync(new URL("../src/", import.meta.url), { recursive: true }).map(String).map((f) => f.replace(/\\/g, "/")).filter((f) => /\.(ts|tsx)$/.test(f) && /from "@\/lib\/engagement\/dashboard"/.test(src(f)));
  assert.deepEqual(importers, ["app/admin/engagements/page.tsx"], "only the staff page loads the dashboard");
  assert.ok(/INVESTOR_NAV = \[\s*\{ label: "Engagements", href: "\/admin\/engagements"/.test(src("app/admin/layout.tsx")), "the nav shows it with the investor material");

  // The lab's model menu (Ralph, 2026-12-09): a listbox of our own, keyboard complete.
  const chrome = src("components/scenario/chrome.tsx");
  assert.ok(/aria-haspopup="listbox"/.test(chrome) && /role="listbox"/.test(chrome) && /role="option"/.test(chrome) && /aria-activedescendant/.test(chrome), "the model menu is a listbox");
  for (const k of ["ArrowDown", "ArrowUp", "Home", "End", "Escape", "Tab", "Enter"]) assert.ok(chrome.includes(k), `the menu handles ${k}`);
  ok("the staff dashboard: stages, counts and topics only, a summary from those facts, staff only; the lab's model menu (EM FR-42, task 033)");
}

{
  // Business Planning Lab in storage (task 061): a synthetic plan, then the refusals that need one.
  const store = await import("@/lib/plan/store");
  const { planFixture, scenarioFixtures } = await import("@/lib/plan/test-fixture");
  const handlers = await planHandlers();
  const h = (method: string, file: string) => handlers.find((x) => x.method === method && x.file === file)!;
  const created = await store.createPlan({ name: `Check plan ${run}`, seed: { kind: "assumption-set", program: "check", version: "2026-12-10a" }, inputs: planFixture, scenarios: scenarioFixtures }, who);
  const id = created.record.planId;
  const staff = ["admin", "investor"];

  // An admin without the investor role learns nothing: 404 on every plan route, even for a plan that exists.
  for (const x of handlers) {
    const res = await x.call(planRequestFor(x, ["admin"], { id, query: x.file.includes("export") ? "?table=summary-headlines&format=csv" : "" }), id);
    assert.equal(res.status, 404, `${x.method} ${x.file} as admin only`);
  }
  const read = await h("GET", "[planId]/route.ts").call(planRequestFor(h("GET", "[planId]/route.ts"), staff, { id }), id);
  assert.equal(read.status, 200, "staff read the plan");

  // Business Plan access (2026-12-12): the same admin, without the investor role, once their own contact is granted.
  const get = h("GET", "[planId]/route.ts");
  const planner = await contacts.resolveContact({ email: "planner@example.test", name: "Check planner" }, { source: "contact.added" });
  await contactAdmin.setContactPlanAccess(planner.contact.id, true, who);
  assert.equal((await get.call(planRequestFor(get, ["admin"], { id }), id)).status, 200, "a granted admin reads the plan");
  await contactAdmin.setContactPlanAccess(planner.contact.id, false, who);
  assert.equal((await get.call(planRequestFor(get, ["admin"], { id }), id)).status, 404, "withdrawn, 404 again");
  const access = await import("@/lib/plan/access");
  assert.equal(await access.contactHasPlanAccess(planner.contact.id), false);
  assert.ok(!(await access.publishedPlan())?.record.planId.includes(id), "a plan that is not approved is never the published one");

  // A stale write is refused and names the latest version.
  const put = h("PUT", "[planId]/route.ts");
  const body = { baseVersion: 1, inputs: planFixture, scenarios: scenarioFixtures };
  assert.equal((await put.call(planRequestFor(put, staff, { id, ifMatch: created.headEtag, body }), id)).status, 200, "a current save");
  const stale = await put.call(planRequestFor(put, staff, { id, ifMatch: created.headEtag, body }), id);
  const staleBody = (await stale.json()) as { code?: string; latestVersion?: number };
  assert.equal(stale.status, 409);
  assert.deepEqual([staleBody.code, staleBody.latestVersion], ["CONFLICT", 2]);

  // Submit as any staff member; approve only as the approver, and never with blockers.
  const before = process.env.PLAN_APPROVERS;
  process.env.PLAN_APPROVERS = "aad:plan-approver";
  try {
    const review = h("POST", "[planId]/review/route.ts");
    const etag = async () => (await store.getPlan(id)).headEtag;
    const submit = await review.call(planRequestFor(review, staff, { id, ifMatch: await etag(), body: { action: "submit", version: 2 } }), id);
    assert.equal(submit.status, 200, "staff submit");
    for (const action of ["approve", "reject"]) {
      const other = await review.call(planRequestFor(review, staff, { id, ifMatch: await etag(), body: { action, version: 2, note: "x" } }), id);
      assert.equal(other.status, 403, `another admin cannot ${action}`);
    }
    const blocked = await review.call(planRequestFor(review, staff, { id, userId: "plan-approver", ifMatch: await etag(), body: { action: "approve", version: 2 } }), id);
    const blockedBody = (await blocked.json()) as { code?: string; reasons?: string[] };
    assert.equal(blocked.status, 409);
    assert.equal(blockedBody.code, "BLOCKED");
    assert.ok(blockedBody.reasons?.includes("Set the fiscal start month.") && blockedBody.reasons.includes("Enter the opening balances."), "the reasons are listed");
    assert.equal((await store.getPlan(id)).record.status, "under-review", "nothing was approved");
  } finally {
    if (before === undefined) delete process.env.PLAN_APPROVERS;
    else process.env.PLAN_APPROVERS = before;
  }

  // Publishing is locked.
  const pubPost = h("POST", "[planId]/publication/route.ts");
  assert.equal((await pubPost.call(planRequestFor(pubPost, staff, { id }), id)).status, 423);
  ok("plans in storage: admin without the investor role gets 404 everywhere unless their contact has Business Plan access, stale writes 409, approval 403 for other admins and 409 with reasons while blocked, publishing 423 (BP-01 task 061)");
}

{
  // BP-02 task 087: a commercial-mode plan in storage exports its commercial tables and workbook through the routes; publishing stays locked.
  const store = await import("@/lib/plan/store");
  const { seedFromV5Set } = await import("@/lib/plan/seed");
  const { syntheticV5 } = await import("@/lib/scenario/commercial/fixtures");
  const ExcelJS = (await import("exceljs")).default;
  const handlers = await planHandlers();
  const h = (method: string, file: string) => handlers.find((x) => x.method === method && x.file === file)!;
  const staff = ["admin", "investor"];
  const seeded = seedFromV5Set({ inputs: syntheticV5, presets: [], reference: undefined, defaultPreset: undefined });
  const created = await store.createPlan({ name: `Check commercial plan ${run}`, seed: { kind: "assumption-set", program: "check", version: "2026-12-11a", engine: "investor-v5" }, inputs: seeded.inputs, scenarios: seeded.scenarios }, who);
  const id = created.record.planId;
  const exp = h("GET", "[planId]/export/route.ts");
  for (const table of ["schedule-commercial-fees", "schedule-commercial-costs", "schedule-commercial-billing", "schedule-commercial-billing-balances", "schedule-commercial-fee-bridge", "funding-measures"]) {
    const res = await exp.call(planRequestFor(exp, staff, { id, query: `?table=${table}&format=csv` }), id);
    assert.equal(res.status, 200, `the ${table} CSV exports`);
    const text = await res.text();
    if (table === "funding-measures") assert.ok(/Minimum cash balance/.test(text), "funding measures carry the minimum cash balance");
  }
  const xlsx = await exp.call(planRequestFor(exp, staff, { id, query: "?format=xlsx" }), id);
  assert.equal(xlsx.status, 200, "the commercial workbook exports");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await xlsx.arrayBuffer()) as never);
  assert.ok(wb.getWorksheet("CommercialFees"), "the workbook has the CommercialFees sheet");
  // A legacy plan has no commercial tables.
  const legacy = (await store.listPlans()).find((p) => p.name === `Check plan ${run}`)!;
  const none = await exp.call(planRequestFor(exp, staff, { id: legacy.planId, query: "?table=schedule-commercial-fees&format=csv" }), legacy.planId);
  assert.equal(none.status, 404, "a legacy plan has no commercial table");
  const pubGet = h("GET", "[planId]/publication/route.ts");
  const preview = (await (await pubGet.call(planRequestFor(pubGet, staff, { id }), id)).json()) as { locked?: boolean; publication?: unknown };
  assert.deepEqual([preview.locked, preview.publication], [true, null], "an unapproved commercial plan has no publication, and publishing is locked");
  const pubPost = h("POST", "[planId]/publication/route.ts");
  assert.equal((await pubPost.call(planRequestFor(pubPost, staff, { id }), id)).status, 423);
  ok("a commercial-mode plan exports its fee, cost, billing, balance and fee-bridge tables and a workbook with CommercialFees; legacy plans have none; publishing stays locked (BP-02 task 086, 087)");
}

console.log(`\n${passed} checks passed.`);
process.exit(0);
