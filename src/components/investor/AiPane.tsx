"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { AiIcon } from "@/components/AiIcon";
import { SpaarkeMark } from "@/components/SpaarkeMark";
import { AI_DOCK_ID } from "@/components/engagement/ai-dock";

export { AiIcon };

const STORE = "inv-ai-pane";
/** Other parts of the page (the phone bar, a link to #ask) open the pane with this event. */
export const OPEN_AI_EVENT = "investor:open-ai";
const FOLD_EVENT = "investor:ai-fold";
/** Where the pane sits beside the page instead of over it (Tailwind `lg`). */
const WIDE = "(min-width: 1024px)";
/** Where the default width grows (Tailwind `xl`). */
const XL = "(min-width: 1280px)";

const WIDTH_STORE = "inv-ai-pane-w";
const WIDTH_EVENT = "investor:ai-width";
const MIN_W = 320;
const MAX_W = 720;
/** One arrow key press. */
const STEP = 24;

/** The widest the pane may be in this window: it leaves the page at least half. */
function maxWidth(): number {
  return Math.max(MIN_W, Math.min(MAX_W, Math.round(window.innerWidth * 0.5)));
}

function clampWidth(w: number): number {
  return Math.round(Math.min(maxWidth(), Math.max(MIN_W, w)));
}

/** The width the visitor chose, kept in this browser; null for the default. */
function readWidth(): number | null {
  try {
    const v = Number(window.localStorage.getItem(WIDTH_STORE));
    return Number.isFinite(v) && v >= MIN_W && v <= MAX_W ? v : null;
  } catch {
    return null;
  }
}

function writeWidth(w: number) {
  try {
    window.localStorage.setItem(WIDTH_STORE, String(w));
  } catch {
    // Storage blocked: the event below still updates this visit.
  }
  window.dispatchEvent(new Event(WIDTH_EVENT));
}

function subscribeWidth(onChange: () => void) {
  window.addEventListener(WIDTH_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(WIDTH_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function subscribeXl(onChange: () => void) {
  const mq = window.matchMedia(XL);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/**
 * The Scenario Lab keeps its own fold, and starts folded (Ralph's UAT,
 * 2026-12-13): the lab needs the width. Opening the pane there is remembered
 * for the lab; the other views keep the workspace's fold, open by default.
 */
const LAB_PATH = /^\/investor\/lab(\/|$)/;
const here = () => window.location.pathname;
/**
 * Investment Fit opens with the pane beside the questions on a wide screen,
 * whatever the fold elsewhere (Ralph, 2026-12-16). It keeps its own fold,
 * which each arrival resets, so folding it there changes no other view.
 */
const FIT_PATH = /^\/investor\/fit(\/|$)/;
const storeKey = (path = here()) => (LAB_PATH.test(path) ? `${STORE}-lab` : FIT_PATH.test(path) ? `${STORE}-fit` : STORE);

/**
 * Whether the visitor folded the pane, kept in this browser. Rendering passes
 * the route being rendered: during a move between views the address can
 * still show the last one.
 */
function readFolded(path = here()): boolean {
  const lab = LAB_PATH.test(path);
  try {
    const v = window.localStorage.getItem(storeKey(path));
    return v === null ? lab : v === "collapsed";
  } catch {
    return lab; // Storage blocked: the pane starts open, except in the lab.
  }
}

function writeFolded(v: boolean) {
  try {
    window.localStorage.setItem(storeKey(), v ? "collapsed" : "open");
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
 * The AI pane, the workspace's companion (Engagement Method FR-13): Spaarke's
 * AI assistant beside the content, open from the start on a wide screen so a
 * visitor uses it as they read. Folded, it is a labelled "Ask Spaarke" button
 * beside the progress strip at the top of the page, and once that scrolls
 * away, a larger round icon at the lower right. It resizes from its left
 * edge, and remembers both. On a phone it
 * opens full screen from the bottom bar or any link to #ask, and the close
 * button (or Escape) returns to the page where the reader left it.
 */
export function AiPane({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  // Read on every route change: the lab and Fit keep their own fold (readFolded).
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribeFolded, () => readFolded(pathname ?? here()), () => false);

  // Each arrival on Investment Fit opens the pane on a wide screen (a phone keeps the page).
  useEffect(() => {
    if (!FIT_PATH.test(pathname ?? "") || !window.matchMedia(WIDE).matches) return;
    try {
      window.localStorage.removeItem(`${STORE}-fit`);
    } catch {
      // Storage blocked: the fold reads open by default.
    }
    window.dispatchEvent(new Event(FOLD_EVENT));
  }, [pathname]);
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

  // The width on a wide screen: the visitor's choice, kept in this browser, or
  // the default for the screen. While dragging, the live width.
  const stored = useSyncExternalStore(subscribeWidth, readWidth, () => null);
  const xl = useSyncExternalStore(subscribeXl, () => window.matchMedia(XL).matches, () => false);
  const [dragging, setDragging] = useState<number | null>(null);
  const width = dragging ?? stored;
  const shownWidth = width ?? (xl ? 420 : 380);

  function resizeBy(delta: number) {
    writeWidth(clampWidth((pane.current?.offsetWidth ?? shownWidth) + delta));
  }

  function onResizeKey(e: ReactKeyboardEvent<HTMLDivElement>) {
    // The pane is on the right, so Left widens it.
    if (e.key === "ArrowLeft") resizeBy(STEP);
    else if (e.key === "ArrowRight") resizeBy(-STEP);
    else if (e.key === "Home") writeWidth(MIN_W);
    else if (e.key === "End") writeWidth(maxWidth());
    else return;
    e.preventDefault();
  }

  function onResizeStart(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !pane.current) return;
    e.preventDefault();
    const handle = e.currentTarget;
    const startX = e.clientX;
    const startW = pane.current.offsetWidth;
    let last = startW;
    handle.setPointerCapture(e.pointerId);
    const previousSelect = document.body.style.userSelect;
    document.body.style.userSelect = "none";
    const move = (ev: PointerEvent) => {
      last = clampWidth(startW + (startX - ev.clientX));
      setDragging(last);
    };
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      document.body.style.userSelect = previousSelect;
      if (last !== startW) writeWidth(last);
      setDragging(null);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  }

  // The top margin matches the sticky offset, so the pane starts where it rests
  // and does not jump 16px when the page begins to scroll.
  const desktopBox = "lg:sticky lg:mt-4 lg:top-[calc(var(--site-h,88px)+16px)] lg:h-[calc(100vh-var(--site-h,88px)-32px)]";

  return (
    <>
      {collapsed && <FoldedAsk title={title} controls={id} onOpen={() => setFolded(false)} />}
      <aside
        ref={pane}
        id={id}
        aria-label={title}
        style={width ? ({ "--ai-w": `${width}px` } as CSSProperties) : undefined}
        className={[
          // dvh, not inset-0: the dynamic height shrinks when the phone's
          // keyboard opens, so the question box stays above it.
          phoneOpen ? "fixed inset-x-0 top-0 z-[60] flex h-[100dvh] pb-[env(safe-area-inset-bottom)] lg:pb-0" : "hidden",
          collapsed ? "lg:hidden" : "lg:flex",
          "flex-col overflow-hidden bg-white",
          "lg:border-line lg:inset-auto lg:z-auto lg:w-[min(var(--ai-w,380px),50vw)] lg:shrink-0 lg:rounded-2xl lg:border xl:w-[min(var(--ai-w,420px),50vw)]",
          desktopBox,
        ].join(" ")}
      >
        {/* The left edge resizes the pane on a wide screen: drag it, or focus
            it and use the arrow keys. The width is kept in this browser. */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize the AI pane"
          aria-controls={id}
          aria-valuemin={MIN_W}
          aria-valuemax={MAX_W}
          aria-valuenow={shownWidth}
          tabIndex={0}
          onPointerDown={onResizeStart}
          onKeyDown={onResizeKey}
          onDoubleClick={() => {
            try {
              window.localStorage.removeItem(WIDTH_STORE);
            } catch {
              // Storage blocked: nothing kept to clear.
            }
            window.dispatchEvent(new Event(WIDTH_EVENT));
          }}
          title="Drag to resize; double-click for the default width"
          className="group absolute inset-y-0 left-0 z-10 hidden w-3 cursor-col-resize touch-none focus-visible:outline-none lg:block"
        >
          <span
            aria-hidden="true"
            className={`absolute inset-y-3 left-0.5 w-1 rounded-full transition-colors group-hover:bg-[#4060DC]/40 group-focus-visible:bg-[#4060DC] ${dragging ? "bg-[#4060DC]" : ""}`}
          />
        </div>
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

/**
 * The folded assistant on a wide screen. At the top of the page it is a
 * labelled button in the dock beside the progress strip; once the dock
 * scrolls out of view (or on a page without one), it is a larger round icon
 * fixed at the lower right. Phones use the bottom bar instead.
 */
function FoldedAsk({ title, controls, onOpen }: { title: string; controls: string; onOpen: () => void }) {
  // Only ever rendered in the browser (the folded state is read from this device), so the dock can be found at once.
  const [dock] = useState<HTMLElement | null>(() => document.getElementById(AI_DOCK_ID));
  const [docked, setDocked] = useState(dock !== null);

  useEffect(() => {
    const el = dock;
    if (!el) return;
    // The dock itself is empty until the button is in it, so watch its row (the progress strip's).
    const row = el.parentElement ?? el;
    const io = new IntersectionObserver(([e]) => setDocked(e.isIntersecting), { rootMargin: "-90px 0px 0px 0px" });
    io.observe(row);
    return () => io.disconnect();
  }, [dock]);

  if (dock && docked) {
    return createPortal(
      <button
        type="button"
        onClick={onOpen}
        aria-controls={controls}
        aria-expanded={false}
        className="border-line flex items-center gap-2.5 rounded-2xl border bg-white px-4 text-[15px] font-medium text-[#2f4bc0] hover:border-[#4060DC] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:outline-none"
      >
        <AiIcon size="sm" />
        {title}
      </button>,
      dock,
    );
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-controls={controls}
      aria-expanded={false}
      aria-label={title}
      title={title}
      // The site's floating Ask Spaarke button: the mark on a black rounded square.
      className="fixed right-8 bottom-8 z-50 hidden h-14 w-14 items-center justify-center rounded-2xl bg-black shadow-[0_10px_30px_rgba(0,0,0,0.35)] ring-1 ring-white/15 transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none lg:flex print:hidden"
    >
      <SpaarkeMark className="h-auto w-8" />
    </button>
  );
}

/**
 * Opens the AI pane when the page loads on a wide screen (Ralph, 2026-12-09:
 * the Overview starts with Ask Spaarke open). Other views keep the visitor's
 * choice; phones keep the bottom bar.
 */
export function OpenAiOnLoad() {
  useEffect(() => {
    if (window.matchMedia(WIDE).matches && readFolded()) writeFolded(false);
  }, []);
  return null;
}

/**
 * Folds the AI pane each time the Scenario Lab opens (Ralph, 2026-12-16): the
 * lab starts with Ask Spaarke closed even after a visitor opened it there on
 * an earlier visit. Opening it during the visit still works.
 */
export function FoldAiOnLoad() {
  useEffect(() => {
    if (!readFolded()) writeFolded(true);
  }, []);
  return null;
}
