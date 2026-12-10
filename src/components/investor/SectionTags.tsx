"use client";

import { useEffect, useState } from "react";

export type SectionTag = { id: string; label: string };

/**
 * Keeps --site-h on the page equal to the site header's height, so the
 * section tags and the AI pane stick just under it on every screen size.
 */
export function HeaderOffset() {
  useEffect(() => {
    const header = document.querySelector<HTMLElement>("[data-site-header]");
    if (!header) return;
    const set = () => document.documentElement.style.setProperty("--site-h", `${header.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(header);
    return () => {
      ro.disconnect();
      document.documentElement.style.removeProperty("--site-h");
    };
  }, []);
  return null;
}

/**
 * The row of section tags on the investor page: Founder, Learn more, Raise,
 * Fit, Meet, Share. It sticks under the site header and marks the section in
 * view, so a visitor always knows what the page holds and where they are.
 */
export function SectionTags({ tags }: { tags: SectionTag[] }) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const els = tags.map((t) => document.getElementById(t.id)).filter((e): e is HTMLElement => Boolean(e));
    if (els.length === 0) return;
    const pick = () => {
      // The section whose top most recently passed a line a third of the way
      // down. Tags are not in page order (Raise sits first on the page), so
      // this compares positions rather than taking the last tag that passed.
      const line = window.innerHeight / 3;
      let current: string | null = null;
      let best = -Infinity;
      for (const el of els) {
        const top = el.getBoundingClientRect().top;
        if (top <= line && top > best) {
          best = top;
          current = el.id;
        }
      }
      setActive(current);
    };
    pick();
    window.addEventListener("scroll", pick, { passive: true });
    window.addEventListener("resize", pick);
    return () => {
      window.removeEventListener("scroll", pick);
      window.removeEventListener("resize", pick);
    };
  }, [tags]);

  if (tags.length === 0) return null;
  return (
    <nav
      aria-label="Sections of this page"
      className="sticky z-20 -mx-5 bg-[#f6f6f4]/95 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0"
      style={{ top: "var(--site-h, 88px)" }}
    >
      <ul className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
        {tags.map((t) => {
          const on = t.id === active;
          return (
            <li key={t.id} className="shrink-0">
              <a
                href={`#${t.id}`}
                aria-current={on ? "location" : undefined}
                className={[
                  "inline-flex min-h-9 w-[6.5rem] items-center justify-center rounded-full border px-3 text-sm font-medium transition-colors",
                  "focus-visible:ring-cta-blue focus-visible:outline-none focus-visible:ring-2",
                  on
                    ? "border-[#4060DC] bg-[#4060DC] text-white"
                    : "border-[#4060DC]/30 bg-[#4060DC]/[0.07] text-[#2f4bc0] hover:border-[#4060DC]",
                ].join(" ")}
              >
                {t.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Opens a <details> when the address points at it or at the section around
 * it, so a citation to the round's terms lands on the terms, not a closed box.
 */
export function OpenOnHash({ detailsId, hashes }: { detailsId: string; hashes: string[] }) {
  useEffect(() => {
    const check = () => {
      if (!hashes.includes(window.location.hash.slice(1))) return;
      const d = document.getElementById(detailsId);
      if (d instanceof HTMLDetailsElement) d.open = true;
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [detailsId, hashes]);
  return null;
}
