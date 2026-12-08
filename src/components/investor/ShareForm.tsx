"use client";

import { useEffect, useId, useRef, useState } from "react";
import ReCAPTCHA from "react-google-recaptcha";
import { investorCall } from "./client";

const MAX = 5;
const NOTE_MAX = 500;

type Row = { name: string; email: string };
const empty = (): Row => ({ name: "", email: "" });

/**
 * "Share with a colleague" (investor raise FR-14). Up to five people and a
 * note. Every submission gets the same answer, so the form never says who is
 * already a member. "Not you? Get your own access" opens it too (FR-04).
 */
export function ShareForm({ recaptchaSiteKey, sharer }: { recaptchaSiteKey: string; sharer: string }) {
  const id = useId();
  const [rows, setRows] = useState<Row[]>([empty()]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const recaptchaRef = useRef<ReCAPTCHA>(null);
  const firstRef = useRef<HTMLInputElement>(null);

  // "Not you? Get your own access" links to #share-self: open with the cursor in the first name box.
  useEffect(() => {
    const focusIfAsked = () => {
      if (window.location.hash === "#share-self") {
        document.getElementById("share")?.scrollIntoView({ behavior: "smooth", block: "start" });
        firstRef.current?.focus({ preventScroll: true });
      }
    };
    focusIfAsked();
    window.addEventListener("hashchange", focusIfAsked);
    return () => window.removeEventListener("hashchange", focusIfAsked);
  }, []);

  function setRow(i: number, field: keyof Row, value: string) {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [field]: value } : r)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const people = rows.filter((r) => r.name.trim() || r.email.trim());
    if (!people.length) {
      setError("Add at least one person.");
      return;
    }
    setBusy(true);
    setError("");
    let captchaToken = "";
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.reset();
        captchaToken = (await recaptchaRef.current.executeAsync()) ?? "";
      } catch {
        captchaToken = "";
      }
    }
    const r = await investorCall<{ message: string }>("/api/investor/share", { body: { people, note, captchaToken } });
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setDone(r.message);
    setRows([empty()]);
    setNote("");
  }

  const field = "mt-1.5 w-full rounded-lg border border-white/25 bg-white/[0.06] px-3 py-2.5 text-[15px] text-white placeholder:text-white/40";

  return (
    <div className="mt-6 rounded-2xl bg-[#0a0a0a] p-6 text-white sm:p-8">
      {done ? (
        <div aria-live="polite">
          <p className="text-lg font-medium">{done}</p>
          <button type="button" onClick={() => setDone("")} className="mt-4 text-sm text-white/80 underline underline-offset-4 hover:text-white">
            Share with someone else
          </button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <p className="text-[15px] leading-relaxed text-white/75">
            Each person gets their own link and code by email, from Ralph, saying that {sharer} shared this page. Please do not forward your own link.
          </p>
          <fieldset className="mt-6">
            <legend className="sr-only">People to share with</legend>
            <div className="flex flex-col gap-4">
              {rows.map((r, i) => (
                <div key={i} className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor={`${id}-n${i}`} className="text-sm font-medium text-white/85">
                      Name{rows.length > 1 ? ` ${i + 1}` : ""}
                    </label>
                    <input
                      id={`${id}-n${i}`}
                      ref={i === 0 ? firstRef : undefined}
                      value={r.name}
                      maxLength={120}
                      autoComplete="off"
                      onChange={(e) => setRow(i, "name", e.target.value)}
                      className={field}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${id}-e${i}`} className="text-sm font-medium text-white/85">
                      Work email{rows.length > 1 ? ` ${i + 1}` : ""}
                    </label>
                    <input
                      id={`${id}-e${i}`}
                      type="email"
                      value={r.email}
                      maxLength={254}
                      autoComplete="off"
                      onChange={(e) => setRow(i, "email", e.target.value)}
                      className={field}
                    />
                  </div>
                </div>
              ))}
            </div>
          </fieldset>
          <div className="mt-3 flex flex-wrap gap-4">
            {rows.length < MAX && (
              <button type="button" onClick={() => setRows((rs) => [...rs, empty()])} className="text-sm text-white/85 underline underline-offset-4 hover:text-white">
                Add another person
              </button>
            )}
            {rows.length > 1 && (
              <button type="button" onClick={() => setRows((rs) => rs.slice(0, -1))} className="text-sm text-white/60 underline underline-offset-4 hover:text-white">
                Remove the last one
              </button>
            )}
          </div>
          <label htmlFor={`${id}-note`} className="mt-6 block text-sm font-medium text-white/85">
            A note <span className="font-normal text-white/55">(optional, included in the email)</span>
          </label>
          <textarea id={`${id}-note`} value={note} maxLength={NOTE_MAX} rows={3} onChange={(e) => setNote(e.target.value)} className={field} />
          <p className="mt-1 text-right text-xs text-white/50">
            {note.length}/{NOTE_MAX}
          </p>
          <button
            type="submit"
            disabled={busy}
            className="mt-4 inline-flex min-h-12 items-center rounded-full bg-white px-6 text-sm font-medium text-[#0a0a0a] hover:bg-white/90 disabled:opacity-50"
          >
            {busy ? "Sending…" : "Send the invitations"}
          </button>
          {error && (
            <p role="alert" className="mt-3 text-sm text-[#ffb4a8]">
              {error}
            </p>
          )}
          {recaptchaSiteKey ? <ReCAPTCHA ref={recaptchaRef} sitekey={recaptchaSiteKey} size="invisible" /> : null}
        </form>
      )}
    </div>
  );
}
