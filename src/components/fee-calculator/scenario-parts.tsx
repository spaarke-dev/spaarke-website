"use client";

import { useId, useState, type ReactNode } from "react";
import { labels, notes, sections, sensitivityNote } from "@/content/fee-calculator";
import { sumOf, type Sum, type TypeView } from "@/lib/fee-calculator/dashboard";
import { exampleInput, type FeeConfig, type Lever, type LeverKind, type MatterInput, type Provider } from "@/lib/fee-calculator/engine";
import { activeTypes } from "@/lib/fee-calculator/explain";
import { hours, money, percent } from "@/lib/fee-calculator/format";
import { IN_HOUSE_ID, IN_HOUSE_KEYS, IN_HOUSE_MAX, type InHouseStart } from "@/lib/fee-calculator/inhouse";
import { doneBy, LEVER_MAX, LEVER_MIN, leversFor, leverValue, lowest, PER_TYPE, sensitivity, SENSITIVITY_PCT, setLever, type FeeScenario, type ScenarioResults, type ScenarioView } from "@/lib/fee-calculator/scenario";
import { CELL, fillOf, HEAD, nameOf, ROW_HEAD, Scroll, Section } from "./charts";
import { FIELD, NumberField } from "./NumberField";
import { CARD, changeText, H2, midSentence, Summary } from "./results";

const t = labels.scenarios;
export const ACTION =
  "border-line-strong text-fg hover:border-cta-blue hover:text-cta-blue focus-visible:ring-cta-blue disabled:text-fg-low disabled:border-line inline-flex min-h-11 cursor-pointer items-center rounded-full border px-5 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:cursor-default";
export const QUIET = "text-fg-mid hover:text-cta-blue focus-visible:ring-cta-blue min-h-11 cursor-pointer rounded px-1 text-[14px] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2";

export type Edit = (change: (s: FeeScenario) => FeeScenario) => void;

const without = <T,>(o: Record<string, T>, key: string): Record<string, T> => Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));
/** The same record with one key set, or taken out when there is no value. */
const withValue = (o: Record<string, number>, key: string, v: number | undefined): Record<string, number> => (v === undefined ? without(o, key) : { ...o, [key]: v });

/** One block per type of work: its volume, and what a year of it costs the client with each provider. */
export function Work({ config, s, view, fieldsKey, edit }: { config: FeeConfig; s: FeeScenario; view: ScenarioView; fieldsKey: string; edit: Edit }) {
  const { types, baseline } = view.view;
  const missing = activeTypes(config).filter((m) => !types.some((v) => v.type.id === m.id));
  const everyone = types[0]?.entries ?? [];
  const setInput = (typeId: string, next: Partial<MatterInput>) => edit((x) => ({ ...x, inputs: x.inputs.map((i) => (i.matterTypeId === typeId ? { ...i, ...next } : i)) }));
  const setMix = (choose: (v: TypeView) => string) => edit((x) => ({ ...x, mix: Object.fromEntries(types.map((v) => [v.type.id, choose(v)])) }));
  const addId = useId();
  const allId = useId();

  return (
    <Section id="scenario-work" title={t.work} note={t.workHint}>
      {types.length ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="button" className={ACTION} onClick={() => setMix((v) => lowest(v).id)}>
            {t.useLowest}
          </button>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-labelledby={allId}>
            <span id={allId} className="text-fg text-[14px]">
              {t.allTo}
            </span>
            {everyone.map((e) => (
              <button key={e.id} type="button" className={`${ACTION} !px-3.5`} onClick={() => setMix((v) => (v.entries.find((x) => x.id === e.id)?.offered ? e.id : doneBy(s, v, baseline?.id).id))}>
                {nameOf(e)}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-fg mt-4 text-[15px]">{t.noWork}</p>
      )}
      <p className="text-fg-mid mt-3 text-[13px]">{t.costOnly}</p>

      <div key={fieldsKey} className="mt-4">
        {types.map((v) => (
          <WorkRow key={v.type.id} config={config} v={v} doer={doneBy(s, v, baseline?.id).id} setInput={(next) => setInput(v.type.id, next)} edit={edit} />
        ))}
      </div>

      {missing.length ? (
        <div className="border-line border-t pt-4">
          <label htmlFor={addId} className="text-fg text-[14px] font-medium">
            {t.add}
          </label>
          <select
            id={addId}
            value=""
            onChange={(e) => {
              const type = missing.find((m) => m.id === e.target.value);
              if (type) edit((x) => ({ ...x, inputs: [...x.inputs, exampleInput(type)] }));
            }}
            className={`${FIELD} max-w-xs`}
          >
            <option value="">{t.choose}</option>
            {missing.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
    </Section>
  );
}

const FACTS = ["currentFee", "quotedRate", "quotedHours", "knownExtraValue"] as const;

function WorkRow({ config, v, doer, setInput, edit }: { config: FeeConfig; v: TypeView; doer: string; setInput: (next: Partial<MatterInput>) => void; edit: Edit }) {
  const id = useId();
  const { type, input } = v;
  const cheapest = lowest(v).id;
  return (
    <div data-work={type.id} className="border-line border-t py-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 className="text-fg text-[16px] font-semibold">{type.name}</h3>
        <div className="flex items-center gap-2.5">
          <div className="w-[84px] [&_input]:h-11 [&_input]:min-w-0 [&_input]:text-[16px]">
            <NumberField compact label={t.volumeFor(type.name)} value={input.volumePerYear} invalid={labels.invalidRequired} onChange={(n) => setInput({ volumePerYear: n ?? 0 })} />
          </div>
          <span aria-hidden="true" className="text-fg-mid text-[14px]">
            {t.aYear}
          </span>
          <button
            type="button"
            aria-label={t.takeNamed(type.name)}
            className={QUIET}
            onClick={() => edit((x) => ({ ...x, inputs: x.inputs.filter((i) => i.matterTypeId !== type.id), mix: without(x.mix, type.id), outside: without(x.outside, type.id), levers: x.levers.filter((l) => l.matterTypeId !== type.id) }))}
          >
            {t.take}
          </button>
        </div>
      </div>
      <fieldset className="mt-3">
        <legend className="sr-only">{t.who(type.name)}</legend>
        <div className="grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(135px,1fr))]">
          {v.entries.map((e) => (
            <label
              key={e.id}
              data-option={`${type.id}:${e.id}`}
              className={`border-line-strong has-[:checked]:border-cta-blue has-[:checked]:bg-fee-panel has-[:focus-visible]:ring-cta-blue flex min-h-11 items-start gap-2 rounded-xl border px-3 py-2.5 has-[:focus-visible]:ring-2 ${e.offered ? "cursor-pointer" : ""}`}
            >
              <input
                type="radio"
                name={`${id}-who`}
                checked={doer === e.id}
                disabled={!e.offered}
                onChange={() => edit((x) => ({ ...x, mix: { ...x.mix, [type.id]: e.id } }))}
                className="accent-cta-blue mt-0.5 h-4 w-4 shrink-0 focus-visible:outline-none"
              />
              <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-2 sm:block">
                <span className="text-fg block text-[13px] leading-tight">{nameOf(e)}</span>
                <span className="text-fg block text-[15px] font-semibold tabular-nums sm:mt-1">{e.offered ? money(e.pays! * input.volumePerYear) : <span className="text-fg-mid text-[13px] font-normal">{labels.notOffered}</span>}</span>
                {e.id === cheapest ? <span className="text-fg-mid block text-[12px]">{t.lowest}</span> : null}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <details className="group mt-1">
        <Summary>
          <span className="text-[14px] font-medium">
            {t.size}
            <span className="sr-only">: {type.name}</span>
          </span>
        </Summary>
        <div className="grid gap-4 pb-2 pt-1 sm:grid-cols-2 sm:items-end">
          <NumberField label={type.valueLabel} value={input.value} invalid={labels.invalidRequired} onChange={(n) => setInput({ value: n ?? 0 })} />
          {type.sizeMeasures.map((m, i) => (
            <NumberField key={m.id} label={m.label} value={input.sizes[i]} invalid={labels.invalidRequired} onChange={(n) => setInput({ sizes: input.sizes.map((x, j) => (j === i ? (n ?? 0) : x)) })} />
          ))}
          <div>
            <label htmlFor={`${id}-complexity`} className="text-fg text-[14px] font-medium">
              {labels.complexity}
            </label>
            <select id={`${id}-complexity`} value={input.complexityId} onChange={(e) => setInput({ complexityId: e.target.value })} className={FIELD}>
              {config.complexityLevels.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <NumberField
            label={t.outside}
            value={v.inHouse.assumptions.outsideCounselPct}
            max={IN_HOUSE_MAX.outsideCounselPct}
            invalid={labels.inHouse.invalid("100")}
            onChange={(n) => edit((x) => ({ ...x, outside: withValue(x.outside, type.id, n) }))}
          />
          {FACTS.map((k) => (
            <NumberField key={k} label={labels.facts[k]} value={input[k]} optional invalid={labels.invalidOptional} onChange={(n) => setInput({ [k]: n })} />
          ))}
        </div>
      </details>
    </div>
  );
}

/** All of the work, so dollars can share one scale here. */
export function ClientPays({ results, children }: { results: ScenarioResults & { fills?: Record<string, string> }; children?: ReactNode }) {
  const rows = [{ id: "mix", name: t.mix, sum: results.mix, fill: "bg-fg" }, ...results.providers.map((p) => ({ ...p, name: t.all(midSentence(p.name)), fill: results.fills?.[p.id] ?? "bg-fee-competitor" }))];
  const top = Math.max(1, ...rows.map((r) => r.sum.pays));
  return (
    <section aria-labelledby="scenario-client" className={CARD}>
      <h2 id="scenario-client" className={H2}>
        {t.client}
      </h2>
      <p className="text-fg mt-2 text-[14px] font-medium">{notes.illustrative}</p>
      <ul className="mt-4 space-y-2.5">
        {rows.map((r) => (
          <li key={r.id} className={r.id === "mix" ? "pb-2 font-semibold" : ""}>
            <span className="text-fg flex justify-between gap-3 text-[14px]">
              <span>{r.name}</span>
              <span data-pays={r.id} className="tabular-nums">
                {money(r.sum.pays)}
              </span>
            </span>
            <span aria-hidden="true" className="mt-1 block">
              <span className={`${r.fill} block h-3.5 min-w-[2px] rounded-r motion-safe:transition-[width] motion-safe:duration-300`} style={{ width: `${(r.sum.pays / top) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      {children}
    </section>
  );
}

/** What the mix saves or adds, against one traditional firm now and on the published figures. */
export function MixInWords({ view, published }: { view: ScenarioView; published: Sum | null }) {
  const { baseline, excluded, counted } = view.view;
  if (!baseline) return null;
  const one = sumOf(counted, () => baseline.id).pays;
  const name = `the ${midSentence(baseline.shortName)} firm`;
  const gap = one - view.mix.pays;
  const change = published ? changeText(published.pays, view.mix.pays) : "";
  return (
    <div className="border-line text-fg mt-4 space-y-2 border-t pt-4 text-[15px] leading-relaxed">
      <p data-mix-words>{Math.abs(gap) < 0.5 ? t.same(name) : gap > 0 ? t.less(money(gap), name) : t.more(money(-gap), name)}</p>
      {published && change ? <p className="text-fg-mid">{change === labels.dashboard.change.same ? t.vsPublishedSame : t.vsPublished(change, money(published.pays))}</p> : null}
      {excluded.length ? <p className="text-fg-mid text-[14px]">{t.excluded(excluded.map((m) => m.name).join(", "))}</p> : null}
    </div>
  );
}

/** A percentage change, by slider or typed. */
function LeverRow({ name, provider, value, onChange }: { name: string; provider: string; value: number; onChange: (v: number) => void }) {
  const id = useId();
  const [text, setText] = useState<string | null>(null);
  const signed = `${value > 0 ? "+" : ""}${value}%`;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_92px] items-center gap-x-4 py-1.5">
      <label htmlFor={id} className="text-fg text-[14px]">
        {name}
        <span className="sr-only">, {provider}</span>
      </label>
      <span className="row-span-2 flex items-center gap-1.5">
        <input
          type="number"
          inputMode="numeric"
          min={LEVER_MIN}
          max={LEVER_MAX}
          step={5}
          aria-label={t.typed(name, provider)}
          value={text ?? value}
          onChange={(e) => {
            setText(e.target.value);
            const v = Number(e.target.value);
            if (e.target.value !== "" && Number.isFinite(v) && v >= LEVER_MIN && v <= LEVER_MAX) onChange(v);
          }}
          onBlur={() => {
            // Outside the range, the nearest end is taken. Blank goes back to the last figure.
            const v = Number(text);
            if (text && Number.isFinite(v)) onChange(Math.min(LEVER_MAX, Math.max(LEVER_MIN, v)));
            setText(null);
          }}
          className="border-line-strong bg-surface text-fg focus-visible:border-cta-blue focus-visible:ring-cta-blue h-11 w-[70px] rounded-lg border px-2 text-[16px] tabular-nums focus-visible:outline-none focus-visible:ring-2"
        />
        <span aria-hidden="true" className="text-fg-mid text-[14px]">
          %
        </span>
      </span>
      <input
        id={id}
        type="range"
        min={LEVER_MIN}
        max={LEVER_MAX}
        step={5}
        value={value}
        aria-valuetext={signed}
        onChange={(e) => onChange(Number(e.target.value))}
        className="accent-cta-blue focus-visible:ring-cta-blue h-6 w-full cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2"
      />
    </div>
  );
}

const leverName = (l: { kind: LeverKind; matterTypeId?: string }, config: FeeConfig) => `${t.levers[l.kind]}${l.matterTypeId ? `, ${config.matterTypes.find((m) => m.id === l.matterTypeId)?.name}` : ""}`;

export function Assumptions({ config, start, s, fieldsKey, edit }: { config: FeeConfig; start: InHouseStart; s: FeeScenario; fieldsKey: string; edit: Edit }) {
  const active = config.providers.filter((p) => p.active).sort((a, b) => a.order - b.order);
  const inHouseChanges = Object.keys(s.inHouse).length;
  const some = s.levers.length + Object.keys(s.margins).length + inHouseChanges > 0;
  const { outsideCounselPct: _, costRates, ...rest } = start;
  void _;
  const inHouse = { ...costRates, ...rest, ...s.inHouse };
  return (
    <Section id="scenario-assumptions" title={sections.assumptions} note={t.leversHint}>
      <div key={fieldsKey} className="mt-3">
        {active.map((p) => (
          <ProviderAssumptions key={p.id} config={config} p={p} s={s} edit={edit} />
        ))}
        <details className="border-line group border-t">
          <Summary>
            <AssumptionTitle name={labels.inHouse.name} count={inHouseChanges} />
          </Summary>
          <p className="text-fg-mid text-[13px] leading-snug">{labels.inHouse.assumptionsHint}</p>
          <div className="mt-3 grid gap-4 pb-4 sm:grid-cols-2 sm:items-end">
            {IN_HOUSE_KEYS.flatMap((k) =>
              k === "outsideCounselPct"
                ? []
                : [<NumberField key={k} label={labels.inHouse.fields[k]} value={inHouse[k]} max={IN_HOUSE_MAX[k]} invalid={labels.inHouse.invalid(IN_HOUSE_MAX[k].toLocaleString("en-US"))} onChange={(v) => edit((x) => ({ ...x, inHouse: { ...x.inHouse, [k]: v ?? 0 } }))} />],
            )}
          </div>
        </details>
      </div>
      {some ? (
        <button type="button" className={`${ACTION} mt-2`} onClick={() => edit((x) => ({ ...x, levers: [], margins: {}, inHouse: {} }))}>
          {t.clearAll}
        </button>
      ) : null}
    </Section>
  );
}

const AssumptionTitle = ({ name, count }: { name: string; count: number }) => (
  <span>
    {name}
    <span className="text-fg-mid block text-[13px] font-normal">{t.changes(count)}</span>
  </span>
);

function ProviderAssumptions({ config, p, s, edit }: { config: FeeConfig; p: Provider; s: FeeScenario; edit: Edit }) {
  const id = useId();
  const [scope, setScope] = useState("");
  const kinds = leversFor(config, p);
  const own = s.levers.filter((l) => l.providerId === p.id);
  const typeId = s.inputs.some((i) => i.matterTypeId === scope) ? scope : "";
  const set = (l: Lever) => edit((x) => ({ ...x, levers: setLever(x.levers, l) }));
  const row = (kind: LeverKind) => {
    const at = { kind, providerId: p.id, ...(typeId && PER_TYPE.includes(kind) ? { matterTypeId: typeId } : {}) };
    return <LeverRow key={kind} name={t.levers[kind]} provider={p.shortName} value={leverValue(s.levers, at)} onChange={(changePct) => set({ ...at, changePct })} />;
  };
  return (
    <details data-assumptions={p.id} className="border-line group border-t">
      <Summary>
        <AssumptionTitle name={p.name} count={own.length + (s.margins[p.id] === undefined ? 0 : 1)} />
      </Summary>
      <div className="pb-4">
        <label htmlFor={id} className="text-fg text-[14px] font-medium">
          {kinds.includes("listPrice") ? t.scopeFor : t.scopeForHours}
        </label>
        <select id={id} value={typeId} onChange={(e) => setScope(e.target.value)} className={`${FIELD} mb-2 max-w-xs`}>
          <option value="">{t.allTypes}</option>
          {activeTypes(config)
            .filter((m) => s.inputs.some((i) => i.matterTypeId === m.id))
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
        </select>
        {kinds.filter((k) => PER_TYPE.includes(k)).map(row)}
        <div className="border-line mt-2 border-t pt-2">{kinds.filter((k) => !PER_TYPE.includes(k)).map(row)}</div>
        <div className="mt-3 max-w-xs">
          <NumberField
            label={t.margin}
            value={s.margins[p.id]}
            optional
            zeroAllowed
            max={99}
            invalid={t.marginInvalid}
            onChange={(v) => edit((x) => ({ ...x, margins: withValue(x.margins, p.id, v) }))}
          />
          <p className="text-fg-mid mt-1 text-[13px] leading-snug">{t.marginHint}</p>
        </div>
        {own.length ? (
          <ul className="mt-3 flex flex-wrap gap-2">
            {own.map((l) => (
              <li key={`${l.kind}:${l.matterTypeId ?? ""}`} className="bg-fee-panel text-fg flex items-center gap-1 rounded-full pl-3.5 text-[13px]">
                {leverName(l, config)}: {l.changePct > 0 ? "+" : ""}
                {l.changePct}%
                <button type="button" aria-label={t.clear(`${leverName(l, config)}, ${p.shortName}`)} onClick={() => set({ ...l, changePct: 0 })} className="focus-visible:ring-cta-blue hover:text-cta-blue h-9 w-9 cursor-pointer rounded-full text-[16px] focus-visible:outline-none focus-visible:ring-2">
                  <span aria-hidden="true">×</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </details>
  );
}

const SIGNED = (v: number) => (Math.abs(v) < 0.005 ? money(0) : v > 0 ? `+${money(v)}` : money(v));
/** Under half a cent is floating point, not an effect. */
const moves = (m: { lower: number; higher: number }) => Math.max(Math.abs(m.lower), Math.abs(m.higher)) >= 0.005;

/** Two tornado charts for one matter. Each value is printed, so the chart is its own table. */
export function SensitivityCharts({ config, s }: { config: FeeConfig; s: FeeScenario }) {
  const id = useId();
  const [picked, setPicked] = useState("");
  const types = activeTypes(config).filter((m) => s.inputs.some((i) => i.matterTypeId === m.id));
  const type = types.find((m) => m.id === picked) ?? types[0];
  if (!type) return null;
  const result = sensitivity(config, s, type.id);
  const subject = config.providers.find((p) => p.active && p.role === "subject")!;
  const pct = percent(SENSITIVITY_PCT);
  // The note is the brief's own words. It is held back if the figures ever say otherwise, such as with a price worked out from cost.
  const holds = result?.rows.every((r) => r.provider.id !== subject.id || r.kind === "billingRates" || r.kind === "listPrice" || !moves(r.fee));
  return (
    <Section id="scenario-sensitivity" title={t.sensitivity} note={t.sensitivityHint(pct)}>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="w-full max-w-xs">
          <label htmlFor={id} className="text-fg text-[14px] font-medium">
            {labels.matterType}
          </label>
          <select id={id} value={type.id} onChange={(e) => setPicked(e.target.value)} className={FIELD}>
            {types.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <ul aria-hidden="true" className="text-fg flex gap-5 text-[13px]">
          <li className="flex items-center gap-1.5">
            <span className="bg-fee-lower h-2.5 w-2.5 rounded-[2px]" />
            {t.lower(pct)}
          </li>
          <li className="flex items-center gap-1.5">
            <span className="bg-fee-higher h-2.5 w-2.5 rounded-[2px]" />
            {t.higher(pct)}
          </li>
        </ul>
      </div>
      {result ? (
        <div className="mt-6 grid gap-x-12 gap-y-8 lg:grid-cols-2">
          {(["margin", "fee"] as const).map((what) => {
            const size = (m: { lower: number; higher: number }) => Math.max(Math.abs(m.lower), Math.abs(m.higher));
            const rows = result.rows.filter((r) => moves(r[what])).sort((a, b) => size(b[what]) - size(a[what]));
            const still = result.rows.filter((r) => !moves(r[what]));
            const top = rows.length ? size(rows[0][what]) : 1;
            const name = (r: (typeof rows)[number]) => `${t.levers[r.kind]}, ${midSentence(r.provider.shortName)}`;
            const bar = (v: number, fill: string) => <span className={`${fill} absolute h-2.5 ${v < 0 ? "rounded-l" : "rounded-r"}`} style={{ width: `${(Math.abs(v) / top) * 50}%`, [v < 0 ? "right" : "left"]: "50%" }} />;
            return (
              <div key={what} data-sensitivity={what} className="min-w-0">
                <h3 className="text-fg text-[16px] font-semibold">{t.effectOn[what]}</h3>
                <p className="text-fg-mid mt-1 text-[14px]">{t.from(money(result[what]))}</p>
                {what === "fee" && holds ? <p className="text-fg mt-2 text-[15px] leading-relaxed">{sensitivityNote}</p> : null}
                {rows.length ? (
                  <table aria-label={`${t.effectOn[what]}: ${type.name}`} className="mt-3 w-full table-fixed text-[13px] tabular-nums">
                    <thead>
                      <tr className="text-fg align-bottom">
                        <th scope="col" className="py-1.5 text-left font-semibold">
                          {t.assumption}
                        </th>
                        <th scope="col" className="w-[76px] py-1.5 pl-2 text-right font-semibold">
                          {t.lower(pct)}
                        </th>
                        <th scope="col" className="w-[76px] py-1.5 pl-2 text-right font-semibold">
                          {t.higher(pct)}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={`${r.provider.id}:${r.kind}`} className="border-line text-fg border-t">
                          <th scope="row" className="py-2 text-left font-normal">
                            {name(r)}
                            <span aria-hidden="true" className="relative mt-1.5 block h-[22px]">
                              <span className="border-fg-low absolute inset-y-0 left-1/2 border-l" />
                              <span className="absolute inset-x-0 top-0">{bar(r[what].lower, "bg-fee-lower")}</span>
                              <span className="absolute inset-x-0 top-3">{bar(r[what].higher, "bg-fee-higher")}</span>
                            </span>
                          </th>
                          <td className="py-2 pl-2 text-right align-bottom">{SIGNED(r[what].lower)}</td>
                          <td className="py-2 pl-2 text-right align-bottom">{SIGNED(r[what].higher)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-fg mt-3 text-[15px]">{t.nothingMoves}</p>
                )}
                {rows.length && still.length ? <p className="text-fg-mid border-line mt-1 border-t pt-3 text-[13px] leading-relaxed">{t.noEffect(still.map(name).join("; "))}</p> : null}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-fg mt-4 text-[15px]">{t.notOffered}</p>
      )}
    </Section>
  );
}

export interface CompareColumn {
  id: string;
  name: string;
  results: ScenarioResults;
  /** Why no change is shown, when there is none to show. */
  apart: string | null;
}
export const COMPARE_MAX = 3;

export function Compare({ options, chosen, onChoose, baseline, columns, reference }: { options: { id: string; name: string }[]; chosen: string[]; onChoose: (ids: string[]) => void; baseline: ScenarioResults | null; columns: CompareColumn[]; reference: string }) {
  const lines = (r: ScenarioResults) => [{ id: "mix", name: t.mix, sum: r.mix }, ...r.providers.map((p) => ({ ...p, name: t.all(midSentence(p.name)) }))];
  const full = chosen.length >= COMPARE_MAX;
  const rows = lines(baseline ?? columns[0]?.results ?? { mix: { pays: 0, cost: 0, margin: 0, hours: 0, technology: 0 }, providers: [] });
  const show = (key: keyof Sum, id: string, sum: Sum | undefined) => (!sum || (key === "margin" && id === IN_HOUSE_ID) ? labels.none : key === "hours" ? hours(Math.round(sum.hours)) : money(sum[key]));
  return (
    <Section id="scenario-compare" title={t.compare} note={t.compareHint}>
      <fieldset className="mt-3">
        <legend className="sr-only">{t.compare}</legend>
        <div className="flex flex-wrap gap-x-7">
          {options.map((o) => {
            const on = chosen.includes(o.id);
            return (
              <label key={o.id} className={`flex min-h-11 items-center gap-2.5 text-[15px] ${full && !on ? "text-fg-mid" : "text-fg cursor-pointer"}`}>
                <input
                  type="checkbox"
                  checked={on}
                  disabled={full && !on}
                  onChange={() => onChoose(on ? chosen.filter((c) => c !== o.id) : [...chosen, o.id])}
                  className="accent-cta-blue focus-visible:ring-cta-blue h-[18px] w-[18px] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                />
                {o.name}
              </label>
            );
          })}
        </div>
        {full && options.length > COMPARE_MAX ? <p className="text-fg-mid text-[13px]">{t.compareLimit}</p> : null}
      </fieldset>
      {columns.length ? (
        <>
          {columns.some((c) => c.apart === t.differentWork) ? <p className="text-fg-mid mt-3 max-w-[76ch] text-[14px]">{t.differentWorkNote(reference)}</p> : null}
          <Scroll label={labels.dashboard.tableOf(t.compare)}>
            <table className="w-full text-[13px] tabular-nums sm:text-[14px]" style={{ minWidth: 110 + 90 * (columns.length + 1) }}>
              <thead>
                <tr className="align-bottom">
                  <th scope="col" className={HEAD}>
                    <span className="sr-only">{labels.measure}</span>
                  </th>
                  {baseline ? (
                    <th scope="col" className={HEAD}>
                      {t.baseline}
                    </th>
                  ) : null}
                  {columns.map((c) => (
                    <th key={c.id} scope="col" className={HEAD}>
                      {c.name}
                      {c.apart ? <span className="text-fg-mid block text-[12px] font-normal">{c.apart}</span> : null}
                    </th>
                  ))}
                </tr>
              </thead>
              {(Object.keys(t.measures) as (keyof Sum)[]).map((key) => (
                <tbody key={key}>
                  <tr className="border-line-strong border-t">
                    <th scope="rowgroup" colSpan={columns.length + (baseline ? 2 : 1)} className="text-fg pb-1 pt-4 text-left font-semibold">
                      {t.measures[key]}
                    </th>
                  </tr>
                  {rows.map((row) => {
                    const base = baseline ? row.sum[key] : null;
                    return (
                      <tr key={row.id} className="border-line border-t align-top">
                        <th scope="row" className={`${ROW_HEAD} !font-normal`}>
                          {row.name}
                        </th>
                        {baseline ? <td className={CELL}>{show(key, row.id, row.sum)}</td> : null}
                        {columns.map((c) => {
                          const sum = lines(c.results).find((x) => x.id === row.id)?.sum;
                          const change = sum && !c.apart && !(key === "margin" && row.id === IN_HOUSE_ID) ? changeText(base, sum[key]) : "";
                          return (
                            <td key={c.id} data-compare={`${c.id}:${row.id}:${key}`} className={CELL}>
                              {show(key, row.id, sum)}
                              {change && change !== labels.dashboard.change.same ? <span className="text-fg-mid block text-[12px]">{change}</span> : null}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              ))}
            </table>
          </Scroll>
          <p className="text-fg-mid mt-3 text-[13px]">{t.inHouseNote}</p>
        </>
      ) : (
        <p className="text-fg mt-3 text-[15px]">{t.compareNone}</p>
      )}
    </Section>
  );
}

/** Provider colors by id, for bars drawn from saved totals. */
export const fillsOf = (config: FeeConfig): Record<string, string> => ({
  ...Object.fromEntries(config.providers.map((p) => [p.id, fillOf({ provider: p })])),
  [IN_HOUSE_ID]: fillOf({ provider: null }),
});
