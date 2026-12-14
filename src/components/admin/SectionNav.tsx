"use client";

import { useEffect, useState } from "react";

export type SectionLink = { id: string; label: string };

/**
 * A left pane of links to a page's sections that stays in view and marks the
 * section being read (owner request, 2026-12-14, for the investor material
 * editor). Plain anchors, so it works without script; the marker is the extra.
 */
export function SectionNav({ label, links }: { label: string; links: SectionLink[] }) {
  const [current, setCurrent] = useState<string | null>(links[0]?.id ?? null);

  useEffect(() => {
    const targets = links.map((l) => document.getElementById(l.id)).filter((el): el is HTMLElement => el !== null);
    if (!targets.length) return;
    // The current section is the last one whose top has passed the upper third of the screen.
    const pick = () => {
      const line = window.innerHeight / 3;
      let id = targets[0].id;
      for (const el of targets) if (el.getBoundingClientRect().top <= line) id = el.id;
      // At the very bottom the last section is current, however short it is.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) id = targets[targets.length - 1].id;
      setCurrent(id);
    };
    pick();
    window.addEventListener("scroll", pick, { passive: true });
    window.addEventListener("resize", pick);
    return () => {
      window.removeEventListener("scroll", pick);
      window.removeEventListener("resize", pick);
    };
  }, [links]);

  return (
    <nav aria-label={label} className="text-sm lg:w-52 lg:shrink-0 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 lg:flex-col lg:gap-0.5">
        {links.map((l) => {
          const on = l.id === current;
          return (
            <li key={l.id}>
              <a
                href={`#${l.id}`}
                aria-current={on ? "location" : undefined}
                className={`block rounded-md px-2 py-1 focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none lg:border-l-2 ${
                  on ? "font-semibold text-fg lg:border-[#2f4bc0] lg:bg-black/[0.04]" : "text-fg-mid hover:text-fg lg:border-transparent"
                }`}
              >
                {l.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
