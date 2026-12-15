import { recordActivitySafe } from "@/lib/market/activity";
import { actorFor, authorize, introductory } from "@/lib/engagement/authorize";
import { dayKey, isSharedAccess, type InvestorAccess } from "@/lib/market/investor-access";
import { accessForConnectorKey } from "@/lib/engagement/connector-keys";
import { approvedMaterial } from "@/lib/market/investor-material";
import { sha256 } from "@/lib/market/keys";
import type { InvestorConnector } from "./http";
import { checkKeyToolCall } from "./limits";
import { servedInvestorLab } from "@/lib/scenario/served";
import { participantFeatures } from "@/lib/engagement/features";
import { ownerOf } from "@/lib/scenario/route-context";
import { participantScenarioRunner } from "@/lib/scenario/what-if-server";
import type { InvestorMaterialTexts } from "./tools";

/**
 * The personal investor address, /mcp/i/<key> (investor raise FR-21): the
 * public tools plus read_investor_material for the member the key belongs to.
 *
 * The key is the member's connector key (Engagement Method FR-07), separate
 * from their /i/<key> link: they can turn it off or replace it on the page.
 * It also stops when the link would: a closed campaign, the link switched
 * off, a member removed. Any of those, or a key that never existed, gets the
 * public tools only, with nothing to say why.
 *
 * The key is never logged. Telemetry names the route, and the counters are
 * keyed by its hash.
 */

/** Connector keys are 32 URL-safe characters; anything far from that is not one. */
const KEY_SHAPE = /^[A-Za-z0-9_-]{16,64}$/;

/** `investor.connector` on the contact, once a day: the activity's source ID does the rest. */
export async function logConnectorUse(access: InvestorAccess, now = new Date()) {
  return recordActivitySafe({
    type: "investor.connector",
    source: "investor",
    sourceId: `connector:${access.campaign.slug}:${access.member.contactId}:${dayKey(now)}`,
    occurredAt: now,
    contactId: access.member.contactId,
    campaignSlug: access.campaign.slug,
    memberId: access.member.contactId,
    visibility: "investor",
    summary: "Used the personal connector in their own AI assistant.",
  });
}

/** Members already logged today in this instance, to skip a write per tool call. */
const loggedToday = new Set<string>();

export async function investorConnectorFor(key: string, base: string): Promise<InvestorConnector | null> {
  if (!KEY_SHAPE.test(key)) return null;
  // The connector's own key (Engagement Method FR-07), never the personal link's key.
  const access = await accessForConnectorKey(key);
  // A shared inbox's key (FR-27) gets the public tools only, as an unknown key does.
  if (!access || isSharedAccess(access)) return null;
  // The same access check as the page and the API (Engagement Method FR-04); a refusal is the public tools.
  const actor = await actorFor(access).catch(() => null);
  if (!actor || !authorize(actor, "read", introductory(access))) return null;
  const keyHash = sha256(key);
  let material: InvestorMaterialTexts | null = null;
  let pending: Promise<unknown> | null = null;
  // The scenario tools only when the program has a published investor set; the runner loads on first use.
  // Not when an admin hid the lab for the campaign or the engagement (features.ts).
  const lab = participantFeatures(actor).lab ? await servedInvestorLab(access.campaign).catch(() => null) : null;
  let runner: Awaited<ReturnType<typeof participantScenarioRunner>> | undefined;
  return {
    pageUrl: `${base}/investor`,
    material: async () => {
      if (!material) {
        const m = await approvedMaterial(access.campaign.slug);
        material = {
          overview: m.overview.text,
          bio: m.bio.text,
          memo: m.memo.text,
          qa: m.qa.text,
          deck_text: m.deck_text.text,
          disclaimer: m.disclaimer.text,
        };
      }
      return material;
    },
    scenario: lab
      ? {
          labUrl: `${base}/investor/lab`,
          edition: lab.edition,
          cases: lab.cases,
          run: async (tool, input) => {
            if (runner === undefined) runner = await participantScenarioRunner(actor, ownerOf({ access, actor, body: null }), lab).catch(() => null);
            if (!runner) return { content: "The Scenario Lab is not available for this investor right now.", isError: true };
            return runner(tool, input);
          },
        }
      : undefined,
    gate: () => checkKeyToolCall(keyHash),
    onToolCall: () => {
      const now = new Date();
      const tag = `${access.member.contactId}:${access.campaign.slug}:${dayKey(now)}`;
      if (loggedToday.has(tag)) return;
      if (loggedToday.size > 5_000) loggedToday.clear();
      loggedToday.add(tag);
      pending = logConnectorUse(access, now);
    },
    // Awaited before the response goes back, so an instance that freezes
    // after responding has already written the entry.
    settle: async () => {
      if (pending) await pending;
    },
  };
}
