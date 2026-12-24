"use client";

import { useEffect } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

/**
 * Paths that never load Clarity or any session recording: the investor pages
 * (investor raise FR-05), reached by a personal link, so Clarity normally
 * never starts in an investor's tab; and the legal fee calculator, where a
 * recording would capture the figures a visitor enters and their results.
 */
export function isUnrecordedPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname === "/investor" || pathname.startsWith("/investor/") || pathname.startsWith("/i/") || pathname.startsWith("/email/") || pathname.startsWith("/tools/legal-fee-calculator");
}

type ClarityWindow = Window & { clarity?: (...args: unknown[]) => void };

export function ClarityScript() {
  const pathname = usePathname();
  const id = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID;
  const hidden = isUnrecordedPath(pathname);

  // A visitor can leave one of these pages for a public one (which starts
  // Clarity in this document) and come back with the client router. Not rendering the
  // script then does not stop the recorder already running, so stop it and
  // reload: the fresh document is an unrecorded route and never starts Clarity.
  useEffect(() => {
    if (!hidden) return;
    const w = window as ClarityWindow;
    if (typeof w.clarity !== "function") return;
    try {
      w.clarity("stop");
    } catch {
      // The reload below is what guarantees it.
    }
    window.location.reload();
  }, [hidden]);

  if (!id || hidden) return null;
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
