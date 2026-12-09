"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { id: string; label: string; href: string };

/**
 * The workspace navigation (Engagement Method FR-20; contract C3). The
 * current view is marked for screen readers and drawn as selected. On a
 * phone the row scrolls sideways, with the current view brought into sight.
 */
export function Nav({ items, home }: { items: NavItem[]; home: string }) {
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
    <nav aria-label="Workspace" className="mx-auto max-w-[1480px] px-5 sm:px-8 xl:px-12">
      <ul ref={list} className="flex gap-1 overflow-x-auto pb-2 [scrollbar-width:none]">
        {items.map((n) => {
          const on = current(n.href);
          return (
            <li key={n.id} className="shrink-0">
              <Link
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={`focus-visible:ring-cta-blue inline-flex min-h-10 items-center rounded-full px-3 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none ${
                  on ? "bg-black text-white" : "text-fg-mid hover:text-fg hover:bg-black/5"
                }`}
              >
                {n.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
