import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyFeaturePatch,
  campaignFeatures,
  featureText,
  parseFeaturePatch,
  parseFeatureText,
  participantFeatures,
  resolveFeatures,
} from "./features";
import { fitOutcome } from "./fit-outcome";
import { parseCampaign, CampaignError } from "@/lib/market/campaign-admin";
import { investorNav, phaseHref, type Shown } from "@/components/engagement/investor-workspace";

test("a campaign that sets nothing shows the lab and Fit and hides the Builder", () => {
  assert.deepEqual(resolveFeatures(undefined), { lab: true, builder: false, fit: true });
  assert.deepEqual(campaignFeatures(undefined), { lab: "show", builder: "hide", fit: "show" });
});

test("the campaign sets each feature; the engagement overrides it or follows it", () => {
  const campaign = { builder: "show" as const, fit: "hide" as const };
  assert.deepEqual(resolveFeatures(campaign), { lab: true, builder: true, fit: false });
  assert.deepEqual(resolveFeatures(campaign, { fit: "show" }), { lab: true, builder: true, fit: true });
  assert.deepEqual(resolveFeatures(campaign, { builder: "hide" }), { lab: true, builder: false, fit: false });
  assert.deepEqual(resolveFeatures(undefined, { builder: "show" }), { lab: true, builder: true, fit: true });
});

test("hiding the lab hides the Builder, whatever the Builder's own setting", () => {
  assert.deepEqual(resolveFeatures({ lab: "hide", builder: "show" }), { lab: false, builder: false, fit: true });
  assert.deepEqual(resolveFeatures({ builder: "show" }, { lab: "hide" }), { lab: false, builder: false, fit: true });
});

test("a participant's features come from their campaign, then their engagement", () => {
  const actor = { access: { campaign: { features: { lab: "hide" as const } } }, engagement: { features: { lab: "show" as const } } };
  assert.equal(participantFeatures(actor).lab, true);
  assert.equal(participantFeatures({ ...actor, engagement: {} }).lab, false);
});

test("the stored text reads back, ignores what it cannot read, and is empty when nothing is set", () => {
  assert.equal(featureText({ fit: "hide", lab: "show" }), "lab:show,fit:hide");
  assert.deepEqual(parseFeatureText("lab:show,fit:hide"), { lab: "show", fit: "hide" });
  assert.deepEqual(parseFeatureText("lab:maybe,chat:hide,builder:show"), { builder: "show" });
  assert.equal(parseFeatureText(""), undefined);
  assert.equal(parseFeatureText("nonsense"), undefined);
  assert.equal(featureText({}), undefined);
  assert.equal(featureText(undefined), undefined);
});

test("a patch sets show or hide, and null clears the engagement's override", () => {
  assert.deepEqual(applyFeaturePatch(undefined, { builder: "show" }), { builder: "show" });
  assert.deepEqual(applyFeaturePatch({ builder: "show", fit: "hide" }, { fit: null }), { builder: "show" });
  assert.equal(applyFeaturePatch({ fit: "hide" }, { fit: null }), undefined);
});

test("an engagement takes show, hide or default; a campaign takes show or hide only", () => {
  assert.deepEqual(parseFeaturePatch({ lab: "hide", fit: null, builder: "default" }, true), { ok: true, patch: { lab: "hide", fit: null, builder: null } });
  assert.equal(parseFeaturePatch({ lab: null }, false).ok, false);
  assert.equal(parseFeaturePatch({ chat: "hide" }, true).ok, false);
  assert.equal(parseFeaturePatch({ lab: "on" }, true).ok, false);
  assert.equal(parseFeaturePatch({}, true).ok, false);
  assert.equal(parseFeaturePatch([], true).ok, false);
});

test("a campaign edit carries its features, checked", () => {
  assert.deepEqual(parseCampaign({ features: { builder: "show" } }).features, { builder: "show" });
  assert.throws(() => parseCampaign({ features: { builder: null } }), CampaignError);
  assert.throws(() => parseCampaign({ features: { wizard: "show" } }), CampaignError);
});

const SHOWN: Shown = {
  founder: true,
  brief: true,
  deck: true,
  opportunity: true,
  video: false,
  overview: true,
  round: true,
  ai: true,
  chat: false,
  informational: false,
  lab: true,
};

test("hidden Fit leaves the nav and the process links; the lab leaves with its set", () => {
  const ids = (s: Shown) => investorNav(s).map((i) => i.id);
  assert.ok(ids(SHOWN).includes("fit"));
  assert.ok(ids(SHOWN).indexOf("fit") < ids(SHOWN).indexOf("lab"), "Investment Fit comes before the Scenario Lab");
  assert.ok(!ids({ ...SHOWN, fit: false }).includes("fit"));
  assert.ok(!ids({ ...SHOWN, lab: false }).includes("lab"));
  assert.equal(phaseHref("/investor/fit", { ...SHOWN, fit: false }), undefined);
  assert.equal(phaseHref("/investor/fit", SHOWN), "/investor/fit");
  assert.equal(phaseHref("/investor/lab?guide=1", { ...SHOWN, lab: false }), undefined);
});

test("the Fit outcome suggests the Scenario Lab only when the workspace has it", () => {
  const answers = { model: "open", growth: "accelerated" } as Parameters<typeof fitOutcome>[0];
  const hrefs = (lab: boolean) => {
    const o = fitOutcome(answers, { band: "explore", timing: false }, lab);
    return [o.primary?.href, o.secondary?.href];
  };
  assert.ok(hrefs(true).includes("/investor/lab"));
  assert.ok(!hrefs(false).some((h) => h?.startsWith("/investor/lab")));
});

test("the nav ends with spaarke.com, marked external so it opens in a new tab", () => {
  const nav = investorNav(SHOWN);
  const last = nav[nav.length - 1];
  assert.deepEqual([last.id, last.label, last.href, last.external], ["website", "spaarke.com", "/", true]);
  assert.ok(!last.preload, "the public site is not preloaded");
});
