"use client";

import { useState } from "react";
import { DANGER, QUIET } from "@/components/admin/useAdminRequest";
import { addProvider, inOrder, moveProvider, patchProvider, removeProvider, setRole } from "@/lib/fee-calculator/edit";
import { LEVELS, type Provider } from "@/lib/fee-calculator/engine";
import { sourceKey } from "@/lib/fee-calculator/fees";
import { LEVEL_LABELS, ROLE_LABELS, partLabel } from "@/lib/fee-calculator/fields";
import { money } from "@/lib/fee-calculator/format";
import { withSource } from "./source";
import { Check, Choice, Grid, ItemList, Num, Problems, Section, SourceField, Text, type TabProps } from "./controls";

export function ProvidersTab({ doc, live, edit, problems }: TabProps) {
  const providers = inOrder(doc.config.providers);
  const [picked, setPicked] = useState(providers[0].id);
  const p = providers.find((x) => x.id === picked) ?? providers[0];
  const set = (next: Partial<Provider>) => edit(patchProvider(doc, p.id, next));
  const mine = problems.filter((x) => x.providerId === p.id && !x.typeId);
  const published = live.config.providers.some((x) => x.id === p.id);
  const platform = p.platform.unitsPerYear ? (p.platform.annualSpend * p.platform.serviceSharePct) / 100 / p.platform.unitsPerYear : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <div className="space-y-6">
        <ItemList
          label="Providers"
          items={providers.map((x) => ({ id: x.id, name: x.name, active: x.active, problem: problems.some((q) => q.providerId === x.id && !q.typeId) }))}
          selected={p.id}
          onSelect={setPicked}
          onMove={(id, by) => edit(moveProvider(doc, id, by))}
        />
        <AddProvider
          providers={providers}
          onAdd={(name, from) => {
            const added = addProvider(doc, name, from);
            edit(added.doc);
            setPicked(added.id);
          }}
        />
      </div>

      <div key={p.id} className="space-y-6">
        <h2 className="text-lg font-semibold">{p.name}</h2>
        <Problems items={mine} />
        <Grid>
          <Text label="Name" value={p.name} onChange={(name) => set({ name })} />
          <Text label="Short name" value={p.shortName} onChange={(shortName) => set({ shortName })} />
          <Choice label="Role" value={p.role} options={Object.entries(ROLE_LABELS) as [Provider["role"], string][]} onChange={(role) => edit(setRole(doc, p.id, role))} />
        </Grid>
        <p className="text-fg-mid text-sm">One active provider is the baseline and one is the subject. Giving either role to this provider takes it from the one that has it.</p>
        <Check label="Active: shown in the calculator" checked={p.active} onChange={(active) => set({ active })} />

        <Section title="Hourly figures">
          <div className="relative overflow-x-auto pb-1">
          <table className="w-full max-w-xl border-collapse text-sm">
            <caption className="sr-only">Billing rate and cost by lawyer level</caption>
            <thead>
              <tr className="text-fg-mid text-left text-[13px]">
                <th scope="col" className="pb-2">
                  <span className="sr-only">Level</span>
                </th>
                <th scope="col" className="px-2 pb-2 font-medium">
                  {partLabel("billingRates")}
                </th>
                <th scope="col" className="px-2 pb-2 font-medium">
                  {partLabel("costRates")}
                </th>
              </tr>
            </thead>
            <tbody>
              {LEVELS.map((l) => (
                <tr key={l} className="align-top">
                  <th scope="row" className="whitespace-nowrap py-1 pr-2 text-left font-medium leading-9">
                    {LEVEL_LABELS[l]}
                  </th>
                  {(["billingRates", "costRates"] as const).map((k) => (
                    <td key={k} className="px-2 py-1">
                      <Num compact label={`${LEVEL_LABELS[l]}: ${partLabel(k)}`} value={p[k][l]} onChange={(v) => set({ [k]: { ...p[k], [l]: v } })} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </Section>

        <Section title="Technology" hint="Leave token costs out of the annual platform spend, or they are counted twice.">
          <Grid>
            {(["assistiveAiPerHour", "tokenPricePerMillion"] as const).map((k) => (
              <Num key={k} label={partLabel(k)} value={p[k]} onChange={(v) => set({ [k]: v })} />
            ))}
            {(["annualSpend", "serviceSharePct", "unitsPerYear"] as const).map((k) => (
              <Num key={k} label={k === "annualSpend" ? "Annual platform spend, $" : partLabel(k)} max={k === "serviceSharePct" ? 100 : undefined} value={p.platform[k]} onChange={(v) => set({ platform: { ...p.platform, [k]: v } })} />
            ))}
          </Grid>
          <p className="text-sm">
            {platform === null ? "With no units a year, the platform adds no cost to a matter." : <>Platform cost per unit: <strong>{money(platform)}</strong></>}
          </p>
        </Section>

        <SourceField what={`${p.name}'s figures`} value={doc.sources[sourceKey.provider(p.id)]} onChange={(s) => edit(withSource(doc, sourceKey.provider(p.id), s))} />

        {published ? (
          <p className="text-fg-mid text-sm">This provider has been published, so it can be made inactive but not deleted.</p>
        ) : (
          <button type="button" className={DANGER} onClick={() => window.confirm(`Delete ${p.name} from the draft?`) && edit(removeProvider(doc, p.id))}>
            Delete this provider
          </button>
        )}
      </div>
    </div>
  );
}

function AddProvider({ providers, onAdd }: { providers: Provider[]; onAdd: (name: string, from: string) => void }) {
  const [name, setName] = useState("");
  const [from, setFrom] = useState(providers[0].id);
  const [round, setRound] = useState(0);
  return (
    <form
      className="border-line space-y-3 border-t pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        onAdd(name.trim(), providers.some((p) => p.id === from) ? from : providers[0].id);
        setName("");
        setRound((n) => n + 1);
      }}
    >
      <h3 className="text-sm font-semibold">Add a provider</h3>
      <Text key={round} label="Name" optional value={name} onChange={setName} />
      <Choice label="Copy figures from" value={from} options={providers.map((p) => [p.id, p.name])} onChange={setFrom} />
      <button className={QUIET}>Add provider</button>
    </form>
  );
}
