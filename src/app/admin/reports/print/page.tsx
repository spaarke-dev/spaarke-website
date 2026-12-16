import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canSeeInvestor, requireAdmin } from "@/lib/market/auth";
import { calculate, INVESTOR_V5_ENGINE_VERSION } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { versionLabel } from "@/lib/scenario/versions";
import { isPrintMode, PRINT_MODE_LABELS, PRINT_MODES, type PrintMode } from "@/lib/reports/print-plan";
import { PrintAnalysis } from "@/components/reports/print/PrintAnalysis";
import { PrintButton } from "@/components/reports/print/PrintButton";
import { staffPrint } from "./staff-print";
import { SYNTHETIC_STAFF_INVESTMENT, syntheticDownside } from "@/lib/reports/r6/fixture";
import "@/components/reports/print/print-analysis.css";
import "@/components/reports/print/print-report.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Print Analysis preview", robots: { index: false, follow: false } };

/**
 * Staff preview of Print Analysis (BP-03 task 050): the three modes on the
 * synthetic test inputs, printed as staff: the staff-only R6 pages (decision
 * M6) come from the staff registry over the synthetic staff investment
 * fixture and a weaker downside run. Nothing is stored. Admins
 * with the investor role only; anyone else gets a 404.
 */
export default async function PrintAnalysisPreviewPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const access = await requireAdmin("/admin/reports/print");
  if (access.status !== "ok") return null;
  if (!canSeeInvestor(access.principal)) notFound();
  const q = await searchParams;
  const mode: PrintMode = isPrintMode(q.mode) ? q.mode : "standard";
  const result = calculate(syntheticV5);
  const staff = staffPrint(SYNTHETIC_STAFF_INVESTMENT, result, calculate(syntheticDownside(syntheticV5)));

  return (
    <div>
      <div className="no-print border-line mb-6 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <nav aria-label="Print modes" className="flex flex-wrap items-center gap-2 text-[14px]">
          <Link href="/admin/reports/preview" className="text-fg-mid mr-2 hover:underline">
            Renderer preview
          </Link>
          {PRINT_MODES.map((m) => (
            <Link
              key={m}
              href={`/admin/reports/print?mode=${m}`}
              aria-current={m === mode ? "page" : undefined}
              className={`rounded-full border px-3 py-1 ${m === mode ? "border-black bg-black text-white" : "border-line-strong hover:border-black"}`}
            >
              {PRINT_MODE_LABELS[m]}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <span className="text-fg-mid text-[14px]">Synthetic test inputs, not Spaarke&apos;s assumptions. Not stored.</span>
          <PrintButton />
        </div>
      </div>
      <PrintAnalysis
        mode={mode}
        viewer="staff"
        result={result}
        staff={staff}
        inputs={syntheticV5}
        scenarioLabel="Synthetic test scenario"
        selections={[]}
        versionLine={versionLabel(INVESTOR_V5_ENGINE_VERSION)}
        asOf={new Date().toISOString().slice(0, 10)}
      />
    </div>
  );
}
