import { createElement, type ReactNode } from "react";
import type { ExhibitDef, ExhibitIdentity, Unit, Variant } from "@/lib/reports/types";
import { formatUnit, NOT_AVAILABLE, PERIOD_LABELS, UNIT_LABELS } from "./format";
import { SvgChart, type ChartSeries } from "./SvgChart";

/**
 * The report renderers (BP-03 contract L3): one exhibit definition, four
 * variants. Card for tiles, exhibit for slides and print, interactive for the
 * labs' report pages, detailed for schedules and methodology. `performance` is defined in
 * the types and shows a placeholder until actuals arrive.
 *
 * The renderer computes nothing. It only calls the exhibit's selections
 * (`metrics[i].read`, `series[i].values`, `table.rows`, `conclusion`) on the
 * result it is given and formats what they return. No hooks, no browser APIs
 * and no client directive: it renders in Server Components, client
 * components and `react-dom/server` alike.
 */

/** Bumped when the layout of a rendered exhibit changes (a meaning change is an exhibit version, L1). */
export const RENDERER_VERSION = "1";

type Heading = 2 | 3 | 4;

export type ExhibitViewProps<R> = {
  exhibit: ExhibitDef<R>;
  result: R;
  variant: Variant;
  identity: ExhibitIdentity;
  /** The exhibit title's heading level; nested levels follow it. Default 3. */
  headingLevel?: Heading;
  /**
   * A host's presentation choices, never its data (Our Pitch, owner UAT
   * 2026-12-14): the title's type style, shorter tile labels by metric id,
   * whether the exhibit variant prints its data table, and where line labels
   * sit. Figures and series are unchanged; the identity footer can move to
   * the host (the lab's report (i), Ralph's UAT 2026-12-14).
   */
  presentation?: ExhibitPresentation;
};

export type ExhibitPresentation = {
  titleClassName?: string;
  metricLabels?: Record<string, string>;
  showTable?: boolean;
  lineLabels?: "auto" | "below";
  /** False: the host shows the identity line elsewhere (the lab's report (i)). Default true. */
  identityFooter?: boolean;
};

/** The identity a host passes, filled in with the exhibit's own id and version and this renderer's version. */
export function exhibitIdentity<R>(
  exhibit: ExhibitDef<R>,
  rest: { scenarioLabel: string; asOf: string; versionLine: string; snapshotId?: string },
): ExhibitIdentity {
  return { ...rest, exhibitId: exhibit.exhibitId, exhibitVersion: exhibit.version, rendererVersion: RENDERER_VERSION };
}

const frame = "border-line rounded-2xl border bg-white";
/** A heading at a level counted from the host's `headingLevel`, so headings never skip a level. */
function Hx({ level, className, children }: { level: number; className: string; children: ReactNode }) {
  return createElement(`h${Math.min(6, level)}`, { className }, children);
}

/** Everything the renderer shows, read once from the exhibit's selections. */
export function readExhibit<R>(exhibit: ExhibitDef<R>, result: R) {
  const metrics = exhibit.metrics.map((m) => {
    const value = m.read(result);
    return { id: m.metricId, label: m.label, unit: m.unit, period: m.period, analysis: m.analysis === true, text: value === null ? (m.empty ?? NOT_AVAILABLE) : m.format(value) };
  });
  const series: (ChartSeries & { unit: Unit })[] = exhibit.series.map((s) => ({ label: s.label, kind: s.kind, unit: s.unit, values: s.values(result) }));
  const rows = exhibit.table.rows(result).map((r) => ({ label: r.label, cells: r.cells.map((c) => (typeof c === "string" ? c : formatUnit(r.unit, c))) }));
  const width = rows.reduce((w, r) => Math.max(w, r.cells.length), 0);
  // Columns name the cells; a leading extra column names the row labels.
  const headers = exhibit.table.columns.length === width + 1 ? exhibit.table.columns : ["Measure", ...exhibit.table.columns];
  return { metrics, series, rows, headers, conclusion: exhibit.conclusion(result) };
}

export type ExhibitRead = ReturnType<typeof readExhibit>;

function MetricTiles({ metrics, compact = false }: { metrics: ExhibitRead["metrics"]; compact?: boolean }) {
  if (!metrics.length) return null;
  return (
    <dl className={`grid grid-cols-1 gap-3 ${compact ? "" : `min-[420px]:grid-cols-2 ${metrics.length % 3 === 0 ? "xl:grid-cols-3" : "xl:grid-cols-4"}`}`}>
      {metrics.map((m, i) => (
        <div key={m.id} className={`rounded-2xl p-4 ${i === 0 ? "bg-[#0a0a0a] text-white" : frame}`}>
          <dt className={`text-[13px] leading-snug ${i === 0 ? "text-white/80" : "text-fg-mid"}`}>{m.label}</dt>
          <dd className="font-display m-0 mt-1.5 break-words text-[clamp(22px,2vw,28px)] font-semibold tabular-nums tracking-[-0.02em]">
            {m.text}
          </dd>
          {compact && (
            <dd className={`m-0 mt-1 text-[12px] ${i === 0 ? "text-white/80" : "text-fg-mid"}`}>
              {PERIOD_LABELS[m.period]}, {UNIT_LABELS[m.unit]}
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}

/** The exhibit's data as a table: the accessible equivalent of every chart. */
function ExhibitTable({ caption, read, view }: { caption: string; read: ExhibitRead; view: string }) {
  return (
    <div
      role="region"
      // The view keeps the label unique when one page shows an exhibit in several variants.
      aria-label={`${caption}, ${view} view, scrolls sideways`}
      tabIndex={0}
      className="-mx-1 overflow-x-auto px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]"
    >
      <table className="w-full border-collapse text-[13px] tabular-nums">
        <caption className="text-fg-mid pb-2 text-left text-[13px]">{caption}</caption>
        <thead>
          <tr className="bg-[#f6f6f4]">
            {read.headers.map((h, i) => (
              <th key={`${h}-${i}`} scope="col" className={`text-fg-mid whitespace-nowrap px-2.5 py-2 font-medium ${i === 0 ? "text-left" : "text-right"}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {read.rows.map((r) => (
            <tr key={r.label} className="border-line border-b last:border-b-0">
              <th scope="row" className="text-fg whitespace-nowrap px-2.5 py-2 text-left font-normal">
                {r.label}
              </th>
              {r.cells.map((c, j) => (
                <td key={j} className="text-fg whitespace-nowrap px-2.5 py-2 text-right">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Chart<R>({ exhibit, read, compact = false, lineLabels }: { exhibit: ExhibitDef<R>; read: ExhibitRead; compact?: boolean; lineLabels?: "auto" | "below" }) {
  if (!read.series.length) return null;
  const span = exhibit.periods.length > 1 ? `, ${exhibit.periods[0]} to ${exhibit.periods[exhibit.periods.length - 1]}` : "";
  const label = `${exhibit.title}: ${read.series.map((s) => s.label).join(" and ")}${span}`;
  // Full-size charts carry data labels (report pages and their print); compact cards stay clean.
  return <SvgChart label={label} periods={exhibit.periods} series={read.series} unit={read.series[0].unit} compact={compact} dataLabels={!compact} lineLabels={lineLabels} />;
}

function Qualifications({ items, level }: { items: string[]; level: number }) {
  if (!items.length) return null;
  return (
    <section>
      <Hx level={level} className="text-fg text-[14px] font-medium">Qualifications</Hx>
      <ul className="text-fg-mid mt-1.5 list-disc space-y-1 pl-5 text-[13px] leading-relaxed">
        {items.map((q) => (
          <li key={q}>{q}</li>
        ))}
      </ul>
    </section>
  );
}

/** Scenario, exhibit id and version, renderer version, as-of and the version line, printed with every exhibit. */
export function IdentityFooter({ identity }: { identity: ExhibitIdentity }) {
  const parts = [
    `Scenario: ${identity.scenarioLabel}`,
    identity.snapshotId ? `Snapshot ${identity.snapshotId}` : null,
    `Exhibit ${identity.exhibitId} v${identity.exhibitVersion}`,
    `Renderer v${identity.rendererVersion}`,
    `As of ${identity.asOf}`,
    identity.versionLine,
  ].filter((p): p is string => Boolean(p));
  return (
    <footer className="border-line text-fg-mid mt-4 border-t pt-2 text-[12px] leading-relaxed" data-exhibit-identity="">
      {parts.map((p, i) => (
        <span key={p}>
          {i > 0 && " · "}
          {p}
        </span>
      ))}
    </footer>
  );
}

type Body<R> = { exhibit: ExhibitDef<R>; read: ExhibitRead; identity: ExhibitIdentity; level: Heading; presentation?: ExhibitPresentation };

function Shell<R>({ exhibit, read, identity, level, variant, presentation, children }: Body<R> & { variant: Variant; children: ReactNode }) {
  return (
    <section className={`${frame} min-w-0 p-4 md:p-5`} data-exhibit={exhibit.exhibitId} data-variant={variant}>
      <Hx level={level} className={presentation?.titleClassName ?? "text-fg text-[17px] font-semibold leading-snug"}>{exhibit.title}</Hx>
      <p className="text-fg-mid mt-1 text-[13px]">{exhibit.question}</p>
      <p className="text-fg mt-2 text-[14px] leading-relaxed">{read.conclusion}</p>
      {/* A clear gap between the text above and the visual below it. */}
      <div className="mt-7 space-y-4">{children}</div>
      {presentation?.identityFooter !== false && <IdentityFooter identity={identity} />}
    </section>
  );
}

/** Headline metrics and a compact chart; keeps period, unit and scenario label. */
function CardBody<R>(p: Body<R>) {
  return (
    <Shell {...p} variant="card">
      <p className="text-fg-mid text-[12px]">Scenario: {p.identity.scenarioLabel}</p>
      <MetricTiles metrics={p.read.metrics} compact />
      <Chart exhibit={p.exhibit} read={p.read} compact />
      <details className="text-[13px]">
        <summary className="text-fg cursor-pointer font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">
          Show the data
        </summary>
        <div className="mt-2">
          <ExhibitTable caption={`${p.exhibit.title}, data`} read={p.read} view="card" />
        </div>
      </details>
    </Shell>
  );
}

/** Slide-sized chart, data table and visible qualifications (decks, Print Analysis). */
function SlideBody<R>(p: Body<R>) {
  return (
    <Shell {...p} variant="exhibit">
      <MetricTiles metrics={p.read.metrics} />
      <Chart exhibit={p.exhibit} read={p.read} lineLabels={p.presentation?.lineLabels} />
      {p.presentation?.showTable !== false && <ExhibitTable caption={`${p.exhibit.title}, data`} read={p.read} view="exhibit" />}
      <Qualifications items={p.exhibit.qualifications} level={p.level + 1} />
    </Shell>
  );
}

/**
 * Chart and table at full width (the labs' report pages). The chart holds no
 * state: the host changes the scenario (on its Assumptions view) and passes
 * the new result.
 */
function InteractiveBody<R>(p: Body<R>) {
  return (
    <Shell {...p} variant="interactive">
      <MetricTiles metrics={p.read.metrics} />
      <Chart exhibit={p.exhibit} read={p.read} />
      <ExhibitTable caption={`${p.exhibit.title}, data`} read={p.read} view="interactive" />
      <Qualifications items={p.exhibit.qualifications} level={p.level + 1} />
    </Shell>
  );
}

/** Full table, methodology and qualifications (Business Plan, diligence). */
function DetailedBody<R>(p: Body<R>) {
  return (
    <Shell {...p} variant="detailed">
      <MetricTiles metrics={p.read.metrics} />
      <ExhibitTable caption={`${p.exhibit.title}, schedule`} read={p.read} view="detailed" />
      <section>
        <Hx level={p.level + 1} className="text-fg text-[14px] font-medium">Methodology</Hx>
        <p className="text-fg-mid mt-1.5 text-[13px] leading-relaxed">{p.exhibit.methodology}</p>
      </section>
      <Qualifications items={p.exhibit.qualifications} level={p.level + 1} />
    </Shell>
  );
}

function Unavailable<R>({ exhibit, identity, level, message }: { exhibit: ExhibitDef<R>; identity: ExhibitIdentity; level: Heading; message: string }) {
  return (
    <section className={`${frame} min-w-0 p-4 md:p-5`} data-exhibit={exhibit.exhibitId} data-variant="unavailable">
      <Hx level={level} className="text-fg text-[17px] font-semibold leading-snug">{exhibit.title}</Hx>
      <p className="text-fg-mid mt-2 rounded-xl bg-[#f6f6f4] px-3 py-2.5 text-[14px]">{message}</p>
      <IdentityFooter identity={identity} />
    </section>
  );
}

type VariantProps<R> = Omit<ExhibitViewProps<R>, "variant">;

function prepare<R>({ exhibit, result, identity, headingLevel = 3, presentation }: VariantProps<R>): Body<R> {
  // The footer always names what was actually rendered.
  const id: ExhibitIdentity = { ...identity, exhibitId: exhibit.exhibitId, exhibitVersion: exhibit.version, rendererVersion: RENDERER_VERSION };
  const read = readExhibit(exhibit, result);
  const labels = presentation?.metricLabels;
  const metrics = labels ? read.metrics.map((m) => (labels[m.id] ? { ...m, label: labels[m.id] } : m)) : read.metrics;
  return { exhibit, read: { ...read, metrics }, identity: id, level: headingLevel, presentation };
}

/** Headline metrics and a compact chart; keeps period, unit and scenario label. */
export const ExhibitCard = <R,>(p: VariantProps<R>) => <CardBody {...prepare(p)} />;
/** Slide-sized chart, data table and visible qualifications (decks, Print Analysis). */
export const ExhibitSlide = <R,>(p: VariantProps<R>) => <SlideBody {...prepare(p)} />;
/** Chart and table at full width; no chart state of its own. */
export const ExhibitInteractive = <R,>(p: VariantProps<R>) => <InteractiveBody {...prepare(p)} />;
/** Full table, methodology and qualifications. */
export const ExhibitDetailed = <R,>(p: VariantProps<R>) => <DetailedBody {...prepare(p)} />;

/** Renders an exhibit in one variant. */
export function ExhibitView<R>(props: ExhibitViewProps<R>) {
  const { exhibit, identity, variant, headingLevel = 3 } = props;
  const id: ExhibitIdentity = { ...identity, exhibitId: exhibit.exhibitId, exhibitVersion: exhibit.version, rendererVersion: RENDERER_VERSION };
  if (variant === "performance") {
    return (
      <Unavailable
        exhibit={exhibit}
        identity={id}
        level={headingLevel}
        message="The performance view, approved baseline against actuals, is not available yet. It arrives once actuals are imported."
      />
    );
  }
  if (!exhibit.variants.includes(variant)) {
    return <Unavailable exhibit={exhibit} identity={id} level={headingLevel} message={`This exhibit is not offered in the ${variant} view.`} />;
  }
  switch (variant) {
    case "card":
      return <ExhibitCard {...props} />;
    case "exhibit":
      return <ExhibitSlide {...props} />;
    case "interactive":
      return <ExhibitInteractive {...props} />;
    case "detailed":
      return <ExhibitDetailed {...props} />;
  }
}
