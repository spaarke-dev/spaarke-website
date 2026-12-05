// Checks for the investor raise (projects/investor-raise, tasks 010 onward).
//
//   npm run investor:check
//
// The pure checks always run. The storage checks run only when both
// STORAGE_ACCOUNT_CONNECTION and MA_TABLE_SUFFIX are set, so they can never
// write to the live tables. Locally, against the Azurite emulator:
//
//   npx -p azurite azurite-table --inMemoryPersistence &
//   STORAGE_ACCOUNT_CONNECTION="UseDevelopmentStorage=true" MA_TABLE_SUFFIX=Check npm run investor:check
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
  ok("raise is a campaign kind, always investor-only, and closed parses as a boolean (FR-25)");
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
  ok("a raise campaign stays investor-only, and close and reopen work (FR-25)");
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
  ok("merge keeps the member's not right now and the contact's opt-out (FR-12, FR-24)");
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
  ok("the email opt-out sets and clears by hand (FR-24)");
}

console.log(`\n${passed} checks passed.`);
process.exit(0);
