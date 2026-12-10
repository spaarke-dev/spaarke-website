"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Links from before the views (emails, citations, bookmarks) point at a
 * section of the single page, like `/investor#fit`. On the overview, such an
 * address opens the view that holds the section now.
 */
export function LegacyHash({ map }: { map: Record<string, string> }) {
  const router = useRouter();
  useEffect(() => {
    const go = () => {
      const to = map[window.location.hash.slice(1)];
      if (to) router.replace(to);
    };
    go();
    // An old link followed on the overview itself changes only the hash.
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [map, router]);
  return null;
}
