import Link from "next/link";
import { INVESTOR_ROUTES } from "@/components/engagement/investor-workspace";
import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { H2, NOT_YET, SECTION, ViewHeader } from "@/components/engagement/investor-sections";
import { authorizeAudited, isDiligenceOpen, ownDiligence } from "@/lib/engagement/authorize";
import { approvedMaterial, MATERIAL_INFO, type MaterialName } from "@/lib/market/investor-material";
import { formatSize, listDiligenceFiles } from "@/lib/market/investor-files";
import { Markdown } from "@/components/investor/Markdown";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Diligence");

/** The texts the diligence view shows when Ralph marks them for diligence, in this order. */
const DILIGENCE_TEXTS: MaterialName[] = ["summary", "overview", "memo", "qa", "bio"];

const LINK = "text-cta-blue font-medium underline-offset-4 hover:underline";

/**
 * Diligence (Engagement Method FR-20, FR-25). Spaarke opens diligence for an
 * engagement when both sides agree to take that step; until then, and after
 * it closes, this view explains it and reads nothing. Once open, it lists the
 * approved diligence material and files, after `authorize` for the diligence
 * class of the participant's own engagement. Each file link goes through
 * /api/investor/diligence, which asks again, so a link kept from before is
 * refused once diligence closes.
 */
export default async function InvestorDiligence() {
  const gate = await investorGate();
  if (!gate.ws) return gate.page;
  const { actor, view, lab } = gate.ws;

  const open = isDiligenceOpen(actor.engagement) && (await authorizeAudited(actor, "read", ownDiligence(actor)));
  if (!open) {
    const closed = Boolean(actor.engagement.diligence?.closedAt);
    return (
      <>
        <ViewHeader
          id="diligence-h"
          title="Diligence"
          lead="When you and Ralph agree to go further, Spaarke opens diligence for your firm. The detailed materials and files then appear here."
        />
        <div className={NOT_YET}>
          <p>
            {closed ? "Diligence is closed for now." : "Diligence is not open yet."} Everything else in your workspace stays available in
            the meantime.
          </p>
          <p className="mt-3">
            <Link href={INVESTOR_ROUTES.meet} className={LINK}>
              Talk with Ralph about next steps
            </Link>
          </p>
        </div>
        <PageNote disclaimer={view.material.disclaimer.text} />
      </>
    );
  }

  const slug = actor.access.campaign.slug;
  const [material, files] = await Promise.all([approvedMaterial(slug, "diligence"), listDiligenceFiles(slug)]);
  const texts = DILIGENCE_TEXTS.filter((n) => material[n].text.trim());
  const disclaimer = material.disclaimer.text.trim() || view.material.disclaimer.text;

  return (
    <>
      <ViewHeader
        id="diligence-h"
        title="Diligence"
        lead="Spaarke has opened diligence for your firm. The materials and files below are for the people in your engagement only."
      />

      {/* FR-27: the activation case is disclosed in the diligence area as well as the lab. */}
      {lab?.set.activationCase === "phased" && (
        <p role="note" className="border-line mt-8 max-w-3xl rounded-xl border bg-[#f6f6f4] px-4 py-3 text-[14px] leading-relaxed">
          {lab.set.disclosure ??
            "The Scenario Lab's figures phase services in over the months after each launch, rather than activating them in full at launch. Figures will differ from materials that assumed immediate activation."}{" "}
          <Link href={INVESTOR_ROUTES.lab} className={LINK}>
            Open the Scenario Lab
          </Link>
        </p>
      )}

      <section id="files" aria-labelledby="files-h" className={SECTION}>
        <h2 id="files-h" className={H2}>
          Files
        </h2>
        {files.length ? (
          <ul className="border-line mt-6 divide-y divide-black/10 rounded-2xl border bg-white">
            {files.map((f) => (
              <li key={f.name} className="flex flex-wrap items-baseline justify-between gap-2 p-4 sm:px-6">
                <a href={`/api/investor/diligence?f=${encodeURIComponent(f.name)}`} className={`${LINK} [overflow-wrap:anywhere]`} rel="noreferrer">
                  {f.name}
                </a>
                <span className="text-fg-low text-[13px] tabular-nums">{formatSize(f.size)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={NOT_YET}>The files will be here shortly.</p>
        )}
        <p className="text-fg-low mt-3 text-[13px]">Each link opens for a few minutes; select it again if it has run out.</p>
      </section>

      {texts.map((n) => (
        <section key={n} id={`d-${n}`} aria-labelledby={`d-${n}-h`} className={SECTION}>
          <h2 id={`d-${n}-h`} className={H2}>
            {MATERIAL_INFO[n].label}
          </h2>
          <Markdown text={material[n].text} className="mt-6" />
        </section>
      ))}

      <PageNote disclaimer={disclaimer} />
    </>
  );
}
