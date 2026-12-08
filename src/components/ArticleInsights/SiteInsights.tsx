"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import type { EntryOption } from "@/lib/insights/questions";
import { InsightsProvider, usePageInsightsCount } from "./InsightsProvider";

/**
 * Ask Spaarke on every page (owner, 2026-12-03). The library, the articles,
 * Platform and Managed Operations keep their own, which know the page they sit
 * on; this one covers every other public page with the same tile, closed until
 * the reader opens it.
 *
 * It lives in the root layout, so a conversation carries from one page to the
 * next for as long as the reader stays on pages without their own.
 */

/** Internal, sign-in and investor pages, where the public assistant has no place. */
const HIDDEN = ["/admin", "/signin", "/access-request", "/v2-tokens-check", "/investor", "/member"];

const noSubscribe = () => () => {};

export function SiteInsights({
  options,
  recaptchaSiteKey,
}: {
  options: EntryOption[];
  recaptchaSiteKey: string;
}) {
  const pathname = usePathname() ?? "/";
  const pageHasOwn = usePageInsightsCount() > 0;
  // Client only: whether a page has its own is known after hydration, and the
  // tile is fixed in a corner, so nothing shifts when it appears.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);

  const hidden = HIDDEN.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (!mounted || pageHasOwn || hidden) return null;

  return (
    <InsightsProvider
      siteWide
      slug={null}
      surface="site"
      autoOpen={false}
      articleTitle="Spaarke"
      options={options}
      recaptchaSiteKey={recaptchaSiteKey}
    >
      {null}
    </InsightsProvider>
  );
}
