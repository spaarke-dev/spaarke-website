import { test } from "node:test";
import assert from "node:assert/strict";
import type { Actor, ParticipantActor } from "@/lib/engagement/authorize";
import type { Principal } from "@/lib/market/principal";
import { assertCanSee, audiencesFor, canSee, ReportNotFoundError, visibleTo, type AudienceContext } from "./audience";
import type { Audience } from "./types";

const principal = (roles: string[]): Principal => ({ userId: "u1", userDetails: "staff@example.test", identityProvider: "aad", roles: ["authenticated", ...roles] });
const staff: Actor = { kind: "staff", principal: principal(["admin", "investor"]) };

function participant(type: "investor" | "member" | "corporate", contactId = "c-1"): ParticipantActor {
  const slug = "check-program";
  return {
    kind: "participant",
    access: { campaign: { slug }, member: { contactId, engagementId: "e1" }, contact: { email: "p@example.test" }, key: "k" },
    engagement: { programSlug: slug, id: "e1", type, name: "Example" },
  } as unknown as ParticipantActor;
}

const granted: AudienceContext = { planGrant: (id) => id === "c-plan" };
const ex = (audiences: Audience[], extra: object = {}) => ({ audiences, ...extra });
const sorted = async (p: Parameters<typeof audiencesFor>[0], ctx?: AudienceContext) => [...(await audiencesFor(p, ctx))].sort();

test("anonymous holds only public", async () => {
  assert.deepEqual(await sorted(null, granted), ["public"]);
  assert.equal(await canSee(null, ex(["public"])), true);
  for (const a of ["investor", "investor-plan", "member", "corporate", "staff"] as const) assert.equal(await canSee(null, ex([a])), false, a);
});

test("an investor is refused staff-only exhibits", async () => {
  const inv = participant("investor");
  assert.deepEqual(await sorted(inv, granted), ["investor", "public"]);
  assert.equal(await canSee(inv, ex(["investor", "staff"])), true);
  assert.equal(await canSee(inv, ex(["staff"]), undefined, granted), false);
  assert.equal(await canSee(inv, ex(["investor-plan"]), undefined, granted), false, "no grant, no plan exhibits");
});

test("a plan-grant contact sees investor-plan exhibits but not staff ones", async () => {
  const inv = participant("investor", "c-plan");
  assert.deepEqual(await sorted(inv, granted), ["investor", "investor-plan", "public"]);
  assert.equal(await canSee(inv, ex(["investor-plan"]), undefined, granted), true);
  assert.equal(await canSee(inv, ex(["staff"]), undefined, granted), false);
  // Without the lookup the grant fails closed.
  assert.equal(await canSee(inv, ex(["investor-plan"])), false);
});

test("staff see every audience; an admin without the investor role is not staff", async () => {
  assert.deepEqual(await sorted(staff), ["corporate", "investor", "investor-plan", "member", "public", "staff"]);
  for (const a of ["public", "investor", "investor-plan", "staff"] as const) assert.equal(await canSee(staff, ex([a])), true, a);
  assert.deepEqual(await sorted({ kind: "staff", principal: principal(["admin"]) }), ["public"]);
  assert.deepEqual(await sorted({ kind: "staff", principal: principal(["investor"]) }), ["public"]);
});

test("member and corporate are never granted to participants today", async () => {
  for (const type of ["member", "corporate"] as const) {
    const p = participant(type, "c-plan");
    assert.deepEqual(await sorted(p, granted), ["public"], type);
    assert.equal(await canSee(p, ex(["member", "corporate"]), undefined, granted), false, type);
  }
  for (const p of [null, participant("investor"), participant("investor", "c-plan")]) {
    const held = await audiencesFor(p, granted);
    assert.equal(held.has("member") || held.has("corporate"), false);
  }
});

test("a participant whose session does not match its engagement holds only public", async () => {
  const p = participant("investor", "c-plan");
  const mismatched = { ...p, engagement: { ...p.engagement, programSlug: "other" } } as ParticipantActor;
  assert.deepEqual(await sorted(mismatched, granted), ["public"]);
});

test("variants and status narrow what is visible", async () => {
  const held = await audiencesFor(participant("investor"));
  const item = { audiences: ["investor", "staff"] as Audience[], variants: ["card", "exhibit", "detailed"] as const, variantAudiences: { detailed: ["staff"] as Audience[] } };
  assert.equal(visibleTo(held, item, "card"), true);
  assert.equal(visibleTo(held, item, "detailed"), false, "the staff-only variant");
  assert.equal(visibleTo(held, item, "interactive"), false, "a variant the exhibit does not declare");
  assert.equal(visibleTo(held, { ...item, status: "draft" }, "card"), false, "drafts reach staff only");
  assert.equal(visibleTo(await audiencesFor(staff), { ...item, status: "draft" }, "detailed"), true);
});

test("assertCanSee throws a 404-style error on refusal", async () => {
  await assert.rejects(assertCanSee(participant("investor"), ex(["staff"])), (e: unknown) => e instanceof ReportNotFoundError && e.status === 404);
  await assertCanSee(staff, ex(["staff"]));
});
