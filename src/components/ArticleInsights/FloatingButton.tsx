"use client";

import { SpaarkeMark } from "@/components/SpaarkeMark";
import { useInsights } from "./InsightsProvider";

/**
 * The one entry point, on every screen size (owner, 2026-12-03): the Spaarke
 * mark on a black rounded square, fixed to the bottom right of the library and
 * of every article, so it stays in reach as the reader scrolls. It replaced
 * the filter-bar button on the library and the "Ask about this piece" box in
 * the article rail. The logo rather than a chat bubble, so it reads as
 * Spaarke's information resource, not a chatbot.
 *
 * Wide screens (lg, 1024px and up) open the side panel; phones open the sheet.
 * Bottom right is the reachable corner for a right thumb and is clear of
 * everything else the site fixes: the progress bar is at the top and the
 * header is sticky rather than fixed.
 *
 * It hides while the panel or sheet is open, since that is where it would
 * lead, and a second control under a modal sheet is how a stray tap closes
 * something the reader meant to keep. It registers as the return target for
 * both, so closing either puts focus back here.
 */
const DESKTOP_QUERY = "(min-width: 1024px)";

export function FloatingButton() {
  const { open, openConsole, registerTrigger, turns } = useInsights();
  const label = turns.length > 0 ? "Ask Spaarke: back to your conversation" : "Ask Spaarke";

  return (
    <button
      type="button"
      ref={(el) => {
        registerTrigger("panel", el);
        registerTrigger("sheet", el);
      }}
      onClick={() => openConsole(window.matchMedia(DESKTOP_QUERY).matches ? "panel" : "sheet")}
      aria-expanded={open}
      aria-haspopup="dialog"
      aria-label={label}
      title={label}
      className={`focus-visible:ring-spaarke-blue fixed bottom-5 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-black shadow-[0_10px_30px_rgba(0,0,0,0.35)] ring-1 ring-white/15 transition-[opacity,transform] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 lg:bottom-8 lg:right-8 ${
        open ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}
    >
      <SpaarkeMark className="h-auto w-8" />
      {/* A conversation is waiting: a small blue dot, as on an app icon. */}
      {turns.length > 0 && (
        <span
          aria-hidden="true"
          className="bg-spaarke-blue absolute -right-1 -top-1 h-3 w-3 rounded-full ring-2 ring-black"
        />
      )}
    </button>
  );
}
