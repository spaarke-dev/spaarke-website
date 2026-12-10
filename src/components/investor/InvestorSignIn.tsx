"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import ReCAPTCHA from "react-google-recaptcha";
import InlineAlert from "@/components/InlineAlert";
import { Button } from "@/components/primitives";
import { inputBase, inputBorder, labelClass } from "@/components/meet/shared";

const ERRORS: Record<string, string> = {
  NO_MATCH: "That email and code do not match. Check the invitation email and try again.",
  RATE_LIMITED: "Too many tries from this connection. Please wait a minute and try again.",
  CAPTCHA_FAILED:
    "We could not run the reCAPTCHA check. Browser extensions and privacy tools sometimes block it. Try another browser, or email ralph.schroeder@spaarke.com.",
  UNAVAILABLE: "Sign-in is not available right now. Please try again shortly.",
};

/**
 * Email and code (investor raise FR-03), now the fallback under "Email me a
 * link" (FR-28). A failure says only that the pair did not match. On success
 * the page reloads with the session.
 */
export function InvestorSignIn({
  recaptchaSiteKey,
  unknownLink,
  footnote = true,
}: {
  recaptchaSiteKey: string;
  unknownLink: boolean;
  /** The privacy and reCAPTCHA note; off where the page shows it once for all its forms. */
  footnote?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [hp, setHp] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const recaptchaRef = useRef<ReCAPTCHA>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim() || !code.trim()) {
      setError(ERRORS.NO_MATCH);
      return;
    }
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
      const res = await fetch("/api/investor/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: code.trim(), hp, captchaToken }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(ERRORS[data.error ?? ""] ?? ERRORS.UNAVAILABLE);
        return;
      }
      // A deep link (/investor/thesis) opens that view once signed in.
      const here = window.location.pathname;
      window.location.replace(/^\/investor(\/[a-z-]+)?$/.test(here) ? here : "/investor");
    } catch {
      setError(ERRORS.UNAVAILABLE);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-md">
      {unknownLink ? (
        <p className="text-fg-mid mb-5 text-sm">
          That link is not active. Enter the email and code from your invitation instead.
        </p>
      ) : null}
      {error ? (
        <div className="mb-5">
          <InlineAlert variant="error" message={error} />
        </div>
      ) : null}
      <div className="flex flex-col items-start gap-5">
        <div className="w-full">
          <label htmlFor="inv-email" className={labelClass}>
            Email
          </label>
          <input
            id="inv-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${inputBase} ${inputBorder(false)}`}
          />
        </div>
        <div className="w-full">
          <label htmlFor="inv-code" className={labelClass}>
            Code
          </label>
          <input
            id="inv-code"
            type="text"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className={`${inputBase} ${inputBorder(false)} font-mono`}
          />
        </div>
        <Button variant="primary" type="submit" disabled={submitting} arrow={!submitting}>
          {submitting ? "Checking…" : "Open my page"}
        </Button>
      </div>

      {/* Honeypot: hidden from people and assistive technology. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="inv-website">Website</label>
        <input id="inv-website" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
      </div>

      {footnote && (
        <p className="text-fg-low mt-5 text-xs leading-relaxed">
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
      )}
      {recaptchaSiteKey ? <ReCAPTCHA ref={recaptchaRef} sitekey={recaptchaSiteKey} size="invisible" /> : null}
    </form>
  );
}
