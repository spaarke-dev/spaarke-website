"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { OPEN_AI_EVENT } from "@/components/investor/AiPane";

export type SecondaryItem = { id: string; label: string; href?: string; onClickId?: string };

/** What an `onClickId` does in the browser. */
const ACTIONS: Record<string, () => void> = {
  "open-assistant": () => window.dispatchEvent(new Event(OPEN_AI_EVENT)),
};

/** Every program's participants hold the same session cookie (inv_s). */
const SIGN_OUT = "/api/investor/session";

const ITEM =
  "focus-visible:ring-cta-blue rounded-full text-sm font-medium focus-visible:ring-2 focus-visible:outline-none";

function SecondaryControl({ item, className }: { item: SecondaryItem; className: string }) {
  const run = item.onClickId ? ACTIONS[item.onClickId] : undefined;
  if (item.href && !run) {
    return (
      <a href={item.href} className={className}>
        {item.label}
      </a>
    );
  }
  return (
    <button type="button" onClick={run} className={className}>
      {item.label}
    </button>
  );
}

/** The secondary actions (Share, Use your own AI) beside the account menu on a wide screen. */
export function SecondaryActions({ items }: { items: SecondaryItem[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="hidden items-center gap-1 md:flex">
      {items.map((item) => (
        <li key={item.id}>
          <SecondaryControl
            item={item}
            className={`${ITEM} text-fg-mid hover:text-fg hover:bg-surface inline-flex min-h-10 items-center px-3`}
          />
        </li>
      ))}
    </ul>
  );
}

/**
 * Account and privacy controls: a menu with the privacy notice and Sign out.
 * On a narrow screen it also holds the secondary actions. Escape or a click
 * outside closes it, and focus returns to the button.
 */
export function AccountMenu({ secondary }: { secondary: SecondaryItem[] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const row = `${ITEM} hover:bg-black/5 flex min-h-11 w-full items-center rounded-lg px-3 text-left`;

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={`${ITEM} border-line-strong text-fg hover:border-fg inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 border bg-transparent sm:pr-3 sm:pl-4`}
      >
        {/* A phone shows the person icon alone; the name stays for screen readers. */}
        <svg aria-hidden="true" className="h-5 w-5 sm:hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" strokeLinecap="round" />
        </svg>
        <span className="max-sm:sr-only">Account</span>
        <svg aria-hidden="true" className="hidden h-4 w-4 sm:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {/* The menu stays a light panel under the dark top bar. */}
      <div
        id={id}
        data-tone="light"
        hidden={!open}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a,button")) setOpen(false);
        }}
        className="border-line text-fg absolute top-full right-0 z-50 mt-2 w-56 rounded-xl border bg-white p-1.5 shadow-lg"
      >
        <ul>
          {secondary.map((item) => (
            <li key={item.id} className="md:hidden">
              <SecondaryControl item={item} className={row} />
            </li>
          ))}
          <li>
            {/* The public website, in a new tab so the workspace stays open (Ralph, 2026-12-17). */}
            <a href="/" target="_blank" rel="noopener" className={`${row} gap-1.5`}>
              spaarke.com
              <svg aria-hidden="true" className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
          <li>
            <Link href="/privacy" className={row}>
              Privacy
            </Link>
          </li>
          <li>
            <button
              type="button"
              className={row}
              onClick={async () => {
                await fetch(SIGN_OUT, { method: "DELETE" }).catch(() => undefined);
                router.refresh();
              }}
            >
              Sign out
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}
