import { ASSUMPTIONS, compute, DEFAULT_INPUTS } from "@/components/services/estimate/model";
import { computeDept, DEPT_ASSUMPTIONS, DEPT_DEFAULT_INPUTS } from "@/components/services/estimate/dept-model";
import { money, num, pct } from "@/components/services/estimate/format";
import type { ResponseVisual } from "@/content/home/r2";

/**
 * The visuals in the three response cards, after the owner's mockups
 * (2026-12-09). Every figure is computed from the MSO value estimates, for the
 * typical firm (law firm view) or the typical department (corporate view), the
 * same models as the financial card and the estimates themselves, so they never
 * disagree. The captions say what the figures are: illustrative, not measured
 * results.
 */

const m = compute(DEFAULT_INPUTS);
const d = computeDept(DEPT_DEFAULT_INPUTS);
const BLUE = "#3d63c4";
const DEEP = "#2f55b8";
const CAPTION = "text-fg-mid text-[14px] leading-relaxed";
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (n: number) => WORDS[n] ?? String(n);
/** Whole millions without decimals ("$9M"), as on the financial card. */
const whole = (v: number) => (v % 1e6 === 0 ? `$${v / 1e6}M` : money(v));
const FIRM = `${word(DEFAULT_INPUTS.partners)}-partner, ${whole(m.revenue)} firm`;
const DEPT = `department: ${DEPT_DEFAULT_INPUTS.lawyers} lawyers, ${DEPT_DEFAULT_INPUTS.staff} support staff, ${whole(d.budget)} budget`;

/** Responses 1: a figure today and with Spaarke, then the change. */
function BeforeAfter(p: {
  label: string;
  before: string;
  after: string;
  change: string;
  headline: string;
  sub: string;
  caption: string;
}) {
  return (
    <figure className="m-0">
      <p className="font-mono-display text-fg-mid text-[12px] uppercase tracking-[0.14em]">{p.label}</p>
      <div className="mt-4 flex items-center justify-between gap-4">
        <div>
          <p className="font-display text-fg-mid text-[28px] font-semibold leading-none tabular-nums @sm:text-[34px]">
            {p.before}
          </p>
          <p className="text-fg-mid mt-2 text-[15px]">Today</p>
        </div>
        <span aria-hidden="true" className="text-[32px] leading-none" style={{ color: BLUE }}>
          →
        </span>
        <div className="text-right">
          <p className="font-display text-[28px] font-semibold leading-none tabular-nums @sm:text-[34px]" style={{ color: DEEP }}>
            {p.after}
          </p>
          <p className="text-fg-mid mt-2 text-[15px]">With Spaarke</p>
        </div>
      </div>
      <hr className="border-line-strong my-5" />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <p className="font-display text-[48px] font-medium leading-none tracking-[-0.03em] @sm:text-[56px]" style={{ color: DEEP }}>
          {p.change}
        </p>
        <div>
          <p className="text-fg text-[17px] font-semibold">{p.headline}</p>
          <p className="text-fg-mid mt-1 text-[15px]">{p.sub}</p>
        </div>
      </div>
      <figcaption className={`${CAPTION} mt-4`}>{p.caption}</figcaption>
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

/** Responses 2: the hours given back to each lawyer, as working weeks. */
function Hours({ hours, lead, text, caption }: { hours: number; lead: string; text: string; caption: string }) {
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
      <p className="text-fg text-[18px] font-semibold">{lead}</p>
      <p className={`${CAPTION} mt-2`}>{text}</p>
      <figcaption className={`${CAPTION} mt-3`}>{caption}</figcaption>
    </figure>
  );
}

type Spoke = { title: string; sub: string };

function SpokeBox({ title, sub }: Spoke) {
  return (
    <div className="relative z-10 flex flex-col justify-center rounded-xl border-2 border-[#c9d3ec] bg-[#f1f4fc] px-3 py-4 text-center @md:py-6">
      <p className="font-display text-[16px] font-semibold leading-snug @md:text-[18px]" style={{ color: DEEP }}>
        {title}
      </p>
      <p className="text-fg-mid mt-1 text-[13px] @md:text-[15px]">{sub}</p>
    </div>
  );
}

function Hub({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="relative z-20 flex size-[150px] items-center justify-center rounded-full @md:size-[166px]">
      <span aria-hidden="true" className="absolute -inset-2.5 rounded-full border-2 border-dashed border-[#9fb1e0]" />
      <span
        className="flex size-full flex-col items-center justify-center rounded-full px-4 text-center"
        style={{ background: "#3a5bb8" }}
      >
        <span className="font-display text-[22px] font-semibold leading-tight text-white @md:text-[24px]">{title}</span>
        <span className="mt-1.5 text-[13px] leading-snug text-[rgba(255,255,255,0.9)] @md:text-[14px]">
          {lines.map((l, i) => (
            <span key={l} className="block">
              {i > 0 ? " " : ""}
              {l}
            </span>
          ))}
        </span>
      </span>
    </div>
  );
}

/** Responses 3: the client at the center, with what it gets around it. */
function Structure(p: { center: string; lines: string[]; spokes: Spoke[]; footer: string; label: string }) {
  return (
    <figure className="m-0" aria-label={p.label}>
      {/* Narrow panels: the center, then the four around it in a grid. */}
      <div className="flex flex-col items-center gap-6 @md:hidden">
        <Hub title={p.center} lines={p.lines} />
        <div className="grid w-full grid-cols-2 gap-3">
          {p.spokes.map((s) => (
            <SpokeBox key={s.title} {...s} />
          ))}
        </div>
      </div>
      {/* Wide panels: the four at the corners, the center in the middle, joined by lines. */}
      <div className="relative hidden grid-cols-[1fr_0.3fr_1fr] grid-rows-[auto_190px_auto] @md:grid">
        <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          {[
            [30, 18],
            [70, 18],
            [30, 82],
            [70, 82],
          ].map(([x, y]) => (
            <line key={`${x}-${y}`} x1="50" y1="50" x2={x} y2={y} stroke="#9fb1e0" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {p.spokes.map((s, i) => (
          <div key={s.title} className={`grid ${CORNER[i]}`}>
            <SpokeBox {...s} />
          </div>
        ))}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <Hub title={p.center} lines={p.lines} />
        </div>
      </div>
      <figcaption className="text-fg mt-6 text-center text-[15px] font-semibold">{p.footer}</figcaption>
    </figure>
  );
}

const CORNER = ["col-start-1 row-start-1", "col-start-3 row-start-1", "col-start-1 row-start-3", "col-start-3 row-start-3"];

const weeks = (hours: number) => hours / 40;

export function ResponseVisualFor({ visual }: { visual: ResponseVisual }) {
  switch (visual) {
    case "margin":
      return (
        <BeforeAfter
          label="Annual profit per equity partner"
          before={money(m.ppp)}
          after={money(m.ppp2)}
          change={`+${pct((m.ppp2 + -m.ppp) / m.ppp, 1)}`}
          headline="More profit. Same revenue."
          sub={`${money(m.feeSaving)} in modeled annual firm savings.`}
          caption={`Illustrative ${FIRM}. Full-scope recurring economics before transition costs.`}
        />
      );
    case "deptCost":
      return (
        <BeforeAfter
          label="Annual cost of the operations that move"
          before={money(d.scope)}
          after={money(d.fee)}
          change={`−${pct(d.feeDiscount)}`}
          headline="Lower cost for the same work."
          sub={`${money(d.feeSaving)} a year; ${money(d.fiveYearSaving)} over five years.`}
          caption={`Illustrative ${DEPT}. Operations and support spend that moves to Spaarke, before transition costs.`}
        />
      );
    case "hours":
      return (
        <Hours
          hours={m.hoursPerLawyerFreed}
          lead={`Over ${word(Math.floor(weeks(m.hoursPerLawyerFreed)))} working weeks.`}
          text="More time for clients, complex legal work and business development."
          caption={`Illustrative ${pct(ASSUMPTIONS.timeFreed)} capacity improvement on ${num(ASSUMPTIONS.hoursPerLawyer)} annual working hours; equivalent to ${weeks(m.hoursPerLawyerFreed)} forty-hour weeks. Not a measured result.`}
        />
      );
    case "deptHours":
      return (
        <Hours
          hours={d.hoursPerLawyerFreed}
          lead={`${num(d.hoursFreed)} hours across a ${DEPT_DEFAULT_INPUTS.lawyers}-lawyer team.`}
          text={`Optional upside: about ${money(d.upsideSaving)} a year of routine outside counsel work brought in-house or handled at lower cost. An assumption, not a result.`}
          caption={`Illustrative ${pct(DEPT_ASSUMPTIONS.timeFreed)} capacity improvement on ${num(DEPT_ASSUMPTIONS.hoursPerLawyer)} annual working hours; equivalent to ${weeks(d.hoursPerLawyerFreed)} forty-hour weeks per lawyer. Not a measured result.`}
        />
      );
    case "structure":
      return (
        <Structure
          center="Your firm"
          lines={["Independent.", "Lawyer-owned."]}
          spokes={[
            { title: "Technology & AI", sub: "Enterprise capabilities" },
            { title: "Investment capital", sub: "Sustained innovation" },
            { title: "Legal engineering", sub: "Intelligent processes" },
            { title: "Managed operations", sub: "Specialist resources" },
          ]}
          footer="Enterprise capabilities. Independent ownership."
          label="Your firm, independent and lawyer-owned, at the center of technology and AI, investment capital, legal engineering and managed operations"
        />
      );
    case "deptStructure":
      return (
        <Structure
          center="Your legal team"
          lines={["In control.", "Sets the rules."]}
          spokes={[
            { title: "Technology & AI", sub: "Enterprise capabilities" },
            { title: "Measurement", sub: "Visible value" },
            { title: "Legal engineering", sub: "Intelligent processes" },
            { title: "Managed operations", sub: "Specialist resources" },
          ]}
          footer="Enterprise capabilities. Your rules."
          label="Your legal team, in control and setting the rules, at the center of technology and AI, measurement, legal engineering and managed operations"
        />
      );
  }
}
