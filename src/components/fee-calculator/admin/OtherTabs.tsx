"use client";

import { useState } from "react";
import { QUIET } from "@/components/admin/useAdminRequest";
import { addLevel, inOrder } from "@/lib/fee-calculator/edit";
import { LEVELS } from "@/lib/fee-calculator/engine";
import { sourceKey, type FeeDoc } from "@/lib/fee-calculator/fees";
import { LEVEL_LABELS, partLabel } from "@/lib/fee-calculator/fields";
import { IN_HOUSE_MAX, type InHouseStart } from "@/lib/fee-calculator/inhouse";
import { withSource } from "./source";
import { Badge } from "@/components/admin/Badge";
import { Grid, Num, Problems, Section, SourceField, Text, type TabProps } from "./controls";

/** The in-house option's starting figures. Visitors can still change them for their own matter. */
export function InHouseTab({ doc, edit }: TabProps) {
  const h = doc.inHouse;
  const set = (next: Partial<InHouseStart>) => edit({ ...doc, inHouse: { ...h, ...next } });
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold">In-house</h2>
        <p className="text-fg-mid mt-1 text-sm">The figures the in-house option starts with. A visitor can change them for their own visit.</p>
      </div>
      <Section title="Cost per hour">
        <Grid>
          {LEVELS.map((l) => (
            <Num key={l} label={`${LEVEL_LABELS[l]}, $`} max={IN_HOUSE_MAX[l]} value={h.costRates[l]} onChange={(v) => set({ costRates: { ...h.costRates, [l]: v } })} />
          ))}
          <Num label="AI tools per attorney hour, $" max={IN_HOUSE_MAX.assistiveAiPerHour} value={h.assistiveAiPerHour} onChange={(assistiveAiPerHour) => set({ assistiveAiPerHour })} />
        </Grid>
      </Section>
      <Section title="Work, compared with the tech-led firm" hint="100% is the same as the subject provider's own figure for the matter.">
        <Grid>
          {(["hoursPct", "technologyPct", "riskPct"] as const).map((k) => (
            <Num key={k} label={partLabel(k)} max={IN_HOUSE_MAX[k]} value={h[k]} onChange={(v) => set({ [k]: v })} />
          ))}
        </Grid>
      </Section>
      <Section title="Sent to outside counsel, %" hint="For each matter type. This share is priced at the traditional firm's fee.">
        <Grid>
          {inOrder(doc.config.matterTypes).map((m) => (
            <Num
              key={m.id}
              label={m.active ? m.name : `${m.name} (inactive)`}
              max={100}
              value={h.outsideCounselPct[m.id] ?? 0}
              onChange={(v) => set({ outsideCounselPct: { ...h.outsideCounselPct, [m.id]: v } })}
            />
          ))}
        </Grid>
      </Section>
      <SourceField what="the in-house figures" value={doc.sources[sourceKey.inHouse]} onChange={(s) => edit(withSource(doc, sourceKey.inHouse, s))} />
    </div>
  );
}

export function ComplexityTab({ doc, live, edit, problems }: TabProps) {
  const [label, setLabel] = useState("");
  const [round, setRound] = useState(0);
  const levels = doc.config.complexityLevels;
  const set = (complexityLevels: FeeDoc["config"]["complexityLevels"]) => edit({ ...doc, config: { ...doc.config, complexityLevels } });
  const used = (id: string) => doc.config.matterTypes.some((m) => m.example.complexityId === id);
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Complexity levels</h2>
        <p className="text-fg-mid mt-1 text-sm">The factor multiplies attorney hours and prices. One level must have a factor of 1. All amounts are in US dollars.</p>
      </div>
      <Problems items={problems.filter((p) => /complexity/i.test(p.text) && !p.typeId)} />
      <ul className="space-y-4">
        {levels.map((c) => (
          <li key={c.id} className="flex flex-wrap items-end gap-3">
            <div className="w-56">
              <Text label="Name" value={c.label} onChange={(l) => set(levels.map((x) => (x.id === c.id ? { ...x, label: l } : x)))} />
            </div>
            <div className="w-32">
              <Num label="Factor" value={c.factor} onChange={(factor) => set(levels.map((x) => (x.id === c.id ? { ...x, factor } : x)))} />
            </div>
            {used(c.id) ? (
              <span className="flex h-11 items-center">
                <Badge>Used by a saved example</Badge>
              </span>
            ) : (
              <button
                type="button"
                className={`${QUIET} h-11`}
                aria-label={`Remove ${c.label}`}
                onClick={() => {
                  const warn = live.config.complexityLevels.some((x) => x.id === c.id) ? " Links that visitors copied with it will no longer open." : "";
                  if (window.confirm(`Remove "${c.label}"?${warn}`)) set(levels.filter((x) => x.id !== c.id));
                }}
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        className="border-line flex max-w-md items-end gap-2 border-t pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!label.trim()) return;
          edit(addLevel(doc, label.trim()));
          setLabel("");
          setRound((n) => n + 1);
        }}
      >
        <div className="flex-1">
          <Text key={round} label="Add a level" optional value={label} onChange={setLabel} />
        </div>
        <button className={`${QUIET} h-11`}>Add</button>
      </form>
    </div>
  );
}
