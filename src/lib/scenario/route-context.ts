import type { InvestorRequest } from "@/lib/market/investor-api";
import { investorFail } from "@/lib/market/investor-api";
import { StoreError, type ScenarioOwner } from "@/lib/scenario/store";

/** The participant saving or sharing, from an authorized request (task 008). */
export function ownerOf(ctx: InvestorRequest): ScenarioOwner {
  const c = ctx.access.contact;
  const name = c.name?.replace(/\s+/g, " ").trim() || c.email.slice(0, c.email.indexOf("@")) || "A colleague";
  return { programSlug: ctx.access.campaign.slug, engagementId: ctx.actor.engagement.id, contactId: ctx.access.member.contactId, authorName: name };
}

/** A store error as the participant sees it; anything else is logged by kind only (never the inputs). */
export function scenarioFail(err: unknown, what: string) {
  if (err instanceof StoreError) return investorFail(err.status, err.message);
  console.error(`[scenario] ${what} failed:`, (err as Error).name);
  return investorFail(500, "That was not saved. Please try again.");
}
