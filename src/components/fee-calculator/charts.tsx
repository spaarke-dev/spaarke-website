import { useState, type ReactNode } from "react";
import { ArrowDownRegular, ArrowSortRegular, ArrowUpRegular, CheckmarkCircleRegular } from "@fluentui/react-icons";
import { labels, sections } from "@/content/fee-calculator";
import type { DashboardView, Entry, TypeView } from "@/lib/fee-calculator/dashboard";
import type { MatterType, Provider } from "@/lib/fee-calculator/engine";
import { rateStatus } from "@/lib/fee-calculator/explain";
import { hours, money, percent, plain } from "@/lib/fee-calculator/format";
import { CARD, H2, Summary, midSentence } from "./results";

const t = labels.dashboard;
const NOTE = "text-fg-mid mt-2 max-w-[76ch] text-[15px] leading-relaxed";
const LINK = "text-fg decoration-line-strong hover:text-cta-blue hover:decoration-cta-blue focus-visible:ring-cta-blue rounded underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2";

export const nameOf = (e: Entry): string => e.provider?.shortName ?? labels.inHouse.name;

/** The tech-led firm in the brand color, the others neutral. In-house is striped: it is a cost, not a fee. */
export const fillOf = (e: { provider: Provider | null }): string =>
  e.provider === null
    ? "bg-[repeating-linear-gradient(135deg,var(--color-fee-baseline)_0_3px,var(--color-fee-panel)_3px_6px)]"
    : e.provider.role === "subject"
      ? "bg-fee-subject"
      : e.provider.role === "baseline"
        ? "bg-fee-baseline"
        : "bg-fee-competitor";

/** Where a type's name leads: the Calculator, with this matter and its volume. */
export type OpenType = { href: (v: TypeView) => string; onOpen: (type: MatterType) => void };

/**
 * A plain link, so the page is loaded afresh: the matter travels in the URL
 * fragment, which the Calculator takes out before analytics can read it.
 */
function TypeLink({ view, open }: { view: TypeView; open: OpenType }) {
  return (
    <a href={open.href(view)} onClick={() => open.onOpen(view.type)} title={t.open(view.type.name)} className={LINK}>
      {view.type.name}
    </a>
  );
}

export function Section({ id, title, note, children }: { id: string; title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={CARD}>
      <h2 id={id} className={H2}>
        {title}
      </h2>
      {note ? <p className={NOTE}>{note}</p> : null}
      {children}
    </section>
  );
}

type Column = { key: string; label: string };

/** Scrolls sideways inside itself on a narrow screen, so the page never does. */
export function Scroll({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="focus-visible:ring-cta-blue relative mt-2 overflow-x-auto focus-visible:outline-none focus-visible:ring-2">
      {children}
    </div>
  );
}
const TABLE = "w-full min-w-[640px] text-[13px] tabular-nums sm:text-[14px]";
export const HEAD = "text-fg py-2 pl-4 text-right font-semibold first:pl-0 first:text-left";
export const CELL = "text-fg py-2.5 pl-4 text-right";
export const ROW_HEAD = "text-fg py-2.5 text-left font-medium";

/** The same figures as a chart, one row per matter type. */
function DataTable({ title, view, columns, cell }: { title: string; view: DashboardView; columns: Column[]; cell: (v: TypeView, column: string) => string }) {
  return (
    <details className="border-line group mt-5 border-t">
      <Summary>
        <span>
          {t.asTable}
          <span className="sr-only">: {title}</span>
        </span>
      </Summary>
      <Scroll label={t.tableOf(title)}>
        <table className={TABLE}>
          <thead>
            <tr className="align-bottom">
              <th scope="col" className={HEAD}>
                {t.columns.type}
              </th>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={HEAD}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.types.map((v) => (
              <tr key={v.type.id} className="border-line border-t align-top">
                <th scope="row" className={ROW_HEAD}>
                  {v.type.name}
                </th>
                {columns.map((c) => (
                  <td key={c.key} className={CELL}>
                    {cell(v, c.key)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
    </details>
  );
}
const columnsOf = (view: DashboardView): Column[] => view.types[0].entries.map((e) => ({ key: e.id, label: nameOf(e) }));
const entry = (v: TypeView, id: string): Entry => v.entries.find((e) => e.id === id)!;
const baselineName = (view: DashboardView): string => midSentence(view.baseline?.shortName ?? "");

/** Room kept free at the right of the bars for the amount at each bar's end. */
const END = "5rem";

export function FeeIndex({ view, open }: { view: DashboardView; open: OpenType }) {
  const top = Math.max(100, ...view.types.flatMap((v) => v.entries.map((e) => e.index ?? 0)));
  const at = (index: number) => `calc((100% - ${END}) * ${index / top})`;
  const base = baselineName(view);
  return (
    <Section id="dash-charge" title={sections.charge} note={t.charge(base)}>
      <div className="mt-5 grid gap-x-12 gap-y-7 lg:grid-cols-2">
        {view.types.map((v) => {
          const compared = v.entries.some((e) => e.index !== null);
          return (
            <div key={v.type.id} data-index-type={v.type.id} className="min-w-0">
              <h3 className="text-[16px] font-semibold">
                <TypeLink view={v} open={open} />
              </h3>
              {compared ? (
                <div className="relative mt-1 pt-4">
                  <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-[76px] right-0 sm:left-[92px]">
                    <span className="border-fg-low absolute bottom-0 top-4 border-l border-dashed" style={{ left: at(100) }} />
                    <span className="text-fg-mid absolute top-0 -translate-x-1/2 text-[11px] leading-4 tabular-nums" style={{ left: at(100) }}>
                      100
                    </span>
                  </div>
                  <ul className="relative space-y-1.5">
                    {v.entries.map((e) => (
                      <li key={e.id} className="flex items-center" title={e.index === null ? undefined : `${nameOf(e)}: ${money(e.pays!)} (${percent(e.index)})`}>
                        <span className="text-fg w-[76px] shrink-0 pr-2 text-[13px] leading-tight sm:w-[92px]">{nameOf(e)}</span>
                        {e.index === null ? (
                          <span className="text-fg-mid text-[13px]">{labels.notOffered}</span>
                        ) : (
                          <span className="flex min-w-0 flex-1 items-center">
                            <span aria-hidden="true" className={`${fillOf(e)} h-[18px] min-w-[2px] shrink-0 rounded-r motion-safe:transition-[width] motion-safe:duration-300`} style={{ width: at(e.index) }} />
                            {/* The surface behind the amount keeps the line at 100 from running through it. */}
                            <span data-index-fee={`${v.type.id}:${e.id}`} className="bg-surface text-fg ml-1.5 text-[13px] font-medium tabular-nums">
                              {money(e.pays!)}
                            </span>
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-fg-mid mt-2 text-[15px]">{t.noBaselineFee(base || labels.none)}</p>
              )}
            </div>
          );
        })}
      </div>
      <DataTable
        title={sections.charge}
        view={view}
        columns={columnsOf(view)}
        cell={(v, id) => {
          const e = entry(v, id);
          return e.pays === null ? labels.none : e.index === null ? money(e.pays) : t.amountAndIndex(money(e.pays), plain(Math.round(e.index)));
        }}
      />
    </Section>
  );
}

const PARTS = [
  { key: "people", fill: "bg-fee-people", ink: "text-white", label: labels.parts.people },
  { key: "technology", fill: "bg-fee-technology", ink: "text-black", label: labels.parts.technology },
  { key: "risk", fill: "bg-fee-risk", ink: "text-white", label: labels.parts.risk },
  { key: "margin", fill: "bg-fee-margin", ink: "text-black", label: labels.parts.margin },
  { key: "outside", fill: "bg-fee-outside", ink: "text-black", label: labels.inHouse.outside },
] as const;
/** A narrower part has no room for its percentage. The table has every value. */
const LABEL_FROM = 20;

/** Shares of what the client pays. A loss has no share: the costs are then shown as shares of the cost. */
const partsOf = (e: Entry) => {
  const loss = e.parts.margin < 0;
  const whole = loss ? e.cost : (e.pays ?? 0);
  return { loss, parts: PARTS.map((p) => ({ ...p, pct: whole ? (Math.max(0, e.parts[p.key]) / whole) * 100 : 0 })).filter((p) => p.pct > 0) };
};
const partsText = (e: Entry): string => {
  const { loss, parts } = partsOf(e);
  return [...parts.map((p) => `${p.label} ${percent(p.pct)}`), ...(loss ? [`${labels.loss} ${money(-e.parts.margin)}`] : [])].join(", ");
};

export function WhereItGoes({ view, open }: { view: DashboardView; open: OpenType }) {
  return (
    <Section id="dash-goes" title={sections.goes} note={t.goes}>
      <ul aria-hidden="true" className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5">
        {PARTS.map((p) => (
          <li key={p.key} className="text-fg flex items-center gap-1.5 text-[13px]">
            <span className={`${p.fill} h-2.5 w-2.5 rounded-[2px]`} />
            {p.label}
          </li>
        ))}
      </ul>
      <div className="mt-5 grid gap-x-10 gap-y-7 md:grid-cols-2 xl:grid-cols-3">
        {view.types.map((v) => (
          <div key={v.type.id} className="min-w-0">
            <h3 className="text-[16px] font-semibold">
              <TypeLink view={v} open={open} />
            </h3>
            <ul className="mt-2.5 space-y-1.5">
              {v.entries.map((e) => {
                const { loss, parts } = partsOf(e);
                return (
                  <li key={e.id}>
                    <div className="flex items-center">
                      <span className="text-fg w-[76px] shrink-0 pr-2 text-[13px] leading-tight">{nameOf(e)}</span>
                      {e.offered ? (
                        <div role="img" aria-label={partsText(e)} className="flex h-[22px] min-w-0 flex-1 gap-[2px]">
                          {parts.map((p) => (
                            <span key={p.key} title={`${p.label}: ${percent(p.pct)}`} className={`${p.fill} ${p.ink} flex min-w-0 items-center pl-1 text-[11px] sm:pl-1.5 font-medium tabular-nums last:rounded-r motion-safe:transition-[flex-grow] motion-safe:duration-300`} style={{ flexGrow: p.pct, flexBasis: 0 }}>
                              {p.pct >= LABEL_FROM ? percent(p.pct) : null}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-fg-mid text-[13px]">{labels.notOffered}</span>
                      )}
                    </div>
                    {loss ? (
                      <p className="text-fee-alert pl-[76px] text-[13px]">
                        {labels.loss} {money(-e.parts.margin)}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <DataTable
        title={sections.goes}
        view={view}
        columns={columnsOf(view)}
        cell={(v, id) => {
          const e = entry(v, id);
          return e.offered ? partsText(e) : labels.none;
        }}
      />
    </Section>
  );
}

function Meter({ width, fill, text }: { width: number; fill: string; text: string }) {
  return (
    <span className="flex min-w-0 items-center">
      <span aria-hidden="true" className={`${fill} h-3.5 min-w-[2px] shrink-0 rounded-r motion-safe:transition-[width] motion-safe:duration-300`} style={{ width: `calc((100% - 3rem) * ${width / 100})` }} />
      <span className="text-fg ml-1.5 text-[13px] font-medium tabular-nums">{text}</span>
    </span>
  );
}

export function HoursAndTechnology({ view, open }: { view: DashboardView; open: OpenType }) {
  const base = baselineName(view);
  const top = Math.max(100, ...view.types.flatMap((v) => v.entries.map((e) => e.hoursIndex ?? 0)));
  const COLS = "grid grid-cols-2 gap-x-3 sm:grid-cols-[92px_minmax(0,1fr)_minmax(0,1fr)] sm:gap-x-5";
  return (
    <Section id="dash-hours" title={sections.hours} note={t.hours(base)}>
      <div className="mt-5 grid gap-x-12 gap-y-7 lg:grid-cols-2">
        {view.types.map((v) => (
          <div key={v.type.id} className="min-w-0">
            <h3 className="text-[16px] font-semibold">
              <TypeLink view={v} open={open} />
            </h3>
            <div aria-hidden="true" className={`${COLS} text-fg-mid mt-2 items-end text-[12px] leading-tight`}>
              <span className="max-sm:hidden" />
              <span>{t.hoursOf(base)}</span>
              <span>{t.technologyOf}</span>
            </div>
            <ul className="mt-1.5 space-y-1.5">
              {v.entries.map((e) => (
                <li key={e.id} className={`${COLS} items-center`}>
                  <span className="text-fg text-[13px] leading-tight max-sm:col-span-2">{nameOf(e)}</span>
                  {e.offered ? (
                    <>
                      <span>
                        <span className="sr-only">{t.hoursOf(base)}: </span>
                        {e.hoursIndex === null ? <span className="text-fg-mid text-[13px]">{t.noBaselineHours}</span> : <Meter width={(e.hoursIndex / top) * 100} fill={fillOf(e)} text={percent(e.hoursIndex)} />}
                      </span>
                      <span>
                        <span className="sr-only">{t.technologyOf}: </span>
                        <Meter width={e.technologySharePct} fill={fillOf(e)} text={percent(e.technologySharePct)} />
                      </span>
                    </>
                  ) : (
                    <span className="text-fg-mid col-span-2 text-[13px]">{labels.notOffered}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <DataTable
        title={sections.hours}
        view={view}
        columns={columnsOf(view).flatMap((c) => [
          { key: `${c.key}|hours`, label: `${c.label}, ${midSentence(t.hoursOf(base))}` },
          { key: `${c.key}|technology`, label: `${c.label}, ${midSentence(t.technologyOf)}` },
        ])}
        cell={(v, key) => {
          const [id, what] = key.split("|");
          const e = entry(v, id);
          if (!e.offered) return labels.none;
          return what === "technology" ? percent(e.technologySharePct) : e.hoursIndex === null ? t.noBaselineHours : percent(e.hoursIndex);
        }}
      />
    </Section>
  );
}

function Status({ ratio }: { ratio: number | null }) {
  if (ratio === null) return <span className="text-fg-mid">{t.notCompared}</span>;
  const s = rateStatus(ratio);
  const Icon = s.kind === "supported" ? CheckmarkCircleRegular : ArrowUpRegular;
  return (
    <span className="inline-flex items-center gap-1.5 text-left font-semibold">
      <Icon aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
      {s.kind === "supported" ? labels.rateStatus.supported : s.kind === "above" ? labels.rateStatus.above(percent(s.pct)) : labels.rateStatus.times(s.times.toFixed(1))}
    </span>
  );
}

export function RateTable({ view, open }: { view: DashboardView; open: OpenType }) {
  const range = (r: { low: number; high: number } | null | undefined) => (r ? labels.rateRange(money(r.low), money(r.high)) : labels.none);
  const base = view.baseline?.shortName ?? labels.none;
  return (
    <Section id="dash-rate" title={sections.rate} note={t.rate(midSentence(base), midSentence(view.subject.shortName))}>
      <Scroll label={t.tableOf(sections.rate)}>
        <table className={TABLE}>
          <thead>
            <tr className="align-bottom">
              {[t.columns.type, t.rateColumns.hourlyTotal(base), t.rateColumns.supported(midSentence(base)), t.rateColumns.supported(midSentence(view.subject.shortName)), t.rateColumns.status].map((c) => (
                <th key={c} scope="col" className={`${HEAD} last:text-left`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.types.map((v) => (
              <tr key={v.type.id} data-rate-type={v.type.id} className="border-line border-t align-top">
                <th scope="row" className={ROW_HEAD}>
                  <TypeLink view={v} open={open} />
                </th>
                <td className={CELL}>{v.baseline?.offered && v.baseline.billingRate ? money(v.baseline.hourlyTotal) : labels.none}</td>
                <td className={CELL}>{range(v.baseline?.supportedRate)}</td>
                <td className={CELL}>{range(v.subject.supportedRate)}</td>
                <td className="text-fg py-2.5 pl-4">
                  <Status ratio={v.matter.hourlyQuoteRatio} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
    </Section>
  );
}

type SortKey = keyof typeof t.columns;
type SummaryRow = { view: TypeView; e: Entry; sort: Record<SortKey, number | null> };

/** The matter types and providers keep their configured order until a column is sorted. */
export function SummaryTable({ view, open }: { view: DashboardView; open: OpenType }) {
  const [sort, setSort] = useState<{ key: SortKey; down: boolean }>({ key: "type", down: false });
  const rows: SummaryRow[] = view.types.flatMap((v, i) =>
    v.entries.map((e, j) => ({
      view: v,
      e,
      sort: {
        type: i,
        provider: j,
        hours: e.offered ? e.hours : null,
        cost: e.offered ? e.cost : null,
        fee: e.fee,
        margin: e.margin,
        technology: e.offered ? e.technologySharePct : null,
      },
    })),
  );
  // Array sort is stable, so equal rows keep the configured order. Rows with no value stay last either way.
  const sorted = [...rows].sort((a, b) => {
    const x = a.sort[sort.key];
    const y = b.sort[sort.key];
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return sort.down ? y - x : x - y;
  });
  const keys = Object.keys(t.columns) as SortKey[];
  return (
    <Section id="dash-summary" title={t.summary} note={t.summaryHint}>
      <Scroll label={t.tableOf(t.summary)}>
        <table className={TABLE}>
          <thead>
            <tr className="align-bottom">
              {keys.map((key) => {
                const on = sort.key === key;
                const Icon = !on ? ArrowSortRegular : sort.down ? ArrowDownRegular : ArrowUpRegular;
                const text = key === "type" || key === "provider";
                return (
                  <th key={key} scope="col" aria-sort={on ? (sort.down ? "descending" : "ascending") : undefined} className={`pl-4 first:pl-0 ${text ? "text-left" : "text-right"}`}>
                    {/* Amounts start with the largest, names with the configured order. */}
                    <button
                      type="button"
                      onClick={() => setSort({ key, down: on ? !sort.down : !text })}
                      className={`text-fg hover:text-cta-blue focus-visible:ring-cta-blue inline-flex min-h-11 items-center gap-1 rounded font-semibold focus-visible:outline-none focus-visible:ring-2 ${text ? "text-left" : "text-right"}`}
                    >
                      {t.columns[key]}
                      <Icon aria-hidden="true" className={`h-4 w-4 shrink-0 ${on ? "" : "text-fg-low"}`} />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map(({ view: v, e }) => (
              <tr key={`${v.type.id}:${e.id}`} data-summary={`${v.type.id}:${e.id}`} className="border-line border-t align-top">
                <th scope="row" className={ROW_HEAD}>
                  <TypeLink view={v} open={open} />
                </th>
                <td className="text-fg py-2.5 pl-4">{nameOf(e)}</td>
                {e.offered ? (
                  <>
                    <td className={CELL}>{hours(e.hours)}</td>
                    <td className={CELL}>{money(e.cost)}</td>
                    <td className={CELL}>{e.fee === null ? labels.inHouse.noFee : money(e.fee)}</td>
                    <td className={CELL}>{e.margin === null ? labels.none : money(e.margin)}</td>
                    <td className={CELL}>{percent(e.technologySharePct)}</td>
                  </>
                ) : (
                  <td colSpan={5} className="text-fg-mid py-2.5 pl-4 text-right">
                    {labels.notOffered}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
    </Section>
  );
}
