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

/** Compact (the phone sheet): one line of 16px text plus padding. */
const COMPACT_MIN = 40;

function dragCeiling(): number {
  if (typeof window === "undefined") return DRAG_MAX;
  return Math.max(MIN_HEIGHT, Math.min(DRAG_MAX, Math.round(window.innerHeight * 0.5)));
}

/** Compact: how far it grows on its own. A quarter of the visible height, so the answer keeps the rest. */
function compactAutoMax(): number {
  if (typeof window === "undefined") return 120;
  return Math.max(COMPACT_MIN, Math.min(120, Math.round(window.innerHeight * 0.25)));
}

/** Compact, expanded: room for a long question, still leaving most of the sheet to the answer. */
function compactExpanded(): number {
  if (typeof window === "undefined") return 200;
  return Math.max(120, Math.round(window.innerHeight * 0.4));
}

function ChevronIcon({ up }: { up: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d={up ? "M4 10l4-4 4 4" : "M4 6l4 4 4-4"}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * The question box.
 *
 * Enter sends and Shift then Enter breaks the line, which is what a reader who
 * has used any of these expects.
 *
 * **Two sizes, because a phone is not a short desktop.** Beside an article (the
 * panel) it opens four lines tall, grows a little as the reader types, and the
 * handle on its top edge drags it taller. In the phone sheet that same box, with
 * the keyboard open, took most of what was left of the screen and covered the
 * answer. So `compact` opens it one line tall with Ask beside it, lets it grow to
 * a quarter of the visible height, and puts a button there in place of the drag
 * handle, which is too small to grab with a finger: it expands the box for a long
 * question and collapses it again.
 *
 * **Why the height is never measured from nothing.** The panel can be mounted
 * while hidden, and a hidden textarea reports a scroll height of zero. The old
 * auto-size set the height from that and left a field one sliver tall until the
 * reader typed. Now `rows` gives the floor before any script runs, and the
 * measured height can only ever add to the floor.
 */
export const Composer = forwardRef<
  HTMLTextAreaElement,
  {
    onSubmit: (question: string) => void;
    busy: boolean;
    placeholder?: string;
    /** Rendered under the field. The disclaimer lives here on the panel. */
    footer?: React.ReactNode;
    /** The phone sheet's size: one line, Ask beside it, and an expand button. */
    compact?: boolean;
  }
>(function Composer({ onSubmit, busy, placeholder, footer, compact = false }, ref) {
  const [value, setValue] = useState("");
  const inner = useRef<HTMLTextAreaElement | null>(null);
  // Generated, because the panel and the sheet are both in the page and a fixed id
  // would put two of it in the document, which breaks the label on whichever one a
  // reader is actually looking at.
  const fieldId = useId();
  // The height the reader chose by dragging, or the four-line floor.
  const [base, setBase] = useState(MIN_HEIGHT);
  const [expanded, setExpanded] = useState(false);
  const drag = useRef<{ y: number; start: number } | null>(null);

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const floor = compact ? (expanded ? compactExpanded() : COMPACT_MIN) : base;
    const autoMax = compact ? (expanded ? floor : compactAutoMax()) : Math.max(AUTO_MAX, base);
    el.style.height = `${floor}px`;
    // Zero while hidden; then the floor stands, which is the point.
    const needed = el.scrollHeight;
    el.style.height = `${Math.max(floor, Math.min(needed, autoMax))}px`;
  }, [value, base, compact, expanded]);

  function resizeTo(next: number) {
    setBase(Math.min(Math.max(Math.round(next), MIN_HEIGHT), dragCeiling()));
  }

  const tooLong = value.length > MAX_QUESTION_CHARS;
  const canSend = value.trim().length > 0 && !tooLong && !busy;

  function send() {
    if (!canSend) return;
    onSubmit(value.trim());
    setValue("");
    setExpanded(false);
  }

  const field = (
    <>
      {/* Matches what the field shows; the console now sits on the Platform
          and Managed Operations pages too, where "this article" is wrong. */}
      <label htmlFor={fieldId} className="sr-only">
        {placeholder ?? "Ask a question"}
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
        rows={compact ? 1 : 4}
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
        // 16px in the sheet: a phone zooms the page into a field with smaller text.
        className={
          compact
            ? "text-fg placeholder:text-fg-low block min-w-0 flex-1 resize-none bg-transparent py-2 pl-3 pr-1 text-[16px] leading-snug focus:outline-none"
            : "text-fg placeholder:text-fg-low block w-full resize-none bg-transparent px-3 pb-2.5 pt-1 text-[14px] leading-snug focus:outline-none"
        }
      />
    </>
  );

  const askButton = (
    <button
      type="button"
      onClick={send}
      disabled={!canSend}
      className="bg-spaarke-blue focus-visible:ring-spaarke-blue shrink-0 rounded px-3 py-1 text-[13px] font-medium text-white transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-35"
    >
      {busy ? "Thinking" : "Ask"}
    </button>
  );

  const error = tooLong && (
    <span id={`${fieldId}-error`} className="text-fg-mid text-[11px]">
      That is longer than the box takes. Trim it to {MAX_QUESTION_CHARS} characters.
    </span>
  );

  if (compact) {
    return (
      <div>
        <div className="border-line focus-within:border-line-strong bg-bg flex items-end rounded-md border transition-colors">
          {field}
          <div className="flex shrink-0 items-center gap-1 py-1.5 pr-1.5">
            <button
              type="button"
              onClick={() => {
                setExpanded((e) => !e);
                inner.current?.focus();
              }}
              aria-expanded={expanded}
              aria-label={expanded ? "Make the question box smaller" : "Make the question box bigger"}
              title={expanded ? "Smaller" : "Bigger"}
              className="text-fg-low hover:text-fg focus-visible:ring-spaarke-blue flex h-8 w-8 items-center justify-center rounded transition-colors focus-visible:outline-none focus-visible:ring-2"
            >
              <ChevronIcon up={!expanded} />
            </button>
            {askButton}
          </div>
        </div>
        {error && <div className="px-1 pt-1">{error}</div>}
        {footer}
      </div>
    );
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
        {field}
        <div className="flex items-center justify-between gap-2 px-3 pb-2">
          <span className="text-fg-low text-[11px]">{error}</span>
          {askButton}
        </div>
      </div>
      {footer}
    </div>
  );
});
