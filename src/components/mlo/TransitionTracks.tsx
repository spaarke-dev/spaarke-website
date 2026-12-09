"use client";

import { Flip, useAudience } from "@/components/services/audience";
import { transition } from "@/content/mlo";

/**
 * The transition (revision brief, page 11): three tracks over ten months,
 * each a row of stages, then what stays, what changes and what it costs.
 * Indicative only. Light bands. Below 768 px the tracks read as lists.
 */
export function TransitionTracks() {
  const { audience } = useAudience();
  const months = Array.from({ length: transition.months }, (_, i) => i + 1);
  const cols = `repeat(${transition.months}, minmax(0, 1fr))`;
  return (
    <Flip>
      <div className="rounded-2xl border border-[rgba(10,10,10,0.12)] bg-white p-5 md:p-7">
        {/* Month scale, tablet and up */}
        <div className="hidden md:grid md:grid-cols-[180px_minmax(0,1fr)] md:gap-4" aria-hidden="true">
          <span />
          <div className="grid" style={{ gridTemplateColumns: cols }}>
            {months.map((m) => (
              <span key={m} className="font-mono-display text-fg-low text-center text-[11px]">
                M{m}
              </span>
            ))}
          </div>
        </div>
        <ul className="flex flex-col gap-6 md:mt-3 md:gap-3">
          {transition.tracks[audience].map((t) => (
            <li key={t.name} className="md:grid md:grid-cols-[180px_minmax(0,1fr)] md:items-center md:gap-4">
              <h3 className="text-fg text-[15px] font-semibold">{t.name}</h3>
              <ol className="mt-2 flex flex-col gap-2 md:mt-0 md:grid md:gap-1" style={{ gridTemplateColumns: cols }}>
                {t.bars.map((b, i) => (
                  <li
                    key={b.label}
                    className={[
                      "rounded-lg px-3 py-2 text-[13px] leading-snug md:min-h-[44px] md:content-center",
                      i + 1 === t.bars.length ? "bg-[#3d63c4] text-white" : "bg-[#dfe7fa] text-[#1f3a80]",
                    ].join(" ")}
                    style={{ gridColumn: `${b.from} / ${b.to + 1}`, gridRow: 1 }}
                  >
                    <span className="font-mono-display mr-1.5 text-[10px] opacity-80 md:hidden">
                      M{b.from}
                      {b.to > b.from ? ` to M${b.to}` : ""}
                    </span>
                    {b.label}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
        <p className="text-fg-low mt-5 text-[12.5px] leading-relaxed">{transition.note}</p>
      </div>

      <dl className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
        {transition.stays[audience].map(([k, v]) => (
          <div key={k} className="border-t border-[rgba(10,10,10,0.18)] pt-4">
            <dt className="font-mono-display text-[11px] uppercase tracking-[0.16em] text-[#3d63c4]">{k}</dt>
            <dd className="text-fg mt-2 text-[15px] leading-relaxed">{v}</dd>
          </div>
        ))}
      </dl>
    </Flip>
  );
}
