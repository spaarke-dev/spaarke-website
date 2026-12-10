"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { investorCall } from "./client";

export type RailStep = { id: string; n: number; name: string; text: string; done: boolean; at?: string; current: boolean; href?: string; cta?: string };
export type NextStep = { name: string; text: string; cta?: string; href?: string };

function dateLabel(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const PHASE_ICONS: Record<string, string> = {
  // Explore: a compass.
  briefing: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm3.5-12.5-2 5-5 2 2-5 5-2Z",
  // Establish fit: a target.
  fit: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-4a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
  // Discuss: a calendar.
  meeting: "M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Zm-1 4h16M8 3v4m8-4v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01",
  // Next steps: a flag.
  next: "M5 21V4m0 0h11l-2 4 2 4H5",
};

/** A phase's mark: a green check when done, its icon in blue when it is the next step, a grey dot after. */
function PhaseMark({ step }: { step: RailStep }) {
  if (step.done) {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7 shrink-0 text-[#1f9d55]" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="9" />
        <path d="M8 12.5l2.7 2.7L16 9.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (step.current) {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="text-cta-blue h-7 w-7 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d={PHASE_ICONS[step.id] ?? PHASE_ICONS.next} />
      </svg>
    );
  }
  return <span aria-hidden="true" className="m-[3px] block h-[22px] w-[22px] shrink-0 rounded-full bg-black/15" />;
}

/** The arrow from one phase to the next, from the edge of its mark to the edge of the next one's. */
function Connector({ done }: { done: boolean }) {
  return (
    <span aria-hidden="true" className={`absolute top-[13px] right-[calc(-50%+1.5rem)] left-[calc(50%+1.5rem)] flex items-center ${done ? "text-[#1f9d55]" : "text-black/25"}`}>
      <span className="h-0.5 flex-1 rounded-full bg-current" />
      <svg viewBox="0 0 8 10" className="-ml-px h-2.5 w-2 shrink-0" fill="currentColor">
        <path d="M0 0l8 5-8 5z" />
      </svg>
    </span>
  );
}

function Dot({ step }: { step: RailStep }) {
  if (step.done) {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1f9d55]" aria-hidden="true">
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
          <path d="M3.5 8.5l3 3 6-7" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  return (
    <span
      className={
        step.current
          ? "border-cta-blue text-cta-blue flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 bg-white text-xs font-semibold"
          : "text-fg-low flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-black/25 text-xs"
      }
      aria-hidden="true"
    >
      {step.n}
    </span>
  );
}

/**
 * "Your engagement with Spaarke" (investor raise FR-06, FR-10, FR-12; Ralph's
 * wording, 2026-12-09): the suggested next step, linked to where it happens,
 * and the four phases in a row. "View progress" opens the four phases (review the briefing,
 * establish fit, schedule a meeting, next steps), each a link to its view
 * when that view has something to show, and the pause: the person tells
 * Ralph it is not the right time, reminders stop, and everything stays open.
 */
export function ProgressStrip({
  steps,
  stepsDone,
  next,
  notNow,
}: {
  steps: RailStep[];
  stepsDone: number;
  next?: NextStep;
  notNow?: { at?: string; reason?: string };
}) {
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const total = steps.length;
  const current = steps.find((s) => s.current);
  const currentN = Math.min(current?.n ?? total, total);

  async function call(method: "POST" | "DELETE") {
    setBusy(true);
    setError("");
    const r = await investorCall("/api/investor/not-now", method === "POST" ? { body: { reason } } : { method: "DELETE" });
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setAsking(false);
    setReason("");
    router.refresh();
  }

  return (
    <section id="progress" aria-labelledby={`${id}-h`} className="border-line @container rounded-2xl border bg-white px-5 py-5 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-1">
        <div className="min-w-0">
          <h2 id={`${id}-h`} className="text-[17px] font-semibold tracking-tight">
            Your engagement with Spaarke
          </h2>
          <p className="text-fg-mid mt-1.5 text-[15px] leading-snug">
            {notNow ? (
              "You paused for now, and Ralph knows. Everything here stays open to you."
            ) : current ? (
              <>
                Suggested next step:{" "}
                {next?.href ? (
                  <Link href={next.href} className="text-fg font-medium underline decoration-[#4060DC]/40 underline-offset-4 hover:decoration-[#4060DC]">
                    {next.cta ?? current.name}
                  </Link>
                ) : (
                  <span className="text-fg font-medium">{current.name}</span>
                )}
              </>
            ) : (
              "You’re all set. Ralph will follow up on next steps."
            )}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {notNow && (
            <button
              type="button"
              disabled={busy}
              onClick={() => call("DELETE")}
              className="border-line-strong text-fg inline-flex min-h-10 items-center rounded-full border px-5 text-sm font-medium hover:border-black disabled:opacity-50"
            >
              Pick up again
            </button>
          )}
          <button
            type="button"
            aria-expanded={open}
            aria-controls={`${id}-steps`}
            onClick={() => setOpen((v) => !v)}
            className="text-cta-blue inline-flex min-h-10 items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
          >
            View progress
            <svg aria-hidden="true" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      {/* The four phases in a row: done, the current one with its icon, and those to come, joined by arrows:
          green from a phase that is done, grey from one not yet done (Ralph, 2026-12-09). */}
      <ol className="mt-6 grid" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label={`Step ${currentN} of ${total}`}>
        {steps.map((s, i) => (
          <li key={s.id} className="relative flex min-w-0 flex-col items-center gap-1.5 text-center" aria-current={s.current ? "step" : undefined}>
            <PhaseMark step={s} />
            <span className={`text-[13px] leading-tight sm:text-sm ${s.current ? "text-cta-blue font-medium" : s.done ? "text-fg" : "text-fg-mid"}`}>
              {s.name}
              <span className="sr-only">{s.done ? ", done" : s.current ? ", the suggested next step" : ", to come"}</span>
            </span>
            {i < steps.length - 1 && <Connector done={s.done} />}
          </li>
        ))}
      </ol>
      <p className="sr-only">
        {stepsDone} of {total} done
      </p>

      <div id={`${id}-steps`} hidden={!open} className="border-line mt-5 border-t pt-4">
        {/* One phase per row across the full width: name, what it involves, then its date or, for the current phase, its action. */}
        <ol className="flex flex-col gap-1">
          {steps.map((s) => {
            // The way into a phase still ahead is its icon, linked (Ralph, 2026-12-09); the label is for screen readers and the tooltip.
            const action = !s.done && !notNow && s.href && s.cta ? { cta: s.cta, href: s.href } : null;
            return (
              <li key={s.id} className={`flex gap-3 rounded-xl px-3 py-2.5 ${s.current ? "bg-[#4060DC]/[0.07]" : ""}`} aria-current={s.current ? "step" : undefined}>
                <Dot step={s} />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-[2px] @2xl:flex-row @2xl:items-baseline @2xl:gap-6">
                  <p className={`text-[15px] @2xl:w-48 @2xl:shrink-0 ${s.current ? "font-semibold" : s.done ? "font-medium" : "text-fg-mid"}`}>
                    {s.href ? (
                      <Link href={s.href} className="underline decoration-[#4060DC]/30 underline-offset-4 hover:decoration-[#4060DC]">
                        {s.name}
                      </Link>
                    ) : (
                      s.name
                    )}
                    <span className="sr-only">{s.done ? ", done" : s.current ? ", our next step" : ", not yet"}</span>
                  </p>
                  {s.text && <p className={`min-w-0 flex-1 text-sm leading-relaxed ${s.current ? "text-fg-mid" : "text-fg-low"}`}>{s.text}</p>}
                  {action ? (
                    <Link
                      href={action.href}
                      aria-label={action.cta}
                      title={action.cta}
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${s.current ? "bg-[#4060DC] text-white hover:bg-[#2f4bc0]" : "bg-[#eef2fd] text-[#2f4bc0] hover:bg-[#dfe6fb]"}`}
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d={PHASE_ICONS[s.id] ?? PHASE_ICONS.next} />
                      </svg>
                    </Link>
                  ) : s.done && s.at ? (
                    // The server formats in UTC and the browser in its own zone; near midnight they differ.
                    <p className="text-fg-low shrink-0 text-[13px]" suppressHydrationWarning>
                      {dateLabel(s.at)}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>

        {!notNow && (
          <div className="mt-4 px-3">
            {!asking ? (
              <button type="button" onClick={() => setAsking(true)} className="text-fg-mid text-sm underline underline-offset-4 hover:text-black">
                Not the right time? Pause and let Ralph know
              </button>
            ) : (
              <form
                className="max-w-lg"
                onSubmit={(e) => {
                  e.preventDefault();
                  void call("POST");
                }}
              >
                <label htmlFor={`${id}-reason`} className="text-fg text-sm font-medium">
                  Pause for now <span className="text-fg-low font-normal">(a reason is optional)</span>
                </label>
                <textarea
                  id={`${id}-reason`}
                  value={reason}
                  maxLength={1000}
                  rows={3}
                  onChange={(e) => setReason(e.target.value)}
                  className="border-line-strong mt-2 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                />
                <p className="text-fg-low mt-1 text-[13px]">Ralph is told, we stop sending reminders, and your workspace stays open. You can pick up again at any time.</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <button type="submit" disabled={busy} className="bg-fg inline-flex min-h-11 items-center rounded-full px-5 text-sm font-medium text-white disabled:opacity-50">
                    Let Ralph know
                  </button>
                  <button type="button" onClick={() => setAsking(false)} className="text-fg-mid text-sm underline underline-offset-4">
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-[#b42318]">
          {error}
        </p>
      )}
    </section>
  );
}
