"use client";

import { useEffect, useMemo, useState } from "react";
import { assertCurrentEngine, assertSameMode, effectiveInputs, headlines, MEASURES, varianceBridge, type Bridge } from "@/lib/plan/compare";
import { displayValue } from "@/lib/plan/drill";
import { calculatePlan } from "@/lib/plan/engine";
import { periodLabels } from "@/lib/plan/periods";
import { accountsFor, type AccountId, type PlanInputs, type PlanRecord, type PlanScenario } from "@/lib/plan/types";
import { millions } from "@/components/scenario/format";
import { ErrorAlert, pill, pillOff, pillOn } from "@/components/scenario/chrome";
import { card } from "@/components/scenario/parts";
import { PeriodGrid, type GridRow } from "../operating/PeriodGrid";
import { cellClass, headClass, tableClass } from "../operating/shared";

/**
 * Compare (BP-01 FR-57, FR-61; task 055): this plan as it stands, unsaved
 * edits included, against its parent version, the locked reference, another
 * scenario or another plan. Both sides are recalculated here on the current
 * engine; a saved version from another engine version is refused. The
 * variance bridge shows timing and driver changes, never causal attribution.
 */

type Target = { id: string; label: string };
type Side = { inputs: PlanInputs; name: string };
type PlanListItem = { planId: string; name: string; latestVersion: number };

const signed = (v: number) => (Math.abs(v) < 0.5 ? "–" : `${v > 0 ? "+" : "-"}${millions(Math.abs(v))}`);

export function CompareView({
  planId,
  parentVersion,
  scenarios,
  scenario,
  inputs,
  hasReference,
  latestVersion = null,
  dirty = false,
  onClose,
}: {
  planId: string;
  parentVersion: number | null;
  scenarios: PlanScenario[];
  scenario: PlanScenario | undefined;
  inputs: PlanInputs;
  hasReference: boolean;
  /** A version saved by someone else while this one was being edited (a refused save). */
  latestVersion?: number | null;
  /** This plan has unsaved changes, which the comparison includes. */
  dirty?: boolean;
  onClose: () => void;
}) {
  const [plans, setPlans] = useState<PlanListItem[]>([]);
  const [target, setTarget] = useState<string>(latestVersion ? "latest" : parentVersion ? "parent" : hasReference && planId !== "reference" ? "reference" : "");
  const [side, setSide] = useState<Side | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [statement, setStatement] = useState<"pl" | "bs" | "cf">("pl");
  const [show, setShow] = useState<"difference" | "plan" | "compared">("difference");
  const [measureId, setMeasureId] = useState("ebitdaTotal");

  useEffect(() => {
    fetch("/api/admin/plan")
      .then((r) => (r.ok ? r.json() : { plans: [] }))
      .then((d: { plans?: PlanListItem[] }) => setPlans((d.plans ?? []).filter((p) => p.planId !== planId && p.planId !== "reference")))
      .catch(() => setPlans([]));
  }, [planId]);

  const targets: Target[] = [
    ...(latestVersion ? [{ id: "latest", label: `Version ${latestVersion} of this plan, saved meanwhile` }] : []),
    ...(parentVersion ? [{ id: "parent", label: `Version ${parentVersion} of this plan` }] : []),
    ...(hasReference && planId !== "reference" ? [{ id: "reference", label: "The locked reference" }] : []),
    ...scenarios.filter((s) => s.id !== (scenario?.id ?? scenarios.find((x) => x.kind === "base")?.id)).map((s) => ({ id: `scenario:${s.id}`, label: `This plan, ${s.label} scenario` })),
    ...plans.map((p) => ({ id: `plan:${p.planId}`, label: `${p.name} (version ${p.latestVersion})` })),
  ];

  // Load the compared side; a saved version must be on the current engine.
  useEffect(() => {
    let live = true;
    setSide(null);
    setError(null);
    if (!target) return;
    if (target.startsWith("scenario:")) {
      const s = scenarios.find((x) => `scenario:${x.id}` === target);
      if (s) setSide({ inputs: effectiveInputs(inputs, s), name: `${s.label} scenario` });
      return;
    }
    const [id, v, name] = target === "latest" ? [planId, latestVersion, `Version ${latestVersion}`] : target === "parent" ? [planId, parentVersion, `Version ${parentVersion}`] : target === "reference" ? ["reference", undefined, "The reference"] : [target.slice(5), undefined, "That plan"];
    setLoading(true);
    fetch(`/api/admin/plan/${encodeURIComponent(id)}${v ? `?version=${v}` : ""}`)
      .then(async (r) => {
        if (!r.ok) throw new Error(`It could not be loaded (${r.status})`);
        return (await r.json()) as { record: PlanRecord; inputs: PlanInputs };
      })
      .then((d) => {
        if (!live) return;
        assertCurrentEngine(d.record, name);
        assertSameMode(inputs, d.inputs, name);
        setSide({ inputs: d.inputs, name: target === "parent" || target === "latest" ? name : d.record.name });
      })
      .catch((err: Error) => live && setError(err.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
    // The current inputs matter only for scenario targets, handled above without a fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, planId, parentVersion, latestVersion, scenarios]);

  const mine = useMemo(() => effectiveInputs(inputs, scenario), [inputs, scenario]);
  const results = useMemo(() => {
    if (!side) return null;
    try {
      return { ok: true as const, a: calculatePlan(mine, undefined, "compare"), b: calculatePlan(side.inputs, undefined, "compare") };
    } catch (err) {
      return { ok: false as const, error: (err as Error).message };
    }
  }, [mine, side]);
  const measure = MEASURES.find((m) => m.id === measureId)!;
  const bridge: Bridge | null = useMemo(() => {
    if (!side || !results?.ok) return null;
    try {
      return varianceBridge(side.inputs, mine, measure);
    } catch {
      return null;
    }
  }, [side, results, mine, measure]);

  const labels = periodLabels("year", inputs.fiscalStart);
  let rows: GridRow[] = [];
  if (results?.ok) {
    const series = (r: typeof results.a, id: AccountId) => r.statements.months.map((m) => displayValue(id, m.values[id]));
    rows = accountsFor(inputs).filter((a) => a.statement === statement && !("bridge" in a))
      .map((a): GridRow => {
        const pa = series(results.a, a.id);
        const pb = series(results.b, a.id);
        const values = show === "plan" ? pa : show === "compared" ? pb : pa.map((v, i) => v - pb[i]);
        return { id: a.id, label: a.label, values, rule: a.id.startsWith("bs.") ? "point" : "flow", total: "subtotal" in a, _any: [...pa, ...pb].some((v) => Math.abs(v) > 1e-9) } as GridRow & { _any: boolean };
      })
      .filter((r) => r.total || (r as GridRow & { _any: boolean })._any);
  }

  const toggle = (on: boolean) => `${pill} ${on ? pillOn : pillOff} min-h-9 px-3.5 text-[13px]`;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-fg-mid">Compare this plan{scenario && scenario.kind !== "base" ? ` (${scenario.label})` : ""} with</span>
          <select className="min-w-[280px] rounded-md border border-line-strong bg-surface px-2 py-1.5 text-sm" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Choose a plan, version or scenario</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={toggle(false)} onClick={onClose}>
          Close comparison
        </button>
      </div>
      <p className="text-[13px] text-fg-mid">Both sides are recalculated on the current engine. Differences are this plan less the compared one{dirty ? "; this plan includes your unsaved changes" : ""}.</p>

      {loading ? <p className="text-sm text-fg-mid">Loading…</p> : null}
      {error ? <ErrorAlert message="This comparison is not available" hint={error} /> : null}
      {results && !results.ok ? <ErrorAlert message="One side cannot be calculated" hint={results.error} /> : null}

      {side && results?.ok ? (
        <>
          <section className={`${card} min-w-0 p-4 md:p-5`} aria-labelledby="cmp-head">
            <h3 id="cmp-head" className="mb-3 text-[15px] font-medium">
              Headline figures
            </h3>
            <div role="region" aria-label="Headline figures, scrolls sideways" tabIndex={0} className="-mx-1 overflow-x-auto px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]">
              <table className={`${tableClass} min-w-[560px]`}>
                <thead>
                  <tr>
                    {["Measure", "This plan", side.name, "Difference"].map((h, i) => (
                      <th key={i} scope="col" className={`${headClass} ${i ? "text-right" : ""}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {headlines(results.a, results.b).map((h) => (
                    <tr key={h.id}>
                      <th scope="row" className={`${cellClass} text-left font-normal`}>
                        {h.label}
                      </th>
                      <td className={`${cellClass} text-right tabular-nums`}>{millions(h.plan)}</td>
                      <td className={`${cellClass} text-right tabular-nums`}>{millions(h.compared)}</td>
                      <td className={`${cellClass} text-right font-medium tabular-nums`}>{signed(h.difference)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3" aria-labelledby="cmp-st">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 id="cmp-st" className="text-[15px] font-medium">
                Annual statements
              </h3>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["pl", "Income statement"],
                    ["bs", "Balance sheet"],
                    ["cf", "Cash flow"],
                  ] as const
                ).map(([id, l]) => (
                  <button key={id} type="button" aria-pressed={statement === id} className={toggle(statement === id)} onClick={() => setStatement(id)}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div role="radiogroup" aria-label="Show" className="flex w-fit gap-1 rounded-full border border-line-strong p-0.5">
              {(
                [
                  ["difference", "Difference"],
                  ["plan", "This plan"],
                  ["compared", side.name],
                ] as const
              ).map(([id, l]) => (
                <button key={id} type="button" role="radio" aria-checked={show === id} className={`rounded-full px-3 py-1 text-[13px] ${show === id ? "bg-[#0a0a0a] text-white" : "text-fg hover:bg-[#f0f0ee]"}`} onClick={() => setShow(id)}>
                  {l}
                </button>
              ))}
            </div>
            <PeriodGrid caption={`Annual statements, ${show}`} rows={rows} period="year" labels={labels} />
          </section>

          {bridge ? (
            <section className={`${card} min-w-0 space-y-3 p-4 md:p-5`} aria-labelledby="cmp-bridge">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 id="cmp-bridge" className="text-[15px] font-medium">
                  Variance bridge
                </h3>
                <label className="flex items-center gap-2 text-sm">
                  <span className="text-fg-mid">Measure</span>
                  <select className="rounded-md border border-line-strong bg-surface px-2 py-1.5 text-sm" value={measureId} onChange={(e) => setMeasureId(e.target.value)}>
                    {MEASURES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="text-[13px] text-fg-mid">
                From {side.name} to this plan, one group of inputs at a time, recalculating after each. It shows timing and driver changes, not causal attribution: a different order would split the total differently.
              </p>
              <table className={`${tableClass} max-w-xl`}>
                <tbody>
                  <tr>
                    <th scope="row" className={`${cellClass} text-left font-medium`}>
                      {side.name}
                    </th>
                    <td className={`${cellClass} text-right tabular-nums`}>{millions(bridge.start)}</td>
                  </tr>
                  {bridge.steps.map((s) => (
                    <tr key={s.label}>
                      <th scope="row" className={`${cellClass} pl-5 text-left font-normal`}>
                        {s.label}
                        {s.with.length ? <span className="block text-[12px] text-fg-mid">With {s.with.join(" and ").toLowerCase()}, which cannot be calculated on their own</span> : null}
                      </th>
                      <td className={`${cellClass} text-right tabular-nums`}>{signed(s.delta)}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold">
                    <th scope="row" className={`${cellClass} text-left`}>
                      This plan
                    </th>
                    <td className={`${cellClass} text-right tabular-nums`}>{millions(bridge.end)}</td>
                  </tr>
                </tbody>
              </table>
              <p className="text-[13px] text-fg-mid">The steps add up to the total difference, {signed(bridge.total)}.</p>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
