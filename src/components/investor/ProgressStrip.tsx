"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { investorCall } from "./client";

export type RailStep = { id: string; n: number; name: string; text: string; done: boolean; at?: string; current: boolean; href?: string };
export type NextStep = { name: string; text: string; cta?: string; href?: string };

function dateLabel(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function Dot({ step }: { step: RailStep }) {
  if (step.done) {
    return (
      <span className="bg-fg flex h-6 w-6 shrink-0 items-center justify-center rounded-full" aria-hidden="true">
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
 * "Your progress" (investor raise FR-06, FR-10, FR-12), as one line under the
 * welcome: the step count and "Our next step is", linked to where that step
 * happens. "Our process" opens the four phases (review the briefing,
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
    <section id="progress" aria-labelledby={`${id}-h`} className="border-line @container rounded-2xl border bg-white px-5 py-4 sm:px-6">
      <h2 id={`${id}-h`} className="sr-only">
        Your progress
      </h2>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex w-full min-w-0 items-center gap-4 sm:w-auto sm:flex-1">
          <div className="hidden h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-black/10 sm:block" aria-hidden="true">
            <div className="bg-cta-blue h-full rounded-full" style={{ width: `${total ? (stepsDone / total) * 100 : 0}%` }} />
          </div>
          <p className="min-w-0 text-[15px] leading-snug">
            {notNow ? (
              <span className="text-fg-mid">You paused for now, and Ralph knows. Everything here stays open to you.</span>
            ) : current ? (
              <>
                <span className="text-fg-mid">
                  Step {currentN} of {total}. Our next step is
                </span>{" "}
                {next?.href ? (
                  <Link href={next.href} className="font-semibold underline decoration-[#4060DC]/40 underline-offset-4 hover:decoration-[#4060DC]">
                    {current.name} <span aria-hidden="true">→</span>
                  </Link>
                ) : (
                  <span className="font-semibold">{current.name}</span>
                )}
              </>
            ) : (
              <span className="text-fg-mid">You&rsquo;re all set. Ralph will follow up on next steps.</span>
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
            className="text-cta-blue inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
          >
            Our process
            <svg aria-hidden="true" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <div id={`${id}-steps`} hidden={!open} className="border-line mt-4 border-t pt-4">
        {/* One phase per row across the full width: name, what it involves, then its date or, for the current phase, its action. */}
        <ol className="flex flex-col gap-1">
          {steps.map((s) => {
            const action = s.current && !notNow && next?.cta && next.href ? { cta: next.cta, href: next.href } : null;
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
                    <Link href={action.href} className="text-cta-blue shrink-0 text-sm font-medium whitespace-nowrap underline-offset-4 hover:underline">
                      {action.cta} <span aria-hidden="true">→</span>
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
