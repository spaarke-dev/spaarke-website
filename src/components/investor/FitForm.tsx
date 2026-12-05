"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { investorCall } from "./client";

type Answer = "yes" | "possibly" | "no";

const OPTIONS: { value: Answer; label: string }[] = [
  { value: "yes", label: "Yes, it fits" },
  { value: "possibly", label: "Possibly, I'd like to talk it through" },
  { value: "no", label: "Not at this level" },
];

/**
 * The fit question (investor raise FR-11): three answers and an optional
 * note. The latest answer counts; they can change it at any time.
 */
export function FitForm({ initial }: { initial?: { answer: Answer; note?: string; at?: string } }) {
  const router = useRouter();
  const id = useId();
  const [answer, setAnswer] = useState<Answer | "">(initial?.answer ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [saved, setSaved] = useState<Answer | "">(initial?.answer ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!answer) {
      setError("Pick one of the three answers.");
      return;
    }
    setBusy(true);
    setError("");
    setStatus("");
    const r = await investorCall("/api/investor/fit", { body: { answer, note } });
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setSaved(answer);
    setStatus("Thank you. Your answer is saved, and you can change it at any time.");
    router.refresh();
  }

  return (
    <form onSubmit={save} className="border-line mt-8 rounded-2xl border bg-white p-6 sm:p-7" noValidate>
      <fieldset>
        <legend className="font-display text-xl font-medium tracking-tight">Does this round fit what you are looking for?</legend>
        <div className="mt-4 flex flex-col gap-2.5">
          {OPTIONS.map((o) => (
            <label
              key={o.value}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-[15px] ${
                answer === o.value ? "border-[#4060DC] bg-[#4060DC]/[0.06]" : "border-line hover:border-black/30"
              }`}
            >
              <input
                type="radio"
                name={`${id}-fit`}
                value={o.value}
                checked={answer === o.value}
                onChange={() => setAnswer(o.value)}
                className="h-4 w-4 accent-[#4060DC]"
              />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label htmlFor={`${id}-note`} className="mt-5 block text-sm font-medium">
        A note for Ralph <span className="text-fg-low font-normal">(optional)</span>
      </label>
      <textarea
        id={`${id}-note`}
        value={note}
        maxLength={1000}
        rows={3}
        onChange={(e) => setNote(e.target.value)}
        className="border-line-strong mt-2 w-full rounded-lg border bg-white px-3 py-2 text-sm"
      />
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy} className="bg-fg inline-flex min-h-12 items-center rounded-full px-6 text-sm font-medium text-white disabled:opacity-50">
          {saved ? "Update my answer" : "Save my answer"}
        </button>
        {saved === "possibly" && (
          <a href="#book" className="text-cta-blue text-sm font-medium underline underline-offset-4">
            Book a call to talk it through
          </a>
        )}
      </div>
      <p aria-live="polite" className="text-fg-mid mt-3 text-sm">
        {status}
      </p>
      {error && (
        <p role="alert" className="mt-1 text-sm text-[#b42318]">
          {error}
        </p>
      )}
    </form>
  );
}
