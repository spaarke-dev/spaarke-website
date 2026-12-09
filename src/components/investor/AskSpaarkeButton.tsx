"use client";

import { OPEN_AI_EVENT } from "./AiPane";

/** Opens the Ask Spaarke pane (or the phone's sheet), as the phone bar does. */
export function AskSpaarkeButton({ label, className }: { label: string; className: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_AI_EVENT))} className={className}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M10 3.5l1.6 4.4 4.4 1.6-4.4 1.6L10 15.5l-1.6-4.4L4 9.5l4.4-1.6L10 3.5ZM18 14l.8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8L18 14Z" />
      </svg>
      {label}
    </button>
  );
}
