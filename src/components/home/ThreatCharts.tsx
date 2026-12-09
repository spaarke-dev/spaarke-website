import type { ThreatChart } from "@/content/home/r2";

/**
 * The charts in the three threat cards (owner, 2026-12-09). Each draws one
 * figure set from the research the card cites: a 100-square grid for a share,
 * bars for the work in-house teams see room to insource, and the two funding
 * rounds as one bar. Amber, the color of the threat labels.
 */

const AMBER = "#E39A2E";
const TRACK = "#F4E8D4";
const TITLE = "font-mono-display text-fg-mid text-[11px] uppercase tracking-[0.14em]";

/** A share as 100 squares, filled column by column so the remainder sits at the end. */
function Share({ value, label }: { value: number; label: string }) {
  return (
    <figure className="m-0">
      <div role="img" aria-label={`${value} of 100`} className="grid grid-flow-col grid-rows-5 gap-[3px]">
        {Array.from({ length: 100 }, (_, i) => (
          <span key={i} className="aspect-square rounded-[2px]" style={{ background: i < value ? AMBER : TRACK }} />
        ))}
      </div>
      <figcaption className="text-fg-mid mt-2.5 text-[13px]">{label}</figcaption>
    </figure>
  );
}

function Bars({ title, bars }: { title: string; bars: { label: string; value: number }[] }) {
  return (
    <figure className="m-0">
      <figcaption className={TITLE}>{title}</figcaption>
      <ul className="m-0 mt-3 flex list-none flex-col gap-2.5 p-0">
        {bars.map((b) => (
          <li key={b.label}>
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="text-fg-mid">{b.label}</span>
              <span className="text-fg font-semibold tabular-nums">{b.value}%</span>
            </div>
            <span className="mt-1 block h-2.5 rounded-full" style={{ background: TRACK }}>
              <span className="block h-full rounded-full" style={{ width: `${b.value}%`, background: AMBER }} />
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function Rounds({ title, rounds }: { title: string; rounds: { name: string; amount: number; round: string; date: string }[] }) {
  const total = rounds.reduce((s, r) => s + r.amount, 0);
  return (
    <figure className="m-0">
      <figcaption className={TITLE}>{title}</figcaption>
      <div className="mt-3 flex gap-1">
        {rounds.map((r, i) => (
          <div key={r.name} style={{ flex: r.amount / total }}>
            <span
              className="flex h-9 items-center justify-center rounded-md text-[14px] font-semibold tabular-nums text-[#1a1a1a]"
              style={{ background: i === 0 ? AMBER : "#F0BC6A" }}
            >
              ${r.amount}M
            </span>
            <p className="text-fg mt-2 text-[14px] font-semibold">{r.name}</p>
            <p className="text-fg-mid text-[13px] leading-snug">
              {r.round}, {r.date}
            </p>
          </div>
        ))}
      </div>
    </figure>
  );
}

export function ThreatChartFor({ chart }: { chart: ThreatChart }) {
  if (chart.kind === "share") return <Share value={chart.value} label={chart.label} />;
  if (chart.kind === "bars") return <Bars title={chart.title} bars={chart.bars} />;
  return <Rounds title={chart.title} rounds={chart.rounds} />;
}
