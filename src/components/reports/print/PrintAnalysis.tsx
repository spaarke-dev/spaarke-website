import type { ReactNode } from "react";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { CATALOG, type WizardStep } from "@/lib/scenario/catalog";
import { reportById } from "@/lib/reports/registry";
import { INVESTOR_REPORTS } from "@/lib/reports/reports";
import {
  INVESTMENT_REPORT_ID,
  printPlan,
  resolvePrintExhibit,
  resolvePrintTable,
  PRINT_MODE_LABELS,
  PRINT_TITLE,
  type PrintEntry,
  type PrintMode,
  type PrintPin,
  type PrintReportPin,
  type PrintTablePin,
  type PrintViewer,
} from "@/lib/reports/print-plan";
import type { DataTableDef, ExhibitDef } from "@/lib/reports/types";
import { allInvestorFieldsV5 } from "@/components/scenario/investor/views-v5";
import { ExhibitView, exhibitIdentity, RENDERER_VERSION } from "../ExhibitView";
import { SummaryDashboard } from "../SummaryDashboard";
import { scenarioCaseName } from "@/lib/reports/executive-overview";
import { PrintDataTable } from "./PrintDataTable";
import { PrintReport } from "./PrintReport";

/**
 * Print Analysis (BP-03 task 050): "Spaarke Investment Economics: Scenario
 * Analysis" in the Executive, Standard or Detailed mode, composed from the
 * registry's exhibits for one engine result (print-plan.ts decides which).
 *
 * The four levels of the drill-down (task 105): the R0 executive dashboard
 * (SummaryDashboard in its static print form), the reports (R1 to R5 as
 * publication chapters of their on-screen Analysis, PrintReport; R6's
 * exhibits for staff), their registered data tables (PrintDataTable), and
 * the assumptions, methodology, dependencies and qualifications.
 *
 * Every figure comes from the exhibits' and tables' own selections;
 * this module formats an assumption's value for the register and computes
 * nothing else (NFR-01). No hooks, no browser APIs, no client directive: it
 * renders on the server and in `react-dom/server`, so the stored print and
 * its reprint render the same markup.
 *
 * Each page carries the scenario label, the version line and the snapshot id
 * when there is one; printed, the page margin adds the page number (see the
 * stylesheet, print-analysis.css). R6 prints for staff only (decision M6).
 */

type R = InvestorV5Outputs;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyExhibit = ExhibitDef<any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTable = DataTableDef<any>;

export type PrintSelection = { axis: string; label: string };

export type PrintAnalysisProps = {
  mode: PrintMode;
  viewer: PrintViewer;
  /** The engine result for exactly `inputs` (the stored snapshot's, verified). */
  result: R;
  inputs: InvestorV5Inputs;
  /** The scenario bar's option labels joined, as the lab shows them. */
  scenarioLabel: string;
  /** Each axis and the option chosen, for the cover. */
  selections: PrintSelection[];
  /** "Engine vXX | Model vXX". */
  versionLine: string;
  /** The snapshot's as-of date, e.g. 2026-12-13. */
  asOf: string;
  /** The stored print's snapshot id; absent on an unstored preview. */
  snapshotId?: string;
  /** The stored print's exhibits and versions, so a reprint renders what was printed. */
  pins?: readonly PrintPin[];
  /** The stored print's data tables and versions (absent on prints stored before task 105, which reprint without tables). */
  tablePins?: readonly PrintTablePin[];
  /** The stored print's chapter reports and versions (absent on prints stored before chapters, which reprint their exhibits). */
  reportPins?: readonly PrintReportPin[];
  /**
   * Staff-only R6 hook (decision M6): the staff registry's exhibits and their
   * results by engine id, built by a staff route (app/admin/reports/print/staff-print.ts).
   * Ignored unless `viewer` is staff. An exhibit without a result prints a
   * notice instead of figures.
   */
  staff?: StaffPrint;
};

export type StaffPrint = { exhibits: readonly AnyExhibit[]; results: Record<string, unknown>; tables?: readonly AnyTable[] };

const ACCENT = "#3d63c4";

/** CSS string content: quotes, backslashes and markup escaped, one line. */
export function cssString(s: string): string {
  return `"${s.replace(/[\r\n]+/g, " ").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/</g, "\\3c ")}"`;
}

/** The identity line on every page: scenario, version line, snapshot. */
export function identityLine(p: Pick<PrintAnalysisProps, "scenarioLabel" | "versionLine" | "snapshotId" | "asOf">): string {
  return [`Scenario: ${p.scenarioLabel}`, p.versionLine, p.snapshotId ? `Snapshot ${p.snapshotId}` : "Not stored (preview)", `As of ${p.asOf}`].join(" · ");
}

function resultFor(e: { engine: string }, result: R, staff: StaffPrint | undefined): unknown | null {
  if (e.engine === "investor-v5") return result;
  return staff?.results[e.engine] ?? null;
}

function Page({ id, heading, eyebrow, mode, identity, target, children }: { id: string; heading: string; eyebrow: string; mode: PrintMode; identity: string; target?: boolean; children: ReactNode }) {
  return (
    <section className="print-page" data-print-entry={id} aria-labelledby={`pa-${id}`}>
      <p className="print-running text-[12px] tracking-[0.08em] uppercase" style={{ color: ACCENT }}>
        Spaarke · Scenario Analysis · {PRINT_MODE_LABELS[mode]} · {eyebrow}
      </p>
      <div className="mt-1 mb-4 flex flex-wrap items-baseline gap-3 border-b border-black/15 pb-3">
        <h2 id={`pa-${id}`} className="font-display text-[24px] font-semibold tracking-[-0.01em]">
          {heading}
        </h2>
        {target && (
          <span className="rounded-full bg-[#fff1d6] px-2.5 py-0.5 text-[12px] font-semibold text-[#7a4a00]" data-print-target="">
            A target, not a result
          </span>
        )}
      </div>
      <div className="grid gap-4">{children}</div>
      <p className="print-identity border-line text-fg-mid mt-4 border-t pt-2 text-[12px]" data-print-identity="">
        {identity}
      </p>
    </section>
  );
}

function Cover({ p, entries, identity }: { p: PrintAnalysisProps; entries: PrintEntry[]; identity: string }) {
  const pages = entries.filter((e) => e.kind !== "cover");
  // One line per disclosure: drop any that a longer one already says ("not a forecast" inside "not a forecast or ...").
  const all = [...new Set(printedReports(entries).flatMap((r) => r.disclosures))];
  const stem = (d: string) => d.replace(/\.\s*$/, "");
  const disclosures = all.filter((d) => !all.some((o) => o !== d && o.startsWith(stem(d))));
  const rows: [string, string][] = [
    ["Mode", `${PRINT_MODE_LABELS[p.mode]} analysis`],
    ["Scenario", p.scenarioLabel],
    ...p.selections.map((s): [string, string] => [s.axis, s.label]),
    ["Model", p.versionLine],
    ["As of", p.asOf],
    ["Snapshot", p.snapshotId ?? "Not stored (preview)"],
    ["Renderer", `v${RENDERER_VERSION}`],
  ];
  return (
    <section className="print-page print-cover" data-print-entry="cover" aria-labelledby="pa-cover">
      <p className="text-[13px] font-semibold tracking-[0.12em] uppercase" style={{ color: ACCENT }}>
        Spaarke
      </p>
      <h1 id="pa-cover" className="font-display mt-2 max-w-4xl text-[40px] leading-tight font-semibold tracking-[-0.02em]">
        {PRINT_TITLE}
      </h1>
      <dl className="mt-8 grid max-w-3xl grid-cols-[10rem_minmax(0,1fr)] gap-x-6 gap-y-2 text-[15px]" data-print-cover="">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-fg-mid">{k}</dt>
            <dd className="m-0 font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <h2 className="font-display mt-8 text-[17px] font-semibold">Contents</h2>
      <ol className="mt-2 grid list-decimal gap-x-10 gap-y-1 pl-5 text-[14px] sm:grid-cols-2">
        {pages.map((e) => (
          <li key={e.key}>{entryHeading(e)}</li>
        ))}
      </ol>
      {disclosures.length > 0 && (
        <>
          <h2 className="font-display mt-8 text-[17px] font-semibold">Disclosures</h2>
          <ul className="text-fg-mid mt-2 list-disc space-y-1 pl-5 text-[13px] leading-relaxed">
            {disclosures.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </>
      )}
      <p className="print-identity border-line text-fg-mid mt-8 border-t pt-2 text-[12px]" data-print-identity="">
        {identity}
      </p>
    </section>
  );
}

function entryHeading(e: PrintEntry): string {
  switch (e.kind) {
    case "cover":
      return PRINT_TITLE;
    case "dashboard":
      return DASHBOARD_HEADING;
    case "exhibit":
    case "table":
    case "report":
      return e.heading;
    case "methodology":
      return "Methodology and disclosures";
    case "assumptions":
      return "Assumptions register";
    case "dependencies":
      return "Dependencies and qualifications";
  }
}

const DASHBOARD_HEADING = "Executive Financial Summary";

/** The reports whose exhibits the print shows, in report order. */
function printedReports(entries: PrintEntry[]) {
  const ids = new Set(entries.flatMap((e) => (e.kind === "dashboard" ? ["summary"] : e.kind === "exhibit" || e.kind === "table" || e.kind === "report" ? [e.reportId] : [])));
  const investor = INVESTOR_REPORTS.filter((r) => ids.has(r.reportId) && r.reportId !== INVESTMENT_REPORT_ID);
  const r6 = ids.has(INVESTMENT_REPORT_ID) ? [reportById(INVESTMENT_REPORT_ID)].filter((r) => r !== null) : [];
  return [...investor, ...r6];
}

function Methodology({ entries }: { entries: PrintEntry[] }) {
  return (
    <div className="grid gap-5">
      {printedReports(entries).map((r) => (
        // Not a landmark: its title repeats the report page's own heading.
        <div key={r.reportId} className="keep" data-methodology={r.reportId}>
          <h3 className="text-[16px] font-semibold">
            {r.title}
          </h3>
          <p className="text-fg-mid mt-1 text-[14px] leading-relaxed">{r.methodology}</p>
          {r.disclosures.length > 0 && (
            <ul className="text-fg-mid mt-1.5 list-disc space-y-1 pl-5 text-[13px] leading-relaxed">
              {r.disclosures.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

const FAMILIES: { step: WizardStep; title: string }[] = [
  { step: 2, title: "Member economics and the quote" },
  { step: 3, title: "Delivery economics" },
  { step: 4, title: "Scale and execution" },
  { step: 5, title: "Capital, billing and funding" },
  { step: "advanced", title: "Further assumptions" },
];

const FIELDS = new Map(allInvestorFieldsV5.map((f) => [f.key as string, f]));

/** An input as entered: no rounding beyond four decimals, no unit arithmetic. */
const plainNumber = (n: number) => (Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: 4 }) : "N/A");

/** The register: every assumption the lab shows, by family, with this scenario's value. */
export function assumptionRegister(inputs: InvestorV5Inputs): { title: string; rows: { key: string; label: string; value: string; unit: string; definition: string }[] }[] {
  const entries = CATALOG.filter((e) => FIELDS.has(e.id) && e.reports.some((r) => r !== INVESTMENT_REPORT_ID));
  return FAMILIES.map((fam) => ({
    title: fam.title,
    rows: entries
      .filter((e) => e.wizardStep === fam.step)
      .map((e) => {
        const f = FIELDS.get(e.id)!;
        return { key: e.id, label: f.label, value: plainNumber(inputs[e.id]), unit: f.unit || e.unit || "", definition: e.definition };
      }),
  })).filter((g) => g.rows.length > 0);
}

function Assumptions({ inputs }: { inputs: InvestorV5Inputs }) {
  return (
    <div className="grid gap-5">
      {assumptionRegister(inputs).map((g, i) => (
        <section key={g.title} aria-labelledby={`pa-a-${i}`}>
          <h3 id={`pa-a-${i}`} className="text-[16px] font-semibold">
            {g.title}
          </h3>
          <table className="mt-2 w-full border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#f6f6f4]">
                <th scope="col" className="text-fg-mid px-2.5 py-2 text-left font-medium">Assumption</th>
                <th scope="col" className="text-fg-mid px-2.5 py-2 text-right font-medium">Value</th>
                <th scope="col" className="text-fg-mid px-2.5 py-2 text-left font-medium">Unit</th>
                <th scope="col" className="text-fg-mid px-2.5 py-2 text-left font-medium">Definition</th>
              </tr>
            </thead>
            <tbody>
              {g.rows.map((r) => (
                <tr key={r.key} className="border-line border-b last:border-b-0" data-assumption={r.key}>
                  <th scope="row" className="px-2.5 py-1.5 text-left align-top font-normal">{r.label}</th>
                  <td className="px-2.5 py-1.5 text-right align-top whitespace-nowrap tabular-nums">{r.value}</td>
                  <td className="text-fg-mid px-2.5 py-1.5 align-top whitespace-nowrap">{r.unit}</td>
                  <td className="text-fg-mid px-2.5 py-1.5 align-top">{r.definition}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}

/** Everything the printed exhibits and tables of each report depend on, and their qualifications. */
export function printDependencies(entries: readonly PrintEntry[], staff?: StaffPrint) {
  const defsOf = (reportId: string) => {
    const exhibits = entries.flatMap((e) =>
      e.kind === "dashboard" && reportId === "summary"
        ? e.exhibits.map((p) => resolvePrintExhibit(p.exhibitId, p.version))
        : e.kind === "exhibit" && e.reportId === reportId
          ? [resolvePrintExhibit(e.exhibitId, e.version, staff?.exhibits)]
          : // A chapter reads the exhibits its report lists.
            e.kind === "report" && e.reportId === reportId
            ? (reportById(reportId)?.exhibits ?? []).map((id) => resolvePrintExhibit(id, undefined))
            : [],
    );
    const tables = entries.flatMap((e) => (e.kind === "table" && e.reportId === reportId ? [resolvePrintTable(e.tableId, e.version, staff?.tables)] : []));
    return { exhibits: exhibits.filter((x) => x !== null), tables: tables.filter((x) => x !== null) };
  };
  return printedReports([...entries]).map((r) => {
    const { exhibits, tables } = defsOf(r.reportId);
    const deps = [...exhibits.map((e) => e.dependsOn), ...tables.map((t) => t.dependsOn)];
    const parameters = [...new Set(deps.flatMap((d) => d.parameters))].map((id) => FIELDS.get(id)?.label ?? id);
    const outputs = [...new Set(deps.flatMap((d) => d.outputs))];
    const qualifications = [...new Set([...exhibits.flatMap((e) => e.qualifications), ...tables.flatMap((t) => t.notes)])];
    return { reportId: r.reportId, title: r.title, parameters: [...new Set(parameters)], outputs, qualifications };
  });
}

function Dependencies({ entries, staff }: { entries: PrintEntry[]; staff?: StaffPrint }) {
  return (
    <div className="grid gap-5">
      {printDependencies(entries, staff).map((d) => (
        <div key={d.reportId} className="keep" data-dependencies={d.reportId}>
          <h3 className="text-[16px] font-semibold">{d.title}</h3>
          <dl className="mt-1 grid grid-cols-[12rem_minmax(0,1fr)] gap-x-4 gap-y-1 text-[13px] leading-relaxed">
            <dt className="text-fg-mid">Assumptions it depends on</dt>
            <dd className="m-0">{d.parameters.join(", ") || "None"}</dd>
            <dt className="text-fg-mid">Engine outputs</dt>
            <dd className="m-0 break-words">{d.outputs.join(", ") || "None"}</dd>
          </dl>
          {d.qualifications.length > 0 && (
            <ul className="text-fg-mid mt-1.5 list-disc space-y-1 pl-5 text-[13px] leading-relaxed">
              {d.qualifications.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * The running header and footer (Ralph, 2026-12-16). The pages have no margin, so the browser prints none of
 * its own date, title, address or page count; these two lines, fixed in print, repeat on every sheet instead.
 * Hidden on screen and from assistive technology (the cover and each page carry the same identity).
 */
function Running({ identity, scenarioLabel }: { identity: string; scenarioLabel: string }) {
  return (
    <>
      <div className="pa-running pa-running-head" aria-hidden="true" data-print-running="head">
        <span>{PRINT_TITLE}</span>
        <span>{scenarioLabel}</span>
      </div>
      <div className="pa-running pa-running-foot" aria-hidden="true" data-print-running="foot">
        <span>{identity}</span>
        <span>Illustrative scenario, not a forecast</span>
      </div>
    </>
  );
}

export function PrintAnalysis(p: PrintAnalysisProps) {
  const staff = p.viewer === "staff" ? p.staff : undefined;
  const entries = printPlan(p.mode, p.viewer, p.pins, staff?.exhibits, { tablePins: p.tablePins, reportPins: p.reportPins, staffTables: staff?.tables });
  const identity = identityLine(p);
  const base = { scenarioLabel: p.scenarioLabel, asOf: p.asOf, versionLine: p.versionLine, ...(p.snapshotId ? { snapshotId: p.snapshotId } : {}) };
  return (
    <article id="print-analysis" data-print-mode={p.mode} data-print-viewer={p.viewer} data-tone="light" className="text-fg bg-white">
      <Running identity={identity} scenarioLabel={p.scenarioLabel} />
      {entries.map((entry) => {
        switch (entry.kind) {
          case "cover":
            return <Cover key="cover" p={p} entries={entries} identity={identity} />;
          case "methodology":
            return (
              <Page key={entry.key} id={entry.key} heading="Methodology and disclosures" eyebrow="Appendix" mode={p.mode} identity={identity}>
                <Methodology entries={entries} />
              </Page>
            );
          case "dependencies":
            return (
              <Page key={entry.key} id={entry.key} heading="Dependencies and qualifications" eyebrow="Appendix" mode={p.mode} identity={identity}>
                <p className="text-fg-mid text-[14px]">For each report, the assumptions and engine outputs its printed exhibits and tables read, and the qualifications that apply.</p>
                <Dependencies entries={entries} staff={staff} />
              </Page>
            );
          case "dashboard": {
            // Block F: staff see the R6 exhibits the host passed; everyone else the labeled "not yet available" panel.
            const r6 = staff && staff.exhibits.length > 0 ? { exhibits: staff.exhibits, result: staff.results[staff.exhibits[0].engine] } : null;
            return (
              <Page key={entry.key} id={entry.key} heading={DASHBOARD_HEADING} eyebrow="Summary" mode={p.mode} identity={identity}>
                <div data-print-dashboard="" data-print-exhibits={entry.exhibits.map((x) => `${x.exhibitId}@${x.version}`).join(" ")}>
                  <SummaryDashboard result={p.result} audience={p.viewer === "staff" ? "staff" : "investor"} hrefFor={() => ""} staff={r6} headingLevel={3} identity={base} caseName={scenarioCaseName(p.scenarioLabel)} print />
                </div>
              </Page>
            );
          }
          case "table": {
            const t = resolvePrintTable(entry.tableId, entry.version, staff?.tables);
            if (!t) return null;
            const r = resultFor(t, p.result, staff);
            const id = entry.key.replace(/[^a-z0-9-]/gi, "-");
            const eyebrow = entry.staffOnly ? "Staff only" : `${entry.section === "main" ? "" : "Data table · "}${reportById(entry.reportId)?.title ?? ""}`;
            return (
              <Page key={entry.key} id={id} heading={entry.heading} eyebrow={eyebrow} mode={p.mode} identity={identity}>
                {r === null ? <p className="text-fg-mid rounded-xl bg-[#f6f6f4] px-3 py-2.5 text-[14px]">The figures for this table are not part of this print.</p> : <PrintDataTable table={t} result={r} />}
              </Page>
            );
          }
          case "report":
            return <PrintReport key={entry.key} reportId={entry.reportId} result={p.result} identity={base} entryKey={entry.key} />;
          case "assumptions":
            return (
              <Page key={entry.key} id={entry.key} heading="Assumptions register" eyebrow="Appendix" mode={p.mode} identity={identity}>
                <p className="text-fg-mid text-[14px]">Every assumption behind this analysis, as the scenario sets it.</p>
                <Assumptions inputs={p.inputs} />
              </Page>
            );
          case "exhibit": {
            const e = resolvePrintExhibit(entry.exhibitId, entry.version, staff?.exhibits);
            if (!e) return null;
            const r = resultFor(e, p.result, staff);
            const id = entry.key.replace(/[^a-z0-9-]/gi, "-");
            const eyebrow = entry.staffOnly ? "Staff only" : entry.section === "schedules" ? "Schedule" : entry.section === "supporting" ? "Supporting exhibit" : (reportById(entry.reportId)?.title ?? "");
            return (
              <Page key={entry.key} id={id} heading={entry.heading} eyebrow={eyebrow} mode={p.mode} identity={identity} target={entry.target}>
                <div data-print-exhibit={entry.exhibitId} data-print-variant={entry.variant}>
                  {r === null ? (
                    <p className="text-fg-mid rounded-xl bg-[#f6f6f4] px-3 py-2.5 text-[14px]">The figures for this exhibit are not part of this print.</p>
                  ) : (
                    <ExhibitView exhibit={e} result={r} variant={entry.variant} headingLevel={3} identity={exhibitIdentity(e, base)} />
                  )}
                </div>
              </Page>
            );
          }
        }
      })}
    </article>
  );
}
