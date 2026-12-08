"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { SpaarkeMark } from "@/components/SpaarkeMark";

const STORE = "inv-ai-pane";
/** Other parts of the page (the phone bar, a link to #ask) open the pane with this event. */
export const OPEN_AI_EVENT = "investor:open-ai";
const FOLD_EVENT = "investor:ai-fold";
/** Where the pane sits beside the page instead of over it (Tailwind `lg`). */
const WIDE = "(min-width: 1024px)";

/** Whether the visitor folded the pane, kept in this browser. */
function readFolded(): boolean {
  try {
    return window.localStorage.getItem(STORE) === "collapsed";
  } catch {
    return false; // Storage blocked: the pane starts open.
  }
}

function writeFolded(v: boolean) {
  try {
    window.localStorage.setItem(STORE, v ? "collapsed" : "open");
  } catch {
    // Storage blocked: the event below still updates this visit.
  }
  window.dispatchEvent(new Event(FOLD_EVENT));
}

function subscribeFolded(onChange: () => void) {
  window.addEventListener(FOLD_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(FOLD_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * The AI pane on the investor page: Spaarke's AI assistant beside the content,
 * open from the start on a wide screen so a visitor uses it as they read. It
 * folds to a slim "Ask Spaarke AI" tab and remembers that. On a phone it
 * opens full screen from the bottom bar or any link to #ask, and the close
 * button (or Escape) returns to the page where the reader left it.
 */
export function AiPane({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  const collapsed = useSyncExternalStore(subscribeFolded, readFolded, () => false);
  const [phoneOpen, setPhoneOpen] = useState(false);

  useEffect(() => {
    const open = () => {
      if (readFolded()) writeFolded(false);
      setPhoneOpen(true);
    };
    const onHash = () => {
      if (window.location.hash === "#ask") open();
    };
    onHash();
    window.addEventListener(OPEN_AI_EVENT, open);
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener(OPEN_AI_EVENT, open);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  const pane = useRef<HTMLElement | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  function closePhone() {
    setPhoneOpen(false);
    // Clear #ask so the next link to it opens the pane again.
    if (window.location.hash === "#ask") history.replaceState(null, "", window.location.pathname + window.location.search);
    opener.current?.focus();
  }

  // On a phone the pane covers the whole screen, like the article assistant:
  // the page behind does not scroll (overflow hidden keeps its position, so
  // closing lands the reader where they were), Tab stays inside, Escape closes.
  useEffect(() => {
    if (!phoneOpen) return;
    const wide = window.matchMedia(WIDE);
    const previous = document.body.style.overflow;
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const lock = () => {
      document.body.style.overflow = wide.matches ? previous : "hidden";
    };
    lock();
    wide.addEventListener("change", lock);
    const onKey = (e: KeyboardEvent) => {
      if (wide.matches) return;
      if (e.key === "Escape") {
        closePhone();
        return;
      }
      if (e.key !== "Tab") return;
      const focusable = pane.current?.querySelectorAll<HTMLElement>('button:not([disabled]), textarea, input, a[href], [tabindex]:not([tabindex="-1"])');
      if (!focusable || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      wide.removeEventListener("change", lock);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [phoneOpen]);

  const setFolded = writeFolded;

  // The top margin matches the sticky offset, so the pane starts where it rests
  // and does not jump 16px when the page begins to scroll.
  const desktopBox = "lg:sticky lg:mt-4 lg:top-[calc(var(--site-h,88px)+16px)] lg:h-[calc(100vh-var(--site-h,88px)-32px)]";

  return (
    <>
      {collapsed && (
        <button
          type="button"
          onClick={() => setFolded(false)}
          aria-controls={id}
          aria-expanded={false}
          className={`border-line hidden w-12 shrink-0 flex-col items-center gap-3 rounded-2xl border bg-white py-4 text-[#2f4bc0] hover:border-[#4060DC] lg:flex ${desktopBox} lg:h-auto`}
        >
          <AiIcon />
          <span className="text-sm font-medium [writing-mode:vertical-rl]">{title}</span>
        </button>
      )}
      <aside
        ref={pane}
        id={id}
        aria-label={title}
        className={[
          // dvh, not inset-0: the dynamic height shrinks when the phone's
          // keyboard opens, so the question box stays above it.
          phoneOpen ? "fixed inset-x-0 top-0 z-[60] flex h-[100dvh] pb-[env(safe-area-inset-bottom)] lg:pb-0" : "hidden",
          collapsed ? "lg:hidden" : "lg:flex",
          "flex-col overflow-hidden bg-white",
          "lg:border-line lg:inset-auto lg:z-auto lg:w-[380px] lg:shrink-0 lg:rounded-2xl lg:border xl:w-[420px]",
          desktopBox,
        ].join(" ")}
      >
        <div className="border-line flex items-center gap-3 border-b px-5 py-3.5">
          <AiIcon />
          <p className="min-w-0 flex-1 text-[15px] font-semibold">{title}</p>
          <button
            type="button"
            onClick={() => setFolded(true)}
            aria-expanded={true}
            aria-controls={id}
            className="text-fg-mid hidden h-9 w-9 items-center justify-center rounded-full hover:bg-black/5 hover:text-black lg:flex"
            title="Fold the pane"
          >
            <span className="sr-only">Fold the AI pane</span>
            <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            onClick={closePhone}
            className="text-fg-mid flex h-10 w-10 items-center justify-center rounded-full hover:bg-black/5 lg:hidden"
          >
            <span className="sr-only">Close</span>
            <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </aside>
    </>
  );
}

/** The site's AI icon: the Spaarke mark on a black rounded square, as on the article assistant. */
export function AiIcon({ size = "md" }: { size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-7 w-7 rounded-lg" : "h-9 w-9 rounded-xl";
  return (
    <span className={`flex shrink-0 items-center justify-center bg-black ring-1 ring-white/15 ${box}`} aria-hidden="true">
      <SpaarkeMark className={size === "sm" ? "h-auto w-[18px]" : "h-auto w-[22px]"} />
    </span>
  );
}
