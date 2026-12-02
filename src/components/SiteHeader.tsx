"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { logo, navLinks } from "@/content/nav";
import { AudienceSwitch } from "@/components/services/audience";
import { Chevron, NavMenuMobile, NavMenuPanel } from "@/components/NavMenu";

/**
 * Match the current pathname against a nav-link href.
 *
 * Root (`/`) only matches exactly. Section pages match exact + any
 * deeper sub-path so the parent stays highlighted on nested pages —
 * e.g. `/why-spaarke` stays active on `/why-spaarke/some-article`.
 */
function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  /** The desktop sub-menu that is open (its parent href), if any. */
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  /** The sub-menus unfolded in the mobile menu. */
  const [mobileMenus, setMobileMenus] = useState<string[]>([]);
  const pathname = usePathname() ?? "/";
  const headerRef = useRef<HTMLElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelClose = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, []);
  const closeSoon = useCallback(() => {
    cancelClose();
    closeTimer.current = setTimeout(() => setOpenMenu(null), 180);
  }, [cancelClose]);
  const closeAll = useCallback(() => {
    cancelClose();
    setOpenMenu(null);
    setMobileOpen(false);
  }, [cancelClose]);

  // Close the desktop sub-menu on Escape (focus back to its button) or a click outside the header.
  useEffect(() => {
    if (!openMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      headerRef.current
        ?.querySelector<HTMLButtonElement>(`[data-menu-trigger="${openMenu}"]`)
        ?.focus();
      setOpenMenu(null);
    };
    const onDown = (e: PointerEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setOpenMenu(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [openMenu]);

  const openLink = navLinks.right.find((l) => l.href === openMenu && l.menu);

  return (
    // The hook the assistant's surfaces measure, so they sit under this rather
    // than under a guess about how tall it is. See chrome.tsx.
    <header
      ref={headerRef}
      data-site-header
      className="bg-bg border-line sticky top-0 z-50 border-b backdrop-blur-sm"
    >
      <nav className="px-[var(--spacing-shell-x)] flex items-center justify-between gap-6 py-[21px] md:py-[26px]">
        {/* Left group: logo + page nav */}
        <div className="flex items-center gap-8 md:gap-10">
          <Link
            href={logo.href}
            className="focus-visible:ring-spaarke-blue flex-shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2"
            aria-label={logo.alt}
          >
            <Image
              src={logo.src}
              alt={logo.alt}
              width={186}
              height={50}
              priority
              className="h-11 w-auto md:h-12"
            />
          </Link>
          <ul className="hidden items-center gap-7 md:flex">
            {navLinks.left.map((link) => {
              const active = isActive(pathname, link.href);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`focus-visible:ring-spaarke-blue font-display relative rounded-sm px-1 py-1 text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                      active ? "text-fg" : "text-fg-mid hover:text-fg"
                    }`}
                  >
                    {link.label}
                    {active && <NavUnderline />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Right group: page links + the site-wide Law Firm | Corporate
            switch (2026-11-23: replaces the Get access pill). From lg up: below
            1024px the links and switch do not fit, so they move to the menu. */}
        <div className="hidden items-center gap-6 lg:flex">
          <ul className="flex items-center gap-6">
            {navLinks.right.map((link) => {
              const active = isActive(pathname, link.href);
              if (link.menu) {
                const open = openMenu === link.href;
                return (
                  <li
                    key={link.href}
                    onMouseEnter={() => {
                      cancelClose();
                      setOpenMenu(link.href);
                    }}
                    onMouseLeave={closeSoon}
                  >
                    <button
                      type="button"
                      data-menu-trigger={link.href}
                      aria-expanded={open}
                      aria-controls={`menu${link.href.replace("/", "-")}`}
                      onClick={() => {
                        cancelClose();
                        setOpenMenu(open ? null : link.href);
                      }}
                      className={`font-display relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-spaarke-blue ${
                        active || open ? "text-fg" : "text-fg-mid hover:text-fg"
                      }`}
                    >
                      {link.label}
                      <Chevron open={open} />
                      {active && <NavUnderline />}
                    </button>
                  </li>
                );
              }
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`font-display relative whitespace-nowrap text-[15px] font-medium transition-colors ${
                      active ? "text-fg" : "text-fg-mid hover:text-fg"
                    }`}
                  >
                    {link.label}
                    {active && <NavUnderline />}
                  </Link>
                </li>
              );
            })}
          </ul>
          <AudienceSwitch size="sm" label="View the site as" />
        </div>

        {/* Mobile hamburger */}
        <button
          type="button"
          className="text-fg focus-visible:ring-spaarke-blue inline-flex h-10 w-10 items-center justify-center rounded-md transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 lg:hidden"
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? (
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          ) : (
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
              />
            </svg>
          )}
        </button>
      </nav>

      {/* Desktop sub-menu panel, under the header at the right. */}
      {openLink?.menu ? (
        <div className="hidden lg:block">
          <NavMenuPanel
            id={`menu${openLink.href.replace("/", "-")}`}
            menu={openLink.menu}
            onNavigate={closeAll}
            onMouseEnter={cancelClose}
            onMouseLeave={closeSoon}
          />
        </div>
      ) : null}

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-line border-t lg:hidden">
          <ul className="px-[var(--spacing-shell-x)] flex flex-col gap-1 py-3">
            {[...navLinks.left, ...navLinks.right].map((link) => {
              const active = isActive(pathname, link.href);
              if (link.menu) {
                const unfolded = mobileMenus.includes(link.href);
                const panelId = `mobile-menu${link.href.replace("/", "-")}`;
                return (
                  <li key={link.href}>
                    <button
                      type="button"
                      aria-expanded={unfolded}
                      aria-controls={panelId}
                      onClick={() =>
                        setMobileMenus((m) =>
                          unfolded
                            ? m.filter((h) => h !== link.href)
                            : [...m, link.href],
                        )
                      }
                      className={`focus-visible:ring-spaarke-blue font-display flex w-full items-center justify-between rounded-md px-2 py-2 text-left text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                        active
                          ? "text-fg bg-surface border-l-2 border-cta-blue pl-3"
                          : "text-fg-mid hover:text-fg hover:bg-surface"
                      }`}
                    >
                      {link.label}
                      <Chevron open={unfolded} />
                    </button>
                    {unfolded ? (
                      <NavMenuMobile
                        id={panelId}
                        menu={link.menu}
                        onNavigate={closeAll}
                      />
                    ) : null}
                  </li>
                );
              }
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`focus-visible:ring-spaarke-blue font-display block rounded-md px-2 py-2 text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                      active
                        ? "text-fg bg-surface border-l-2 border-cta-blue pl-3"
                        : "text-fg-mid hover:text-fg hover:bg-surface"
                    }`}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="px-[var(--spacing-shell-x)] pb-4">
            <AudienceSwitch label="View the site as" />
          </div>
        </div>
      )}
    </header>
  );
}

/**
 * Subtle underline marker rendered beneath the active nav link. Sits
 * absolutely below the text so the surrounding label baseline
 * doesn't shift between active and inactive states. Uses cta-blue at
 * 80% so it reads as deliberate but not heavy.
 */
function NavUnderline() {
  return (
    <span
      aria-hidden="true"
      className="bg-cta-blue/80 absolute -bottom-1.5 left-1 right-1 h-[2px] rounded-full"
    />
  );
}
