import Link from "next/link";
import { INVESTOR_ROUTES } from "@/components/engagement/investor-workspace";
import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { NOT_YET, ViewHeader } from "@/components/engagement/investor-sections";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Diligence");

/**
 * Diligence (Engagement Method FR-20, FR-25). Spaarke opens diligence for an
 * engagement when both sides agree to take that step; until then this view
 * explains it. The materials and files arrive with task 014, each read
 * through `authorize` with the diligence class.
 */
export default async function InvestorDiligence() {
  const gate = await investorGate();
  if (!gate.ws) return gate.page;
  return (
    <>
      <ViewHeader
        id="diligence-h"
        title="Diligence"
        lead="When you and Ralph agree to go further, Spaarke opens diligence for your firm. The detailed materials and files then appear here."
      />
      <div className={NOT_YET}>
        <p>Diligence is not open yet. Everything else in your workspace stays available in the meantime.</p>
        <p className="mt-3">
          <Link href={INVESTOR_ROUTES.meet} className="text-cta-blue font-medium underline-offset-4 hover:underline">
            Talk with Ralph about next steps
          </Link>
        </p>
      </div>
      <PageNote />
    </>
  );
}
