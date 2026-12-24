"use client";

import { useState } from "react";
import { DANGER, QUIET } from "@/components/admin/useAdminRequest";
import { addSize, addType, inOrder, mixTotal, moveType, patchAssumptions, patchType, removeSize, removeType, weightTotal } from "@/lib/fee-calculator/edit";
import { CAPABILITIES, LEVELS, type MatterType, type Provider, type ProviderAssumptions } from "@/lib/fee-calculator/engine";
import { sourceKey } from "@/lib/fee-calculator/fees";
import { CAPABILITY_LABELS, LEVEL_LABELS, LINEAR_LABELS, METHOD_LABELS, TERM_LABELS, partLabel } from "@/lib/fee-calculator/fields";
import { FeePreview } from "./FeePreview";
import { withSource } from "./source";
import { Check, Choice, Grid, ItemList, LinearTable, Num, Problems, Section, SourceField, Text, Total, type TabProps } from "./controls";

type Method = ProviderAssumptions["feeMethod"];
const RATES = ["hours", "tokensThousands", "platformUnits", "risk", "listPrice"] as const;
const entries = <K extends string>(o: Record<K, string>) => Object.entries(o) as [K, string][];

export function TypesTab(props: TabProps) {
  const { doc, live, edit, problems } = props;
  const types = inOrder(doc.config.matterTypes);
  const [picked, setPicked] = useState(types[0].id);
  /** Adding or removing a size measure moves the fields along, so they start again. */
  const [round, setRound] = useState(0);
  const type = types.find((m) => m.id === picked) ?? types[0];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <div className="space-y-6">
        <ItemList
          label="Matter types"
          items={types.map((m) => ({ id: m.id, name: m.name, active: m.active, problem: problems.some((q) => q.typeId === m.id) }))}
          selected={type.id}
          onSelect={setPicked}
          onMove={(id, by) => edit(moveType(doc, id, by))}
        />
        <AddType
          types={types}
          onAdd={(name, from) => {
            const added = addType(doc, name, from);
            edit(added.doc);
            setPicked(added.id);
          }}
        />
        <FeePreview doc={doc} live={live} typeId={type.id} />
      </div>
      <TypeForm key={`${type.id}-${round}`} {...props} type={type} published={live.config.matterTypes.some((m) => m.id === type.id)} resized={() => setRound((n) => n + 1)} />
    </div>
  );
}

function TypeForm({ doc, live, edit, problems, type: m, published, resized }: TabProps & { type: MatterType; published: boolean; resized: () => void }) {
  const set = (next: Partial<MatterType>) => edit(patchType(doc, m.id, next));
  const providers = inOrder(doc.config.providers);
  const sizes = m.sizeMeasures.map((s) => s.label);
  const [newSize, setNewSize] = useState("");
  const alternative = m.alternative.kind === "provider" ? `provider:${m.alternative.providerId}` : m.alternative.kind;

  return (
    <div className="min-w-0 space-y-6">
        <h2 className="text-lg font-semibold">{m.name}</h2>
        <Problems items={problems.filter((p) => p.typeId === m.id)} />
        <Grid>
          <Text label="Name" value={m.name} onChange={(name) => set({ name })} />
          <Text label="Label for the value field" value={m.valueLabel} onChange={(valueLabel) => set({ valueLabel })} />
          <Check label="Active: shown in the calculator" checked={m.active} onChange={(active) => set({ active })} />
        </Grid>
        <Text label="Description" optional multiline value={m.description} onChange={(description) => set({ description })} />

        <Section title="Size measures" hint="One to four, such as pages or documents. Every size rate below follows them.">
          <ul className="space-y-3">
            {m.sizeMeasures.map((s, i) => (
              <li key={s.id} className="flex max-w-md items-end gap-2">
                <div className="flex-1">
                  <Text label={`Size measure ${i + 1}`} value={s.label} onChange={(label) => set({ sizeMeasures: m.sizeMeasures.map((x, j) => (j === i ? { ...x, label } : x)) })} />
                </div>
                <button
                  type="button"
                  className={`${QUIET} h-11`}
                  disabled={m.sizeMeasures.length === 1}
                  aria-label={`Remove ${s.label}`}
                  onClick={() => {
                    if (!window.confirm(`Remove "${s.label}" and its rates for every provider?`)) return;
                    edit(patchType(doc, m.id, removeSize(m, i)));
                    resized();
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          {m.sizeMeasures.length < 4 ? (
            <form
              className="flex max-w-md items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newSize.trim()) return;
                edit(patchType(doc, m.id, addSize(m, newSize.trim())));
                resized();
              }}
            >
              <div className="flex-1">
                <Text label="Add a size measure" optional value={newSize} onChange={setNewSize} />
              </div>
              <button className={`${QUIET} h-11`}>Add</button>
            </form>
          ) : null}
        </Section>

        <Section title="Saved example" hint="The matter the calculator and dashboard open with.">
          <Grid>
            <Num label={m.valueLabel} value={m.example.value} onChange={(value) => set({ example: { ...m.example, value } })} />
            {sizes.map((s, i) => (
              <Num key={i} label={s} value={m.example.sizes[i]} onChange={(v) => set({ example: { ...m.example, sizes: m.example.sizes.map((x, j) => (j === i ? v : x)) } })} />
            ))}
            <Choice label="Complexity" value={m.example.complexityId} options={doc.config.complexityLevels.map((c) => [c.id, c.label])} onChange={(complexityId) => set({ example: { ...m.example, complexityId } })} />
            <Num label="Matters a year" value={m.example.volumePerYear} onChange={(volumePerYear) => set({ example: { ...m.example, volumePerYear } })} />
          </Grid>
        </Section>

        <Section title="Prices to compare with">
          <Grid>
            <Choice
              label="Reference price comes from"
              value={m.referenceSource}
              options={[
                ["market", "The market price below"],
                ["cost", "Cost plus a target margin"],
              ]}
              onChange={(referenceSource) => set({ referenceSource })}
            />
            <Num label="Target margin, %" max={95} value={m.targetMarginPct} onChange={(targetMarginPct) => set({ targetMarginPct })} />
            <Choice
              label="Client's next best alternative"
              value={alternative}
              options={[...providers.map((p): [string, string] => [`provider:${p.id}`, `${p.name}'s fee`]), ["other", "Another provider's price below"], ["none", "None"]]}
              onChange={(v) => set({ alternative: v === "other" || v === "none" ? { kind: v } : { kind: "provider", providerId: v.slice("provider:".length) } })}
            />
          </Grid>
          <LinearTable
            caption="Prices to compare with"
            sizes={sizes}
            rows={[
              { label: "Market price, $", value: m.referencePrice, percent: true, onChange: (referencePrice) => set({ referencePrice }) },
              { label: "Another provider, $", value: m.otherProviderPrice, percent: true, onChange: (otherProviderPrice) => set({ otherProviderPrice }) },
            ]}
          />
        </Section>

        <Section title="Value of a better result" hint="Each as a percentage. The first four are shares of the matter's value.">
          <Grid>
            {(["gainPct", "lossAvoidedPct", "timePct", "certaintyPct", "attributionPct", "confidencePct", "sharePct"] as const).map((k) => (
              <Num key={k} label={partLabel(k)} max={100} value={m.value[k]} onChange={(v) => set({ value: { ...m.value, [k]: v } })} />
            ))}
          </Grid>
          <Check label="Taper: count less of the value on very large matters" checked={m.value.taper.enabled} onChange={(enabled) => set({ value: { ...m.value, taper: { ...m.value.taper, enabled } } })} />
          {m.value.taper.enabled ? (
            <Grid>
              <Num label="Taper starts at, $" value={m.value.taper.startsAt} onChange={(startsAt) => set({ value: { ...m.value, taper: { ...m.value.taper, startsAt } } })} />
              <Num label="Exponent, 0 to 1" max={1} value={m.value.taper.exponent} onChange={(exponent) => set({ value: { ...m.value, taper: { ...m.value.taper, exponent } } })} />
            </Grid>
          ) : null}
        </Section>

        <Section title="Pricing">
          <Grid>
            <Choice label="Method" value={m.terms.method} options={entries(TERM_LABELS)} onChange={(method) => set({ terms: { ...m.terms, method } })} />
            {(["valueParticipationPct", "atRiskPct"] as const).map((k) => (
              <Num key={k} label={partLabel(k)} max={100} value={m.terms[k]} onChange={(v) => set({ terms: { ...m.terms, [k]: v } })} />
            ))}
          </Grid>
          <p className="text-sm font-medium">Capability weights, %</p>
          <Grid>
            {CAPABILITIES.map((k) => (
              <Num key={k} label={CAPABILITY_LABELS[k]} max={100} value={m.capabilityWeights[k]} onChange={(v) => set({ capabilityWeights: { ...m.capabilityWeights, [k]: v } })} />
            ))}
          </Grid>
          <Total value={weightTotal(m.capabilityWeights)} />
        </Section>

        <SourceField what="this matter type's prices and value" value={doc.sources[sourceKey.type(m.id)]} onChange={(s) => edit(withSource(doc, sourceKey.type(m.id), s))} />

        <Section title="Each provider on this work">
          {providers.map((p) => (
            <ProviderWork key={p.id} {...{ doc, live, edit, problems }} type={m} provider={p} />
          ))}
        </Section>

        {published ? (
          <p className="text-fg-mid text-sm">This matter type has been published, so it can be made inactive but not deleted.</p>
        ) : (
          <button type="button" className={DANGER} onClick={() => window.confirm(`Delete ${m.name} from the draft?`) && edit(removeType(doc, m.id))}>
            Delete this matter type
          </button>
        )}
    </div>
  );
}

function ProviderWork({ doc, edit, problems, type, provider }: TabProps & { type: MatterType; provider: Provider }) {
  const a = type.byProvider[provider.id];
  if (!a) return null;
  const set = (next: Partial<ProviderAssumptions>) => edit(patchAssumptions(doc, type.id, provider.id, next));
  const key = sourceKey.pair(type.id, provider.id);
  const mine = problems.filter((p) => p.typeId === type.id && p.providerId === provider.id);
  return (
    <details className="border-line-strong rounded-lg border">
      <summary className="focus-visible:ring-cta-blue min-h-11 cursor-pointer rounded-lg px-4 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2">
        {provider.name}
        <span className="text-fg-mid font-normal">
          {" "}
          · {METHOD_LABELS[a.feeMethod]} · {doc.sources[key] ? "Verified" : "Unverified"}
          {provider.active ? "" : " · Inactive"}
          {mine.length ? " · Needs a fix" : ""}
        </span>
      </summary>
      <div className="space-y-5 px-4 pb-5 pt-1">
        <Problems items={mine} />
        <Grid>
          <Choice<Method> label="Fee method" value={a.feeMethod} options={entries(METHOD_LABELS)} onChange={(feeMethod) => set({ feeMethod })} />
          <Num label="Value delivered, %" max={100} value={a.valueDeliveredPct} onChange={(valueDeliveredPct) => set({ valueDeliveredPct })} />
        </Grid>
        <LinearTable
          caption={`${provider.name}: hours, technology, risk and price list`}
          sizes={type.sizeMeasures.map((s) => s.label)}
          rows={RATES.map((k) => ({ label: LINEAR_LABELS[k], value: a[k], percent: k === "risk" || k === "listPrice", onChange: (v) => set({ [k]: v }) }))}
        />
        <div className="space-y-2">
          <p className="text-sm font-medium">Lawyer mix, % of hours</p>
          <Grid>
            {LEVELS.map((l) => (
              <Num key={l} label={LEVEL_LABELS[l]} max={100} value={a.mix[l]} onChange={(v) => set({ mix: { ...a.mix, [l]: v } })} />
            ))}
          </Grid>
          <Total value={mixTotal(a.mix)} />
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Capability scores, 0.5 to 2.0. Market standard is 1.0.</p>
          <Grid>
            {CAPABILITIES.map((k) => (
              <Num key={k} label={CAPABILITY_LABELS[k]} max={2} value={a.capability[k]} onChange={(v) => set({ capability: { ...a.capability, [k]: v } })} />
            ))}
          </Grid>
        </div>
        <SourceField what={`${provider.name} on this work`} value={doc.sources[key]} onChange={(s) => edit(withSource(doc, key, s))} />
      </div>
    </details>
  );
}

function AddType({ types, onAdd }: { types: MatterType[]; onAdd: (name: string, from: string | null) => void }) {
  const [name, setName] = useState("");
  const [from, setFrom] = useState("");
  const [round, setRound] = useState(0);
  return (
    <form
      className="border-line space-y-3 border-t pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        onAdd(name.trim(), types.some((m) => m.id === from) ? from : null);
        setName("");
        setRound((n) => n + 1);
      }}
    >
      <h3 className="text-sm font-semibold">Add a matter type</h3>
      <Text key={round} label="Name" optional value={name} onChange={setName} />
      <Choice label="Start from" value={from} options={[["", "Blank"], ...types.map((m): [string, string] => [m.id, `A copy of ${m.name}`])]} onChange={setFrom} />
      <button className={QUIET}>Add matter type</button>
      <p className="text-fg-mid text-[13px]">It starts inactive. Tick Active when it is ready.</p>
    </form>
  );
}
