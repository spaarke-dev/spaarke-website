import { InfoRegular } from "@fluentui/react-icons";
import { flags as flagCopy, labels, providerDescriptions, sections } from "@/content/fee-calculator";
import type { FeeConfig, Flag, MatterInput, MatterResult, Provider, ProviderResult } from "@/lib/fee-calculator/engine";
import { modelSteps, providerSteps, rateStatus, usesModel, type Step } from "@/lib/fee-calculator/explain";
import { hours, money, percent } from "@/lib/fee-calculator/format";

const CARD = "border-line bg-surface rounded-3xl border p-5 sm:p-6";
const H2 = "font-display text-fg text-[clamp(22px,2vw,28px)] font-medium tracking-[-0.015em]";

export type Row = { provider: Provider; result: ProviderResult };

const PARTS = [
  { key: "people", fill: "bg-fee-people" },
  { key: "technology", fill: "bg-fee-technology" },
  { key: "risk", fill: "bg-fee-risk" },
  { key: "margin", fill: "bg-fee-margin" },
] as const;

/** One card per provider: the fee, and a bar on a scale shared by every card, split into what the fee pays for. */
export function FeeCards({ rows, input }: { rows: Row[]; input: MatterInput }) {
  const scale = Math.max(1, ...rows.map(({ result: r }) => (r.fee === null ? 0 : Math.max(r.fee, r.cost))));
  return (
    <section aria-labelledby="fee-charge">
      <h2 id="fee-charge" className={H2}>
        {sections.charge}
      </h2>
      <div className="mt-4 space-y-4">
        {rows.map(({ provider: p, result: r }) => {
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
                <p>{r.fee === null ? labels.notOffered : known ? labels.knownFee : labels.feeBasis[r.feeMethod]}</p>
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
                </>
              )}
            </article>
          );
        })}
      </div>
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

export function CompareTable({ rows }: { rows: Row[] }) {
  const per = (v: number | null) => (v === null ? labels.none : money(v));
  const lines: [string, (r: ProviderResult) => string][] = [
    [labels.rows.hours, (r) => hours(r.hours)],
    [labels.rows.hourlyTotal, (r) => (r.billingRate ? money(r.hourlyTotal) : labels.noRate)],
    [labels.rows.cost, (r) => money(r.cost)],
    [labels.rows.technologyShare, (r) => percent(r.technologySharePct)],
    [labels.rows.feePerHour, (r) => per(r.feePerHour)],
    [labels.rows.profitPerHour, (r) => per(r.profitPerHour)],
    [labels.rows.annualFee, (r) => per(r.annualFee)],
  ];
  return (
    <section aria-labelledby="fee-hours" className={CARD}>
      <h2 id="fee-hours" className={H2}>
        {sections.hours}
      </h2>
      <div role="region" aria-labelledby="fee-hours" tabIndex={0} className="focus-visible:ring-cta-blue mt-4 overflow-x-auto focus-visible:outline-none focus-visible:ring-2">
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
            </tr>
          </thead>
          <tbody>
            {lines.map(([label, show]) => (
              <tr key={label} className="border-line border-t align-top">
                <th scope="row" className="text-fg-mid py-2.5 text-left font-normal">
                  {label}
                </th>
                {rows.map(({ provider: p, result: r }) => (
                  <td key={p.id} className="text-fg py-2.5 pl-2 text-right sm:pl-4">
                    {r.offered ? show(r) : labels.none}
                  </td>
                ))}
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

export function Workings({ config, input, result, rows }: { config: FeeConfig; input: MatterInput; result: MatterResult; rows: Row[] }) {
  const modeled = rows.filter((r) => usesModel(input, r.provider, r.result));
  // The subject's fee is the one being designed, so its pricing comes first.
  modeled.sort((a, b) => Number(b.provider.role === "subject") - Number(a.provider.role === "subject"));
  return (
    <section aria-labelledby="fee-made" className={CARD}>
      <h2 id="fee-made" className={H2}>
        {sections.made}
      </h2>
      <div className="mt-3">
        {rows.map(({ provider: p, result: r }) =>
          r.offered ? <Working key={p.id} title={labels.providerMade(p.name)} steps={providerSteps(config, input, result, r)} /> : null,
        )}
        {modeled.map(({ provider: p, result: r }) => (
          <Working key={p.id} title={labels.modelMade(midSentence(p.shortName))} steps={modelSteps(config, input, result, r)} />
        ))}
      </div>
    </section>
  );
}

/** "Tech-led" reads "tech-led" inside a sentence; "AI-native" stays as it is. */
export const midSentence = (name: string) => (/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name);

function Working({ title, steps }: { title: string; steps: Step[] }) {
  return (
    <details className="border-line group border-t">
      <summary className="text-fg focus-visible:ring-cta-blue flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded py-2 text-[16px] font-semibold focus-visible:outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden="true" className="text-fg-mid text-[20px] font-normal group-open:rotate-45 motion-safe:transition-transform">
          +
        </span>
      </summary>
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
