"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import ReCAPTCHA from "react-google-recaptcha";
import InlineAlert from "@/components/InlineAlert";
import { Button } from "@/components/primitives";
import { inputBase, inputBorder, labelClass } from "@/components/meet/shared";

const ERRORS: Record<string, string> = {
  NAME: "Please enter your name.",
  INVALID: "Please check the email address.",
  PERSONAL_EMAIL: "Please use your work email address, not a personal one.",
  SHARED_ADDRESS: "Please use your own work email address, not a shared one.",
  DAILY_LIMIT: "Several people have asked from this invitation today. Please try again tomorrow, or email ralph.schroeder@spaarke.com.",
  EXPIRED: "This form has expired. Please open the link in the invitation again.",
  RATE_LIMITED: "Too many tries from this connection. Please wait a minute and try again.",
  CAPTCHA_FAILED:
    "We could not run the reCAPTCHA check. Browser extensions and privacy tools sometimes block it. Try another browser, or email ralph.schroeder@spaarke.com.",
  UNAVAILABLE: "This is not available right now. Please try again shortly.",
};

/**
 * Ask for your own access from a shared inbox's link (investor raise FR-27).
 * The answer is one of two messages: check your inbox, or sent for approval.
 */
export function ClaimForm({ recaptchaSiteKey, domain }: { recaptchaSiteKey: string; domain: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [hp, setHp] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<null | { outcome: "sent" | "pending"; email: string }>(null);
  const [submitting, setSubmitting] = useState(false);
  const recaptchaRef = useRef<ReCAPTCHA>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) return setError(ERRORS.NAME);
    if (!email.trim()) return setError(ERRORS.INVALID);
    setError("");
    setSubmitting(true);
    let captchaToken = "";
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.reset();
        captchaToken = (await recaptchaRef.current.executeAsync()) ?? "";
      } catch {
        captchaToken = "";
      }
      if (!captchaToken) {
        setSubmitting(false);
        setError(ERRORS.CAPTCHA_FAILED);
        return;
      }
    }
    try {
      const res = await fetch("/api/investor/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), hp, captchaToken }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; outcome?: "sent" | "pending" };
      if (!res.ok || !data.ok) {
        setError(ERRORS[data.error ?? ""] ?? ERRORS.UNAVAILABLE);
        return;
      }
      setDone({ outcome: data.outcome === "pending" ? "pending" : "sent", email: email.trim() });
    } catch {
      setError(ERRORS.UNAVAILABLE);
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div role="status" className="max-w-md rounded-lg border border-line bg-white p-5">
        {done.outcome === "sent" ? (
          <>
            <p className="font-medium">Check your inbox.</p>
            <p className="text-fg-mid mt-2 text-sm leading-relaxed">
              We sent your personal link to {done.email}. It opens your own page, and you can use it again at any time.
            </p>
          </>
        ) : (
          <>
            <p className="font-medium">Thank you. Your request has been sent for approval.</p>
            <p className="text-fg-mid mt-2 text-sm leading-relaxed">
              Ralph will review it, and if it is approved you will receive your personal link at {done.email}.
            </p>
          </>
        )}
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
          <label htmlFor="claim-name" className={labelClass}>
            Your name
          </label>
          <input
            id="claim-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${inputBase} ${inputBorder(false)}`}
          />
        </div>
        <div className="w-full">
          <label htmlFor="claim-email" className={labelClass}>
            Your work email
          </label>
          <input
            id="claim-email"
            type="email"
            autoComplete="email"
            placeholder={`you@${domain}`}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${inputBase} ${inputBorder(false)}`}
          />
        </div>
        <Button variant="primary" type="submit" disabled={submitting} arrow={!submitting}>
          {submitting ? "Sending…" : "Send my link"}
        </Button>
      </div>

      {/* Honeypot: hidden from people and assistive technology. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="claim-website">Website</label>
        <input id="claim-website" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
      </div>

      <p className="text-fg-low mt-5 text-xs leading-relaxed">
        See our{" "}
        <Link href="/privacy#investor-pages" className="underline underline-offset-2">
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
      {recaptchaSiteKey ? <ReCAPTCHA ref={recaptchaRef} sitekey={recaptchaSiteKey} size="invisible" /> : null}
    </form>
  );
}
