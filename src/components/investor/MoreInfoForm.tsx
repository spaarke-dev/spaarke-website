"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { investorCall } from "./client";

/** "Want to go deeper?" (investor raise FR-12): a request Ralph answers by email. */
export function MoreInfoForm({ sentBefore }: { sentBefore: number }) {
  const router = useRouter();
  const id = useId();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) {
      setError("Say what you would like to know.");
      return;
    }
    setBusy(true);
    setError("");
    const r = await investorCall("/api/investor/more-info", { body: { text } });
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setSent(true);
    setText("");
    router.refresh();
  }

  return (
    <div id="more" className="mt-8 scroll-mt-6 rounded-2xl bg-[#f0f0ec] p-6 sm:p-7">
      <h3 className="text-lg font-semibold">Want to go deeper?</h3>
      <p className="text-fg-mid mt-2 text-[15px] leading-relaxed">
        Ask for financials, the data room, references or anything else. Ralph replies by email.
      </p>
      {sent ? (
        <p aria-live="polite" className="mt-4 text-[15px] font-medium">
          Thank you. Ralph will reply by email.{" "}
          <button type="button" className="text-cta-blue font-normal underline underline-offset-4" onClick={() => setSent(false)}>
            Ask for something else
          </button>
        </p>
      ) : (
        <form onSubmit={send} noValidate>
          <label htmlFor={`${id}-text`} className="mt-4 block text-sm font-medium">
            What would you like?
          </label>
          <textarea
            id={`${id}-text`}
            value={text}
            maxLength={2000}
            rows={3}
            onChange={(e) => setText(e.target.value)}
            className="border-line-strong mt-2 w-full rounded-lg border bg-white px-3 py-2 text-sm"
          />
          <button type="submit" disabled={busy} className="bg-fg mt-3 inline-flex min-h-12 items-center rounded-full px-6 text-sm font-medium text-white disabled:opacity-50">
            Send the request
          </button>
          {sentBefore > 0 && <p className="text-fg-low mt-3 text-sm">You have sent {sentBefore === 1 ? "one request" : `${sentBefore} requests`} so far.</p>}
          {error && (
            <p role="alert" className="mt-2 text-sm text-[#b42318]">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
