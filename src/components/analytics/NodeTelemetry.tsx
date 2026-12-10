"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { intentOf, nodeAction, nodeExpand, nodeView, resetNodePage } from "@/lib/nodes";

/** How long a node must stay in view before it counts as seen. */
const DWELL_MS = 1000;
const NODES = "section[id], [data-node]";
/** Signed-in and private areas send no node events. */
const PRIVATE = ["/investor", "/i/", "/member", "/admin", "/email", "/signin", "/access-request"];

function nodeIdOf(el: Element | null): string | null {
  const node = el?.closest<HTMLElement>(NODES);
  return node ? node.dataset.node || node.id || null : null;
}

/**
 * Node telemetry for every page (src/lib/nodes.ts): a node is seen when half
 * of it, or half the screen, shows it for a second; opened when a disclosure
 * or a dialog in it opens; acted in when a link or button in it is used.
 * Forms are left out, so nothing typed is ever read.
 */
export function NodeTelemetry() {
  const pathname = usePathname();

  useEffect(() => {
    resetNodePage();
    if (PRIVATE.some((p) => pathname === p.replace(/\/$/, "") || pathname.startsWith(p.endsWith("/") ? p : `${p}/`))) return;
    const timers = new Map<Element, number>();
    const watched = new WeakSet<Element>();

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const visible = e.intersectionRect.height;
          const enough = visible >= Math.min(e.boundingClientRect.height, window.innerHeight) * 0.5;
          const id = nodeIdOf(e.target);
          if (!id) continue;
          if (e.isIntersecting && enough && document.visibilityState === "visible") {
            if (!timers.has(e.target)) timers.set(e.target, window.setTimeout(() => nodeView(id), DWELL_MS));
          } else if (timers.has(e.target)) {
            window.clearTimeout(timers.get(e.target));
            timers.delete(e.target);
          }
        }
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] },
    );

    const scan = () => {
      document.querySelectorAll(NODES).forEach((el) => {
        if (watched.has(el)) return;
        watched.add(el);
        io.observe(el);
      });
    };
    scan();
    // Dialogs and late sections (the estimate modal, the model panel) mount later.
    let pending = 0;
    const mo = new MutationObserver(() => {
      if (pending) return;
      pending = window.setTimeout(() => {
        pending = 0;
        scan();
      }, 250);
    });
    mo.observe(document.body, { childList: true, subtree: true });

    const onClick = (ev: MouseEvent) => {
      const target = ev.target as Element | null;
      const el = target?.closest<HTMLAnchorElement | HTMLButtonElement>("a[href], button");
      if (!el || el.closest("form, [data-no-node-track]")) return;
      const id = nodeIdOf(el);
      if (!id) return;
      if (el.getAttribute("aria-haspopup") === "dialog") nodeExpand(id, "dialog");
      nodeAction(id, intentOf(el));
    };
    // `toggle` does not bubble; the capture phase still sees it.
    const onToggle = (ev: Event) => {
      const d = ev.target;
      if (!(d instanceof HTMLDetailsElement) || !d.open) return;
      const id = nodeIdOf(d);
      if (id) nodeExpand(id, "details");
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("toggle", onToggle, true);

    return () => {
      io.disconnect();
      mo.disconnect();
      if (pending) window.clearTimeout(pending);
      timers.forEach((t) => window.clearTimeout(t));
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("toggle", onToggle, true);
    };
  }, [pathname]);

  return null;
}
