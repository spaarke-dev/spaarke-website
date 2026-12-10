"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { clearViewDetail, setViewDetail } from "@/components/engagement/view-detail";
import { flushSync } from "react-dom";
import { fileUrl, investorCall, trackView } from "./client";

export type Slide = { n: number; alt: string; src: string; thumb: string; appendix?: true };
type Deck = { version: string; slides: Slide[] };

function subscribeFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

/** Whether this browser lets a page element go full screen (an iPhone does not). */
function useCanFullscreen(): boolean {
  return useSyncExternalStore(
    () => () => undefined,
    () => Boolean(document.fullscreenEnabled),
    () => false,
  );
}

function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}
const PREV = "M15 6l-6 6 6 6";
const NEXT = "M9 6l6 6-6 6";
const EXPAND = "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5";
const FULL = "M8 3H3v5M21 8V3h-5M3 16v5h5M16 21h5v-5";
const DOWNLOAD = "M12 4v11M7 10l5 5 5-5M5 20h14";
const CLOSE = "M6 6l12 12M18 6L6 18";

/**
 * The deck on the investor's page (task 055): the core slides as images from
 * private storage, behind the investor's session. Inline with arrows, a
 * counter and thumbnails; a larger view that fills the window, with arrow
 * keys, swipe and Escape; full screen where the browser allows it; and the PDF
 * as a download. The links last two hours; a slide that fails to load asks
 * for fresh ones.
 *
 * The appendix (slides flagged `appendix`, after the core) stays out until the
 * investor presses Add Appendix beside the section's heading; the button shows
 * only when the uploaded deck has an appendix (Ralph, 2026-12-09).
 */
export function DeckViewer({
  initial,
  hasPdf,
  heading,
}: {
  initial: Deck;
  hasPdf: boolean;
  /** The section's heading, drawn here so the Add Appendix button can sit beside it. */
  heading?: { id: string; text: string; className: string };
}) {
  const id = useId();
  const [deck, setDeck] = useState<Deck>(initial);
  const [withAppendix, setWithAppendix] = useState(false);
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const fullscreen = useSyncExternalStore(subscribeFullscreen, () => Boolean(document.fullscreenElement), () => false);
  const canFullscreen = useCanFullscreen();
  const modal = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const tracked = useRef(false);
  const refreshedAt = useRef(0);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const core = deck.slides.filter((s) => !s.appendix);
  const hasAppendix = core.length > 0 && core.length < deck.slides.length;
  const slides = withAppendix || !hasAppendix ? deck.slides : core;
  const total = slides.length;
  const slide = slides[Math.min(i, total - 1)];

  // A citation from the assistant opens a slide by address, ?slide=4 (EM FR-28); an appendix slide brings the appendix in.
  // Applied once per address, while rendering, so the slide shows without a second pass.
  // "|| 0": a malformed address is NaN, which never equals itself.
  const asked = Number(useSearchParams().get("slide")) || 0;
  const [handled, setHandled] = useState<number | null>(null);
  if (asked !== handled) {
    setHandled(asked);
    const at = Number.isInteger(asked) ? deck.slides.findIndex((s) => s.n === asked) : -1;
    if (at >= 0) {
      if (deck.slides[at].appendix) setWithAppendix(true);
      setI(at);
    }
  }

  const toggleAppendix = () => {
    if (withAppendix && i >= core.length) setI(core.length - 1);
    setWithAppendix((v) => !v);
  };
  // The assistant hears which slide is showing; a slide number only.
  useEffect(() => {
    if (slide) setViewDetail({ slide: slide.n });
  }, [slide]);
  useEffect(() => () => clearViewDetail(), []);

  const seen = useCallback(() => {
    if (tracked.current) return;
    tracked.current = true;
    trackView("deck");
  }, []);

  const go = useCallback(
    (to: number) => {
      setI(Math.max(0, Math.min(total - 1, to)));
      seen();
    },
    [seen, total],
  );

  // Links expire after two hours: on a failed image, ask for fresh ones, at most once a minute.
  const refresh = useCallback(async () => {
    if (Date.now() - refreshedAt.current < 60_000) return;
    refreshedAt.current = Date.now();
    const r = await investorCall<Deck>("/api/investor/slides");
    if (r.ok && Array.isArray(r.slides) && r.slides.length) setDeck({ version: r.version, slides: r.slides });
  }, []);

  // Load the next and previous slides ahead.
  useEffect(() => {
    for (const j of [i - 1, i + 1]) {
      const s = slides[j];
      if (s) new Image().src = s.src;
    }
  }, [slides, i]);

  function openModal(full = false) {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    seen();
    // Commit at once, so full screen is asked for inside the click, as browsers require.
    flushSync(() => setOpen(true));
    if (full && modal.current?.requestFullscreen) modal.current.requestFullscreen().catch(() => undefined);
  }

  const close = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    setOpen(false);
    opener.current?.focus();
  }, []);

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    else modal.current?.requestFullscreen?.().catch(() => undefined);
  }

  async function download() {
    setDownloadError("");
    const r = await fileUrl("deck", true);
    if (!r.ok) {
      setDownloadError(r.error);
      return;
    }
    seen();
    window.location.href = r.url;
  }

  // The larger view: the page does not scroll behind it, keys move and close, Tab stays inside.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modal.current?.querySelector<HTMLElement>("[data-close]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // In full screen the browser leaves full screen first; the next Escape closes.
        if (!document.fullscreenElement) close();
        return;
      }
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        go(i + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        go(i - 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        go(0);
      } else if (e.key === "End") {
        e.preventDefault();
        go(total - 1);
      } else if (e.key === "Tab") {
        const f = modal.current?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]");
        if (!f || f.length === 0) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, i, total, go, close]);

  if (!slide) return null;
  const counter = `${slide.n} of ${total}${slide.appendix ? ", appendix" : ""}`;
  const arrow = "flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-30";
  const tool = "inline-flex min-h-10 items-center gap-2 rounded-full px-3.5 text-sm font-medium";

  const appendixButton = hasAppendix ? (
    <button
      type="button"
      aria-pressed={withAppendix}
      onClick={toggleAppendix}
      className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#ececea] px-4 text-[14px] font-medium text-fg hover:bg-[#e1e1de] focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2 focus-visible:outline-none print:hidden"
    >
      {withAppendix ? "Hide Appendix" : "Add Appendix"}
      <span className="text-fg-mid font-normal tabular-nums">({deck.slides.length - core.length})</span>
    </button>
  ) : null;

  const viewer = (
    <div className="border-line overflow-hidden rounded-2xl border bg-white" aria-roledescription="carousel" aria-label="The deck">
      <div
        className="relative aspect-video bg-[#f4f4f6]"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(i + 1);
          if (e.key === "ArrowLeft") go(i - 1);
        }}
      >
        <button
          type="button"
          onClick={() => openModal()}
          className="block h-full w-full cursor-zoom-in"
          aria-label={`Slide ${counter}: ${slide.alt}. Open the larger view.`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed links to private storage; the image optimizer would cache them */}
          <img src={slide.src} alt="" className="h-full w-full object-contain" onError={() => void refresh()} />
        </button>
        <button
          type="button"
          onClick={() => go(i - 1)}
          disabled={i === 0}
          aria-label="Previous slide"
          className={`${arrow} absolute top-1/2 left-3 -translate-y-1/2 bg-white/90 text-black shadow-md ring-1 ring-black/10 hover:bg-white`}
        >
          <Icon d={PREV} />
        </button>
        <button
          type="button"
          onClick={() => go(i + 1)}
          disabled={i === total - 1}
          aria-label="Next slide"
          className={`${arrow} absolute top-1/2 right-3 -translate-y-1/2 bg-white/90 text-black shadow-md ring-1 ring-black/10 hover:bg-white`}
        >
          <Icon d={NEXT} />
        </button>
      </div>

      <div className="border-line flex flex-wrap items-center gap-x-2 gap-y-2 border-t px-4 py-3">
        <p className="text-fg-mid mr-auto text-sm tabular-nums" aria-live="polite">
          Slide {counter}
        </p>
        <button type="button" onClick={() => openModal()} className={`${tool} text-fg hover:bg-black/5`}>
          <Icon d={EXPAND} className="h-4 w-4" />
          Larger view
        </button>
        {canFullscreen && (
          <button type="button" onClick={() => openModal(true)} className={`${tool} text-fg hidden hover:bg-black/5 sm:inline-flex`}>
            <Icon d={FULL} className="h-4 w-4" />
            Full screen
          </button>
        )}
        {hasPdf && (
          <button type="button" onClick={download} className={`${tool} text-fg hover:bg-black/5`}>
            <Icon d={DOWNLOAD} className="h-4 w-4" />
            PDF
          </button>
        )}
      </div>
      {downloadError && (
        <p role="alert" className="px-4 pb-3 text-sm text-[#b42318]">
          {downloadError}
        </p>
      )}

      <div className="border-line hidden gap-2 overflow-x-auto border-t px-4 py-3 sm:flex" role="group" aria-label="Slides">
        {slides.map((s, j) => (
          <button
            key={s.n}
            type="button"
            onClick={() => go(j)}
            aria-label={`Slide ${s.n}: ${s.alt}`}
            aria-current={j === i ? "true" : undefined}
            className={`aspect-video w-24 shrink-0 overflow-hidden rounded-md ring-offset-2 ${j === i ? "ring-2 ring-[#4060DC]" : "opacity-70 ring-1 ring-black/10 hover:opacity-100"}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
            <img src={s.thumb} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => void refresh()} />
          </button>
        ))}
      </div>

      <div
        ref={modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        hidden={!open}
        className="fixed inset-0 z-[80] flex flex-col bg-[#0b0b0f] text-white"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") touch.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const t = touch.current;
          touch.current = null;
          if (!t) return;
          const dx = e.clientX - t.x;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - t.y)) go(dx < 0 ? i + 1 : i - 1);
        }}
      >
        {open && (
          <>
            <div className="flex items-center gap-2 px-3 py-2.5 sm:px-5">
              <p id={`${id}-title`} className="min-w-0 flex-1 truncate text-sm text-white/80">
                <span className="tabular-nums">{counter}</span>
                <span className="hidden sm:inline"> · {slide.alt}</span>
              </p>
              {canFullscreen && (
                <button type="button" onClick={toggleFullscreen} className={`${tool} hover:bg-white/10`}>
                  <Icon d={fullscreen ? EXPAND : FULL} className="h-4 w-4" />
                  <span className="hidden sm:inline">{fullscreen ? "Exit full screen" : "Full screen"}</span>
                </button>
              )}
              {hasPdf && (
                <button type="button" onClick={download} className={`${tool} hover:bg-white/10`}>
                  <Icon d={DOWNLOAD} className="h-4 w-4" />
                  <span className="hidden sm:inline">PDF</span>
                </button>
              )}
              <button type="button" data-close onClick={close} aria-label="Close the larger view" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10">
                <Icon d={CLOSE} />
              </button>
            </div>
            <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-3 sm:px-16 sm:pb-6">
              {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
              <img src={slide.src} alt={`Slide ${counter}: ${slide.alt}`} className="max-h-full max-w-full rounded-sm object-contain select-none" draggable={false} onError={() => void refresh()} />
              <button
                type="button"
                onClick={() => go(i - 1)}
                disabled={i === 0}
                aria-label="Previous slide"
                className={`${arrow} absolute top-1/2 left-2 hidden -translate-y-1/2 bg-white/10 hover:bg-white/20 sm:flex sm:left-4`}
              >
                <Icon d={PREV} />
              </button>
              <button
                type="button"
                onClick={() => go(i + 1)}
                disabled={i === total - 1}
                aria-label="Next slide"
                className={`${arrow} absolute top-1/2 right-2 hidden -translate-y-1/2 bg-white/10 hover:bg-white/20 sm:flex sm:right-4`}
              >
                <Icon d={NEXT} />
              </button>
            </div>
            <div className="flex items-center justify-center gap-6 pb-3 sm:hidden">
              <button type="button" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous slide" className={`${arrow} bg-white/10`}>
                <Icon d={PREV} />
              </button>
              <span className="text-sm text-white/70 tabular-nums">{counter}</span>
              <button type="button" onClick={() => go(i + 1)} disabled={i === total - 1} aria-label="Next slide" className={`${arrow} bg-white/10`}>
                <Icon d={NEXT} />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );

  if (!heading) return viewer;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <h2 id={heading.id} className={heading.className}>
          {heading.text}
        </h2>
        {appendixButton}
      </div>
      <div className="mt-6">{viewer}</div>
    </>
  );
}
