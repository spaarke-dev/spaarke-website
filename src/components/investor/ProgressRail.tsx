"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { investorCall } from "./client";

export type RailStep = { id: string; n: number; name: string; text: string; done: boolean; at?: string; current: boolean };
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
      <span className="bg-fg flex h-7 w-7 shrink-0 items-center justify-center rounded-full" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
          <path d="M3.5 8.5l3 3 6-7" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  if (step.current) {
    return (
      <span className="border-cta-blue text-cta-blue flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 bg-white text-[13px] font-semibold" aria-hidden="true">
        {step.n}
      </span>
    );
  }
  return (
    <span className="text-fg-low flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-black/25 text-[13px]" aria-hidden="true">
      {step.n}
    </span>
  );
}

/**
 * "Your progress" (investor raise FR-06, FR-10, FR-12): the investor stages,
 * the next step and "Not right now". Sticky beside the content on a wide
 * screen; on a phone it folds to "Step N of M" with a bar.
 */
export function ProgressRail({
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
  const [showAll, setShowAll] = useState(false);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const total = steps.length;
  const currentN = steps.find((s) => s.current)?.n ?? total;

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
    <section
      id="progress"
      aria-labelledby={`${id}-h`}
      className="border-line w-full min-w-0 rounded-2xl border bg-white p-5 sm:p-6 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:max-w-[380px] lg:flex-[0_0_380px] lg:overflow-y-auto lg:overscroll-contain"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={`${id}-h`} className="font-display text-[22px] font-medium tracking-tight">
          Your progress
        </h2>
        <p className="text-fg-mid text-sm lg:hidden">
          Step {Math.min(currentN, total)} of {total}
        </p>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/10 lg:hidden" aria-hidden="true">
        <div className="bg-cta-blue h-full rounded-full" style={{ width: `${total ? (stepsDone / total) * 100 : 0}%` }} />
      </div>

      <ol className={`mt-4 flex-col gap-0.5 ${showAll ? "flex" : "hidden lg:flex"}`}>
        {steps.map((s) => (
          <li key={s.id} className={`flex gap-3.5 rounded-xl px-3 py-2.5 ${s.current ? "bg-[#4060DC]/[0.07]" : ""}`} aria-current={s.current ? "step" : undefined}>
            <Dot step={s} />
            <div className="min-w-0 flex-1 pt-[3px]">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className={`text-[15px] ${s.current ? "font-semibold" : s.done ? "font-medium" : "text-fg-mid"}`}>
                  {s.name}
                  <span className="sr-only">{s.done ? ", done" : s.current ? ", your next step" : ", not yet"}</span>
                </p>
                {s.done && s.at && <p className="text-fg-low text-[13px]">{dateLabel(s.at)}</p>}
              </div>
              {s.current && s.text && <p className="text-fg-mid mt-1 text-sm leading-relaxed">{s.text}</p>}
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="text-cta-blue mt-3 text-sm font-medium underline-offset-4 hover:underline lg:hidden"
        aria-expanded={showAll}
        onClick={() => setShowAll((v) => !v)}
      >
        {showAll ? "Hide the steps" : "Show all steps"}
      </button>

      <div className="mt-5 rounded-[14px] bg-[#f6f6f4] p-5">
        {notNow ? (
          <>
            <h3 className="font-display text-[22px] font-medium tracking-tight">Thank you for letting us know.</h3>
            <p className="text-fg-mid mt-2.5 text-base leading-relaxed">
              We will not send reminders. Everything here stays open to you, and you can pick up again at any time.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => call("DELETE")}
              className="border-line-strong text-fg mt-5 inline-flex min-h-12 items-center rounded-full border px-6 text-sm font-medium hover:border-black disabled:opacity-50"
            >
              Pick up again
            </button>
          </>
        ) : (
          <>
            {next && (
              <>
                <p className="text-[13px] font-semibold tracking-[0.08em] text-[#2f4bc0] uppercase">Your next step</p>
                <h3 className="font-display mt-3 text-[22px] font-medium tracking-tight">{next.name}</h3>
                {next.text && <p className="text-fg-mid mt-2.5 text-base leading-relaxed">{next.text}</p>}
                {next.cta && next.href && (
                  <a href={next.href} className="mt-5 inline-flex min-h-12 items-center rounded-full bg-[#4060DC] px-6 text-sm font-medium text-white hover:bg-[#3F5FD9]">
                    {next.cta}
                  </a>
                )}
              </>
            )}
            {!next && <p className="text-fg-mid text-base">You have been through every step. Thank you.</p>}
            <div className="border-line mt-6 border-t pt-5">
              {!asking ? (
                <button type="button" onClick={() => setAsking(true)} className="text-fg-mid text-sm underline underline-offset-4 hover:text-black">
                  Not right now
                </button>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void call("POST");
                  }}
                >
                  <label htmlFor={`${id}-reason`} className="text-fg text-sm font-medium">
                    Not right now <span className="text-fg-low font-normal">(a reason is optional)</span>
                  </label>
                  <textarea
                    id={`${id}-reason`}
                    value={reason}
                    maxLength={1000}
                    rows={3}
                    onChange={(e) => setReason(e.target.value)}
                    className="border-line-strong mt-2 w-full rounded-lg border bg-white px-3 py-2 text-sm"
                  />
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
          </>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-[#b42318]">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
