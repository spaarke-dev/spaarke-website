import type { Metadata } from "next";
import Link from "next/link";
import { canSeeInvestor, requireAdmin } from "@/lib/market/auth";
import { visibleCampaigns } from "@/lib/market/queries";
import { isMarketConfigured } from "@/lib/market/tables";
import { getMaterial, MATERIAL_INFO, MATERIAL_NAMES } from "@/lib/market/investor-material";
import { fileInfo, formatSize, type FileInfo } from "@/lib/market/investor-files";
import { MaterialEditor } from "@/components/admin/MaterialEditor";
import { SectionNav } from "@/components/admin/SectionNav";
import { EmptyState } from "@/components/admin/EmptyState";
import { formatDay, formatWhen } from "@/components/admin/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Investor material" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function FileRow({ label, info, file }: { label: string; info: FileInfo | null; file: string }) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-2 py-2">
      <span className="font-medium">{label}</span>
      <span className="text-fg-mid">
        {info ? `${formatSize(info.size)}, uploaded ${formatDay(info.uploadedAt)}` : `Not uploaded (${file})`}
      </span>
    </li>
  );
}

/**
 * The investor texts for a raise campaign (investor raise FR-22): edited
 * here, stored in Table Storage, never in the repository. Investor role only.
 */
export default async function InvestorMaterialPage({ searchParams }: { searchParams: SearchParams }) {
  const access = await requireAdmin("/admin/investor-material");
  if (access.status !== "ok" || !canSeeInvestor(access.principal)) {
    return (
      <EmptyState title="Not available">
        The investor material needs the investor role.
      </EmptyState>
    );
  }
  if (!isMarketConfigured()) {
    return <EmptyState title="Storage is not configured">Set STORAGE_ACCOUNT_CONNECTION to edit the material.</EmptyState>;
  }

  const raise = (await visibleCampaigns(access.principal.roles)).filter((c) => c.kind === "raise");
  const wanted = (await searchParams).campaign;
  const campaign = raise.find((c) => c.slug === wanted) ?? raise[0];

  if (!campaign) {
    return (
      <article className="space-y-4">
        <h1 className="text-2xl font-semibold">Investor material</h1>
        <EmptyState title="No raise campaign yet">
          Create a campaign of the kind Investor raise on the <Link href="/admin/campaigns" className="underline">Campaigns</Link> page.
        </EmptyState>
      </article>
    );
  }

  const [material, deck, video] = await Promise.all([
    getMaterial(campaign.slug),
    fileInfo(campaign.slug, "deck"),
    fileInfo(campaign.slug, "video"),
  ]);

  return (
    <article className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Investor material</h1>
        <p className="mt-1 max-w-3xl text-sm text-fg-mid">
          The texts on each investor&apos;s page and in the chat for{" "}
          <Link href={`/admin/campaigns/${campaign.slug}`} className="underline">
            {campaign.name}
          </Link>
          . Save keeps a draft; investors see a text only once it is approved, from the next page load. Each save keeps the
          previous version for one undo.
        </p>
        {raise.length > 1 ? (
          <nav aria-label="Raise campaigns" className="mt-3 flex flex-wrap gap-3 text-sm">
            {raise.map((c) => (
              <Link
                key={c.slug}
                href={`/admin/investor-material?campaign=${c.slug}`}
                aria-current={c.slug === campaign.slug ? "page" : undefined}
                className={c.slug === campaign.slug ? "font-semibold underline" : "hover:underline"}
              >
                {c.name}
              </Link>
            ))}
          </nav>
        ) : null}
      </div>

      {/* A left pane of links to each box, held in view while the boxes scroll (owner request, 2026-12-14). */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <SectionNav
          label="Material sections"
          links={[{ id: "files-box", label: "Deck and video" }, ...MATERIAL_NAMES.map((name) => ({ id: `edit-${name}`, label: MATERIAL_INFO[name].label }))]}
        />
        <div className="min-w-0 flex-1 space-y-6">
      <section id="files-box" aria-labelledby="files" className="scroll-mt-28 rounded-lg border border-line bg-surface p-4 text-sm">
        <h2 id="files" className="text-base font-semibold">
          Deck and video
        </h2>
        <ul className="mt-2 divide-y divide-line">
          <FileRow label="Deck" info={deck} file="deck.pdf" />
          <FileRow label="Welcome video" info={video} file="video.mp4" />
        </ul>
        <p className="mt-2 text-xs text-fg-mid">
          Upload from your computer with{" "}
          <code className="font-mono">node scripts/investor-upload.mjs {campaign.slug} deck|video &lt;file&gt;</code>. A new upload
          replaces the old file; links already open keep working until they expire.
        </p>
      </section>

      {MATERIAL_NAMES.map((name) => {
        const m = material[name];
        return (
          <div key={`${campaign.slug}-${name}`} id={`edit-${name}`} className="scroll-mt-28">
          <MaterialEditor
            slug={campaign.slug}
            item={{
              name,
              ...MATERIAL_INFO[name],
              text: m.text,
              updated: m.updatedAt ? formatWhen(m.updatedAt) : undefined,
              hasPrevious: m.previous !== undefined,
              status: m.status,
              showingEarlier: m.status === "draft" && Boolean(m.approvedText),
              audience: m.audience.class,
            }}
          />
          </div>
        );
      })}
        </div>
      </div>
    </article>
  );
}
