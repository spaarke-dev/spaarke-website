"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * The workspace's top bar, held at the top of the window. It keeps --site-h on
 * the private frame equal to its height, so the page's sticky parts (the
 * section tags, the AI pane) rest just under it and the pane fits the window,
 * as they did under the public site header.
 */
export function StickyBar({ className, dark = false, children }: { className: string; dark?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = ref.current;
    const frame = bar?.closest<HTMLElement>("[data-private-frame]");
    if (!bar || !frame) return;
    const set = () => frame.style.setProperty("--site-h", `${bar.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(bar);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} data-tone={dark ? "dark" : undefined} className={className}>
      {children}
    </div>
  );
}
