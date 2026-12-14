"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * The Scenario Builder's page inside the Scenario Lab (owner review of
 * 2026-12-14): the lab's title row and toolbar stay above it, "Builder" takes
 * the place of the report title, and the Builder runs below at the lab's
 * width. It has an entry in the browser history, so Back returns to the
 * reports, and the lab keeps its state while it is open.
 */
export function BuilderPage({ children, onBack }: { children: ReactNode; onBack: () => void }) {
  const id = useId();
  const back = useRef(onBack);
  useEffect(() => {
    back.current = onBack;
  });

  useEffect(() => {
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
  }, []);

  return (
    <section aria-labelledby={`${id}-t`} data-builder-page="">
      <h2 id={`${id}-t`} className="font-display text-[clamp(24px,2.4vw,30px)] font-medium tracking-[-0.01em] text-[#2f4bc0]">
        Builder
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** A history clean-up scheduled by an unmount, cancelled when the page mounts again at once. */
let pendingClose: number | null = null;
