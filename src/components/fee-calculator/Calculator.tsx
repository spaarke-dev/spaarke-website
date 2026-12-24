"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAudience } from "@/components/services/audience";
import { labels, notes } from "@/content/fee-calculator";
import { calculateMatter, exampleInput, type FeeConfig, type MatterInput } from "@/lib/fee-calculator/engine";
import { estimates, firstExample } from "@/lib/fee-calculator/explain";
import { money, moneyShort } from "@/lib/fee-calculator/format";
import { captureLink, decodeInHouse, decodeMargins, decodeMatter, dropHeldLink, encodeMatter, heldLink } from "@/lib/fee-calculator/link";
import { BUNDLED_IN_HOUSE, calculateInHouse, type InHouseChanges, type InHouseStart } from "@/lib/fee-calculator/inhouse";
import { applyMargins, type Margins } from "@/lib/fee-calculator/margin";
import { track } from "@/lib/analytics";
import { MatterForm } from "./MatterForm";
import { FIELD } from "./NumberField";
import { CompareTable, FeeCards, Flags, InHouseCard, RateCheck, Savings, Workings, barScale, midSentence, type Row } from "./results";

const ACTION =
  "border-line-strong text-fg hover:border-cta-blue hover:text-cta-blue focus-visible:ring-cta-blue min-h-11 rounded-full border px-5 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2";
/** One announcement per pause in typing. */
const ANNOUNCE_MS = 900;

/**
 * View 2 of the legal fee calculator: price one matter. Every figure comes
 * from the engine (src/lib/fee-calculator/engine.ts); none is worked out here.
 * What a visitor enters stays in this component and in links they copy.
 */
export function Calculator({ config, inHouseStart = BUNDLED_IN_HOUSE }: { config: FeeConfig; inHouseStart?: InHouseStart }) {
  const { audience } = useAudience();
  const [input, setInput] = useState<MatterInput>(() => firstExample(config));
  /** Margins the visitor lowered, by provider id. Empty means every fee is the engine's own. */
  const [margins, setMargins] = useState<Margins>({});
  const [inHouseChanges, setInHouseChanges] = useState<InHouseChanges>({});
  const [loaded, setLoaded] = useState(0);
  const [message, setMessage] = useState("");
  const [manualLink, setManualLink] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const edited = useRef(false);

  const subject = config.providers.find((p) => p.active && p.role === "subject")!;
  const start = useMemo(() => calculateMatter(config, input), [config, input]);
  const result = useMemo(() => applyMargins(start, margins, subject.id), [start, margins, subject.id]);
  const inHouse = useMemo(() => calculateInHouse(config, input, result, inHouseChanges, inHouseStart), [config, input, result, inHouseChanges, inHouseStart]);
  const rows: Row[] = useMemo(
    () => result.providers.map((r, i) => ({ start: start.providers[i], result: r, provider: config.providers.find((p) => p.id === r.providerId)! })),
    [config, start, result],
  );
  const baseline = config.providers.find((p) => p.active && p.role === "baseline");
  const guesses = useMemo(() => estimates((i) => calculateMatter(config, i), input, baseline?.id), [config, input, baseline?.id]);

  /** Replace the whole matter: a new type, a reset or a link. */
  const load = (next: MatterInput, nextMargins: Margins = {}, nextInHouse: InHouseChanges = {}) => {
    setInHouseChanges(nextInHouse);
    setInput(next);
    setMargins(nextMargins);
    setLoaded((n) => n + 1);
    setManualLink("");
  };

  useEffect(() => {
    track("Fee Calculator View Opened", { view: "calculator" });
  }, []);

  // The link can only be read in the browser, after the page has hydrated. A
  // link opened later changes the fragment alone, so listen for that too.
  useEffect(() => {
    const open = () => {
      const link = heldLink();
      if (!link) return;
      const matter = decodeMatter(link, config);
      if (matter) load(matter, decodeMargins(link, config), decodeInHouse(link));
      setMessage(matter ? "" : labels.linkInvalid);
    };
    const onHash = () => {
      if (!captureLink()) return;
      edited.current = true;
      open();
    };
    captureLink();
    open();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [config]);

  useEffect(() => {
    if (!edited.current) return;
    const t = window.setTimeout(
      () => setAnnouncement(`${labels.updated} ${rows.map(({ provider: p, result: r }) => `${p.name}: ${r.fee === null ? labels.notOffered : money(r.fee)}`).join(". ")}. ${labels.inHouse.name}: ${money(inHouse.total)}.`),
      ANNOUNCE_MS,
    );
    return () => window.clearTimeout(t);
  }, [rows, inHouse]);

  const touched = () => {
    edited.current = true;
    dropHeldLink();
    setMessage("");
    setManualLink("");
  };
  const typeOf = (id: string) => config.matterTypes.find((m) => m.id === id)!;

  const copyLink = async () => {
    const link = `${window.location.origin}${window.location.pathname}?audience=${audience}${encodeMatter(input, margins, inHouseChanges)}`;
    try {
      await navigator.clipboard.writeText(link);
      setManualLink("");
      setMessage(labels.copied);
    } catch {
      setManualLink(link);
      setMessage(labels.copyFailed);
    }
  };

  const scale = barScale(rows, inHouse);
  const fieldsKey = `${input.matterTypeId}-${loaded}`;
  const hoursTable = <CompareTable key="hours" rows={rows} inHouse={inHouse} />;
  const rateCheck = <RateCheck key="rate" rows={rows} ratio={result.hourlyQuoteRatio} subject={midSentence(subject.shortName)} />;

  return (
    <div>
      <div className="grid gap-8 lg:grid-cols-[minmax(300px,2fr)_minmax(0,3fr)] lg:items-start">
        <div className="min-w-0">
          <MatterForm
            config={config}
            input={input}
            estimates={guesses}
            fieldsKey={fieldsKey}
            onType={(id) => {
              touched();
              // The department's rates carry over to the next type. Its outside counsel share is set per type.
              const carried = { ...inHouseChanges };
              delete carried.outsideCounselPct;
              load(exampleInput(typeOf(id)), {}, carried);
              track("Fee Calculator Matter Type Selected", { type: id });
            }}
            onChange={(next) => {
              touched();
              setInput((i) => ({ ...i, ...next }));
            }}
          />
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className={ACTION} onClick={copyLink}>
              {labels.copyLink}
            </button>
            {/* A plain link, so the page is loaded afresh and takes the matter out of the address before analytics can read it. */}
            <a href={`/tools/legal-fee-calculator/scenarios?audience=${audience}${encodeMatter(input, margins, inHouseChanges)}`} className={`${ACTION} inline-flex items-center`}>
              {labels.toScenario}
            </a>
            <button
              type="button"
              className={ACTION}
              onClick={() => {
                touched();
                load(exampleInput(typeOf(input.matterTypeId)));
                setMessage(labels.resetDone);
              }}
            >
              {labels.reset}
            </button>
          </div>
          <p role="status" className="text-fg-mid mt-2 min-h-5 text-[14px]">
            {message}
          </p>
          {manualLink ? <input readOnly aria-label={labels.linkField} value={manualLink} onFocus={(e) => e.target.select()} className={FIELD} /> : null}
        </div>

        <div className="min-w-0 space-y-6">
          <p className="text-fg text-[15px] font-medium">{notes.illustrative}</p>
          <Flags items={result.flags} />
          <FeeCards
            rows={rows}
            scale={scale}
            input={input}
            margins={margins}
            onMargin={(id, pct) => {
              touched();
              setMargins((m) => {
                const next = { ...m };
                if (pct === undefined) delete next[id];
                else next[id] = pct;
                return next;
              });
            }}
          />
          <InHouseCard
            rows={rows}
            scale={scale}
            inHouse={inHouse}
            audience={audience}
            fieldsKey={fieldsKey}
            onChange={(next) => {
              touched();
              setInHouseChanges((c) => ({ ...c, ...next }));
            }}
          />
          <Savings rows={rows} result={result} />
          {/* The audience changes the emphasis, never the numbers: a client reads the rate check first. */}
          {audience === "corporate" ? [rateCheck, hoursTable] : [hoursTable, rateCheck]}
          <Workings config={config} input={input} result={start} final={result} inHouse={inHouse} rows={rows} />
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {/* The fees stay in view while the inputs are edited on small screens. The
          right side is left free for the Ask Spaarke button. The cards above
          hold the same figures for assistive technology. */}
      <div aria-hidden="true" className="border-line-strong bg-surface sticky bottom-0 z-20 -mx-[var(--spacing-shell-x)] mt-6 flex justify-between gap-1.5 border-t py-2.5 pl-3 pr-[76px] sm:gap-2 sm:pl-4 sm:pr-24 lg:hidden">
        {rows.map(({ provider: p, result: r }) => (
          <div key={p.id} className="min-w-0">
            <span className="text-fg-mid block truncate text-[11px]">{p.shortName}</span>
            <span className="text-fg block text-[13px] font-semibold tabular-nums">{r.fee === null ? labels.none : moneyShort(r.fee)}</span>
          </div>
        ))}
        <div className="min-w-0">
          <span className="text-fg-mid block truncate text-[11px]">{labels.inHouse.name}</span>
          <span className="text-fg block text-[13px] font-semibold tabular-nums">{moneyShort(inHouse.total)}</span>
        </div>
      </div>
    </div>
  );
}
