"use client";

import Link from "next/link";
import { AiIcon, OPEN_AI_EVENT } from "./AiPane";

/**
 * The phone's bottom bar (layout B): the two actions people come back for.
 * "Ask about Spaarke" opens the AI pane over the page. Hidden from a wide
 * screen, where the pane stays beside the content.
 */
export function PhoneBar({ showAsk, showBook }: { showAsk: boolean; showBook: boolean }) {
  if (!showAsk && !showBook) return null;
  return (
    <nav
      aria-label="Quick actions"
      className="border-line fixed inset-x-0 bottom-0 z-30 flex gap-3 border-t bg-white/95 px-4 py-3 backdrop-blur lg:hidden"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      {showAsk && (
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(OPEN_AI_EVENT))}
          className="border-line-strong inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border text-sm font-medium"
        >
          <AiIcon size="sm" />
          Ask about Spaarke
        </button>
      )}
      {showBook && (
        <Link href="/investor/meet" className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full bg-[#4060DC] text-sm font-medium text-white">
          Book a call
        </Link>
      )}
    </nav>
  );
}
