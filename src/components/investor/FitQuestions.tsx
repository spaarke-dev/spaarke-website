"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { investorCall } from "./client";
import { FitResult } from "./FitResult";
import type { FitOutcome } from "@/lib/engagement/fit-outcome";
import {
  COMMENTS_MAX,
  FIT_OPTIONS,
  FIT_QUESTIONS,
  FIT_STEPS,
  MULTI_QUESTIONS,
  QUESTION_NAMES,
  STEP_NAMES,
  STEP_QUESTIONS,
  firstUnanswered,
  optionLabel,
  stepAnswered,
  toggleMulti,
  type FitAnswers,
  type FitQuestion,
  type FitStep,
} from "@/lib/market/investor-answers";

type Screen = FitStep | "review";
const SCREENS: Screen[] = [...FIT_STEPS, "review"];

const OPTION = "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-[16px] leading-snug";
const optionTone = (on: boolean) => (on ? "border-[#4060DC] bg-[#4060DC]/[0.06]" : "border-line hover:border-black/30");
const PRIMARY = "bg-fg inline-flex min-h-12 items-center rounded-full px-6 text-sm font-medium text-white disabled:opacity-40";
const SECONDARY = "border-line-strong text-fg inline-flex min-h-12 items-center rounded-full border px-5 text-sm font-medium hover:border-black";
const QUIET = "text-fg-mid text-sm underline underline-offset-4 hover:text-black";

/** Questions whose options are long sentences: one column. */
const ONE_COLUMN: readonly FitQuestion[] = ["model", "growth", "next"];

/**
 * The Investment Fit questionnaire (Engagement Method FR-23; question set v2,
 * Ralph's brief 2026-12-16): six steps, one at a time. Each answer saves the
 * moment it is given, so the person can stop and come back, on this device
 * or another, where they left off. Never required: every step can be
 * skipped and nothing else waits on it.
 */
export function FitQuestions({
  initial,
  initialOutcome,
  texts,
  informational = false,
  stayConnected = false,
}: {
  initial: FitAnswers;
  initialOutcome: FitOutcome | null;
  texts: Record<string, string>;
  /** The informational view (FR-26): answers stay, with no prompt to meet about the round. */
  informational?: boolean;
  /** Whether they already asked, from the result, to stay connected. */
  stayConnected?: boolean;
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
    // The thesis sets the fit answer, which moves the progress card; the rest is private to this view.
    if ("question" in body && body.question === "interests") router.refresh();
    return true;
  }

  function choose(q: FitQuestion, option: string) {
    if (MULTI_QUESTIONS.includes(q)) {
      const value = toggleMulti(q, (answers[q] as string[] | undefined) ?? [], option);
      void save({ question: q, value }, { ...answers, [q]: value });
      return;
    }
    if (answers[q] === option) return;
    void save({ question: q, value: option }, { ...answers, [q]: option });
  }

  async function finish() {
    const text = comments.trim();
    if (text === (answers.comments ?? "")) return next();
    if (await save({ comments: text }, { ...answers, comments: text || undefined })) next();
  }

  // A render function, not a component: a component declared here would remount its inputs on every save.
  function question(q: FitQuestion, sub: boolean) {
    const many = MULTI_QUESTIONS.includes(q);
    const hint = texts[`${q}.hint`];
    return (
      <fieldset key={q} className={sub ? "mt-6" : ""} aria-describedby={hint ? `${id}-${q}-hint` : undefined}>
        <legend className={sub ? "text-[17px] font-semibold" : "font-display text-[22px] leading-snug font-medium tracking-tight"}>{texts[q]}</legend>
        {hint && (
          <p id={`${id}-${q}-hint`} className="text-fg-mid mt-2 max-w-prose text-[16px] leading-relaxed">
            {hint}
          </p>
        )}
        <div className={`mt-4 grid gap-2.5 ${ONE_COLUMN.includes(q) ? "" : "sm:grid-cols-2"}`}>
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
                  className="h-4 w-4 shrink-0 accent-[#4060DC]"
                />
                {optionLabel(texts, q, o)}
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  }

  const step = screen === "review" ? null : screen;
  const commentsChanged = comments.trim() !== (answers.comments ?? "");

  return (
    <div id="questions" className="border-line mt-6 scroll-mt-6 rounded-2xl border bg-white p-6 sm:p-8">
      <h2 className="font-display text-[26px] font-medium tracking-tight sm:text-[30px]">Shared conviction. Aligned objectives.</h2>
      <div className="text-fg-mid mt-2 max-w-prose space-y-2 text-[16px] leading-relaxed">
        <p>
          We are building a technology-led enterprise designed to transform the business of law. We believe the strongest
          investment relationships are founded on a shared conviction in the opportunity, alignment on how to build enterprise
          value, and a common perspective on growth.
        </p>
        <p>These six questions help us understand your investment interests and where a conversation might be valuable. Participation is entirely optional.</p>
        <p className="text-fg-low text-[14px]">
          Your answers save as you go, and you can change them at any time. Only you and the Spaarke team see them; others with
          access to your workspace answer for themselves.
        </p>
      </div>

      <nav aria-label="Investment Fit steps" className="mt-8">
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {FIT_STEPS.map((s, i) => {
            const on = screen === s;
            const done = stepAnswered(answers, s);
            return (
              <li key={s} className="flex">
                <button
                  type="button"
                  onClick={() => go(s)}
                  aria-current={on ? "step" : undefined}
                  className={[
                    "inline-flex min-h-10 w-full items-center gap-2 rounded-full border px-3 text-sm font-medium whitespace-nowrap",
                    on ? "border-[#4060DC] bg-[#4060DC] text-white" : done ? "border-line text-fg" : "border-line text-fg-mid hover:border-black/30",
                  ].join(" ")}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${on ? "bg-white/20" : done ? "bg-fg text-white" : "border border-black/25"}`}
                  >
                    {done && !on ? "✓" : i + 1}
                  </span>
                  {STEP_NAMES[s]}
                  <span className="sr-only">{done ? ", answered" : ", not answered"}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {step && (
        <div className="border-line mt-8 border-t pt-8">
          {step === "profile" ? (
            <>
              <p className="font-display text-[22px] leading-snug font-medium tracking-tight">{texts.profile}</p>
              {question("stage", true)}
              {question("size", true)}
              <p className="mt-4 rounded-lg bg-[#4060DC]/[0.06] px-3 py-2 text-[15px]">{texts["profile.hint"]}</p>
            </>
          ) : (
            STEP_QUESTIONS[step].map((q) => question(q, false))
          )}

          {step === "next" && (
            <div className="mt-6">
              <label htmlFor={`${id}-comments`} className="block text-[17px] font-semibold">
                {texts.comments} <span className="text-fg-low text-[15px] font-normal">(optional)</span>
              </label>
              <p className="text-fg-mid mt-1 text-[15px]">{texts["comments.hint"]}</p>
              <textarea
                id={`${id}-comments`}
                value={comments}
                maxLength={COMMENTS_MAX}
                rows={3}
                onChange={(e) => setComments(e.target.value)}
                className="border-line-strong mt-3 w-full rounded-lg border bg-white px-3 py-2 text-[16px]"
              />
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-end gap-x-4 gap-y-3">
            <p aria-live="polite" className="text-fg-low mr-auto text-sm">
              {busy ? "Saving…" : saved ? "Saved" : ""}
            </p>
            {n > 0 && (
              <button type="button" onClick={back} className={SECONDARY}>
                Back
              </button>
            )}
            {step === "next" ? (
              <button type="button" disabled={busy} onClick={() => void finish()} className={PRIMARY}>
                {commentsChanged ? "Save and complete" : "Complete Investment Fit"}
              </button>
            ) : (
              <button type="button" disabled={busy} onClick={next} className={PRIMARY}>
                {stepAnswered(answers, step) ? "Next" : "Skip for now"}
              </button>
            )}
          </div>
        </div>
      )}

      {screen === "review" && (
        <div className="border-line mt-8 border-t pt-8">
          {result ? (
            <>
              <FitResult outcome={result} onEdit={() => go("thesis")} informational={informational} stayConnected={stayConnected} />
              <h3 className="font-display mt-8 text-lg font-medium tracking-tight">Your answers</h3>
            </>
          ) : (
            <p className="font-display text-xl font-medium tracking-tight">Your answers so far</p>
          )}
          <dl className="mt-4 grid gap-2 text-[15px]">
            {FIT_QUESTIONS.map((q) => {
              const v = answers[q];
              const shown = Array.isArray(v) ? v.map((o) => optionLabel(texts, q, o)).join("; ") : v ? optionLabel(texts, q, v) : "";
              const s = FIT_STEPS.find((x) => STEP_QUESTIONS[x].includes(q))!;
              return (
                <div key={q} className="grid gap-0.5 sm:grid-cols-[10rem_1fr] sm:gap-4">
                  <dt className="text-fg font-medium">{QUESTION_NAMES[q]}</dt>
                  <dd className={shown ? "text-fg-mid" : "text-fg-low"}>
                    {shown || (
                      <button type="button" onClick={() => go(s)} className={QUIET}>
                        Not answered yet
                      </button>
                    )}
                  </dd>
                </div>
              );
            })}
            {answers.comments && (
              <div className="grid gap-0.5 sm:grid-cols-[10rem_1fr] sm:gap-4">
                <dt className="text-fg font-medium">Comments</dt>
                <dd className="text-fg-mid whitespace-pre-line">{answers.comments}</dd>
              </div>
            )}
          </dl>
          {!result && (
            <div className="mt-5 flex flex-wrap items-center justify-end gap-4">
              <button type="button" onClick={() => go(firstUnanswered(answers) ?? "thesis")} className={SECONDARY}>
                Answer the questions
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
