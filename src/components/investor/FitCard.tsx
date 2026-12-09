"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { investorCall } from "./client";
import {
  FIT_ANSWERS,
  FIT_LABELS,
  HELP_ITEMS,
  HELP_LABELS,
  TIMING_ANSWERS,
  TIMING_LABELS,
  type FitAnswer,
  type HelpItem,
  type TimingAnswer,
} from "@/lib/market/investor-answers";

type Step = 1 | 2 | 3 | "done";

const STEPS: { n: 1 | 2 | 3; name: string }[] = [
  { n: 1, name: "Fit" },
  { n: 2, name: "Timing" },
  { n: 3, name: "What would help" },
];

const OPTION = "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-[15px]";
const optionTone = (on: boolean) => (on ? "border-[#4060DC] bg-[#4060DC]/[0.06]" : "border-line hover:border-black/30");
const PRIMARY = "bg-fg inline-flex min-h-12 items-center rounded-full px-6 text-sm font-medium text-white disabled:opacity-40";
const QUIET = "text-fg-mid text-sm underline underline-offset-4 hover:text-black";

/**
 * The fit card (investor raise FR-11, FR-12, revised at UAT): three short
 * steps in one frame. 1, does the round fit (the fit stage and its alert);
 * 2, when they expect to decide; 3, what would help them decide, sent to
 * Ralph as a "more information" request. Each answer saves when they move
 * on, so stopping after step 1 still counts. Amount and eligibility are not
 * asked (owner decisions; eligibility is a launch gate for counsel).
 */
export function FitCard({
  fit: initialFit,
  timing: initialTiming,
  sentBefore,
}: {
  fit?: { answer: FitAnswer; note?: string };
  timing?: TimingAnswer;
  sentBefore: number;
}) {
  const router = useRouter();
  const id = useId();
  const [savedFit, setSavedFit] = useState<{ answer: FitAnswer; note: string } | null>(
    initialFit ? { answer: initialFit.answer, note: initialFit.note ?? "" } : null,
  );
  const [fit, setFit] = useState<FitAnswer | "">(initialFit?.answer ?? "");
  const [note, setNote] = useState(initialFit?.note ?? "");
  const [savedTiming, setSavedTiming] = useState<TimingAnswer | "">(initialTiming ?? "");
  const [timing, setTiming] = useState<TimingAnswer | "">(initialTiming ?? "");
  const [wants, setWants] = useState<HelpItem[]>([]);
  const [ask, setAsk] = useState("");
  const [sent, setSent] = useState(sentBefore);
  const [sentNow, setSentNow] = useState<HelpItem[] | null>(null);
  const [step, setStep] = useState<Step>(() =>
    !initialFit ? 1 : !initialTiming ? 2 : sentBefore === 0 ? 3 : "done",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // A link to #more (the "Ask for more" step's button) opens step 3.
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === "#more") setStep(3);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function go(next: Step) {
    setError("");
    setStep(next);
  }

  async function saveFit() {
    if (!fit) return go(2);
    if (savedFit && savedFit.answer === fit && savedFit.note === note.trim()) return go(2);
    setBusy(true);
    setError("");
    const r = await investorCall("/api/investor/fit", { body: { answer: fit, note } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setSavedFit({ answer: fit, note: note.trim() });
    router.refresh();
    go(2);
  }

  async function saveTiming() {
    if (!timing || timing === savedTiming) return go(3);
    setBusy(true);
    setError("");
    const r = await investorCall("/api/investor/timing", { body: { timing } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setSavedTiming(timing);
    router.refresh();
    go(3);
  }

  async function send() {
    if (wants.length === 0 && !ask.trim()) {
      setError("Choose what would help, or say what you would like to know.");
      return;
    }
    setBusy(true);
    setError("");
    const r = await investorCall<{ sent: boolean }>("/api/investor/more-info", { body: { wants, text: ask } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    if (r.sent) setSent((n) => n + 1);
    setSentNow(wants);
    setWants([]);
    setAsk("");
    router.refresh();
    go("done");
  }

  const doneOf = (n: 1 | 2 | 3) => (n === 1 ? Boolean(savedFit) : n === 2 ? Boolean(savedTiming) : sent > 0);
  const wantsCall = (sentNow ?? []).includes("call") || savedFit?.answer === "possibly";

  return (
    <div id="more" className="border-line mt-6 scroll-mt-[calc(var(--site-h,88px)+72px)] rounded-2xl border bg-white p-6 sm:p-8">
      <nav aria-label="Fit questions">
        <ol className="flex flex-wrap gap-2">
          {STEPS.map((s) => {
            const on = step === s.n;
            const done = doneOf(s.n);
            return (
              <li key={s.n}>
                <button
                  type="button"
                  onClick={() => go(s.n)}
                  aria-current={on ? "step" : undefined}
                  className={[
                    "inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-medium",
                    on ? "border-[#4060DC] bg-[#4060DC] text-white" : done ? "border-line text-fg" : "border-line text-fg-mid hover:border-black/30",
                  ].join(" ")}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${on ? "bg-white/20" : done ? "bg-fg text-white" : "border border-black/25"}`}
                  >
                    {done && !on ? "✓" : s.n}
                  </span>
                  {s.name}
                  <span className="sr-only">{done ? ", answered" : ""}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {step === 1 && (
        <fieldset className="mt-6">
          <legend className="font-display text-xl font-medium tracking-tight">Does this round fit what you are looking for?</legend>
          <div className="mt-4 flex flex-col gap-2.5">
            {FIT_ANSWERS.map((v) => (
              <label key={v} className={`${OPTION} ${optionTone(fit === v)}`}>
                <input type="radio" name={`${id}-fit`} value={v} checked={fit === v} onChange={() => setFit(v)} className="h-4 w-4 accent-[#4060DC]" />
                {FIT_LABELS[v]}
              </label>
            ))}
          </div>
          <label htmlFor={`${id}-note`} className="mt-5 block text-sm font-medium">
            A note for Ralph <span className="text-fg-low font-normal">(optional)</span>
          </label>
          <textarea
            id={`${id}-note`}
            value={note}
            maxLength={1000}
            rows={2}
            onChange={(e) => setNote(e.target.value)}
            className="border-line-strong mt-2 w-full rounded-lg border bg-white px-3 py-2 text-sm"
          />
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <button type="button" disabled={busy || !fit} onClick={() => void saveFit()} className={PRIMARY}>
              {savedFit ? "Save and continue" : "Next"}
            </button>
            <button type="button" onClick={() => go(2)} className={QUIET}>
              Skip
            </button>
          </div>
        </fieldset>
      )}

      {step === 2 && (
        <fieldset className="mt-6">
          <legend className="font-display text-xl font-medium tracking-tight">When would you expect to decide?</legend>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {TIMING_ANSWERS.map((v) => (
              <label key={v} className={`${OPTION} ${optionTone(timing === v)}`}>
                <input type="radio" name={`${id}-timing`} value={v} checked={timing === v} onChange={() => setTiming(v)} className="h-4 w-4 accent-[#4060DC]" />
                {TIMING_LABELS[v]}
              </label>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => go(1)} className="border-line-strong text-fg inline-flex min-h-12 items-center rounded-full border px-5 text-sm font-medium hover:border-black">
              Back
            </button>
            <button type="button" disabled={busy || !timing} onClick={() => void saveTiming()} className={PRIMARY}>
              Next
            </button>
            <button type="button" onClick={() => go(3)} className={QUIET}>
              Skip
            </button>
          </div>
        </fieldset>
      )}

      {step === 3 && (
        <fieldset className="mt-6">
          <legend className="font-display text-xl font-medium tracking-tight">What would help you decide?</legend>
          <p className="text-fg-mid mt-1 text-[15px]">Choose any. Ralph replies by email.</p>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {HELP_ITEMS.map((v) => {
              const on = wants.includes(v);
              return (
                <label key={v} className={`${OPTION} ${optionTone(on)}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => setWants((w) => (on ? w.filter((x) => x !== v) : [...w, v]))}
                    className="h-4 w-4 accent-[#4060DC]"
                  />
                  {HELP_LABELS[v]}
                </label>
              );
            })}
          </div>
          <label htmlFor={`${id}-ask`} className="mt-5 block text-sm font-medium">
            Anything else <span className="text-fg-low font-normal">(optional)</span>
          </label>
          <textarea
            id={`${id}-ask`}
            value={ask}
            maxLength={2000}
            rows={2}
            onChange={(e) => setAsk(e.target.value)}
            className="border-line-strong mt-2 w-full rounded-lg border bg-white px-3 py-2 text-sm"
          />
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => go(2)} className="border-line-strong text-fg inline-flex min-h-12 items-center rounded-full border px-5 text-sm font-medium hover:border-black">
              Back
            </button>
            <button type="button" disabled={busy || (wants.length === 0 && !ask.trim())} onClick={() => void send()} className={PRIMARY}>
              Send to Ralph
            </button>
            <button type="button" onClick={() => go("done")} className={QUIET}>
              Finish without sending
            </button>
          </div>
          {sent > 0 && <p className="text-fg-low mt-3 text-sm">You have sent {sent === 1 ? "one request" : `${sent} requests`} so far.</p>}
        </fieldset>
      )}

      {step === "done" && (
        <div className="mt-6">
          <p className="font-display text-xl font-medium tracking-tight">Thank you.</p>
          <dl className="text-fg-mid mt-3 grid gap-1 text-[15px]">
            {savedFit && (
              <div className="flex gap-2">
                <dt className="text-fg font-medium">Fit:</dt>
                <dd>{FIT_LABELS[savedFit.answer]}</dd>
              </div>
            )}
            {savedTiming && (
              <div className="flex gap-2">
                <dt className="text-fg font-medium">Deciding:</dt>
                <dd>{TIMING_LABELS[savedTiming]}</dd>
              </div>
            )}
            {sentNow && <p>Your request is with Ralph, who will reply by email.</p>}
          </dl>
          <div className="mt-5 flex flex-wrap items-center gap-5">
            {wantsCall && (
              <Link href="/investor/meet" className="inline-flex min-h-12 items-center rounded-full bg-[#4060DC] px-6 text-sm font-medium text-white">
                Book a call with Ralph
              </Link>
            )}
            <button type="button" onClick={() => go(1)} className={QUIET}>
              Change my answers
            </button>
            <button type="button" onClick={() => go(3)} className={QUIET}>
              Ask for something else
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-[#b42318]">
          {error}
        </p>
      )}
    </div>
  );
}
