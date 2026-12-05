"use client";

import { useEffect, useRef } from "react";
import { trackView } from "./client";

/**
 * Counts the overview as read once it has been on screen for a few seconds
 * (investor raise FR-08). Wraps the overview; renders it as is.
 */
export function ReadTracker({ children, seconds = 8 }: { children: React.ReactNode; seconds?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          timer ??= setTimeout(() => {
            trackView("overview");
            io.disconnect();
          }, seconds * 1000);
        } else if (timer) {
          clearTimeout(timer);
          timer = undefined;
        }
      },
      { threshold: 0 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [seconds]);
  return <div ref={ref}>{children}</div>;
}
