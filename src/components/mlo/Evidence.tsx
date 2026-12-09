"use client";

import Link from "next/link";
import { SectionHead } from "@/components/primitives";
import { capacityGap, evidenceBand, type Evidence } from "@/content/mlo";

/**
 * Home "Why you should care" (revision brief, 2026-12-08). Law firm view: a
 * compact evidence band, one checked figure per force with its linked source
 * and date. Corporate view: a conceptual capacity-gap chart with two checked
 * figures. Both replace the four pressure cards on the home page.
 */

function EvidenceItem({ e }: { e: Evidence }) {
  return (
    <li className="flex flex-col gap-3 border-t border-[rgba(10,10,10,0.18)] pt-5">
      <span className="font-mono-display text-[11px] uppercase tracking-[0.16em] text-[#3d63c4]">{e.force}</span>
      <span className="font-display text-fg text-[clamp(34px,3.4vw,48px)] font-medium leading-none tracking-[-0.02em]">{e.figure}</span>
      <p className="text-fg text-[16px] leading-relaxed">{e.text}</p>
      <a
        href={e.source.url}
        target="_blank"
        rel="noopener noreferrer"
        className="font-mono-display text-fg-low mt-auto text-[11px] leading-relaxed tracking-wide underline-offset-2 hover:text-[#3d63c4] hover:underline"
      >
        {e.source.label}, {e.source.date}
        {e.source.vendor ? " (vendor survey)" : ""}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </li>
  );
}

function More({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="group mt-10 inline-flex min-h-11 items-center gap-2 text-[15px] font-medium text-[#3d63c4] hover:underline">
      {label}
      <span aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1">
        →
      </span>
    </Link>
  );
}

export function EvidenceBand() {
  return (
    <>
      <SectionHead eyebrow={evidenceBand.eyebrow} title={evidenceBand.title} intro={evidenceBand.intro} />
      <ul className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
        {evidenceBand.items.map((e) => (
          <EvidenceItem key={e.force} e={e} />
        ))}
      </ul>
      <More href={evidenceBand.cta.href} label={evidenceBand.cta.label} />
    </>
  );
}

export function CapacityGap() {
  const c = capacityGap.chart;
  return (
    <>
      <SectionHead eyebrow={capacityGap.eyebrow} title={capacityGap.title} />
      <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-14">
        <figure className="rounded-2xl border border-[rgba(10,10,10,0.12)] bg-white p-5 md:p-7">
          <svg viewBox="0 0 560 280" role="img" aria-label={c.label} className="h-auto w-full">
            {/* Axes */}
            <line x1="40" y1="240" x2="540" y2="240" stroke="rgba(10,10,10,0.25)" strokeWidth="1" />
            <line x1="40" y1="30" x2="40" y2="240" stroke="rgba(10,10,10,0.25)" strokeWidth="1" />
            {/* The gap: between rising demand and level capacity */}
            <path d="M60 180 C 220 176, 360 120, 520 52 L 520 180 Z" fill="rgba(80,120,220,0.14)" />
            {/* Capacity: level */}
            <line x1="60" y1="180" x2="520" y2="180" stroke="rgba(10,10,10,0.6)" strokeWidth="2.5" strokeDasharray="7 6" />
            {/* Demand: rising */}
            <path d="M60 180 C 220 176, 360 120, 520 52" fill="none" stroke="#3d63c4" strokeWidth="3" strokeLinecap="round" />
            <text x="512" y="42" textAnchor="end" fontSize="14" fontWeight="600" fill="#3d63c4">
              {c.demand}
            </text>
            <text x="512" y="204" textAnchor="end" fontSize="14" fontWeight="600" fill="rgba(10,10,10,0.72)">
              {c.capacity}
            </text>
            <text x="420" y="140" textAnchor="middle" fontSize="13" fill="#2f4f9e">
              {c.gap}
            </text>
            <text x="44" y="262" fontSize="12" fill="rgba(10,10,10,0.55)">
              Time
            </text>
          </svg>
          <figcaption className="font-mono-display text-fg-low mt-3 text-[11px] tracking-wide">{c.note}</figcaption>
        </figure>
        <ul className="flex flex-col gap-8">
          {capacityGap.items.map((e) => (
            <EvidenceItem key={e.force} e={e} />
          ))}
        </ul>
      </div>
      <More href={capacityGap.cta.href} label={capacityGap.cta.label} />
    </>
  );
}
