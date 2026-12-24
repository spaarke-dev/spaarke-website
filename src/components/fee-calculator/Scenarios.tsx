"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAudience } from "@/components/services/audience";
import { labels, notes } from "@/content/fee-calculator";
import { track } from "@/lib/analytics";
import type { FeeConfig } from "@/lib/fee-calculator/engine";
import { money } from "@/lib/fee-calculator/format";
import { BUNDLED_IN_HOUSE, type InHouseStart } from "@/lib/fee-calculator/inhouse";
import { captureLink, decodeInHouse, decodeMargins, decodeMatter, dropHeldLink, heldLink } from "@/lib/fee-calculator/link";
import { baselineOf, copyScenario, fit, NAME_MAX, newScenario, NOTES_MAX, readyMade, sameWork, scenarioView, type FeeScenario, type ScenarioResults } from "@/lib/fee-calculator/scenario";
import { decodeScenario, encodeScenario, LINK_MAX } from "@/lib/fee-calculator/scenario-link";
import { browserStore, fromFile, toFile, type SavedScenario, type ScenarioStore } from "@/lib/fee-calculator/scenario-store";
import { FIELD } from "./NumberField";
import { CARD, H2, Summary } from "./results";
import { ACTION, Assumptions, ClientPays, Compare, COMPARE_MAX, fillsOf, MixInWords, QUIET, SensitivityCharts, Work, type CompareColumn, type Edit } from "./scenario-parts";

const t = labels.scenarios;
/** One announcement per pause in typing. */
const ANNOUNCE_MS = 900;
const CURRENT = "current";
const FILE_MAX = 1_000_000;

/**
 * View 3 of the legal fee calculator: a year of work, who does each type, and
 * what changes when the assumptions do. Every figure is the engine's
 * (src/lib/fee-calculator/scenario.ts). Scenarios stay in the visitor's
 * browser, in files they export and in links they copy.
 */
export function Scenarios({ config, inHouseStart = BUNDLED_IN_HOUSE }: { config: FeeConfig; inHouseStart?: InHouseStart }) {
  const { audience } = useAudience();
  const [s, setS] = useState<FeeScenario>(() => newScenario(config, t.first, undefined, "first", new Date(0)));
  /** Results that came with a scenario made on other figures. */
  const [held, setHeld] = useState<ScenarioResults | null>(null);
  const [saved, setSaved] = useState<SavedScenario[]>([]);
  const [compared, setCompared] = useState<string[]>([CURRENT]);
  const [loads, setLoads] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [manualLink, setManualLink] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const store = useRef<ScenarioStore | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const older = s.configVersion !== config.version;
  const compute = useMemo(() => (x: FeeScenario) => scenarioView(config, x, inHouseStart, labels.inHouse.name), [config, inHouseStart]);
  const view = useMemo(() => (older ? null : compute(s)), [older, compute, s]);
  const ready = useMemo(() => readyMade(config), [config]);
  const fills = useMemo(() => fillsOf(config), [config]);
  const published = useMemo(() => (older ? null : compute(baselineOf(s, config))), [older, compute, s, config]);
  const kept = saved.some((x) => x.scenario.id === s.id);

  /** Put a whole scenario on screen. One made on other figures waits, unchanged, until it is recalculated. */
  const show = (next: FeeScenario, results: ScenarioResults | null, note: string, changed = false) => {
    let scenario = next;
    let text = note;
    if (next.configVersion === config.version) {
      const fitted = fit(config, next);
      if (!fitted && next.inputs.length) return setMessage(t.done.linkBad);
      if (fitted) {
        scenario = fitted.scenario;
        if (fitted.dropped.length) text = `${note} ${t.done.dropped(fitted.dropped.join(", "))}`;
      }
    }
    setS(scenario);
    setHeld(results);
    setDirty(changed);
    setLoads((n) => n + 1);
    setManualLink("");
    setMessage(text);
  };

  useEffect(() => {
    track("Fee Calculator View Opened", { view: "scenarios" });
  }, []);

  // Saved work and links can only be read in the browser, after the page has hydrated.
  useEffect(() => {
    let gone = false;
    const own = (store.current ??= browserStore());
    const list = own.list();
    const open = async (link: string) => {
      const matter = decodeMatter(link, config);
      if (matter) {
        const { outsideCounselPct, ...inHouse } = decodeInHouse(link);
        const name = config.matterTypes.find((m) => m.id === matter.matterTypeId)!.name;
        show({ ...newScenario(config, name.slice(0, NAME_MAX), [matter]), margins: decodeMargins(link, config), inHouse, outside: outsideCounselPct === undefined ? {} : { [matter.matterTypeId]: outsideCounselPct } }, null, t.done.matter, true);
        return;
      }
      const scenario = await decodeScenario(link, config);
      if (gone) return;
      if (scenario) show(scenario, null, t.done.opened(scenario.name), true);
      else setMessage(t.done.linkBad);
    };
    const onHash = () => {
      if (captureLink()) void open(heldLink());
    };
    captureLink();
     
    setSaved(list);
    const link = heldLink();
    const draft = own.draft();
    if (link) void open(link);
    else if (draft) {
      const twin = list.find((x) => x.scenario.id === draft.id);
      show(draft, twin?.results ?? null, t.done.draft, JSON.stringify(twin?.scenario) !== JSON.stringify(draft));
    }
    window.addEventListener("hashchange", onHash);
    return () => {
      gone = true;
      window.removeEventListener("hashchange", onHash);
    };
    // `show` only sets state, and depends on nothing but the configuration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  // Moving to another view and back should not lose the work.
  useEffect(() => {
    if (dirty) store.current?.saveDraft(s);
  }, [dirty, s]);

  useEffect(() => {
    if (!dirty || !view) return;
    const timer = window.setTimeout(() => setAnnouncement(view.view.types.length ? `${labels.updated} ${t.mix}: ${money(view.mix.pays)}.` : t.noWork), ANNOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [dirty, view]);

  const edit: Edit = (change) => {
    dropHeldLink();
    setDirty(true);
    setMessage("");
    setManualLink("");
    setS(change);
  };
  const mayLeave = () => !dirty || window.confirm(t.leave);
  /** Open something else in place of the work on screen. */
  const replace = (next: FeeScenario, results: ScenarioResults | null, note: string, changed = false) => {
    if (!mayLeave()) return;
    dropHeldLink();
    store.current?.saveDraft(null);
    show(next, results, note, changed);
  };

  const save = () => {
    if (!view) return;
    // The first scenario on the page has a fixed id, so that the server and the browser agree on it.
    const at = new Date().toISOString();
    const fresh = s.id === "first";
    const scenario = { ...s, name: s.name.trim() || t.first, id: fresh ? crypto.randomUUID() : s.id, createdAt: fresh ? at : s.createdAt, updatedAt: at };
    const ok = store.current!.save({ scenario, results: { providers: view.providers, mix: view.mix } });
    setS(scenario);
    setSaved(store.current!.list());
    setDirty(!ok);
    if (ok) store.current!.saveDraft(scenario);
    setMessage(ok ? t.done.saved : t.done.notKept);
    track("Fee Calculator Scenario Saved");
  };
  const copyLink = async () => {
    setManualLink("");
    const fragment = await encodeScenario({ ...s, name: s.name.trim() || t.first });
    const link = `${window.location.origin}${window.location.pathname}?audience=${audience}${fragment}`;
    if (link.length > LINK_MAX) return setMessage(t.done.linkLong);
    try {
      await navigator.clipboard.writeText(link);
      setMessage(t.done.link);
    } catch {
      setManualLink(link);
      setMessage(t.done.linkSelect);
    }
  };
  const exportFile = (scenario: FeeScenario, results: ScenarioResults | null) => {
    const named = { ...scenario, name: scenario.name.trim() || t.first };
    const url = URL.createObjectURL(new Blob([toFile(named, results, notes.illustrative, notes.footer)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${named.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "scenario"}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importFile = async (chosen: File | undefined) => {
    if (!chosen) return;
    const read = chosen.size <= FILE_MAX ? fromFile(await chosen.text()) : null;
    if (!read || (read.scenario.configVersion === config.version && !fit(config, read.scenario))) return setMessage(t.done.fileBad);
    // A new id, so a file never overwrites a scenario saved here.
    replace({ ...read.scenario, id: crypto.randomUUID() }, read.results, t.done.opened(read.scenario.name), true);
  };
  const recalculate = () => {
    const fitted = fit(config, s);
    if (!fitted) return setMessage(t.done.noWork);
    show(fitted.scenario, null, fitted.dropped.length ? t.done.dropped(fitted.dropped.join(", ")) : labels.updated, true);
  };

  // ---------- Comparison ----------
  const others = saved.filter((x) => x.scenario.id !== s.id);
  const options = [{ id: CURRENT, name: t.current(s.name.trim() || t.first) }, ...others.map((x) => ({ id: x.scenario.id, name: x.scenario.name })), ...ready.map((r) => ({ id: r.id, name: r.name }))];
  const chosen = compared.filter((id) => options.some((o) => o.id === id)).slice(0, COMPARE_MAX);
  /** The ready-made scenarios change assumptions only, so here they run on the work and the choices that are open. */
  const onThisWork = (r: FeeScenario): FeeScenario => (older || !s.inputs.length ? r : { ...r, inputs: s.inputs, mix: s.mix });
  const picked = chosen.flatMap((id): { id: string; scenario: FeeScenario; results: ScenarioResults | null }[] => {
    if (id === CURRENT) return [{ id, scenario: s, results: older ? held : view }];
    const mine = others.find((x) => x.scenario.id === id);
    const scenario = mine?.scenario ?? onThisWork(ready.find((r) => r.id === id)!);
    if (mine) return [{ id, scenario, results: mine.results }];
    return [{ id, scenario, results: compute(scenario) }];
  });
  // The baseline needs work that fits the current figures.
  const reference = picked.find((p) => p.scenario.configVersion === config.version && p.scenario.inputs.length)?.scenario;
  const columns = picked.flatMap((p): CompareColumn[] =>
    p.results
      ? [
          {
            id: p.id,
            name: p.scenario.name.trim() || t.first,
            results: p.results,
            apart: p.scenario.configVersion !== config.version ? t.olderShort : reference && sameWork(reference, p.scenario) ? null : t.differentWork,
          },
        ]
      : [],
  );

  const fieldsKey = `${s.id}-${loads}`;
  return (
    <div className="space-y-6">
      <section aria-labelledby="scenario-yours" className={CARD}>
        <h2 id="scenario-yours" className={H2}>
          {t.yours}
        </h2>
        <p className="text-fg-mid mt-2 max-w-[76ch] text-[15px] leading-relaxed">
          {t.intro} {t.stored}
        </p>
        <div className="mt-4 grid gap-4 lg:grid-cols-[2fr_3fr]">
          <label className="text-fg text-[14px] font-medium">
            {t.name}
            <input type="text" maxLength={NAME_MAX} disabled={older} value={s.name} onChange={(e) => edit((x) => ({ ...x, name: e.target.value }))} className={`${FIELD} font-normal`} />
          </label>
          <div>
            <label className="text-fg text-[14px] font-medium">
              {t.notes}
              <textarea rows={2} maxLength={NOTES_MAX} disabled={older} aria-describedby="scenario-notes-hint" value={s.notes} onChange={(e) => edit((x) => ({ ...x, notes: e.target.value }))} className={`${FIELD} py-2 font-normal`} />
            </label>
            <p id="scenario-notes-hint" className="text-fg-mid mt-1 text-[13px] leading-snug">
              {t.notesHint}
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" disabled={!view || !s.inputs.length} onClick={save} className={`${ACTION} enabled:!bg-cta-blue enabled:!border-cta-blue enabled:!text-white`}>
            {t.save}
          </button>
          <button type="button" className={ACTION} onClick={() => show(copyScenario(s, t.copyOf(s.name)), held, t.done.copied, true)}>
            {t.makeCopy}
          </button>
          <button type="button" className={ACTION} disabled={!s.inputs.length} onClick={copyLink}>
            {t.copyLink}
          </button>
          <button type="button" className={ACTION} disabled={!s.inputs.length} onClick={() => exportFile(s, older ? held : view && { providers: view.providers, mix: view.mix })}>
            {t.exportFile}
          </button>
          <span data-saved className="text-fg-mid text-[14px]">
            {kept && !dirty ? t.isSaved : t.unsaved}
          </span>
        </div>
        <p role="status" className="text-fg mt-2 min-h-5 text-[14px]">
          {message}
        </p>
        {manualLink ? <input readOnly aria-label={t.linkField} value={manualLink} onFocus={(e) => e.target.select()} className={FIELD} /> : null}

        <details className="border-line group mt-3 border-t">
          <Summary>{t.others}</Summary>
          <div className="flex flex-wrap gap-3 pb-4">
            <button type="button" className={ACTION} onClick={() => replace(newScenario(config, t.first), null, t.done.started)}>
              {t.startNew}
            </button>
            <button type="button" className={ACTION} onClick={() => file.current?.click()}>
              {t.importFile}
            </button>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              aria-label={t.importFile}
              tabIndex={-1}
              className="hidden"
              onChange={(e) => {
                void importFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
          <div className="grid gap-x-12 gap-y-5 pb-3 md:grid-cols-2">
            <div>
              <h3 className="text-fg text-[15px] font-semibold">{t.saved}</h3>
              {saved.length ? null : <p className="text-fg-mid mt-2 text-[14px]">{t.noneSaved}</p>}
              <ul className="mt-1">
                {saved.map((x) => (
                  <li key={x.scenario.id} className="border-line flex items-center justify-between gap-3 border-b py-1">
                    <span className="text-fg min-w-0 text-[15px] [overflow-wrap:anywhere]">
                      {x.scenario.name}
                      {x.scenario.configVersion !== config.version ? <span className="text-fg-mid block text-[13px]">{t.olderShort}</span> : null}
                    </span>
                    <span className="flex shrink-0 gap-3">
                      <button type="button" aria-label={t.openNamed(x.scenario.name)} className={QUIET} onClick={() => replace(x.scenario, x.results, t.done.opened(x.scenario.name))}>
                        {t.open}
                      </button>
                      <button
                        type="button"
                        aria-label={t.removeNamed(x.scenario.name)}
                        className={QUIET}
                        onClick={() => {
                          if (!window.confirm(t.removeAsk(x.scenario.name))) return;
                          store.current!.remove(x.scenario.id);
                          setSaved(store.current!.list());
                          if (x.scenario.id === s.id) {
                            store.current!.saveDraft(null);
                            show(newScenario(config, t.first), null, "");
                          }
                          setMessage(t.done.removed(x.scenario.name));
                        }}
                      >
                        {t.remove}
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-fg text-[15px] font-semibold">{t.readyMade}</h3>
              <ul className="mt-1">
                {ready.map((r) => (
                  <li key={r.id} className="border-line text-fg flex items-center justify-between gap-3 border-b py-1 text-[15px]">
                    {r.name}
                    <button type="button" aria-label={t.openNamed(r.name)} className={QUIET} onClick={() => replace(copyScenario(r, r.name), null, t.done.opened(r.name))}>
                      {t.open}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </details>
      </section>

      {older ? (
        <>
          <div className="border-line-strong bg-fee-panel text-fg rounded-2xl border px-5 py-4 text-[15px]">
            <p className="font-semibold">{t.older}</p>
            <p className="mt-1">{held ? t.olderResults : t.olderNoResults}</p>
            <button type="button" className={`${ACTION} bg-surface mt-3`} onClick={recalculate}>
              {t.recalculate}
            </button>
          </div>
          {held ? <ClientPays results={{ ...held, fills }} /> : null}
        </>
      ) : view ? (
        <>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(300px,3fr)] lg:items-start">
            <Work config={config} s={s} view={view} fieldsKey={fieldsKey} edit={edit} />
            {/* In view while the work and the assumptions beside it are changed. */}
            {view.view.types.length ? (
              <div className="lg:sticky lg:top-24 lg:row-span-2 lg:self-start">
                <ClientPays results={{ ...view, fills }}>
                  <MixInWords view={view} published={published?.mix ?? null} />
                </ClientPays>
              </div>
            ) : null}
            <div className="min-w-0 lg:col-start-1">
              <Assumptions config={config} start={inHouseStart} s={s} fieldsKey={fieldsKey} edit={edit} />
            </div>
          </div>
          <SensitivityCharts config={config} s={s} />
        </>
      ) : null}

      <Compare options={options} chosen={chosen} onChoose={setCompared} baseline={reference ? compute(baselineOf(reference, config)) : null} columns={columns} reference={reference?.name ?? ""} />

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
