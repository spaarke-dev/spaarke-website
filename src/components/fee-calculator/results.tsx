import { useId, type ReactNode } from "react";
import { InfoRegular } from "@fluentui/react-icons";
import type { Audience } from "@/components/services/audience-types";
import { flags as flagCopy, labels, providerDescriptions, sections } from "@/content/fee-calculator";
import type { FeeConfig, Flag, MatterInput, MatterResult, Provider, ProviderResult } from "@/lib/fee-calculator/engine";
import { inHouseSteps, modelSteps, providerSteps, rateStatus, usesModel, type Step } from "@/lib/fee-calculator/explain";
import { hours, money, percent, plain } from "@/lib/fee-calculator/format";
import { IN_HOUSE_KEYS, IN_HOUSE_MAX, type InHouseChanges, type InHouseResult } from "@/lib/fee-calculator/inhouse";
import { shareSavings, startingMargin, type Margins } from "@/lib/fee-calculator/margin";
import { NumberField } from "./NumberField";

export const CARD = "border-line bg-surface rounded-3xl border p-5 sm:p-6";
export const H2 = "font-display text-fg text-[clamp(22px,2vw,28px)] font-medium tracking-[-0.015em]";

/** `start` is the engine's result. `result` is the same object unless the visitor lowered the margin. */
export type Row = { provider: Provider; start: ProviderResult; result: ProviderResult };

const PARTS = [
  { key: "people", fill: "bg-fee-people" },
  { key: "technology", fill: "bg-fee-technology" },
  { key: "risk", fill: "bg-fee-risk" },
  { key: "margin", fill: "bg-fee-margin" },
] as const;

/** The widest bar: the highest starting fee, or the in-house total. Shared, so every bar can be compared. */
export const barScale = (rows: Row[], inHouse: InHouseResult): number =>
  Math.max(1, inHouse.total, ...rows.map(({ start: r }) => (r.fee === null ? 0 : Math.max(r.fee, r.cost))));

/** One card per provider: the fee, and a bar on a scale shared by every card, split into what the fee pays for. */
export function FeeCards({
  rows,
  scale,
  input,
  margins,
  onMargin,
}: {
  rows: Row[];
  /** On the starting fees, so lowering a margin visibly shortens the bar. */
  scale: number;
  input: MatterInput;
  margins: Margins;
  onMargin: (providerId: string, pct: number | undefined) => void;
}) {
  return (
    <section aria-labelledby="fee-charge">
      <h2 id="fee-charge" className={H2}>
        {sections.charge}
      </h2>
      <div className="mt-4 space-y-4">
        {rows.map(({ provider: p, start, result: r }) => {
          const loss = r.margin !== null && r.margin < 0;
          const known = p.role === "baseline" && !!input.currentFee;
          return (
            <article key={p.id} data-provider={p.id} aria-labelledby={`fee-${p.id}`} className={CARD}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h3 id={`fee-${p.id}`} className="text-fg text-[17px] font-semibold">
                  {p.name}
                </h3>
                {r.fee === null ? null : (
                  <p data-fee={p.id} className="font-display text-fg text-[clamp(28px,3vw,38px)] font-medium leading-none tracking-[-0.02em] tabular-nums">
                    {money(r.fee)}
                  </p>
                )}
              </div>
              <div className="text-fg-mid mt-1 flex flex-wrap justify-between gap-x-6 text-[14px] leading-snug">
                {providerDescriptions[p.id] ? <p>{providerDescriptions[p.id]}</p> : null}
                <p>{r.fee === null ? labels.notOffered : r !== start ? labels.marginLowered(percent(start.marginPct!), percent(r.marginPct!)) : known ? labels.knownFee : labels.feeBasis[r.feeMethod]}</p>
              </div>
              {r.fee === null ? null : (
                <>
                  {/* The same values are written out below, so the bar itself is decorative. */}
                  <div aria-hidden="true" className="bg-surface-2 mt-4 h-6 rounded-r">
                    <div className="flex h-full gap-[2px]" style={{ width: `${(Math.max(r.fee, r.cost) / scale) * 100}%` }}>
                      {PARTS.map(({ key, fill }) =>
                        r[key]! > 0 ? (
                          <div key={key} className={`${fill} min-w-0 last:rounded-r motion-safe:transition-[flex-grow] motion-safe:duration-300`} style={{ flexGrow: r[key]!, flexBasis: 0 }} />
                        ) : null,
                      )}
                    </div>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
                    {PARTS.map(({ key, fill }) => (
                      <div key={key}>
                        <dt className="text-fg-mid flex items-center gap-1.5 text-[13px]">
                          <span aria-hidden="true" className={`${key === "margin" && loss ? "bg-fee-alert" : fill} h-2.5 w-2.5 shrink-0 rounded-[2px]`} />
                          {key === "margin" && loss ? labels.loss : labels.parts[key]}
                        </dt>
                        <dd className="text-fg text-[15px] font-medium tabular-nums">
                          {money(key === "margin" ? Math.abs(r.margin!) : r[key])}
                          {key === "margin" && !loss && r.marginPct !== null ? <span className="text-fg-mid font-normal"> ({percent(r.marginPct)})</span> : null}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <MarginSlider name={p.name} start={start} result={r} value={margins[p.id]} onChange={(v) => onMargin(p.id, v)} />
                </>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

const IN_HOUSE_PARTS = [
  { key: "people", fill: "bg-fee-people", label: labels.parts.people },
  { key: "technology", fill: "bg-fee-technology", label: labels.parts.technology },
  { key: "risk", fill: "bg-fee-risk", label: labels.parts.risk },
  { key: "outside", fill: "bg-fee-outside", label: labels.inHouse.outside },
] as const;

/** The department's own cost, on the same scale as the fees, with every assumption behind it open to change. */
export function InHouseCard({
  rows,
  scale,
  inHouse,
  audience,
  fieldsKey,
  onChange,
}: {
  rows: Row[];
  scale: number;
  inHouse: InHouseResult;
  audience: Audience;
  /** Changes when a whole matter is loaded, so half-typed text does not carry over. */
  fieldsKey: string;
  onChange: (next: InHouseChanges) => void;
}) {
  const t = labels.inHouse;
  const base = rows.find((r) => r.provider.role === "baseline" && r.result.fee !== null) ?? rows.find((r) => r.provider.role === "subject" && r.result.fee !== null);
  const gap = base ? base.result.fee! - inHouse.total : 0;
  const against = base ? midSentence(base.provider.shortName) : "";
  return (
    <section aria-labelledby="fee-inhouse">
      <h2 id="fee-inhouse" className={H2}>
        {sections.inHouse}
      </h2>
      <article aria-labelledby="fee-inhouse-name" className={`${CARD} mt-4`}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h3 id="fee-inhouse-name" className="text-fg text-[17px] font-semibold">
            {t.name}
          </h3>
          <p data-inhouse className="font-display text-fg text-[clamp(28px,3vw,38px)] font-medium leading-none tracking-[-0.02em] tabular-nums">
            {money(inHouse.total)}
          </p>
        </div>
        <div className="text-fg-mid mt-1 flex flex-wrap justify-between gap-x-6 text-[14px] leading-snug">
          <p>{t.description}</p>
          <p>{t.basis[audience]}</p>
        </div>
        <div aria-hidden="true" className="bg-surface-2 mt-4 h-6 rounded-r">
          <div className="flex h-full gap-[2px]" style={{ width: `${(inHouse.total / scale) * 100}%` }}>
            {IN_HOUSE_PARTS.map(({ key, fill }) =>
              inHouse[key] > 0 ? <div key={key} className={`${fill} min-w-0 last:rounded-r motion-safe:transition-[flex-grow] motion-safe:duration-300`} style={{ flexGrow: inHouse[key], flexBasis: 0 }} /> : null,
            )}
          </div>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
          {IN_HOUSE_PARTS.map(({ key, fill, label }) => (
            <div key={key}>
              <dt className="text-fg-mid flex items-center gap-1.5 text-[13px]">
                <span aria-hidden="true" className={`${fill} h-2.5 w-2.5 shrink-0 rounded-[2px]`} />
                {label}
              </dt>
              <dd className="text-fg text-[15px] font-medium tabular-nums">{money(inHouse[key])}</dd>
            </div>
          ))}
        </dl>
        {base ? (
          <p className="text-fg mt-3 text-[15px]">{Math.abs(gap) < 0.5 ? t.same(against) : gap > 0 ? t.cheaper(money(gap), against) : t.dearer(money(-gap), against)}</p>
        ) : null}
        <details className="border-line group mt-4 border-t">
          <Summary>{t.assumptions}</Summary>
          <p className="text-fg-mid text-[13px] leading-snug">{t.assumptionsHint}</p>
          <div key={fieldsKey} className="mt-4 grid gap-4 pb-2 sm:grid-cols-2 sm:items-end">
            {IN_HOUSE_KEYS.map((k) => (
              <NumberField
                key={k}
                label={t.fields[k]}
                value={inHouse.assumptions[k]}
                max={IN_HOUSE_MAX[k]}
                invalid={t.invalid(IN_HOUSE_MAX[k].toLocaleString("en-US"))}
                onChange={(v) => onChange({ [k]: v ?? 0 })}
              />
            ))}
          </div>
        </details>
      </article>
    </section>
  );
}

/** From 0% up to the firm's starting margin. At the top the fee is the engine's own. */
function MarginSlider({
  name,
  start,
  result,
  value,
  onChange,
}: {
  name: string;
  start: ProviderResult;
  result: ProviderResult;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
}) {
  const id = useId();
  const from = startingMargin(start);
  if (from === null) return null;
  const max = Math.ceil(from);
  return (
    <div className="border-line mt-4 border-t pt-3">
      <label htmlFor={id} className="text-fg flex items-baseline justify-between gap-3 text-[14px] font-medium">
        <span>
          <span className="sr-only">{labels.marginSliderFor(name)}. </span>
          {labels.marginSlider}
        </span>
        <span aria-hidden="true" className="tabular-nums">
          {percent(result.marginPct!)}
        </span>
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        step={1}
        value={Math.min(value ?? max, max)}
        aria-valuetext={percent(result.marginPct!)}
        aria-describedby={`${id}-note`}
        onChange={(e) => onChange(Number(e.target.value) >= max ? undefined : Number(e.target.value))}
        className="accent-cta-blue focus-visible:ring-cta-blue mt-1 h-6 w-full scroll-mb-28 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2"
      />
      <p id={`${id}-note`} className="text-fg-mid text-[13px] leading-snug">
        {result === start ? labels.marginStart : labels.marginPassed(money(start.fee! - result.fee!), money(start.fee!))}
      </p>
    </div>
  );
}

/** Says plainly who gains from the lower cost, which the bars alone leave the reader to work out. */
export function Savings({ rows, result }: { rows: Row[]; result: MatterResult }) {
  const base = rows.find((r) => r.provider.role === "baseline")?.result;
  if (!base) return null;
  const shared = rows
    .filter((r) => r.provider.role !== "baseline")
    .map((row) => ({ ...row, s: shareSavings(base, row.result) }))
    .filter((r) => r.s !== null);
  if (!shared.length) return null;
  const say = (s: NonNullable<(typeof shared)[number]["s"]>) => {
    const t = labels.sharing;
    if (s.kind === "costsMore") return t.costsMore;
    if (s.kind === "firmKeepsAll") return t.firmKeepsAll(money(s.saved));
    if (s.kind === "shared") return t.shared(money(s.saved), money(s.client), money(s.firm));
    return t.clientGetsAll(money(s.saved), money(s.client));
  };
  return (
    <section aria-labelledby="fee-savings" className={CARD}>
      <h2 id="fee-savings" className={H2}>
        {sections.savings}
      </h2>
      <ul className="mt-3">
        {shared.map(({ provider: p, start, s }) => (
          <li key={p.id} className="border-line border-t py-3 text-[15px] leading-relaxed">
            <h3 className="text-fg font-semibold">{p.name}</h3>
            <p className="text-fg-mid">
              {say(s!)}
              {p.role === "subject" && start.feeMethod === "model" && result.flags.includes("cappedAtValue")
                ? ` ${labels.capExplained(midSentence(p.shortName), money(result.alternativePrice), money(start.fee! - result.alternativePrice))}${result.extraValue ? "" : ` ${labels.capNoValue}`}`
                : ""}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Flags({ items }: { items: Flag[] }) {
  if (!items.length) return null;
  return (
    <ul className="space-y-2">
      {items.map((f) => (
        <li key={f} className="border-line-strong bg-fee-panel text-fg flex gap-3 rounded-2xl border px-4 py-3 text-[15px] leading-snug">
          <InfoRegular aria-hidden="true" className="text-cta-blue mt-0.5 h-5 w-5 shrink-0" />
          {flagCopy[f]}
        </li>
      ))}
    </ul>
  );
}

export function CompareTable({ rows, inHouse }: { rows: Row[]; inHouse: InHouseResult }) {
  const per = (v: number | null) => (v === null ? labels.none : money(v));
  const { noFee } = labels.inHouse;
  /** The label, a firm's value, and the in-house value. */
  const lines: [string, (r: ProviderResult) => string, string][] = [
    [labels.rows.hours, (r) => hours(r.hours), hours(inHouse.hours)],
    [labels.rows.hourlyTotal, (r) => (r.billingRate ? money(r.hourlyTotal) : labels.noRate), noFee],
    [labels.rows.cost, (r) => money(r.cost), money(inHouse.total)],
    [labels.rows.technologyShare, (r) => percent(r.technologySharePct), percent(inHouse.total ? (inHouse.technology / inHouse.total) * 100 : 0)],
    [labels.rows.feePerHour, (r) => per(r.feePerHour), noFee],
    [labels.rows.profitPerHour, (r) => per(r.profitPerHour), noFee],
    [labels.rows.annualInHouse, (r) => per(r.annualFee), money(inHouse.annual)],
  ];
  return (
    <section aria-labelledby="fee-hours" className={CARD}>
      <h2 id="fee-hours" className={H2}>
        {sections.hours}
      </h2>
      <div role="region" aria-label={labels.comparison} tabIndex={0} className="focus-visible:ring-cta-blue mt-4 overflow-x-auto focus-visible:outline-none focus-visible:ring-2">
        <table className="w-full text-[13px] tabular-nums sm:text-[14px]">
          <thead>
            <tr className="text-fg align-bottom">
              <th scope="col" className="pb-2 text-left">
                <span className="sr-only">{labels.measure}</span>
              </th>
              {rows.map(({ provider: p }) => (
                <th key={p.id} scope="col" className="pb-2 pl-2 text-right sm:pl-4 font-semibold">
                  {p.shortName}
                </th>
              ))}
              <th scope="col" className="pb-2 pl-2 text-right font-semibold sm:pl-4">
                {labels.inHouse.name}
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map(([label, show, own]) => (
              <tr key={label} className="border-line border-t align-top">
                <th scope="row" className="text-fg-mid py-2.5 text-left font-normal">
                  {label}
                </th>
                {rows.map(({ provider: p, result: r }) => (
                  <td key={p.id} className="text-fg py-2.5 pl-2 text-right sm:pl-4">
                    {r.offered ? show(r) : labels.none}
                  </td>
                ))}
                <td className="text-fg py-2.5 pl-2 text-right sm:pl-4">{own}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function RateCheck({ rows, ratio, subject }: { rows: Row[]; ratio: number | null; subject: string }) {
  const compared = rows.filter((r) => r.result.supportedRate);
  const rest = rows.filter((r) => !r.result.supportedRate);
  if (!compared.length) return null;
  return (
    <section aria-labelledby="fee-rate" className={CARD}>
      <h2 id="fee-rate" className={H2}>
        {sections.rate}
      </h2>
      <p className="text-fg-mid mt-2 max-w-[70ch] text-[15px] leading-relaxed">{labels.rateExplained(subject)}</p>
      <ul className="mt-4">
        {compared.map(({ provider: p, result: r }) => {
          const { low, high } = r.supportedRate!;
          const s = p.role === "baseline" && ratio !== null ? rateStatus(ratio) : null;
          return (
            <li key={p.id} className="border-line border-t py-3 text-[15px] leading-relaxed">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h3 className="text-fg font-semibold">{p.name}</h3>
                {s ? (
                  <p className="text-fg font-semibold">
                    {s.kind === "supported" ? labels.rateStatus.supported : s.kind === "above" ? labels.rateStatus.above(percent(s.pct)) : labels.rateStatus.times(s.times.toFixed(1))}
                  </p>
                ) : null}
              </div>
              <p className="text-fg-mid">{labels.rateSupports(labels.rateRange(money(low), money(high)), money(r.billingRate))}</p>
            </li>
          );
        })}
      </ul>
      {rest.length ? <p className="border-line text-fg-mid border-t pt-3 text-[14px]">{labels.rateNone(rest.map((r) => r.provider.name).join(", "))}</p> : null}
    </section>
  );
}

export function Workings({
  config,
  input,
  result,
  final,
  inHouse,
  rows,
}: {
  config: FeeConfig;
  input: MatterInput;
  /** The engine's result. */
  result: MatterResult;
  /** The result after any lowered margins. */
  final: MatterResult;
  inHouse: InHouseResult;
  rows: Row[];
}) {
  const modeled = rows.filter((r) => usesModel(input, r.provider, r.start));
  // The subject's fee is the one being designed, so its pricing comes first.
  modeled.sort((a, b) => Number(b.provider.role === "subject") - Number(a.provider.role === "subject"));
  return (
    <section aria-labelledby="fee-made" className={CARD}>
      <h2 id="fee-made" className={H2}>
        {sections.made}
      </h2>
      <div className="mt-3">
        {rows.map(({ provider: p, start, result: r }) =>
          r.offered ? <Working key={p.id} title={labels.providerMade(p.name)} steps={providerSteps(config, input, result, start, r)} /> : null,
        )}
        <Working title={labels.inHouse.made} steps={inHouseSteps(config, input, result, inHouse)} />
        {modeled.map(({ provider: p, start, result: r }) => (
          <Working key={p.id} title={labels.modelMade(midSentence(p.shortName))} steps={modelSteps(config, input, result, start, r, final.subject)} />
        ))}
      </div>
    </section>
  );
}

/** "Tech-led" reads "tech-led" inside a sentence; "AI-native" stays as it is. */
export const midSentence = (name: string) => (/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name);

/** "12% lower". Shares differ by points, not by a percentage of a percentage. */
export function changeText(from: number | null, to: number | null, points = false): string {
  if (from === null || to === null || (!points && from === 0)) return "";
  const by = points ? to - from : ((to - from) / Math.abs(from)) * 100;
  if (Math.round(by) === 0) return labels.dashboard.change.same;
  const size = points ? labels.dashboard.change.points(plain(Math.round(Math.abs(by)))) : percent(Math.abs(by));
  return by < 0 ? labels.dashboard.change.lower(size) : labels.dashboard.change.higher(size);
}

export function Summary({ children }: { children: ReactNode }) {
  return (
    <summary className="text-fg focus-visible:ring-cta-blue flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded py-2 text-[16px] font-semibold focus-visible:outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden">
      {children}
      <span aria-hidden="true" className="text-fg-mid text-[20px] font-normal group-open:rotate-45 motion-safe:transition-transform">
        +
      </span>
    </summary>
  );
}

function Working({ title, steps }: { title: string; steps: Step[] }) {
  return (
    <details className="border-line group border-t">
      <Summary>{title}</Summary>
      <dl className="pb-4">
        {steps.map((s) => (
          <div key={s.label} className="border-line grid gap-x-4 border-t py-2 text-[14px] leading-relaxed sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_auto]">
            <dt className="text-fg font-medium">{s.label}</dt>
            <dd className="text-fg-mid break-words">{s.working}</dd>
            <dd className="text-fg font-medium tabular-nums sm:text-right">= {s.result}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
