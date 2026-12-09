"use client";

import { useState, useRef } from "react";
import ReCAPTCHA from "react-google-recaptcha";
import { Button } from "@/components/primitives";
import { HoorayConfetti } from "@/components/HoorayConfetti";
import InlineAlert from "@/components/InlineAlert";
import { previousRoute, submissionProps } from "@/lib/attribution";
import { track } from "@/lib/analytics";
import Link from "next/link";
import {
  DESIGN_PARTNER_REASON,
  INVESTOR_REASON,
  INVESTOR_REQUEST_HREF,
  MESSAGE_RULE,
  QUALIFYING_KEYS,
  VALID_REASONS,
  cleanAudience,
  cleanEntry,
  reasonKey,
} from "@/lib/contact";
import { lastNodeAction } from "@/lib/nodes";


/** The visitor's own Law Firm | Corporate choice, if they made one (see SiteAudienceProvider). */
function chosenAudience() {
  try {
    return cleanAudience(window.localStorage.getItem("spaarke.audience"));
  } catch {
    return undefined;
  }
}

/**
 * The site page the visitor came from. Read from the route trail that
 * AttributionBootstrap keeps, not document.referrer, which only describes the
 * last full page load and is missing or stale after client-side navigation.
 */
function referringPage() {
  return cleanEntry(previousRoute());
}

// Single source of truth, shared with the server-side validator.
const REASON_OPTIONS = ["", ...VALID_REASONS] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FieldErrors {
  name?: string;
  email?: string;
  message?: string;
  reason?: string;
}

function validateLocally(fields: {
  name: string;
  email: string;
  message: string;
  reason: string;
}): FieldErrors | null {
  const errors: FieldErrors = {};

  if (!fields.name.trim() || fields.name.trim().length > 100) {
    errors.name = "Name is required (1-100 characters).";
  }

  const emailTrimmed = fields.email.trim();
  if (
    !emailTrimmed ||
    emailTrimmed.length < 3 ||
    emailTrimmed.length > 254 ||
    !EMAIL_RE.test(emailTrimmed)
  ) {
    errors.email = "A valid email address is required.";
  }

  // The same rule as the server (MESSAGE_RULE): a message, or a reason.
  const message = fields.message.trim();
  if (message.length > 5000 || (!message && !fields.reason)) {
    errors.message = MESSAGE_RULE;
  }

  return Object.keys(errors).length > 0 ? errors : null;
}

type FormStatus = "idle" | "submitting" | "success" | "error";

// Both awaits in the submit path used to run unbounded. A hung promise is
// caught by nothing, so the form sat on "Sending…" with no success and no
// error, and a visitor reasonably read the silence as success. Azure Static
// Web Apps cold starts are the usual cause. Bound both.
const RECAPTCHA_TIMEOUT_MS = 15000;
const SUBMIT_TIMEOUT_MS = 25000;

const labelClass =
  "font-mono block text-[11px] font-medium uppercase tracking-[0.18em] text-fg-low";
const inputBase =
  "block w-full border-0 border-b bg-transparent px-0 py-2.5 text-[15px] text-fg placeholder:text-fg-low/70 transition-colors focus:outline-none";
const inputBorder = (hasError: boolean) =>
  hasError
    ? "border-error focus:border-error"
    : "border-line-strong focus:border-cta-blue";

/**
 * `defaultReason` preselects the reason for pages that exist for one kind of
 * request, such as /accelerator. The visitor can still change it, and the
 * value is validated against the same VALID_REASONS list on the server.
 * `entryCta` is the `?from=` key of the link that opened the page; it goes
 * with the submission, with the visitor's audience choice and referring page.
 */
export default function ContactForm({
  recaptchaSiteKey,
  defaultReason = "",
  entryCta,
  linkAudience,
  messagePlaceholder = "A few lines is plenty.",
  submitLabel = "Send message",
}: {
  recaptchaSiteKey: string;
  defaultReason?: (typeof VALID_REASONS)[number] | "";
  entryCta?: string;
  /** The `?audience=` on the link that opened the page; used when the visitor has not chosen one. */
  linkAudience?: "firm" | "corporate";
  messagePlaceholder?: string;
  submitLabel?: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [reason, setReason] = useState<string>(defaultReason);
  const [message, setMessage] = useState("");

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<FormStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const recaptchaRef = useRef<ReCAPTCHA>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    // Capture form-data references synchronously — e.currentTarget
    // becomes null after the first await due to React event pooling,
    // which would make `new FormData(e.currentTarget)` throw a
    // TypeError on the line that reads the honeypot.
    const formData = new FormData(e.currentTarget);
    const hp = (formData.get("hp") as string) ?? "";

    // An investor inquiry never goes through this form (see the reason note).
    if (reason === INVESTOR_REASON) return;

    const localErrors = validateLocally({ name, email, message, reason });
    if (localErrors) {
      setFieldErrors(localErrors);
      return;
    }
    setFieldErrors({});

    setStatus("submitting");
    setErrorMessage("");

    let captchaToken = "";
    try {
      if (recaptchaRef.current) {
        recaptchaRef.current.reset();
        const token = await Promise.race([
          recaptchaRef.current.executeAsync(),
          new Promise<never>((_, reject) => {
            setTimeout(
              () => reject(new Error("RECAPTCHA_TIMEOUT")),
              RECAPTCHA_TIMEOUT_MS,
            );
          }),
        ]);
        captchaToken = token ?? "";
      }
    } catch (err) {
      setStatus("error");
      setErrorMessage(
        "We couldn't verify your reCAPTCHA. Browser extensions, privacy tools, or corporate networks sometimes block this. Try disabling ad-blockers or use a different browser — or email us at contactus@spaarke.com.",
      );
      console.error("[contact] reCAPTCHA error:", err);
      return;
    }

    try {
      const attribution = submissionProps();

      const res = await fetch("/api/contact", {
        method: "POST",
        signal: AbortSignal.timeout(SUBMIT_TIMEOUT_MS),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          company: company.trim(),
          reason: reason || undefined,
          message: message.trim(),
          hp,
          captchaToken,
          attribution,
          audience: chosenAudience() ?? linkAudience,
          entryCta: cleanEntry(entryCta),
          entryPage: referringPage(),
          entryNode: cleanEntry(lastNodeAction()),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        fields?: FieldErrors;
      };

      if (res.status === 429) {
        setStatus("error");
        setErrorMessage("Too many submissions. Please try again later.");
        return;
      }

      if (!res.ok || !data.ok) {
        if (data.error === "VALIDATION_ERROR" && data.fields) {
          const fields = data.fields as FieldErrors;
          setFieldErrors(fields);
          // A field error with nowhere to render is a submission that appears
          // to do nothing at all: no success, no error, no explanation. Surface
          // anything this form cannot show inline.
          const RENDERED = ["name", "email", "message", "reason"];
          const orphaned = Object.entries(data.fields).filter(
            ([k]) => !RENDERED.includes(k),
          );
          if (orphaned.length > 0) {
            setStatus("error");
            setErrorMessage(orphaned.map(([, v]) => String(v)).join(" "));
          } else {
            setStatus("idle");
          }
        } else if (data.error === "CAPTCHA_FAILED") {
          setStatus("error");
          setErrorMessage("CAPTCHA verification failed. Please try again.");
        } else if (res.status >= 500) {
          setStatus("error");
          setErrorMessage(
            "Our servers had a brief hiccup. Please try again in a moment, or email us directly.",
          );
        } else {
          setStatus("error");
          setErrorMessage(
            "Something went wrong. Please try again or email us directly.",
          );
        }
        return;
      }

      track("Contact Submit", attribution);
      const key = reasonKey(reason || undefined);
      if (key && QUALIFYING_KEYS.has(key)) {
        track("Qualification Requested", {
          reason: key,
          node: cleanEntry(lastNodeAction()) ?? "",
          audience: chosenAudience() ?? linkAudience ?? "",
        });
      }
      setStatus("success");
    } catch (err) {
      const timedOut =
        err instanceof DOMException &&
        (err.name === "TimeoutError" || err.name === "AbortError");
      setStatus("error");
      setErrorMessage(
        timedOut
          ? "Your message was not sent. Our server took too long to respond. Please try again, or email us directly at contactus@spaarke.com."
          : "Couldn't reach our server. Check your connection and try again.",
      );
      recaptchaRef.current?.reset();
      console.error("[contact] Network error during submit:", err);
    }
  }

  if (status === "success") {
    return (
      <div className="relative flex min-h-[200px] items-center justify-center text-center">
        <HoorayConfetti />
        <div className="relative z-10">
          <p
            className="font-display text-fg font-medium tracking-tight"
            style={{ fontSize: "clamp(28px, 4vw, 44px)", lineHeight: 1.05 }}
          >
            Thank you!
          </p>
          <p className="text-fg-mid mt-3 text-base md:text-[17px]">
            We&rsquo;ll be in touch ASAP!
          </p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {status === "error" && errorMessage && (
        <div className="mb-6">
          <InlineAlert variant="error" message={errorMessage} />
        </div>
      )}

      {status === "submitting" && (
        <div
          className="text-fg-mid mb-6 text-sm"
          role="status"
          aria-live="polite"
        >
          Sending your message. Please stay on this page until it confirms.
        </div>
      )}

      <div className="space-y-7">
        {/* Name */}
        <div>
          <label htmlFor="contact-name" className={labelClass}>
            Name
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            required
            placeholder="Jane Smith"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={!!fieldErrors.name}
            className={`${inputBase} ${inputBorder(!!fieldErrors.name)}`}
          />
          {fieldErrors.name && (
            <p className="text-error mt-1.5 text-sm" role="alert">
              {fieldErrors.name}
            </p>
          )}
        </div>

        {/* Email */}
        <div>
          <label htmlFor="contact-email" className={labelClass}>
            Email
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            required
            placeholder="jane@firm.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!fieldErrors.email}
            className={`${inputBase} ${inputBorder(!!fieldErrors.email)}`}
          />
          {fieldErrors.email && (
            <p className="text-error mt-1.5 text-sm" role="alert">
              {fieldErrors.email}
            </p>
          )}
        </div>

        {/* Company */}
        <div>
          <label htmlFor="contact-company" className={labelClass}>
            Company
          </label>
          <input
            id="contact-company"
            name="company"
            type="text"
            placeholder="Optional"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            className={`${inputBase} ${inputBorder(false)}`}
          />
        </div>

        {/* Reason */}
        <div>
          <label htmlFor="contact-reason" className={labelClass}>
            Reason for contact
          </label>
          <div className="relative">
            <select
              id="contact-reason"
              name="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={`${inputBase} ${inputBorder(false)} appearance-none pr-8`}
            >
              <option value="">Select a reason</option>
              {REASON_OPTIONS.filter(Boolean).map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <svg
              aria-hidden="true"
              className="text-fg-low pointer-events-none absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                d="M6 9l6 6 6-6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          {fieldErrors.reason && (
            <p className="text-error mt-1.5 text-sm" role="alert">
              {fieldErrors.reason}
            </p>
          )}
          {/* The application asks for what a message here would not, so point
              to it, while still accepting the message from anyone who prefers
              this form. */}
          {reason === DESIGN_PARTNER_REASON && (
            <p className="text-fg-mid mt-2 text-sm">
              <Link href="/design-partners#apply" className="text-cta-blue underline">
                Apply on the design partner page
              </Link>
              , or send a message here.
            </p>
          )}
          {/* Investor access is its own request, kept apart from customer
              inquiries (website strategy revision, 2026-12-08). */}
          {reason === INVESTOR_REASON && (
            <p className="text-fg-mid mt-2 text-sm">
              Investor conversations start on the investor page, where you can request access to the materials.
            </p>
          )}
        </div>

        {/* Message */}
        <div hidden={reason === INVESTOR_REASON}>
          <label htmlFor="contact-message" className={labelClass}>
            Message
          </label>
          <textarea
            id="contact-message"
            name="message"
            rows={4}
            placeholder={messagePlaceholder}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            aria-invalid={!!fieldErrors.message}
            className={`${inputBase} ${inputBorder(!!fieldErrors.message)} resize-y`}
          />
          {fieldErrors.message && (
            <p className="text-error mt-1.5 text-sm" role="alert">
              {fieldErrors.message}
            </p>
          )}
        </div>
      </div>

      {/* Honeypot field - hidden from real users */}
      <div className="absolute left-[-9999px] opacity-0" aria-hidden="true">
        <label htmlFor="hp">Do not fill this in</label>
        <input type="text" id="hp" name="hp" tabIndex={-1} autoComplete="off" />
      </div>

      {/* Bottom row — privacy reassurance + submit pill */}
      <div className="mt-10 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
        <p className="font-mono text-fg-low text-[10px] uppercase tracking-[0.18em]">
          We never share what you send.
        </p>
        {reason === INVESTOR_REASON ? (
          <Button variant="primary" href={INVESTOR_REQUEST_HREF} arrow>
            Go to the investor page
          </Button>
        ) : (
          <Button
            variant="primary"
            type="submit"
            disabled={status === "submitting"}
            arrow
          >
            {status === "submitting" ? "Sending…" : submitLabel}
          </Button>
        )}
      </div>

      {/* reCAPTCHA legal disclosure — required when the badge is hidden */}
      <p className="text-fg-low mt-6 text-[11px] leading-relaxed">
        This site is protected by reCAPTCHA and the Google{" "}
        <a
          href="https://policies.google.com/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-fg-mid underline"
        >
          Privacy Policy
        </a>{" "}
        and{" "}
        <a
          href="https://policies.google.com/terms"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-fg-mid underline"
        >
          Terms of Service
        </a>{" "}
        apply.
      </p>

      {recaptchaSiteKey && (
        <ReCAPTCHA
          ref={recaptchaRef}
          sitekey={recaptchaSiteKey}
          size="invisible"
        />
      )}
    </form>
  );
}
