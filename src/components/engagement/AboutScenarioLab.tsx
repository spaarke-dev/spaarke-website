"use client";

import { useId, useState } from "react";

/**
 * "About" beside the Scenario Lab's title (Ralph, 2026-12-13; moved and
 * renamed 2026-12-16): a toggle that opens four cards, one per business
 * function the lab serves, in the site's card style, with the engine and
 * model version at the panel's upper right. Closed by default; static text,
 * nothing is logged. The toggle and the panel can sit apart (AboutButton in
 * the title row, AboutPanel below it) or together (AboutScenarioLab).
 */

type Card = {
  title: string;
  text: string;
  icon: string;
  tint: string;
  ink: string;
};

// Line icons in the site's style (24 x 24, stroke 1.7).
const CARDS: Card[] = [
  {
    title: "Member Engagement",
    text: "Explore new capabilities, service pricing and growth. Build the business case for transformation.",
    icon: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 10v-1a6 6 0 0 1 12 0v1m3-10a3 3 0 1 0 0-6m5 16v-1a5 5 0 0 0-3.5-4.8",
    tint: "bg-[#edf1fb]",
    ink: "text-[#2f4bc0]",
  },
  {
    title: "Investor Assessment",
    text: "Evaluate member economics, network scale, financial sustainability and potential investment outcomes.",
    icon: "M3 21h18M5 21v-4m4 4v-7m4 7v-5m4 5V9M4 12l5-5 4 3 7-6m0 0h-4m4 0v4",
    tint: "bg-[#e7f3ef]",
    ink: "text-[#1d6b5f]",
  },
  {
    title: "Business Planning",
    text: "Translate commercial assumptions into operating plans, financial forecasts and capital requirements.",
    icon: "M9 3h6a1 1 0 0 1 1 1v2H8V4a1 1 0 0 1 1-1Zm-1 2H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2M9 11h6m-6 4h4",
    tint: "bg-[#f8f0e2]",
    ink: "text-[#86561a]",
  },
  {
    title: "Performance Tracking",
    text: "Compare actual results with the business case. Measure capacity, quality, productivity and value realization.",
    icon: "M4 18a8 8 0 1 1 16 0M12 18l4-5",
    tint: "bg-[#efecf8]",
    ink: "text-[#5b45a8]",
  },
];

const INFO = (
  <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.4">
    <circle cx="8" cy="8" r="6.3" />
    <path d="M8 7.2v4" strokeLinecap="round" />
    <circle cx="8" cy="4.9" r="0.4" fill="currentColor" />
  </svg>
);

export function AboutButton({ open, onToggle, controls }: { open: boolean; onToggle: () => void; controls: string }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      data-about-toggle=""
      className="inline-flex min-h-9 items-center gap-1.5 rounded-md text-[15px] font-medium text-[#2f4bc0] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f4bc0] print:hidden"
    >
      {INFO}
      About
      <svg aria-hidden="true" viewBox="0 0 12 12" className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M2.5 4.5L6 8l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

export function AboutPanel({ open, id, version }: { open: boolean; id: string; version?: string }) {
  return (
    <section
      id={id}
      hidden={!open}
      aria-labelledby={`${id}-h`}
      data-about-panel=""
      className="@container mt-3 rounded-3xl bg-black/[0.04] p-4 sm:p-6 print:hidden"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
        <h2 id={`${id}-h`} className="text-[22px] leading-[1.3] font-semibold tracking-[-0.01em] sm:text-[26px]">
          Explore the possibilities. Understand the economics.
        </h2>
        {version && (
          <p data-about-version="" className="text-fg-mid pt-1 text-[13px]">
            {version}
          </p>
        )}
      </div>
      <p className="text-fg-mid mt-2 text-[16px] leading-relaxed">
        An interactive business and economic modeling environment supporting strategic decisions, financial planning and performance measurement.
      </p>
      <ul className="mt-5 grid gap-3 @min-[560px]:grid-cols-2 @min-[960px]:grid-cols-4">
        {CARDS.map((c) => (
          <li key={c.title} className={`min-w-0 rounded-2xl p-5 ${c.tint}`}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-8 w-8 ${c.ink}`} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d={c.icon} />
            </svg>
            <h3 className="mt-4 text-[18px] leading-snug font-semibold">{c.title}</h3>
            <p className="text-fg-mid mt-2 text-[15px] leading-relaxed">{c.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The toggle and its panel together, each with its own state. */
export function AboutScenarioLab({ version }: { version?: string }) {
  const [open, setOpen] = useState(false);
  const id = `${useId()}-about`;
  return (
    <div className="mt-3 print:hidden">
      <AboutButton open={open} onToggle={() => setOpen((o) => !o)} controls={id} />
      <AboutPanel open={open} id={id} version={version} />
    </div>
  );
}
