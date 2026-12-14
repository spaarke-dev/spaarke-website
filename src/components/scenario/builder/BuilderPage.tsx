"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * The Scenario Builder's own page (owner review of 2026-12-14): a full-window
 * view over the lab, the width of the site's content area, with an entry in
 * the browser history so Back returns to the Scenario Lab. The rest of the
 * page is inert while it is open, and the lab underneath keeps its state.
 */
export function BuilderPage({ children, onBack }: { children: ReactNode; onBack: () => void }) {
  // True in the browser, false on the server: the portal needs a document.
  const browser = useSyncExternalStore(noSubscribe, () => true, () => false);
  const layer = useRef<HTMLDivElement | null>(null);
  const back = useRef(onBack);
  useEffect(() => {
    back.current = onBack;
  });

  // Before the first paint, so the Builder never shows inside the lab for a frame.
  useLayoutEffect(() => {
    const el = layer.current;
    if (!el) return;
    // Everything else on the page is out of reach (keyboard and screen readers) while the Builder is open.
    const others = [...document.body.children].filter((c) => c !== el && !c.hasAttribute("inert"));
    others.forEach((c) => c.setAttribute("inert", ""));
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // A history entry of its own: Back closes the Builder rather than leaving the lab.
    // A close that is still pending (React remounting the page) is cancelled, and the entry is not pushed twice.
    if (pendingClose !== null) {
      window.clearTimeout(pendingClose);
      pendingClose = null;
    }
    if (!window.history.state?.scenarioBuilder) {
      const url = new URL(window.location.href);
      url.searchParams.set("builder", "1");
      window.history.pushState({ ...(window.history.state ?? {}), scenarioBuilder: true }, "", url.pathname + url.search + url.hash);
    }
    let popped = false;
    const onPop = () => {
      popped = true;
      back.current();
    };
    window.addEventListener("popstate", onPop);

    return () => {
      window.removeEventListener("popstate", onPop);
      others.forEach((c) => c.removeAttribute("inert"));
      document.body.style.overflow = overflow;
      if (popped) return;
      // Closed from the page: drop its history entry, then leave the lab's address clean.
      pendingClose = window.setTimeout(() => {
        pendingClose = null;
        if (!window.history.state?.scenarioBuilder) return;
        const clean = () => {
          window.removeEventListener("popstate", clean);
          const u = new URL(window.location.href);
          u.searchParams.delete("builder");
          u.searchParams.delete("guide");
          window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
        };
        window.addEventListener("popstate", clean);
        window.history.back();
      }, 0);
    };
  }, [browser]);

  // Without a document (server rendering, tests) the Builder renders in place.
  if (!browser) return <>{children}</>;
  return createPortal(
    <div ref={layer} data-builder-page="" data-tone="light" className="bg-bg text-fg fixed inset-0 z-[80] overflow-y-auto">
      <main aria-label="Scenario Builder" className="mx-auto w-full max-w-[1480px] px-5 py-6 sm:px-8 md:py-8 xl:px-12">
        {children}
      </main>
    </div>,
    document.body,
  );
}

const noSubscribe = () => () => {};

/** A history clean-up scheduled by an unmount, cancelled when the page mounts again at once. */
let pendingClose: number | null = null;
