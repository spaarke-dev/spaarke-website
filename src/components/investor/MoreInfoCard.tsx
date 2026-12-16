"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { investorCall } from "./client";
import { HELP_ITEMS, HELP_LABELS, type HelpItem } from "@/lib/market/investor-answers";

const OPTION = "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-[15px]";
const optionTone = (on: boolean) => (on ? "border-[#4060DC] bg-[#4060DC]/[0.06]" : "border-line hover:border-black/30");

/**
 * "Have a question?" (investor raise FR-12): the items chosen and an
 * optional note go to Ralph as a "more information" request, and he replies
 * by email. Beside the Investment Fit questions, folded until opened
 * (Ralph, 2026-12-16).
 */
export function MoreInfoCard({ sentBefore }: { sentBefore: number }) {
  const router = useRouter();
  const [wants, setWants] = useState<HelpItem[]>([]);
  const [ask, setAsk] = useState("");
  const [sent, setSent] = useState(sentBefore);
  const [justSent, setJustSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);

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
    setJustSent(true);
    setWants([]);
    setAsk("");
    router.refresh();
  }

  return (
    <section id="more" aria-labelledby="more-h" className="border-line mt-6 scroll-mt-6 rounded-2xl border bg-white p-6 sm:p-8">
      <h2 id="more-h" className="font-display text-xl font-medium tracking-tight">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="more-body"
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-4 text-left"
        >
          Have a question?
          <svg aria-hidden="true" viewBox="0 0 20 20" className={`h-5 w-5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M5 7.5l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </h2>
      <p className="text-fg-mid mt-1 text-[16px]">What would help you better understand the Spaarke investment opportunity?</p>
      <div id="more-body" hidden={!open}>
      <p className="text-fg-mid mt-4 text-[15px]">Choose any. Ralph replies by email.</p>
      <fieldset className="mt-4">
        <legend className="sr-only">What would help</legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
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
      </fieldset>
      <label htmlFor="more-ask" className="mt-5 block text-sm font-medium">
        Anything else <span className="text-fg-low font-normal">(optional)</span>
      </label>
      <textarea
        id="more-ask"
        value={ask}
        maxLength={2000}
        rows={2}
        onChange={(e) => setAsk(e.target.value)}
        className="border-line-strong mt-2 w-full rounded-lg border bg-white px-3 py-2 text-sm"
      />
      <div className="mt-5 flex flex-wrap items-center gap-5">
        <button
          type="button"
          disabled={busy || (wants.length === 0 && !ask.trim())}
          onClick={() => void send()}
          className="bg-fg inline-flex min-h-12 items-center rounded-full px-6 text-sm font-medium text-white disabled:opacity-40"
        >
          Send to Ralph
        </button>
        <p aria-live="polite" className="text-fg-low text-sm">
          {justSent ? "Your request is with Ralph, who will reply by email." : sent > 0 ? `You have sent ${sent === 1 ? "one request" : `${sent} requests`} so far.` : ""}
        </p>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-[#b42318]">
          {error}
        </p>
      )}
      </div>
    </section>
  );
}
