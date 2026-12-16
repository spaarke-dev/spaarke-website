import Link from "next/link";
import { investorGate, investorMetadata } from "@/components/engagement/investor-gate";
import { NOT_YET } from "@/components/engagement/investor-sections";
import { PrintAnalysis } from "@/components/reports/print/PrintAnalysis";
import { PrintButton } from "@/components/reports/print/PrintButton";
import { axisChoices } from "@/components/scenario/investor/shell-state";
import { getPrintSnapshot } from "@/lib/scenario/store";
import { versionLabel } from "@/lib/scenario/versions";
import { openPrintSnapshot, PRINT_REFUSALS } from "@/lib/reports/print-snapshot";
import { PRINT_MODE_LABELS } from "@/lib/reports/print-plan";
import { printSelections } from "@/lib/reports/print-selections";
import "@/components/reports/print/print-analysis.css";
import "@/components/reports/print/print-report.css";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Scenario Analysis");

const BACK = "/investor/lab";

function Refusal({ message }: { message: string }) {
  return (
    <div className="pt-8">
      <h1 className="font-display text-[32px] leading-tight font-medium tracking-[-0.02em]">Scenario Analysis</h1>
      <p role="alert" className={NOT_YET}>
        {message}
      </p>
      <p className="mt-4 text-[15px]">
        <Link href={BACK} className="font-medium text-[#2f4fb8] underline underline-offset-2">
          Back to the Scenario Lab
        </Link>
      </p>
    </div>
  );
}

/**
 * A stored Print Analysis (BP-03 tasks 050 and 051), by snapshot id
 * (`?snapshot=`). The participant's own print only, inside their engagement
 * (the store's scoping). The stored snapshot is verified first: its inputs
 * must hash to its input hash and recalculate, on the engine it was printed
 * with, to its output hash; otherwise the page says so and shows no figures.
 * It then renders in the mode, exhibit versions and renderer it was printed
 * with, so a reprint is identical. R6 never prints here (decision M6).
 */
export default async function InvestorPrintAnalysis({ searchParams }: { searchParams: Promise<{ snapshot?: string; print?: string }> }) {
  const q = await searchParams;
  const gate = await investorGate();
  if (!gate.ws) return gate.page;
  const { actor, lab } = gate.ws;
  if (!lab || lab.edition !== "v5") return <Refusal message="Print Analysis opens once Spaarke publishes the current model." />;

  const owner = { programSlug: actor.access.campaign.slug, engagementId: actor.engagement.id, contactId: actor.access.member.contactId, authorName: "" };
  const id = typeof q.snapshot === "string" ? q.snapshot : "";
  const stored = id ? await getPrintSnapshot(owner, lab.engine, id).catch(() => null) : null;
  if (!stored) return <Refusal message={PRINT_REFUSALS.missing} />;
  // Verified before anything renders: same engine, inputs and outputs that hash as stored.
  const opened = openPrintSnapshot(stored);
  if (!opened.ok) return <Refusal message={opened.message} />;
  const choices = axisChoices({ inputs: lab.set.inputs, profiles: lab.set.profiles ?? [], scenarios: lab.set.scenarios ?? [], investmentCases: lab.set.investmentCases ?? [] }, "investor");
  // As the lab names it (owner, 2026-12-14): the case, with no segment, method or firm mix option.
  const { scenarioLabel, selections } = printSelections(
    choices.filter((c) => c.axis !== "profile"),
    stored.selection,
  );
  const mode = stored.print.mode;

  return (
    <div className="pt-6">
      <div className="no-print border-line mb-6 flex flex-wrap items-center justify-between gap-3 border-b pb-4 print:hidden">
        <Link href={BACK} className="text-fg-mid text-[14px] hover:underline">
          Back to the Scenario Lab
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-fg-mid text-[14px]">
            {PRINT_MODE_LABELS[mode]} analysis, snapshot {stored.snapshotId}. Letter; choose Save as PDF in the print dialog.
          </span>
          <PrintButton auto={q.print === "1"} closeHref={BACK} />
        </div>
      </div>
      <PrintAnalysis
        mode={mode}
        viewer="investor"
        result={opened.result}
        inputs={opened.inputs}
        scenarioLabel={scenarioLabel}
        selections={selections}
        versionLine={versionLabel(stored.engineVersion, { modelVersion: stored.modelVersion ?? undefined })}
        asOf={stored.asOf.slice(0, 10)}
        snapshotId={stored.snapshotId}
        pins={stored.print.exhibits}
        tablePins={stored.print.tables}
        reportPins={stored.print.reports}
      />
    </div>
  );
}
