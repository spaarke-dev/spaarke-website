import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/market/auth";
import { staffCanReadPlans } from "@/lib/plan/access";
import { isMarketConfigured } from "@/lib/market/tables";
import { ComparabilityError } from "@/lib/plan/compare";
import { printSections, type PrintTable } from "@/lib/plan/print";
import { loadResultSet, type PlanResultSet } from "@/lib/plan/results";
import { PlanStoreError } from "@/lib/plan/store";
import type { Cell } from "@/lib/plan/reports";
import { ExhibitView, exhibitIdentity } from "@/components/reports/ExhibitView";
import { networkAnnualRevenue } from "@/lib/reports/exhibits/network-annual-revenue";
import { planNetworkSource } from "@/lib/plan/exhibit-sources";
import { PrintButton } from "./PrintButton";
import "./report.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Business plan report", robots: { index: false, follow: false } };

/**
 * The printable executive and financial report (BP-01 FR-58, task 058) for a
 * saved version and scenario (?version=N&scenario=id). The server recalculates
 * the saved inputs; staff save the page as PDF from the browser's print
 * dialog. Admins with the investor role only; anyone else gets a 404.
 */
export default async function PlanReportPage({ params, searchParams }: { params: Promise<{ planId: string }>; searchParams: Promise<{ version?: string; scenario?: string }> }) {
  const { planId } = await params;
  const q = await searchParams;
  const access = await requireAdmin(`/admin/plan/${encodeURIComponent(planId)}/report`);
  if (access.status !== "ok") return null;
  if (!isMarketConfigured() || !(await staffCanReadPlans(access.principal))) notFound();
  const version = q.version === undefined ? undefined : Number(q.version);
  if (version !== undefined && !Number.isInteger(version)) notFound();

  let set: PlanResultSet;
  try {
    set = await loadResultSet(planId, { version, scenarioId: q.scenario });
  } catch (err) {
    if (err instanceof PlanStoreError && (err.code === "NOT_FOUND" || err.code === "INVALID")) notFound();
    if (err instanceof ComparabilityError) {
      return (
        <p role="alert" className="rounded-lg border border-[#e6b4b4] bg-[#fdf2f2] px-4 py-3 text-sm">
          {err.message}
        </p>
      );
    }
    throw err;
  }
  const sections = printSections(set);
  // Shared library exhibit (BP-03 task 013): the same definition the lab renders, fed from this plan.
  const growth = {
    exhibit: networkAnnualRevenue,
    result: planNetworkSource(set.result),
    identity: exhibitIdentity(networkAnnualRevenue, {
      scenarioLabel: `${set.plan.name}, version ${set.plan.version}, ${set.scenario?.label ?? "base"} scenario`,
      asOf: set.generatedAt.slice(0, 10),
      versionLine: `Plan input hash ${set.plan.inputHash.slice(0, 12)}`,
    }),
  };
  const back = `/admin/plan/${encodeURIComponent(planId)}`;

  return (
    <article id="plan-report" className="space-y-8 text-[13px]">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-line-strong pb-4">
        <Link href={back} className="text-sm text-fg-mid hover:underline">
          Back to the plan
        </Link>
        <div className="flex items-center gap-3">
          <span className="text-sm text-fg-mid">Landscape, one section per page. Choose Save as PDF in the print dialog.</span>
          <PrintButton />
        </div>
      </div>

      <header className="keep space-y-1">
        <p className="text-[12px] uppercase tracking-wide text-fg-mid">Spaarke business plan</p>
        <h1 className="text-2xl font-semibold">{set.plan.name}</h1>
        <p className="text-fg-mid">
          Version {set.plan.version}, {set.plan.locked ? "locked reference" : set.plan.status}, {set.scenario?.label ?? "base"} scenario. USD thousands. Generated {set.generatedAt.slice(0, 16).replace("T", " ")} UTC from input hash {set.plan.inputHash.slice(0, 12)}.
        </p>
      </header>

      {sections.map((s) => (
        <section key={s.id} className="section space-y-4" aria-labelledby={`sec-${s.id}`}>
          <h2 id={`sec-${s.id}`} className="text-lg font-semibold">
            {s.title}
          </h2>
          {s.intro ? <p className="text-fg-mid">{s.intro}</p> : null}
          {s.id === "summary" ? <ExhibitView {...growth} variant="exhibit" /> : null}
          {s.tables.map((t) => (
            <ReportTableView key={t.id} table={t} />
          ))}
        </section>
      ))}
    </article>
  );
}

// Row labels and column headers whose numbers are months, versions, rates or counts, not amounts.
const NOT_AMOUNT = /^month$|^month of |^first month |from month$|^rate|^version$|^parent version$|^failing checks$/i;

const amount = (v: number) => {
  const r = Math.round(v);
  if (r === 0) return "–";
  return r < 0 ? `(${Math.abs(r).toLocaleString("en-US")})` : r.toLocaleString("en-US");
};
const plain = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 2 });

function cellText(table: PrintTable, row: Cell[], col: number): string {
  const v = row[col];
  if (v === null || v === undefined) return "";
  if (typeof v !== "number") return v;
  const asAmount = table.amounts && !NOT_AMOUNT.test(table.columns[col] ?? "") && !NOT_AMOUNT.test(String(row[0] ?? ""));
  return asAmount ? amount(v) : plain(v);
}

function ReportTableView({ table }: { table: PrintTable }) {
  // A short table stays on one page; a long one breaks between rows and repeats its header.
  const keep = table.rows.length <= 30 ? "keep" : "";
  const wide = table.columns.length > 8;
  // A column that holds mostly numbers is right-aligned, its header and text cells too.
  const right = table.columns.map((_, c) => {
    if (c === 0) return false;
    const nums = table.rows.filter((r) => typeof r[c] === "number").length;
    const texts = table.rows.filter((r) => typeof r[c] === "string" && r[c] !== "").length;
    return nums > 0 && nums >= texts;
  });
  return (
    <div className={`${keep} space-y-1.5`}>
      <h3 className="text-[14px] font-medium">{table.title}</h3>
      {table.note ? <p className="text-[12px] text-fg-mid">{table.note}</p> : null}
      <div role="region" aria-label={`${table.title}, scrolls sideways`} tabIndex={0} className="wrap -mx-1 overflow-x-auto px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">
        <table className={wide ? "min-w-[900px] tabular-nums" : "tabular-nums"}>
          <thead>
            <tr>
              {table.columns.map((c, i) => (
                <th key={i} scope="col" className={`border-b border-line-strong px-2 py-1 text-[12px] font-medium text-fg-mid ${right[i] ? "text-right" : "text-left"}`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r, ri) => (
              <tr key={ri} className="border-b border-line">
                {r.map((_, ci) =>
                  ci === 0 ? (
                    <th key={ci} scope="row" className="px-2 py-1 text-left font-normal">
                      {cellText(table, r, ci)}
                    </th>
                  ) : (
                    <td key={ci} className={`px-2 py-1 ${right[ci] ? "text-right" : "text-left"}`}>
                      {cellText(table, r, ci)}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
