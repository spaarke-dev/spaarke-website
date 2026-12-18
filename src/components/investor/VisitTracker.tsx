"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { tabForPath, VISIT_IDLE_MS, type InvestorTab } from "@/lib/market/investor-tracking-rules";

/**
 * Logs each visit and the tabs opened in it (investor-tracking.ts). A visit
 * is logged once the person uses the page (a click, key, scroll or touch) or
 * keeps it in view for a few seconds, so a scanner that only loads the page
 * rarely counts. A new visit starts after 30 minutes without activity; the
 * visit is shared across this browser's tabs. Other parts of the page report
 * views with `reportInvestorView` (the Scenario Builder, the spaarke.com link).
 */

const KEY = "inv_visit";
const VIEW_EVENT = "spaarke:investor-view";
const SEEN_MS = 8_000;

type Stored = { id: string; last: number };

function newId(): string {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => (b % 36).toString(36)).join("");
}

function readStored(): Stored | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Stored | null;
    return v && typeof v.id === "string" && typeof v.last === "number" ? v : null;
  } catch {
    return null;
  }
}

/** The current visit, starting a new one after the idle time. Touches `last`. */
function currentVisit(now = Date.now()): { id: string; fresh: boolean } {
  const s = readStored();
  const fresh = !s || now - s.last > VISIT_IDLE_MS;
  const id = fresh ? newId() : s!.id;
  try {
    localStorage.setItem(KEY, JSON.stringify({ id, last: now }));
  } catch {
    // Private mode: each page load is its own visit.
  }
  return { id, fresh };
}

function post(body: Record<string, unknown>): void {
  void fetch("/api/investor/track", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => undefined);
}

/** Report a view that has no address of its own (the Scenario Builder, the spaarke.com link). */
export function reportInvestorView(tab: InvestorTab): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(VIEW_EVENT, { detail: tab }));
}

export function VisitTracker() {
  const pathname = usePathname();
  const confirmed = useRef(false);
  const visit = useRef<string | null>(null);
  const queued = useRef<InvestorTab[]>([]);
  const sent = useRef(new Set<string>());

  const sendTab = (tab: InvestorTab) => {
    if (!confirmed.current || !visit.current) {
      if (!queued.current.includes(tab)) queued.current.push(tab);
      return;
    }
    // A long pause inside one page load starts a new visit, logged as such.
    const v = currentVisit();
    if (v.id !== visit.current) {
      visit.current = v.id;
      post({ kind: "visit", visit: v.id, webdriver: navigator.webdriver === true });
    }
    const key = `${v.id}:${tab}`;
    if (sent.current.has(key)) return;
    sent.current.add(key);
    post({ kind: "tab", visit: v.id, tab });
  };

  // Confirm the visit on the first sign of a person, then send the queued tabs.
  useEffect(() => {
    const confirm = () => {
      if (confirmed.current) return;
      confirmed.current = true;
      const v = currentVisit();
      visit.current = v.id;
      post({ kind: "visit", visit: v.id, webdriver: navigator.webdriver === true });
      for (const t of queued.current.splice(0)) sendTab(t);
      stop();
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const startTimer = () => {
      clearTimeout(timer);
      if (document.visibilityState === "visible") timer = setTimeout(confirm, SEEN_MS);
    };
    const events = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;
    const stop = () => {
      clearTimeout(timer);
      for (const e of events) window.removeEventListener(e, confirm, true);
      document.removeEventListener("visibilitychange", startTimer);
    };
    for (const e of events) window.addEventListener(e, confirm, { capture: true, passive: true });
    document.addEventListener("visibilitychange", startTimer);
    startTimer();
    // Keep the visit alive while the person uses the page.
    const touch = () => {
      if (confirmed.current) currentVisit();
    };
    window.addEventListener("pointerdown", touch, { passive: true });
    window.addEventListener("keydown", touch);
    return () => {
      stop();
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", touch);
    };
  }, []);

  // Each address is a tab.
  useEffect(() => {
    const tab = tabForPath(pathname);
    if (tab) sendTab(tab);
  }, [pathname]);

  // Views without an address of their own.
  useEffect(() => {
    const onView = (e: Event) => {
      const tab = (e as CustomEvent<InvestorTab>).detail;
      if (tab) sendTab(tab);
    };
    window.addEventListener(VIEW_EVENT, onView);
    return () => window.removeEventListener(VIEW_EVENT, onView);
  }, []);

  return null;
}
