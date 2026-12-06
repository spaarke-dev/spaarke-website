"use client";

import { useRef, useState, type RefObject } from "react";
import Link from "next/link";
import ReCAPTCHA from "react-google-recaptcha";
import InlineAlert from "@/components/InlineAlert";
import { Button } from "@/components/primitives";
import { inputBase, inputBorder, labelClass } from "@/components/meet/shared";

const ERRORS: Record<string, string> = {
  NAME: "Please enter your name.",
  INVALID: "Please check the email address.",
  RATE_LIMITED: "Too many tries from this connection. Please wait a minute and try again.",
  CAPTCHA_FAILED:
    "We could not run the reCAPTCHA check. Browser extensions and privacy tools sometimes block it. Try another browser, or email ralph.schroeder@spaarke.com.",
  UNAVAILABLE: "This is not available right now. Please try again shortly.",
};

/** Run the invisible reCAPTCHA when the page has one. "" means it failed; null means there is none. */
async function captcha(ref: RefObject<ReCAPTCHA | null>): Promise<string | null> {
  if (!ref.current) return null;
  try {
    ref.current.reset();
    return (await ref.current.executeAsync()) ?? "";
  } catch {
    return "";
  }
}

async function post(url: string, body: Record<string, unknown>): Promise<string> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    return res.ok && data.ok ? "" : (ERRORS[data.error ?? ""] ?? ERRORS.UNAVAILABLE);
  } catch {
    return ERRORS.UNAVAILABLE;
  }
}

function Honeypot({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label htmlFor={id}>Website</label>
      <input id={id} tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/**
 * "Email me a link" (investor raise FR-28): the main way in without the
 * invitation at hand. Every address gets the same answer here; what arrives
 * in the inbox depends on whether it has access.
 */
export function EmailLinkForm({ recaptchaSiteKey }: { recaptchaSiteKey: string }) {
  const [email, setEmail] = useState("");
  const [hp, setHp] = useState("");
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<ReCAPTCHA>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const address = email.trim();
    if (!address || !address.includes("@")) return setError(ERRORS.INVALID);
    setError("");
    setBusy(true);
    const token = await captcha(ref);
    if (token === "") {
      setBusy(false);
      return setError(ERRORS.CAPTCHA_FAILED);
    }
    const problem = await post("/api/investor/link", { email: address, hp, captchaToken: token ?? "" });
    setBusy(false);
    if (problem) return setError(problem);
    setSentTo(address);
  }

  if (sentTo) {
    return (
      <div className="border-line max-w-md rounded-2xl border bg-white p-5" role="status">
        <p className="text-[17px] font-semibold">Check your email</p>
        <p className="text-fg-mid mt-2 text-[15px] leading-relaxed">
          We sent a message to <span className="text-fg font-medium [overflow-wrap:anywhere]">{sentTo}</span>. It usually arrives within a
          minute. If it doesn&rsquo;t, check your junk folder.
        </p>
        <button
          type="button"
          onClick={() => {
            setSentTo("");
            setEmail("");
          }}
          className="text-cta-blue mt-4 text-sm font-medium underline-offset-4 hover:underline"
        >
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-md">
      {error ? (
        <div className="mb-5">
          <InlineAlert variant="error" message={error} />
        </div>
      ) : null}
      <div className="flex flex-col items-start gap-5">
        <div className="w-full">
          <label htmlFor="inv-link-email" className={labelClass}>
            Your email
          </label>
          <input
            id="inv-link-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${inputBase} ${inputBorder(false)}`}
          />
        </div>
        <Button variant="primary" type="submit" disabled={busy} arrow={!busy}>
          {busy ? "Sending…" : "Email me a link"}
        </Button>
      </div>
      <Honeypot id="inv-link-website" value={hp} onChange={setHp} />
      {recaptchaSiteKey ? <ReCAPTCHA ref={ref} sitekey={recaptchaSiteKey} size="invisible" /> : null}
    </form>
  );
}

/**
 * Request access (investor raise FR-30), for someone who was forwarded the
 * page or heard about the round. The same thanks whatever happens next: a
 * member gets their link, someone at an invited firm their own, and anyone
 * else waits for Ralph.
 */
export function RequestAccessForm({ recaptchaSiteKey }: { recaptchaSiteKey: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [firm, setFirm] = useState("");
  const [note, setNote] = useState("");
  const [hp, setHp] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<ReCAPTCHA>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) return setError(ERRORS.NAME);
    if (!email.trim() || !email.includes("@")) return setError(ERRORS.INVALID);
    setError("");
    setBusy(true);
    const token = await captcha(ref);
    if (token === "") {
      setBusy(false);
      return setError(ERRORS.CAPTCHA_FAILED);
    }
    const problem = await post("/api/investor/request", {
      name: name.trim(),
      email: email.trim(),
      firm: firm.trim(),
      note: note.trim(),
      hp,
      captchaToken: token ?? "",
    });
    setBusy(false);
    if (problem) return setError(problem);
    setDone(true);
  }

  if (done) {
    return (
      <div className="border-line max-w-md rounded-2xl border bg-white p-5" role="status">
        <p className="text-[17px] font-semibold">Thank you</p>
        <p className="text-fg-mid mt-2 text-[15px] leading-relaxed">We have your request, and you will hear from us by email.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-md">
      {error ? (
        <div className="mb-5">
          <InlineAlert variant="error" message={error} />
        </div>
      ) : null}
      <div className="flex flex-col items-start gap-5">
        <div className="w-full">
          <label htmlFor="inv-req-name" className={labelClass}>
            Name
          </label>
          <input id="inv-req-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={`${inputBase} ${inputBorder(false)}`} />
        </div>
        <div className="w-full">
          <label htmlFor="inv-req-email" className={labelClass}>
            Email
          </label>
          <input
            id="inv-req-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${inputBase} ${inputBorder(false)}`}
          />
        </div>
        <div className="w-full">
          <label htmlFor="inv-req-firm" className={labelClass}>
            Firm or fund <span className="text-fg-low font-normal">(optional)</span>
          </label>
          <input
            id="inv-req-firm"
            autoComplete="organization"
            maxLength={160}
            value={firm}
            onChange={(e) => setFirm(e.target.value)}
            className={`${inputBase} ${inputBorder(false)}`}
          />
        </div>
        <div className="w-full">
          <label htmlFor="inv-req-note" className={labelClass}>
            Anything we should know? <span className="text-fg-low font-normal">(optional)</span>
          </label>
          <textarea
            id="inv-req-note"
            rows={3}
            maxLength={1000}
            placeholder="For example, who shared this page with you."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={`${inputBase} ${inputBorder(false)} min-h-24 py-2.5`}
          />
        </div>
        <Button variant="outline" type="submit" disabled={busy} arrow={!busy}>
          {busy ? "Sending…" : "Request access"}
        </Button>
      </div>
      <Honeypot id="inv-req-website" value={hp} onChange={setHp} />
      {recaptchaSiteKey ? <ReCAPTCHA ref={ref} sitekey={recaptchaSiteKey} size="invisible" /> : null}
    </form>
  );
}

/** The privacy and reCAPTCHA note, once for the page's forms. */
export function SignInFootnote() {
  return (
    <p className="text-fg-low text-xs leading-relaxed">
      See our{" "}
      <Link href="/privacy" className="underline underline-offset-2">
        privacy policy
      </Link>
      . This site is protected by reCAPTCHA and the Google{" "}
      <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline">
        Privacy Policy
      </a>{" "}
      and{" "}
      <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer" className="underline">
        Terms of Service
      </a>{" "}
      apply.
    </p>
  );
}
