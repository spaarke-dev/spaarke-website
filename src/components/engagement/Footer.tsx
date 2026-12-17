import Link from "next/link";
import { footerContent } from "@/content/footer";
import { SocialIcon } from "@/components/SocialIcons";

const LINK =
  "text-fg-mid hover:text-fg focus-visible:ring-cta-blue rounded-sm transition-colors focus-visible:ring-2 focus-visible:outline-none";

/**
 * The workspace footer in the public site footer's look: black, the white
 * wordmark with the category line and who it is for, and a bottom strip with
 * the copyright, privacy, terms and the social links. It leaves out the site's
 * link columns, so a workspace has no public navigation (Engagement Method
 * FR-13). On a phone it leaves room for the bottom bar.
 */
export function Footer() {
  const { brand, socialLinks, copyright } = footerContent;
  return (
    <footer data-tone="dark" className="bg-bg text-fg-mid mt-auto">
      <div className="mx-auto max-w-[1480px] px-5 pt-12 pb-28 sm:px-8 lg:pb-10 xl:px-12">
        <Link href="/" aria-label={brand.wordmark.alt} className="focus-visible:ring-cta-blue inline-block rounded-sm focus-visible:ring-2 focus-visible:outline-none">
          {/* Plain <img>, as in the site footer: Next/Image ignored the height cap on this SVG. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand.wordmark.src} alt={brand.wordmark.alt} style={{ height: 32, width: "auto" }} />
        </Link>
        <p className="font-display text-fg mt-5 text-lg leading-snug font-medium tracking-[-0.01em]">{brand.tagline.category}</p>
        <p className="text-fg-mid mt-2 text-sm">{brand.tagline.audiences}</p>

        <div className="border-line mt-10 flex flex-col items-start justify-between gap-5 border-t pt-6 md:flex-row md:items-center md:gap-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <p className="text-fg-low">{copyright}</p>
            <ul className="flex gap-5">
              <li>
                <a href="/" target="_blank" rel="noopener" className={LINK}>
                  spaarke.com<span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
              <li>
                <Link href="/privacy" className={LINK}>
                  Privacy
                </Link>
              </li>
              <li>
                <Link href="/terms" className={LINK}>
                  Terms
                </Link>
              </li>
            </ul>
          </div>
          <ul className="flex items-center gap-2">
            {socialLinks.map((link) => (
              <li key={link.platform}>
                <Link
                  href={link.href}
                  target={link.href.startsWith("http") ? "_blank" : undefined}
                  rel={link.href.startsWith("http") ? "noopener noreferrer" : undefined}
                  aria-label={link.label}
                  className="text-fg-mid hover:text-fg hover:bg-surface focus-visible:ring-cta-blue inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none"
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
