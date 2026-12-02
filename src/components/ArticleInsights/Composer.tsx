"use client";

import { forwardRef, useId, useLayoutEffect, useRef, useState } from "react";

/** Mirrors the endpoint's limit, so an over-long question is refused here rather than there. */
export const MAX_QUESTION_CHARS = 1_000;

/** Four lines of 14px text at the snug line height, plus the field's padding. */
const MIN_HEIGHT = 92;
/** How far the field grows on its own as the reader types, before it scrolls. */
const AUTO_MAX = 180;
/** How tall the reader can drag it. Also capped at half the window. */
const DRAG_MAX = 440;
const KEY_STEP = 24;

function dragCeiling(): number {
  if (typeof window === "undefined") return DRAG_MAX;
  return Math.max(MIN_HEIGHT, Math.min(DRAG_MAX, Math.round(window.innerHeight * 0.5)));
}

/**
 * The question box.
 *
 * Enter sends and Shift then Enter breaks the line, which is what a reader who
 * has used any of these expects. It opens four lines tall, grows a little as the
 * reader types, and the handle on its top edge drags it taller for a long
 * question.
 *
 * **Why the height is never measured from nothing.** The panel can be mounted
 * while hidden, and a hidden textarea reports a scroll height of zero. The old
 * auto-size set the height from that and left a field one sliver tall until the
 * reader typed. Now `rows` gives the four-line floor before any script runs, and
 * the measured height can only ever add to the floor.
 */
export const Composer = forwardRef<
  HTMLTextAreaElement,
  {
    onSubmit: (question: string) => void;
    busy: boolean;
    placeholder?: string;
    /** Rendered under the field. The disclaimer lives here on the panel. */
    footer?: React.ReactNode;
  }
>(function Composer({ onSubmit, busy, placeholder, footer }, ref) {
  const [value, setValue] = useState("");
  const inner = useRef<HTMLTextAreaElement | null>(null);
  // Generated, because the panel and the sheet are both in the page and a fixed id
  // would put two of it in the document, which breaks the label on whichever one a
  // reader is actually looking at.
  const fieldId = useId();
  // The height the reader chose by dragging, or the four-line floor.
  const [base, setBase] = useState(MIN_HEIGHT);
  const drag = useRef<{ y: number; start: number } | null>(null);

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    el.style.height = `${base}px`;
    // Zero while hidden; then the floor stands, which is the point.
    const needed = el.scrollHeight;
    el.style.height = `${Math.max(base, Math.min(needed, Math.max(AUTO_MAX, base)))}px`;
  }, [value, base]);

  function resizeTo(next: number) {
    setBase(Math.min(Math.max(Math.round(next), MIN_HEIGHT), dragCeiling()));
  }

  const tooLong = value.length > MAX_QUESTION_CHARS;
  const canSend = value.trim().length > 0 && !tooLong && !busy;

  function send() {
    if (!canSend) return;
    onSubmit(value.trim());
    setValue("");
  }

  return (
    <div>
      <div className="border-line focus-within:border-line-strong bg-bg rounded-md border transition-colors">
        {/* The drag handle. Up makes the field taller, because the field sits at
            the bottom of the panel and grows into the transcript above it. */}
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize the question box"
          aria-valuemin={MIN_HEIGHT}
          aria-valuemax={DRAG_MAX}
          aria-valuenow={base}
          tabIndex={0}
          title="Drag to resize"
          onPointerDown={(e) => {
            drag.current = { y: e.clientY, start: inner.current?.offsetHeight ?? base };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            resizeTo(drag.current.start + (drag.current.y - e.clientY));
          }}
          onPointerUp={(e) => {
            drag.current = null;
            e.currentTarget.releasePointerCapture(e.pointerId);
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onDoubleClick={() => resizeTo(MIN_HEIGHT)}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") {
              e.preventDefault();
              resizeTo(base + KEY_STEP);
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              resizeTo(base - KEY_STEP);
            }
          }}
          className="group focus-visible:ring-spaarke-blue flex h-3 cursor-ns-resize touch-none select-none items-center justify-center rounded-t-md focus-visible:outline-none focus-visible:ring-2"
        >
          <span
            aria-hidden="true"
            className="bg-line group-hover:bg-line-strong block h-1 w-8 rounded-full transition-colors"
          />
        </div>
        <label htmlFor={fieldId} className="sr-only">
          Ask about this article
        </label>
        <textarea
          id={fieldId}
          // How `answerAsk` finds whichever field is on screen.
          data-insights-question=""
          ref={(node) => {
            inner.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
          }}
          rows={4}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={placeholder ?? "Ask about this article"}
          aria-describedby={tooLong ? `${fieldId}-error` : undefined}
          aria-invalid={tooLong || undefined}
          className="text-fg placeholder:text-fg-low block w-full resize-none bg-transparent px-3 pb-2.5 pt-1 text-[14px] leading-snug focus:outline-none"
        />
        <div className="flex items-center justify-between gap-2 px-3 pb-2">
          <span className="text-fg-low text-[11px]">
            {tooLong && (
              <span id={`${fieldId}-error`} className="text-fg-mid">
                That is longer than the box takes. Trim it to {MAX_QUESTION_CHARS} characters.
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={send}
            disabled={!canSend}
            className="bg-spaarke-blue focus-visible:ring-spaarke-blue rounded px-3 py-1 text-[13px] font-medium text-white transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-35"
          >
            {busy ? "Thinking" : "Ask"}
          </button>
        </div>
      </div>
      {footer}
    </div>
  );
});
