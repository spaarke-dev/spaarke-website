"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";

/**
 * Paths that never load Clarity or any session recording: the investor pages
 * (investor raise FR-05). They are reached by a personal link, not by site
 * navigation, so Clarity never starts in an investor's tab.
 */
export function isUnrecordedPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname === "/investor" || pathname.startsWith("/investor/") || pathname.startsWith("/i/") || pathname.startsWith("/email/");
}

export function ClarityScript() {
  const pathname = usePathname();
  const id = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID;
  if (!id || isUnrecordedPath(pathname)) return null;
  return (
    <Script id="clarity-init" strategy="afterInteractive">
      {`
        (function(c,l,a,r,i,t,y){
            c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
            t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
            y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
        })(window, document, "clarity", "script", "${id}");
      `}
    </Script>
  );
}
