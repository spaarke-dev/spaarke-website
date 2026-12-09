"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavMenu as NavMenuData, NavMenuItem, NavText } from "@/content/nav";
import { AudienceSwitch, useAudienceMaybe, useAudienceSetter } from "@/components/services/audience";

/** Text in the visitor's terms (Law Firm | Corporate switch; law firm by default). */
function useText(): (t: NavText | undefined) => string {
  const audience = useAudienceMaybe() ?? "firm";
  return (t) => (t == null ? "" : typeof t === "string" ? t : t[audience]);
}

/**
 * Header sub-menus (mockup, 2026-12-02). Desktop: a panel under the header,
 * opened by click or hover, closed by Escape, an outside click or following a
 * link. Phones: the same items fold open inside the mobile menu.
 */

function ItemLink({
  item,
  onNavigate,
  className,
  children,
}: {
  item: NavMenuItem;
  onNavigate: () => void;
  className: string;
  children: ReactNode;
}) {
  const setAudience = useAudienceSetter();
  const pathname = usePathname();
  return (
    <Link
      href={item.href}
      className={className}
      onClick={(e) => {
        if (item.audience && setAudience) setAudience(item.audience);
        // A link to the page already open would only close the menu and
        // leave the visitor mid-page: take them to its top instead.
        const plain = !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
        if (item.href === pathname && plain) {
          e.preventDefault();
          const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
        }
        onNavigate();
      }}
    >
      {children}
    </Link>
  );
}

export function NavMenuPanel({
  id,
  menu,
  onNavigate,
  onMouseEnter,
  onMouseLeave,
}: {
  id: string;
  menu: NavMenuData;
  onNavigate: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}) {
  const text = useText();
  const cols = menu.groups.length;
  return (
    <div
      id={id}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="border-line bg-bg absolute right-[var(--spacing-shell-x)] top-full z-50 mt-px w-[min(920px,calc(100vw-2*var(--spacing-shell-x)))] rounded-b-2xl border border-t-0 p-3 shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
    >
      <div
        className="grid gap-2"
        style={{
          gridTemplateColumns: `minmax(0,240px) repeat(${cols}, minmax(0,1fr))`,
        }}
      >
        {/* The overview card: the whole card opens the page (a link stretched
            over it), and the Law Firm | Corporate switch sits on top of it at
            the foot, in place of "View the page" (owner, 2026-12-08). */}
        <div className="group relative flex flex-col justify-between gap-6 rounded-xl border border-transparent bg-[rgba(80,120,220,0.14)] p-5 transition-colors has-[a:hover]:border-[rgba(138,166,238,0.55)] has-[a:hover]:bg-[rgba(80,120,220,0.26)]">
          <ItemLink
            item={menu.overview}
            onNavigate={onNavigate}
            className="block rounded-xl after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-spaarke-blue"
          >
            <span className="font-display text-fg block text-lg font-medium group-has-[a:hover]:text-white">
              {text(menu.overview.label)}
            </span>
            <span className="text-fg-mid mt-2 block text-sm leading-relaxed">
              {text(menu.overview.description)}
            </span>
          </ItemLink>
          <div className="relative z-10 flex justify-center">
            <AudienceSwitch label="View the site as" />
          </div>
        </div>

        {menu.groups.map((g) => (
          <div key={g.title} className="px-2 py-3">
            <p className="font-mono-display text-fg-mid px-3 text-[11px] uppercase tracking-[0.16em]">
              {g.title}
            </p>
            <ul className="mt-2 flex flex-col">
              {g.items.map((item) => (
                <li key={item.href}>
                  <ItemLink
                    item={item}
                    onNavigate={onNavigate}
                    className="hover:bg-surface block rounded-lg px-3 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-spaarke-blue"
                  >
                    <span className="font-display text-fg block text-[15px] font-medium">
                      {text(item.label)}
                    </span>
                    {item.description ? (
                      <span className="text-fg-mid mt-0.5 block text-[13px] leading-snug">
                        {text(item.description)}
                      </span>
                    ) : null}
                  </ItemLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The same items, stacked, for the mobile menu. */
export function NavMenuMobile({
  id,
  menu,
  onNavigate,
}: {
  id: string;
  menu: NavMenuData;
  onNavigate: () => void;
}) {
  const text = useText();
  return (
    <div id={id} className="border-line mb-2 ml-2 border-l pl-3">
      <ItemLink
        item={menu.overview}
        onNavigate={onNavigate}
        className="text-fg hover:bg-surface block rounded-md px-2 py-2 text-[15px] font-medium"
      >
        {text(menu.overview.label)}
      </ItemLink>
      {menu.groups.map((g) => (
        <div key={g.title} className="mt-2">
          <p className="font-mono-display text-fg-mid px-2 text-[11px] uppercase tracking-[0.16em]">
            {g.title}
          </p>
          <ul className="mt-1 flex flex-col">
            {g.items.map((item) => (
              <li key={item.href}>
                <ItemLink
                  item={item}
                  onNavigate={onNavigate}
                  className="text-fg-mid hover:text-fg hover:bg-surface block rounded-md px-2 py-2 text-[15px]"
                >
                  {text(item.label)}
                </ItemLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 12 12"
      className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 4.5l3 3 3-3" />
    </svg>
  );
}
