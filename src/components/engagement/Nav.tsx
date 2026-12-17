"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { reportInvestorView } from "@/components/investor/VisitTracker";
import { isInvestorTab } from "@/lib/market/investor-tracking-rules";

/**
 * `preload`: fetch the view in full in the background once the link is on screen, so the first click shows
 * it at once (investor tab speed, 2026-12-16). Only for views whose rendering records nothing.
 */
export type NavItem = { id: string; label: string; href: string; preload?: boolean; external?: boolean };

const LINK_CLASS =
  "focus-visible:ring-cta-blue font-display relative inline-flex min-h-10 items-center rounded-sm px-1 text-[15px] font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none";

/**
 * The workspace navigation (Engagement Method FR-20; contract C3), in the
 * public site header's style: text links, the current one in full white with
 * the blue underline. Inline in the top bar on a wide screen; under it on a
 * narrow one, where the row scrolls sideways with the current view in sight.
 */
export function Nav({ items, home, inline = false }: { items: NavItem[]; home: string; inline?: boolean }) {
  const path = usePathname() ?? "";
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const ul = list.current;
    const on = ul?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!ul || !on) return;
    // Scroll the row only, never the page.
    const row = ul.getBoundingClientRect();
    const item = on.getBoundingClientRect();
    if (item.left < row.left - 1 || item.right > row.right + 1) ul.scrollLeft += item.left - row.left - 16;
  }, [path]);
  if (items.length === 0) return null;
  const current = (href: string) => (href === home ? path === home : path === href || path.startsWith(`${href}/`));
  return (
    <nav aria-label="Workspace" className={inline ? "hidden min-w-0 lg:block" : "mx-auto max-w-[1480px] px-5 sm:px-8 lg:hidden xl:px-12"}>
      <ul ref={list} className={`flex overflow-x-auto [scrollbar-width:none] ${inline ? "gap-6" : "gap-5 pt-1 pb-3"}`}>
        {items.map((n) => {
          if (n.external) {
            // Outside the workspace: a new tab, never over the workspace (`external`).
            return (
              <li key={n.id} className="shrink-0">
                <a href={n.href} target="_blank" rel="noopener" onClick={() => isInvestorTab(n.id) && reportInvestorView(n.id)} className={`${LINK_CLASS} text-fg-mid hover:text-fg gap-1`}>
                  {n.label}
                  <svg aria-hidden="true" className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            );
          }
          const on = current(n.href);
          return (
            <li key={n.id} className="shrink-0">
              <Link
                href={n.href}
                prefetch={n.preload ? true : undefined}
                aria-current={on ? "page" : undefined}
                className={`${LINK_CLASS} ${
                  on ? "text-fg" : "text-fg-mid hover:text-fg"
                }`}
              >
                {n.label}
                {on && <span aria-hidden="true" className="bg-cta-blue/80 absolute right-1 bottom-1 left-1 h-[2px] rounded-full" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
