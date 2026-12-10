import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canSeeInvestor, requireAdmin } from "@/lib/market/auth";
import { isMarketConfigured } from "@/lib/market/tables";
import { getCampaign } from "@/lib/market/campaigns";
import { isVisibleTo } from "@/lib/market/visibility";
import { currentSet } from "@/lib/scenario/assumption-sets";
import type { InvestorInputs } from "@/lib/scenario/investor";
import type { DilutionInputs } from "@/lib/scenario/investor-dilution";
import { AdminLabPreview } from "@/components/admin/AdminLabPreview";
import { ArrowLeft20Regular } from "@/components/admin/icons";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Scenario Lab preview" };

/**
 * The staff preview of the investor Scenario Lab (Engagement Method FR-27):
 * the same views investors see, on the published set, plus the equity
 * dilution illustration on its own staff-only set. Investor role only.
 * Nothing here saves: changes last until the page is left.
 */
export default async function LabPreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await requireAdmin(`/admin/campaigns/${encodeURIComponent(slug)}/lab`);
  if (access.status !== "ok") return null;
  if (!isMarketConfigured() || !canSeeInvestor(access.principal)) notFound();
  const campaign = await getCampaign(slug);
  if (!campaign || campaign.kind !== "raise" || !isVisibleTo(campaign, access.principal.roles)) notFound();
  const [set, dilution] = await Promise.all([
    currentSet<InvestorInputs>(campaign.slug, "investor"),
    currentSet<DilutionInputs>(campaign.slug, "investor-dilution"),
  ]);

  return (
    <article className="space-y-6">
      <div>
        <Link href={`/admin/campaigns/${campaign.slug}`} className="inline-flex items-center gap-1 text-sm text-fg-mid hover:underline">
          <ArrowLeft20Regular aria-hidden /> {campaign.name}
        </Link>
        <h1 className="mt-3 text-2xl font-semibold">Scenario Lab preview</h1>
        <div className="mt-2 max-w-3xl space-y-2 text-sm text-fg-mid">
          <p>
            The lab as every investor in this campaign sees it, on the published assumption set
            {set ? ` (version ${set.version}, ${set.status})` : ""}. Changes here are not saved and never reach an investor.
          </p>
          <p>
            {dilution
              ? "The last view, the equity dilution illustration, is staff only: investors never see it, and no investor address returns it."
              : "No dilution set is uploaded, so the staff-only dilution illustration is not shown. Upload one with npm run engagement:upload (engine investor-dilution)."}
          </p>
        </div>
      </div>
      {set ? (
        <AdminLabPreview
          baseline={set.inputs}
          status={set.status}
          disclosure={set.disclosure}
          presets={set.presets}
          reference={set.reference}
          dilution={dilution?.inputs ?? null}
        />
      ) : (
        <p className="text-sm text-fg-mid">
          No investor assumption set is published for this campaign, so investors do not see the Scenario Lab yet. Upload one
          with <code className="font-mono">npm run engagement:upload</code>.
        </p>
      )}
    </article>
  );
}
