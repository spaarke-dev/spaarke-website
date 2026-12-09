import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canSeeInvestor, requireAdmin } from "@/lib/market/auth";
import { isMarketConfigured } from "@/lib/market/tables";
import { getCampaign } from "@/lib/market/campaigns";
import { isVisibleTo } from "@/lib/market/visibility";
import { DEFAULT_FIT_RULES, getFitRules } from "@/lib/engagement/fit-score";
import { FitRulesEditor } from "@/components/admin/FitRulesEditor";
import { ArrowLeft20Regular } from "@/components/admin/icons";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Fit score rules" };

/**
 * The fit score rules for a raise campaign (Engagement Method FR-24), kept in
 * private storage, never in the repository. Investor role only. The score is
 * a guide for both sides: no rule here grants, limits or removes access.
 */
export default async function FitRulesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await requireAdmin(`/admin/campaigns/${encodeURIComponent(slug)}/fit-rules`);
  if (access.status !== "ok") return null;
  if (!isMarketConfigured() || !canSeeInvestor(access.principal)) notFound();
  const campaign = await getCampaign(slug);
  if (!campaign || campaign.kind !== "raise" || !isVisibleTo(campaign, access.principal.roles)) notFound();
  const { rules, stored } = await getFitRules(campaign.slug);

  return (
    <article className="space-y-6">
      <div>
        <Link href={`/admin/campaigns/${campaign.slug}`} className="inline-flex items-center gap-1 text-sm text-fg-mid hover:underline">
          <ArrowLeft20Regular aria-hidden /> {campaign.name}
        </Link>
        <h1 className="mt-3 text-2xl font-semibold">Fit score rules</h1>
        <div className="mt-2 max-w-3xl space-y-2 text-sm text-fg-mid">
          <p>
            When an investor completes the six fit questions, their Fit view shows a score from 0 to 100, one of four fits, a
            short description and a suggested next step. The score is a guide for both sides, never a decision: nothing
            opens or closes because of it, and the disposition stays yours.
          </p>
          <p>
            <strong className="font-medium text-fg">weights</strong>: 0 to 10 for each answer. A question counts its answer
            against its best weight; for goals, the best of those chosen counts. A question whose weights are all 0 is left
            out (the range is, by default). <strong className="font-medium text-fg">caps</strong>: an answer that limits the
            score whatever the rest. <strong className="font-medium text-fg">timingMismatch</strong>: a score at least{" "}
            <code className="font-mono">minScore</code> with one of these timing answers is a timing mismatch.{" "}
            <strong className="font-medium text-fg">bands</strong>: the four fits, with the lowest score of Aligned and
            Potentially aligned; below those, Not aligned. A next step links within the workspace, such as{" "}
            <code className="font-mono">/investor/meet</code>.
          </p>
          <p>{stored ? "These are the saved rules." : "No rules are saved yet: these are the drafted defaults, for your review."}</p>
        </div>
      </div>
      <FitRulesEditor slug={campaign.slug} initial={JSON.stringify(rules, null, 2)} defaults={JSON.stringify(DEFAULT_FIT_RULES, null, 2)} />
    </article>
  );
}
