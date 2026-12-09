import { ASSUMPTIONS, compute, DEFAULT_INPUTS } from "@/components/services/estimate/model";
import { money, num, pct } from "@/components/services/estimate/format";
import type { ResponseVisual } from "@/content/home/r2";

/**
 * The visuals in the three response cards, after the owner's mockups
 * (2026-12-09). Every figure is computed from the MSO value estimate for the
 * typical firm, the same model as the financial card and the estimate itself,
 * so they never disagree. The captions say what the figures are: illustrative,
 * not measured results.
 */

const m = compute(DEFAULT_INPUTS);
const BLUE = "#3d63c4";
const DEEP = "#2f55b8";
const CAPTION = "text-fg-mid text-[14px] leading-relaxed";
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (n: number) => WORDS[n] ?? String(n);
/** Whole millions without decimals ("$9M"), as on the financial card. */
const revenue = m.revenue % 1e6 === 0 ? `$${m.revenue / 1e6}M` : money(m.revenue);

/** Response 1: profit per equity partner, today and with Spaarke. */
function Margin() {
  const gain = (m.ppp2 + -m.ppp) / m.ppp;
  return (
    <figure className="m-0">
      <p className="font-mono-display text-fg-mid text-[12px] uppercase tracking-[0.14em]">
        Annual profit per equity partner
      </p>
      <div className="mt-4 flex items-center justify-between gap-4">
        <div>
          <p className="font-display text-fg-mid text-[28px] font-semibold @sm:text-[34px] leading-none tabular-nums">{money(m.ppp)}</p>
          <p className="text-fg-mid mt-2 text-[15px]">Today</p>
        </div>
        <span aria-hidden="true" className="text-[32px] leading-none" style={{ color: BLUE }}>
          →
        </span>
        <div className="text-right">
          <p className="font-display text-[28px] font-semibold leading-none tabular-nums @sm:text-[34px]" style={{ color: DEEP }}>
            {money(m.ppp2)}
          </p>
          <p className="text-fg-mid mt-2 text-[15px]">With Spaarke</p>
        </div>
      </div>
      <hr className="border-line-strong my-5" />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <p className="font-display text-[48px] font-medium @sm:text-[56px] leading-none tracking-[-0.03em]" style={{ color: DEEP }}>
          +{pct(gain, 1)}
        </p>
        <div>
          <p className="text-fg text-[17px] font-semibold">More profit. Same revenue.</p>
          <p className="text-fg-mid mt-1 text-[15px]">{money(m.feeSaving)} in modeled annual firm savings.</p>
        </div>
      </div>
      <figcaption className={`${CAPTION} mt-4`}>
        Illustrative {word(DEFAULT_INPUTS.partners)}-partner, {revenue} firm. Full-scope recurring economics before
        transition costs.
      </figcaption>
    </figure>
  );
}

/** The working days given back, as a calendar: one block a day, one row a week. */
function Calendar({ days }: { days: number }) {
  const cols = 5;
  const rows = Math.ceil(days / cols);
  const cell = { w: 34, h: 20, gx: 10, gy: 10 };
  const x0 = 18;
  const y0 = 50;
  const width = x0 * 2 + cols * cell.w + (cols + -1) * cell.gx;
  const height = y0 + rows * (cell.h + cell.gy) + 8;
  const blocks = Array.from({ length: Math.ceil(days) }, (_, i) => ({
    x: x0 + (i % cols) * (cell.w + cell.gx),
    y: y0 + Math.floor(i / cols) * (cell.h + cell.gy),
    w: cell.w * Math.min(1, days + -i),
  }));
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" aria-hidden="true">
      <rect x="1" y="14" width={width + -2} height={height + -15} rx="12" fill="#f4f6fb" stroke="#c9d3ec" strokeWidth="2" />
      <path d={`M1 26a12 12 0 0 1 12-12h${width + -26}a12 12 0 0 1 12 12v12H1z`} fill="#3a5bb8" />
      <rect x={width * 0.27} y="4" width="6" height="20" rx="3" fill="#8ea3dc" />
      <rect x={width * 0.73 + -6} y="4" width="6" height="20" rx="3" fill="#8ea3dc" />
      {blocks.map((b, i) => (
        <rect key={i} x={b.x} y={b.y} width={b.w} height={cell.h} rx="4" fill="#5078DC" />
      ))}
    </svg>
  );
}

/** Response 2: the hours given back to each lawyer, as working weeks. */
function Hours() {
  const hours = m.hoursPerLawyerFreed;
  const weeks = hours / 40;
  return (
    <figure className="m-0">
      <div className="grid grid-cols-[1fr_auto] items-center gap-5">
        <div>
          <p className="font-display text-[56px] font-semibold leading-none tracking-[-0.03em] @sm:text-[64px]" style={{ color: DEEP }}>
            {num(hours)}
          </p>
          <p className="text-fg mt-3 text-[20px] font-semibold">hours reclaimed.</p>
          <p className="text-fg-mid mt-1 text-[15px]">Per lawyer, per year</p>
        </div>
        <div className="w-[118px] @md:w-[220px]">
          <Calendar days={hours / 8} />
        </div>
      </div>
      <hr className="border-line-strong my-5" />
      <p className="text-fg text-[18px] font-semibold">Over {word(Math.floor(weeks))} working weeks.</p>
      <p className={`${CAPTION} mt-2`}>More time for clients, complex legal work and business development.</p>
      <figcaption className={`${CAPTION} mt-3`}>
        Illustrative {pct(ASSUMPTIONS.timeFreed)} capacity improvement on {num(ASSUMPTIONS.hoursPerLawyer)} annual
        working hours; equivalent to {weeks} forty-hour weeks. Not a measured result.
      </figcaption>
    </figure>
  );
}

const SPOKES = [
  { title: "Technology & AI", sub: "Enterprise capabilities" },
  { title: "Investment capital", sub: "Sustained innovation" },
  { title: "Legal engineering", sub: "Intelligent processes" },
  { title: "Managed operations", sub: "Specialist resources" },
];

function Spoke({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="relative z-10 flex flex-col justify-center rounded-xl border-2 border-[#c9d3ec] bg-[#f1f4fc] px-3 py-4 text-center @md:py-6">
      <p className="font-display text-[16px] font-semibold leading-snug @md:text-[18px]" style={{ color: DEEP }}>
        {title}
      </p>
      <p className="text-fg-mid mt-1 text-[13px] @md:text-[15px]">{sub}</p>
    </div>
  );
}

function Hub() {
  return (
    <div className="relative z-20 flex size-[150px] items-center justify-center rounded-full @md:size-[166px]">
      <span aria-hidden="true" className="absolute -inset-2.5 rounded-full border-2 border-dashed border-[#9fb1e0]" />
      <span
        className="flex size-full flex-col items-center justify-center rounded-full px-4 text-center"
        style={{ background: "#3a5bb8" }}
      >
        <span className="font-display text-[22px] font-semibold leading-tight text-white @md:text-[26px]">Your firm</span>
        <span className="mt-1.5 text-[13px] leading-snug text-[rgba(255,255,255,0.9)] @md:text-[14px]">
          Independent.
          <br />
          Lawyer-owned.
        </span>
      </span>
    </div>
  );
}

/** Response 3: the firm at the center, with what it gets around it. */
function Structure() {
  return (
    <figure
      className="m-0"
      aria-label="Your firm, independent and lawyer-owned, at the center of technology and AI, investment capital, legal engineering and managed operations"
    >
      {/* Narrow panels: the firm, then the four around it in a grid. */}
      <div className="flex flex-col items-center gap-6 @md:hidden">
        <Hub />
        <div className="grid w-full grid-cols-2 gap-3">
          {SPOKES.map((s) => (
            <Spoke key={s.title} {...s} />
          ))}
        </div>
      </div>
      {/* Wide panels: the four at the corners, the firm in the middle, joined by lines. */}
      <div className="relative hidden grid-cols-[1fr_0.3fr_1fr] grid-rows-[auto_190px_auto] @md:grid">
        <svg
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {[
            [30, 18],
            [70, 18],
            [30, 82],
            [70, 82],
          ].map(([x, y]) => (
            <line
              key={`${x}-${y}`}
              x1="50"
              y1="50"
              x2={x}
              y2={y}
              stroke="#9fb1e0"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <div className="col-start-1 row-start-1 grid">
          <Spoke {...SPOKES[0]} />
        </div>
        <div className="col-start-3 row-start-1 grid">
          <Spoke {...SPOKES[1]} />
        </div>
        <div className="col-start-1 row-start-3 grid">
          <Spoke {...SPOKES[2]} />
        </div>
        <div className="col-start-3 row-start-3 grid">
          <Spoke {...SPOKES[3]} />
        </div>
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <Hub />
        </div>
      </div>
      <figcaption className="text-fg mt-6 text-center text-[15px] font-semibold">
        Enterprise capabilities. Independent ownership.
      </figcaption>
    </figure>
  );
}

export function ResponseVisualFor({ visual }: { visual: ResponseVisual }) {
  if (visual === "margin") return <Margin />;
  if (visual === "hours") return <Hours />;
  return <Structure />;
}
