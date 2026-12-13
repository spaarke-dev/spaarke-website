import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canSeeInvestor, requireAdmin } from "@/lib/market/auth";
import { isMarketConfigured } from "@/lib/market/tables";
import { getCampaign } from "@/lib/market/campaigns";
import { isVisibleTo } from "@/lib/market/visibility";
import { currentSet, isApprovedV5 } from "@/lib/scenario/assumption-sets";
import type { InvestorInputs } from "@/lib/scenario/investor";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import type { DilutionInputs } from "@/lib/scenario/investor-dilution";
import { AdminLabPreview, AdminLabPreviewV5 } from "@/components/admin/AdminLabPreview";
import type { InvestorPresetV5 } from "@/components/scenario/investor/InvestorLab";
import { ArrowLeft20Regular } from "@/components/admin/icons";

import { versionLabel } from "@/lib/scenario/versions";
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Scenario Lab preview" };

/**
 * The staff preview of the investor Scenario Lab (Engagement Method FR-27):
 * the same views investors see, on the published set, plus the equity
 * dilution illustration on its own staff-only set. Investor role only.
 * Nothing here saves: changes last until the page is left.
 *
 * `?edition=v5` shows the commercial-v2 lab (investor-v5, BP-02) on the v5
 * set, approved or not, with every preset. Investors keep the current model
 * until the set is approved and their saved scenarios are converted (task 081).
 */
export default async function LabPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ edition?: string }>;
}) {
  const { slug } = await params;
  const v5 = (await searchParams).edition === "v5";
  const access = await requireAdmin(`/admin/campaigns/${encodeURIComponent(slug)}/lab`);
  if (access.status !== "ok") return null;
  if (!isMarketConfigured() || !canSeeInvestor(access.principal)) notFound();
  const campaign = await getCampaign(slug);
  if (!campaign || campaign.kind !== "raise" || !isVisibleTo(campaign, access.principal.roles)) notFound();
  const [set, dilution, v5Set] = await Promise.all([
    currentSet<InvestorInputs>(campaign.slug, "investor"),
    currentSet<DilutionInputs>(campaign.slug, "investor-dilution"),
    currentSet<InvestorV5Inputs>(campaign.slug, "investor-v5"),
  ]);
  const v5Approved = isApprovedV5(v5Set);
  const tab = (on: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${on ? "border-fg bg-fg text-bg" : "border-line text-fg-mid hover:text-fg"}`;

  return (
    <article className="space-y-6">
      <div>
        <Link href={`/admin/campaigns/${campaign.slug}`} className="inline-flex items-center gap-1 text-sm text-fg-mid hover:underline">
          <ArrowLeft20Regular aria-hidden /> {campaign.name}
        </Link>
        <h1 className="mt-3 text-2xl font-semibold">Scenario Lab preview</h1>
        {(v5 ? v5Set : set) ? <p className="mt-1 text-xs text-fg-mid">{versionLabel(v5 ? v5Set!.engineVersion : set!.engineVersion, v5 ? v5Set : set)}</p> : null}
        <nav aria-label="Model version" className="mt-3 flex flex-wrap gap-2">
          <Link href={`/admin/campaigns/${campaign.slug}/lab`} aria-current={v5 ? undefined : "page"} className={tab(!v5)}>
            Current model (investor-v4)
          </Link>
          <Link href={`/admin/campaigns/${campaign.slug}/lab?edition=v5`} aria-current={v5 ? "page" : undefined} className={tab(v5)}>
            Commercial v2 (investor-v5)
          </Link>
        </nav>
        <div className="mt-3 max-w-3xl space-y-2 text-sm text-fg-mid">
          {v5 ? (
            <>
              <p>
                {v5Set
                  ? `The commercial-v2 lab on the v5 set (version ${v5Set.version}, ${v5Approved ? `approved ${v5Set.approvedAt}` : "not yet approved"}). ${
                      v5Approved
                        ? "Investors in this campaign still see the current model: they move to v5 only once their saved scenarios are converted."
                        : "Investors in this campaign keep the current model, and the figures here are illustrative until the set is approved."
                    } Changes here are not saved.`
                  : "No investor-v5 set is uploaded for this campaign. Upload one with npm run engagement:upload (engine investor-v5); investors keep the current model until it is approved."}
              </p>
              {v5Set?.illustrative?.length ? <p>Inputs still flagged illustrative: {v5Set.illustrative.join(", ")}.</p> : null}
            </>
          ) : (
            <>
              <p>
                The lab as every investor in this campaign sees it, on the published assumption set
                {set ? ` (version ${set.version}, ${set.status})` : ""}. Changes here are not saved and never reach an investor.
              </p>
              <p>
                {dilution
                  ? "The last view, the equity dilution illustration, is staff only: investors never see it, and no investor address returns it."
                  : "No dilution set is uploaded, so the staff-only dilution illustration is not shown. Upload one with npm run engagement:upload (engine investor-dilution)."}
              </p>
            </>
          )}
        </div>
      </div>
      {v5 ? (
        v5Set && (
          <AdminLabPreviewV5
            baseline={v5Set.inputs}
            status={v5Approved ? "reconciled" : "unreconciled"}
            disclosure={v5Set.disclosure}
            presets={v5Set.presets as InvestorPresetV5[] | undefined}
            defaultPreset={v5Set.defaultPreset}
            reference={v5Set.reference ?? set?.reference}
            deck={{ campaign: campaign.slug, profiles: v5Set.profiles, scenarios: v5Set.scenarios, investmentCases: v5Set.investmentCases }}
          />
        )
      ) : set ? (
        <AdminLabPreview
          baseline={set.inputs}
          status={set.status}
          disclosure={set.disclosure}
          presets={set.presets as { id: string; label: string; inputs: Partial<InvestorInputs> }[] | undefined}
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
