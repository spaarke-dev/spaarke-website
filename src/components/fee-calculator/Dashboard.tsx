"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useAudience } from "@/components/services/audience";
import { labels, notes } from "@/content/fee-calculator";
import { track } from "@/lib/analytics";
import { dashboardView, filterable, inHouseFor, NO_FILTERS, type DashboardView, type Filters } from "@/lib/fee-calculator/dashboard";
import type { FeeConfig } from "@/lib/fee-calculator/engine";
import { hours, money, percent, plain } from "@/lib/fee-calculator/format";
import { BUNDLED_IN_HOUSE, type InHouseStart } from "@/lib/fee-calculator/inhouse";
import { encodeMatter } from "@/lib/fee-calculator/link";
import { fit, readyMade, type FeeScenario } from "@/lib/fee-calculator/scenario";
import { browserStore } from "@/lib/fee-calculator/scenario-store";
import { FeeIndex, HoursAndTechnology, RateTable, SummaryTable, WhereItGoes, type OpenType } from "./charts";
import { FIELD, NumberField } from "./NumberField";
import { CARD, changeText, H2, Summary, midSentence } from "./results";

const t = labels.dashboard;
/** One announcement per pause in typing. */
const ANNOUNCE_MS = 900;
const wholeHours = (v: number) => hours(Math.round(v));

/**
 * View 1 of the legal fee calculator: the pattern across every active matter
 * type, on each type's saved example. The figures are the engine's portfolio
 * (src/lib/fee-calculator/dashboard.ts). What a visitor filters stays in this
 * component and in the links that open a matter in the Calculator.
 */
export function Dashboard({ config, inHouseStart = BUNDLED_IN_HOUSE }: { config: FeeConfig; inHouseStart?: InHouseStart }) {
  const { audience } = useAudience();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [resets, setResets] = useState(0);
  const [message, setMessage] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const scenarioId = useId();
  const edited = useRef(false);
  const [saved, setSaved] = useState<{ usable: FeeScenario[]; older: string[] }>({ usable: [], older: [] });
  const [chosen, setChosen] = useState("");
  const ready = useMemo(() => readyMade(config), [config]);
  const scenario = [...ready, ...saved.usable].find((s) => s.id === chosen);
  const view = useMemo(() => dashboardView(config, filters, inHouseStart, scenario), [config, filters, inHouseStart, scenario]);

  // Saved scenarios are in the browser, so they can only be read after the page has hydrated.
  useEffect(() => {
    const all = browserStore().list().map((s) => s.scenario);
    const current = all.filter((s) => s.configVersion === config.version);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaved({ usable: current.flatMap((s) => fit(config, s)?.scenario ?? []), older: all.filter((s) => s.configVersion !== config.version).map((s) => s.name) });
  }, [config]);

  useEffect(() => {
    track("Fee Calculator View Opened", { view: "dashboard" });
  }, []);

  useEffect(() => {
    if (!edited.current) return;
    const timer = window.setTimeout(() => {
      const fees = [view.baseline && view.totals.baseline ? `${view.baseline.name}: ${money(view.totals.baseline.annualFee)}` : "", `${view.subject.name}: ${money(view.totals.subject.annualFee)}`];
      setAnnouncement(view.types.length ? `${labels.updated} ${t.tiles.fee}. ${fees.filter(Boolean).join(". ")}.` : t.noTypes);
    }, ANNOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [view]);

  const change = (next: (f: Filters) => Filters) => {
    edited.current = true;
    setMessage("");
    setFilters(next);
  };

  const open: OpenType = {
    href: (v) => `/tools/legal-fee-calculator/calculator?audience=${audience}${encodeMatter(v.input, scenario?.margins, scenario && inHouseFor(scenario, v.type.id))}`,
    onOpen: (type) => track("Fee Calculator Matter Type Selected", { type: type.id }),
  };
  const types = filterable(config, filters, scenario);
  const volume = view.types.reduce((s, v) => s + v.input.volumePerYear, 0);
  const goes = <WhereItGoes key="goes" view={view} open={open} />;
  const hoursAndTechnology = <HoursAndTechnology key="hours" view={view} open={open} />;
  const rate = <RateTable key="rate" view={view} open={open} />;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-fg text-[15px] font-medium">{notes.illustrative}</p>
        <p className="text-fg-mid mt-1 text-[15px]">
          {t.openHint} {scenario ? t.scenarioHint : null}
        </p>
      </div>

      <div>
        <label htmlFor={scenarioId} className="text-fg text-[14px] font-medium">
          {t.scenario}
        </label>
        <select
          id={scenarioId}
          value={chosen}
          onChange={(e) => {
            const id = e.target.value;
            change(() => NO_FILTERS);
            setResets((n) => n + 1);
            setChosen(id);
          }}
          className={`${FIELD} max-w-md`}
        >
          <option value="">{t.published}</option>
          {[
            { label: labels.scenarios.readyMade, items: ready },
            { label: labels.scenarios.saved, items: saved.usable },
          ].map((g) =>
            g.items.length ? (
              <optgroup key={g.label} label={g.label}>
                {g.items.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            ) : null,
          )}
        </select>
        {saved.older.length ? <p className="text-fg-mid mt-1.5 text-[13px]">{t.scenarioOlder(saved.older.join(", "))}</p> : null}
      </div>

      <div className={`${CARD} !py-2`}>
        <details className="group">
          <Summary>
            <span>
              {t.filters}
              <span className="text-fg-mid block text-[14px] font-normal">{t.filtersState(view.types.length, types.length, plain(volume))}</span>
            </span>
          </Summary>
          <fieldset key={resets} className="mt-2">
            <legend className="sr-only">{t.filters}</legend>
            <ul className="grid gap-x-10 md:grid-cols-2 xl:grid-cols-3">
              {types.map(({ type: m, volume: perYear }) => {
                const on = !filters.hidden.includes(m.id);
                return (
                  <li key={m.id} className="border-line flex min-h-[60px] items-center justify-between gap-3 border-t py-2">
                    <label className="text-fg flex min-h-11 min-w-0 cursor-pointer items-center gap-2.5 text-[15px] leading-tight">
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => change((f) => ({ ...f, hidden: on ? [...f.hidden, m.id] : f.hidden.filter((id) => id !== m.id) }))}
                        className="accent-cta-blue focus-visible:ring-cta-blue h-[18px] w-[18px] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                      />
                      {m.name}
                    </label>
                    {on ? (
                      <div className="w-[88px] shrink-0 [&_input]:h-11 [&_input]:min-w-0 [&_input]:text-[16px]">
                        <NumberField
                          compact
                          label={t.volumeFor(m.name)}
                          value={perYear}
                          invalid={labels.invalidRequired}
                          onChange={(v) => change((f) => ({ ...f, volumes: { ...f.volumes, [m.id]: v ?? 0 } }))}
                        />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </fieldset>
          <div className="border-line flex flex-wrap items-center gap-4 border-t py-4">
            <button
              type="button"
              onClick={() => {
                change(() => NO_FILTERS);
                setChosen("");
                setResets((n) => n + 1);
                setMessage(t.resetDone);
              }}
              className="border-line-strong text-fg hover:border-cta-blue hover:text-cta-blue focus-visible:ring-cta-blue min-h-11 rounded-full border px-5 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2"
            >
              {labels.reset}
            </button>
            <p className="text-fg-mid text-[14px]">{t.volumeHint}</p>
          </div>
        </details>
        <p role="status" className="text-fg-mid text-[14px]">
          {message}
        </p>
      </div>

      {view.types.length === 0 ? (
        <p className="border-line-strong bg-fee-panel text-fg rounded-2xl border px-4 py-3 text-[15px]">{t.noTypes}</p>
      ) : (
        <>
          <Headline view={view} />
          <FeeIndex view={view} open={open} />
          {/* The audience changes the order, never the numbers: a client reads the rate check earlier. */}
          {audience === "corporate" ? [rate, goes, hoursAndTechnology] : [goes, hoursAndTechnology, rate]}
          <SummaryTable view={view} open={open} />
        </>
      )}

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

/** Four figures for a year of matters, the tech-led firm against the traditional one. */
function Headline({ view }: { view: DashboardView }) {
  const { baseline, subject, inHouse } = view.totals;
  const show = (f: (v: number) => string) => (v: number | null) => (v === null ? labels.none : f(v));
  const tiles = [
    { key: "fee", from: baseline?.annualFee ?? null, to: subject.annualFee, text: show(money) },
    { key: "hours", from: baseline?.annualHours ?? null, to: subject.annualHours, text: show(wholeHours) },
    { key: "technology", from: baseline?.technologySharePct ?? null, to: subject.technologySharePct, text: show(percent), points: true },
    { key: "profit", from: baseline?.profitPerHour ?? null, to: subject.profitPerHour, text: show(money) },
  ] as const;
  return (
    <section aria-labelledby="dash-totals" className={CARD}>
      <h2 id="dash-totals" className={H2}>
        {t.totals}
      </h2>
      <p className="text-fg-mid mt-2 text-[15px]">{t.based(plain(view.volume))}</p>
      <dl className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((x) => {
          const change = changeText(x.from, x.to, "points" in x);
          return (
            <div key={x.key} data-tile={x.key} className="border-line border-t pt-3">
              <dt className="text-fg text-[14px] font-medium">{t.tiles[x.key]}</dt>
              <dd className="mt-2">
                <span className="text-fg-mid flex items-center gap-1.5 text-[13px]">
                  <span aria-hidden="true" className="bg-fee-subject h-2.5 w-2.5 rounded-[2px]" />
                  {view.subject.shortName}
                </span>
                <span className="mt-1 flex flex-wrap items-baseline gap-x-2.5">
                  <span data-value className="font-display text-fg text-[clamp(28px,2.6vw,36px)] font-medium leading-none tracking-[-0.02em]">
                    {x.text(x.to)}
                  </span>
                  {change ? <span className="text-fg text-[14px] font-semibold">{change}</span> : null}
                </span>
                {view.baseline ? (
                  <span className="text-fg-mid mt-2 flex items-center gap-1.5 text-[14px] tabular-nums">
                    <span aria-hidden="true" className="bg-fee-baseline h-2.5 w-2.5 rounded-[2px]" />
                    {t.against(view.baseline.shortName, x.text(x.from))}
                  </span>
                ) : null}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="border-line text-fg mt-5 border-t pt-4 text-[15px]">{t.inHouseTotals(money(inHouse.annualCost), wholeHours(inHouse.annualHours))}</p>
      {view.excluded.length ? <p className="text-fg-mid mt-2 text-[14px]">{t.excluded(view.excluded.map((m) => midSentence(m.name)).join(", "))}</p> : null}
    </section>
  );
}
