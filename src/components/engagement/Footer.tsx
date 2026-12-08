import Link from "next/link";

const LINK =
  "hover:text-fg underline-offset-4 hover:underline focus-visible:ring-cta-blue rounded-sm focus-visible:ring-2 focus-visible:outline-none";

/**
 * The workspace's small footer: privacy and terms, in place of the public
 * site's footer (Engagement Method FR-13). On a phone it leaves room for the
 * bottom bar.
 */
export function Footer() {
  return (
    <footer className="border-line text-fg-mid mt-auto border-t">
      <div className="mx-auto flex max-w-[1480px] flex-wrap items-center gap-x-6 gap-y-2 px-5 pt-6 pb-28 text-[13px] sm:px-8 lg:pb-6 xl:px-12">
        <p>&copy; {new Date().getFullYear()} Spaarke</p>
        <ul className="flex gap-5">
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
    </footer>
  );
}
