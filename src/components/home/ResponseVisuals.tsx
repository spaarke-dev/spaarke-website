import { ASSUMPTIONS, compute, DEFAULT_INPUTS } from "@/components/services/estimate/model";
import { money, num, pct } from "@/components/services/estimate/format";
import { cardFigures } from "@/components/mlo/card-figures";
import type { ResponseVisual } from "@/content/home/r2";

/**
 * Small visuals for the three responses (owner, 2026-12-08). Every figure is
 * computed from the MSO value estimate for the typical firm, the same model
 * as the financial card and the estimate itself, so the three never disagree.
 * The captions say what the figures are: an estimate and a planning figure,
 * not client results.
 */

const m = compute(DEFAULT_INPUTS);
/** Whole millions without decimals ("$9M"), as on the financial card. */
const revenue = m.revenue % 1e6 === 0 ? `$${m.revenue / 1e6}M` : money(m.revenue);
const FIRM = `a typical ${DEFAULT_INPUTS.partners}-partner, ${revenue} firm`;
const BLUE = "#5078DC";
const CAPTION = "text-fg-low mt-3 text-[12px] leading-snug";

/** Response 1: profit per partner today and with Spaarke, on one scale from zero. */
function Margin() {
  const rows = [
    { label: "Today", value: m.ppp, color: "rgba(10,10,10,0.18)" },
    { label: "With Spaarke", value: m.ppp2, color: BLUE },
  ];
  const max = Math.max(m.ppp, m.ppp2);
  return (
    <figure className="m-0">
      <p className="font-mono-display text-fg-mid text-[11px] uppercase tracking-[0.14em]">Profit per partner</p>
      <div className="mt-3 flex flex-col gap-2.5">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[96px_1fr_auto] items-center gap-3">
            <span className="text-fg-mid text-[13px]">{r.label}</span>
            <span className="h-3 rounded-full bg-[rgba(80,120,220,0.12)]">
              <span className="block h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color }} />
            </span>
            <span className="text-fg text-[14px] font-semibold tabular-nums">{money(r.value)}</span>
          </div>
        ))}
      </div>
      <p className="text-fg mt-3 text-[14px]">
        <span className="font-semibold text-[#2f55b8]">+{cardFigures().perPartner}</span> per partner · margin {pct(m.margin)} to{" "}
        {pct(m.margin2)} · {money(m.feeSaving)} saved a year
      </p>
      <figcaption className={CAPTION}>Estimate for {FIRM}.</figcaption>
    </figure>
  );
}

/** Response 2: the share of a lawyer's working year given back. */
function Hours() {
  const share = ASSUMPTIONS.timeFreed;
  return (
    <figure className="m-0">
      <p className="font-display text-[40px] font-medium leading-none tracking-[-0.02em] text-[#2f55b8]">
        {num(m.hoursPerLawyerFreed)} hours
      </p>
      <p className="text-fg-mid mt-1.5 text-[14px]">given back to each lawyer a year, to price and deliver faster</p>
      <div
        role="img"
        aria-label={`${pct(share)} of ${num(ASSUMPTIONS.hoursPerLawyer)} working hours`}
        className="mt-4 flex h-3 overflow-hidden rounded-full bg-[rgba(10,10,10,0.12)]"
      >
        <span className="block h-full" style={{ width: `${share * 100}%`, background: BLUE }} />
      </div>
      <div className="text-fg-low mt-1.5 flex justify-between text-[12px] tabular-nums">
        <span>{pct(share)} back</span>
        <span>{num(ASSUMPTIONS.hoursPerLawyer)} working hours a year</span>
      </div>
      <figcaption className={CAPTION}>A planning figure for {FIRM}, to be measured in the pilot.</figcaption>
    </figure>
  );
}

/** Response 3: the structure, as on the model panel: the firm, the MSO, and Spaarke running it. */
function Structure() {
  return (
    <figure className="m-0" aria-label="Your firm practices law; a dedicated MSO runs the agreed operations; Spaarke runs the MSO">
      <div className="flex flex-col items-stretch gap-0 text-center">
        <div className="border-line-strong rounded-xl border bg-white px-4 py-2.5">
          <p className="text-fg text-[14px] font-semibold">Your law firm</p>
          <p className="text-fg-mid text-[12px]">Lawyer-owned. Practices law.</p>
        </div>
        <Connector label="Fixed or per-unit fee" />
        <div className="rounded-xl border border-[rgba(80,120,220,0.45)] bg-white px-4 py-2.5">
          <p className="text-[14px] font-semibold text-[#2f55b8]">Dedicated MSO</p>
          <p className="text-fg-mid text-[12px]">Runs the agreed business operations</p>
        </div>
        <Connector label="Runs the MSO" />
        <div className="rounded-xl px-4 py-2.5" style={{ background: BLUE }}>
          <p className="text-[14px] font-semibold text-white">Spaarke</p>
          <p className="text-[12px] text-[rgba(255,255,255,0.86)]">Technology and AI · Legal engineering · Operating team</p>
        </div>
      </div>
    </figure>
  );
}

function Connector({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-1.5" aria-hidden="true">
      <span className="h-4 w-px bg-[rgba(80,120,220,0.55)]" />
      <span className="text-fg-low text-[11px]">{label}</span>
    </div>
  );
}

export function ResponseVisualFor({ visual }: { visual: ResponseVisual }) {
  if (visual === "margin") return <Margin />;
  if (visual === "hours") return <Hours />;
  return <Structure />;
}
