"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { investorCall } from "./client";
import { FitResult } from "./FitResult";
import type { FitOutcome } from "@/lib/engagement/fit-outcome";
import {
  COMMENTS_MAX,
  EXCLUSIVE_INTERESTS,
  FIT_OPTIONS,
  MULTI_QUESTIONS,
  FIT_QUESTIONS,
  firstUnanswered,
  optionLabel,
  type FitAnswers,
  type FitQuestion,
} from "@/lib/market/investor-answers";

type Screen = FitQuestion | "comments" | "review";
const SCREENS: Screen[] = [...FIT_QUESTIONS, "comments", "review"];

const NAMES: Record<FitQuestion, string> = {
  interests: "Thesis",
  stage: "Stage",
  range: "Investment",
  comfort: "Model",
  timing: "Timing",
  objectives: "Relationship",
};

const OPTION = "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-[15px]";
const optionTone = (on: boolean) => (on ? "border-[#4060DC] bg-[#4060DC]/[0.06]" : "border-line hover:border-black/30");
const PRIMARY = "bg-fg inline-flex min-h-12 items-center rounded-full px-6 text-sm font-medium text-white disabled:opacity-40";
const SECONDARY = "border-line-strong text-fg inline-flex min-h-12 items-center rounded-full border px-5 text-sm font-medium hover:border-black";
const QUIET = "text-fg-mid text-sm underline underline-offset-4 hover:text-black";

const answered = (a: FitAnswers, q: FitQuestion) => {
  const v = a[q];
  return Array.isArray(v) ? v.length > 0 : Boolean(v);
};

/**
 * The fit questionnaire (Engagement Method FR-23): six questions and optional
 * comments, one at a time. Each answer saves the moment it is given, so the
 * person can stop and come back, on this device or another, where they left
 * off. Never required: every question can be skipped and nothing else waits
 * on it. The range question says it is informational and not an offer.
 */
export function FitQuestions({
  initial,
  initialOutcome,
  texts,
  informational = false,
}: {
  initial: FitAnswers;
  initialOutcome: FitOutcome | null;
  texts: Record<string, string>;
  /** The informational view (FR-26): answers stay, with no prompt to meet about the round. */
  informational?: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const [answers, setAnswers] = useState<FitAnswers>(initial);
  // Worked out on the server after each save, so an edit recomputes it (FR-24); the score never reaches the browser.
  const [result, setResult] = useState<FitOutcome | null>(initialOutcome);
  const [screen, setScreen] = useState<Screen>(() => firstUnanswered(initial) ?? "review");
  const [comments, setComments] = useState(initial.comments ?? "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const n = SCREENS.indexOf(screen);
  const go = (s: Screen) => {
    setError("");
    setSaved(false);
    setScreen(s);
  };
  const next = () => go(SCREENS[Math.min(n + 1, SCREENS.length - 1)]);
  const back = () => go(SCREENS[Math.max(n - 1, 0)]);

  async function save(body: Record<string, unknown>, optimistic: FitAnswers): Promise<boolean> {
    const previous = answers;
    setAnswers(optimistic);
    setBusy(true);
    setError("");
    setSaved(false);
    const r = await investorCall<{ answers: FitAnswers; outcome: FitOutcome | null }>("/api/investor/fit", { body });
    setBusy(false);
    if (!r.ok) {
      setAnswers(previous);
      setError(r.error);
      return false;
    }
    setAnswers(r.answers);
    setResult(r.outcome ?? null);
    setSaved(true);
    // The interests set the fit answer, which moves the progress card; the rest is private to this view.
    if ("question" in body && body.question === "interests") router.refresh();
    return true;
  }

  function choose(q: FitQuestion, option: string) {
    if (q === "objectives" || q === "interests") {
      const now: string[] = answers[q] ?? [];
      let value = now.includes(option) ? now.filter((o) => o !== option) : [...now, option];
      // "Still exploring" and "Not a current focus" stand alone: choosing one clears the rest, and an aspect clears them.
      if (q === "interests" && !now.includes(option)) {
        const alone = (EXCLUSIVE_INTERESTS as readonly string[]).includes(option);
        value = alone ? [option] : value.filter((o) => !(EXCLUSIVE_INTERESTS as readonly string[]).includes(o));
      }
      void save({ question: q, value }, { ...answers, [q]: value });
      return;
    }
    if (answers[q] === option) return;
    void save({ question: q, value: option }, { ...answers, [q]: option });
  }

  async function saveComments() {
    const text = comments.trim();
    if (text === (answers.comments ?? "")) return next();
    if (await save({ comments: text }, { ...answers, comments: text || undefined })) next();
  }

  const doneCount = FIT_QUESTIONS.filter((q) => answered(answers, q)).length;

  return (
    <div id="questions" className="border-line mt-6 scroll-mt-6 rounded-2xl border bg-white p-6 sm:p-8">
      <h2 className="font-display text-[26px] font-medium tracking-tight sm:text-[30px]">Let&rsquo;s explore our fit.</h2>
      <p className="text-fg-mid mt-1 text-[16px]">A few short questions to help us understand where our interests align.</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-fg-mid text-sm">
          {doneCount} of {FIT_QUESTIONS.length} answered
        </p>
        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-black/10" aria-hidden="true">
          <div className="bg-cta-blue h-full rounded-full" style={{ width: `${(doneCount / FIT_QUESTIONS.length) * 100}%` }} />
        </div>
      </div>
      <nav aria-label="Fit questions" className="mt-4">
        <ol className="flex flex-wrap gap-2">
          {FIT_QUESTIONS.map((q, i) => {
            const on = screen === q;
            const done = answered(answers, q);
            return (
              <li key={q}>
                <button
                  type="button"
                  onClick={() => go(q)}
                  aria-current={on ? "step" : undefined}
                  className={[
                    "inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-sm font-medium",
                    on ? "border-[#4060DC] bg-[#4060DC] text-white" : done ? "border-line text-fg" : "border-line text-fg-mid hover:border-black/30",
                  ].join(" ")}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${on ? "bg-white/20" : done ? "bg-fg text-white" : "border border-black/25"}`}
                  >
                    {done && !on ? "✓" : i + 1}
                  </span>
                  {NAMES[q]}
                  <span className="sr-only">{done ? ", answered" : ", not answered"}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {(FIT_QUESTIONS as readonly string[]).includes(screen) &&
        (() => {
          const q = screen as FitQuestion;
          const many = MULTI_QUESTIONS.includes(q);
          const hint = texts[`${q}.hint`];
          return (
            <fieldset className="mt-6" aria-describedby={hint ? `${id}-${q}-hint` : undefined}>
              <legend className="font-display text-xl font-medium tracking-tight">
                <span className="text-fg-low mr-2 text-base font-normal">{FIT_QUESTIONS.indexOf(q) + 1}.</span>
                {texts[q]}
              </legend>
              {hint && (
                <p id={`${id}-${q}-hint`} className={`mt-2 text-[15px] ${q === "range" ? "rounded-lg bg-[#4060DC]/[0.06] px-3 py-2 text-fg" : "text-fg-mid"}`}>
                  {hint}
                </p>
              )}
              <div className={`mt-4 grid gap-2.5 ${FIT_OPTIONS[q].length > 3 ? "sm:grid-cols-2" : ""}`}>
                {FIT_OPTIONS[q].map((o) => {
                  const v = answers[q];
                  const on = Array.isArray(v) ? (v as string[]).includes(o) : v === o;
                  return (
                    <label key={o} className={`${OPTION} ${optionTone(on)}`}>
                      <input
                        type={many ? "checkbox" : "radio"}
                        name={`${id}-${q}`}
                        value={o}
                        checked={on}
                        disabled={busy}
                        onChange={() => choose(q, o)}
                        className="h-4 w-4 accent-[#4060DC]"
                      />
                      {optionLabel(texts, q, o)}
                    </label>
                  );
                })}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-5">
                {n > 0 && (
                  <button type="button" onClick={back} className={SECONDARY}>
                    Back
                  </button>
                )}
                <button type="button" disabled={busy} onClick={next} className={PRIMARY}>
                  {answered(answers, q) ? "Next" : "Skip for now"}
                </button>
                <p aria-live="polite" className="text-fg-low text-sm">
                  {busy ? "Saving…" : saved ? "Saved" : ""}
                </p>
              </div>
            </fieldset>
          );
        })()}

      {screen === "comments" && (
        <div className="mt-6">
          <label htmlFor={`${id}-comments`} className="font-display block text-xl font-medium tracking-tight">
            {texts.comments} <span className="text-fg-low text-base font-normal">(optional)</span>
          </label>
          <textarea
            id={`${id}-comments`}
            value={comments}
            maxLength={COMMENTS_MAX}
            rows={3}
            onChange={(e) => setComments(e.target.value)}
            className="border-line-strong mt-3 w-full rounded-lg border bg-white px-3 py-2 text-sm"
          />
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <button type="button" onClick={back} className={SECONDARY}>
              Back
            </button>
            <button type="button" disabled={busy} onClick={() => void saveComments()} className={PRIMARY}>
              {comments.trim() === (answers.comments ?? "") ? "Done" : "Save and finish"}
            </button>
          </div>
        </div>
      )}

      {screen === "review" && (
        <div className="mt-6">
          {result ? (
            <>
              <FitResult outcome={result} onEdit={() => go("interests")} informational={informational} />
              <h3 className="font-display mt-8 text-lg font-medium tracking-tight">Your answers</h3>
            </>
          ) : (
            <p className="font-display text-xl font-medium tracking-tight">
              {doneCount === FIT_QUESTIONS.length ? "Thank you. Your answers are with Spaarke." : "Your answers so far"}
            </p>
          )}
          <dl className="mt-4 grid gap-2 text-[15px]">
            {FIT_QUESTIONS.map((q) => {
              const v = answers[q];
              const shown = Array.isArray(v) ? v.map((o) => optionLabel(texts, q, o)).join(", ") : v ? optionLabel(texts, q, v) : "";
              return (
                <div key={q} className="grid gap-0.5 sm:grid-cols-[9rem_1fr] sm:gap-4">
                  <dt className="text-fg font-medium">{NAMES[q]}</dt>
                  <dd className={shown ? "text-fg-mid" : "text-fg-low"}>
                    {shown || (
                      <button type="button" onClick={() => go(q)} className={QUIET}>
                        Not answered yet
                      </button>
                    )}
                  </dd>
                </div>
              );
            })}
            {answers.comments && (
              <div className="grid gap-0.5 sm:grid-cols-[9rem_1fr] sm:gap-4">
                <dt className="text-fg font-medium">Comments</dt>
                <dd className="text-fg-mid whitespace-pre-line">{answers.comments}</dd>
              </div>
            )}
          </dl>
          <p className="text-fg-low mt-4 text-[13px]">Only you and Spaarke see these answers. Others with access to your workspace answer for themselves.</p>
          {!result && (
          <div className="mt-5 flex flex-wrap items-center gap-4">
            {!informational && (answers.thesis === "yes" || answers.thesis === "possibly") && (
              <Link href="/investor/meet" className="inline-flex min-h-12 items-center rounded-full bg-[#4060DC] px-6 text-sm font-medium text-white">
                Let&rsquo;s have a conversation
              </Link>
            )}
            <button type="button" onClick={() => go(firstUnanswered(answers) ?? "interests")} className={SECONDARY}>
              Edit answers
            </button>
          </div>
          )}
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
