"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { footerContent } from "@/content/footer";
import { footerNav, type NavText } from "@/content/nav";
import { useAudienceMaybe } from "@/components/services/audience";
import { SocialIcon } from "@/components/SocialIcons";
import { track } from "@/lib/analytics";

function isLinkedIn(href: string): boolean {
  return /linkedin\.com/i.test(href);
}

export default function SiteFooter() {
  const { brand, socialLinks, copyright } = footerContent;
  const fromPage = usePathname() ?? "/";
  // The footer sits inside the site-wide provider, so the hook line follows
  // the Law Firm | Corporate switch like the home hero does.
  const audience = useAudienceMaybe() ?? "firm";
  const text = (t: NavText) => (typeof t === "string" ? t : t[audience]);

  return (
    <footer className="bg-bg text-fg-mid">
      <div className="px-[var(--spacing-shell-x)] py-12 md:py-16">
        {/* Brand block (left) and the link columns from the main navigation
            (right); stacked on phones. */}
        <div className="footer-row">
          <div>
            <Link
              href="/"
              className="focus-visible:ring-spaarke-blue inline-block rounded-sm focus-visible:outline-none focus-visible:ring-2"
              aria-label={brand.wordmark.alt}
            >
              {/* Plain <img>: Next/Image rendered this SVG at its intrinsic
                  3832×1163 size here, ignoring the height cap. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={brand.wordmark.src}
                alt={brand.wordmark.alt}
                style={{ height: 32, width: "auto" }}
              />
            </Link>
            {/* The home hero's lines (owner, 2026-12-07). */}
            <p className="font-display text-fg mt-5 text-lg font-medium leading-snug tracking-[-0.01em]">
              {brand.tagline.category}
              <br />
              <span className="text-fg-mid">{brand.tagline.hook[audience]}</span>
            </p>
            <p className="text-fg-mid mt-2 text-sm">{brand.tagline.audiences}</p>
            {/* What the name means; the long version is on /about#the-name. */}
            <p className="text-fg-low mt-5 text-xs leading-relaxed">
              {brand.nameMeaning}{" "}
              <Link
                href="/about#the-name"
                className="text-fg-mid hover:text-fg focus-visible:ring-spaarke-blue whitespace-nowrap rounded-sm underline underline-offset-2 transition-colors focus-visible:outline-none focus-visible:ring-2"
              >
                About the name
              </Link>
            </p>
          </div>

          <nav aria-label="Footer" className="footer-cols lg:pt-1">
            {footerNav.map((col) => (
              <div key={col.heading}>
                <h2 className="font-mono-display text-fg-low text-[11px] uppercase tracking-[0.12em]">
                  {col.heading}
                </h2>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-fg-mid hover:text-fg focus-visible:ring-spaarke-blue rounded-sm text-sm leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2"
                      >
                        {text(link.label)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom strip — copyright (left) + social icons (right). */}
        <div className="border-line mt-12 flex flex-col items-start justify-between gap-5 border-t pt-6 md:flex-row md:items-center md:gap-4">
          <p className="text-fg-low text-xs">{copyright}</p>
          <ul className="flex items-center gap-2">
            {socialLinks.map((link) => (
              <li key={link.platform}>
                <Link
                  href={link.href}
                  target={link.href.startsWith("http") ? "_blank" : undefined}
                  rel={
                    link.href.startsWith("http")
                      ? "noopener noreferrer"
                      : undefined
                  }
                  aria-label={link.label}
                  onClick={
                    isLinkedIn(link.href)
                      ? () =>
                          track("Outbound Click — LinkedIn", {
                            from_page: fromPage,
                          })
                      : undefined
                  }
                  className="text-fg-mid hover:text-fg hover:bg-surface focus-visible:ring-spaarke-blue inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2"
                >
                  <SocialIcon platform={link.platform} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
