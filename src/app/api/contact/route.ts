import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { cleanAudience, cleanEntry, qualificationOf, validateContactForm, type ContactFormData } from "@/lib/contact";
import { getIpHash } from "@/lib/ip-hash";
import { checkRateLimit } from "@/lib/rate-limit";
import { saveContactSubmission } from "@/lib/storage";
import { sendContactNotification } from "@/lib/email";
import { trackEvent, trackException, flushTelemetry } from "@/lib/logger";
import type { Attribution } from "@/lib/attribution";
import { recordForm } from "@/lib/market/writers";

async function verifyCaptcha(token: string): Promise<boolean> {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) {
    console.warn("[contact] RECAPTCHA_SECRET_KEY not set - skipping verification.");
    return true;
  }

  const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `secret=${encodeURIComponent(secret)}&response=${encodeURIComponent(token)}`,
  });
  const data = await res.json();
  return data.success === true;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<ContactFormData> & {
      captchaToken?: string;
      attribution?: Attribution | null;
    };

    // Normalize inputs
    const data: ContactFormData = {
      name: (body.name ?? "").trim(),
      email: (body.email ?? "").trim(),
      company: (body.company ?? "").trim() || undefined,
      reason: (body.reason ?? "").trim() || undefined,
      message: (body.message ?? "").trim(),
      hp: (body.hp ?? "").trim() || undefined,
      // Audience and entry context (website strategy revision, 2026-12-08).
      audience: cleanAudience(body.audience),
      entryCta: cleanEntry(body.entryCta),
      entryPage: cleanEntry(body.entryPage),
    entryNode: cleanEntry(body.entryNode),
    };
    const attribution = body.attribution ?? null;

    // Honeypot check - bots fill this in; silently accept
    if (data.hp) {
      trackEvent("contact.honeypot", { reason: data.reason ?? "none" });
      return NextResponse.json({ ok: true });
    }

    // Verify CAPTCHA
    const captchaToken = (body.captchaToken ?? "").trim();
    if (captchaToken) {
      const captchaValid = await verifyCaptcha(captchaToken);
      if (!captchaValid) {
        trackEvent("contact.captcha_failed");
        return NextResponse.json(
          { ok: false, error: "CAPTCHA_FAILED" },
          { status: 400 },
        );
      }
    }

    // Rate limiting
    const ipHash = await getIpHash();
    const rateResult = checkRateLimit(ipHash);
    if (!rateResult.allowed) {
      trackEvent("contact.rate_limited", { ipHash });
      return NextResponse.json(
        { ok: false, error: "RATE_LIMITED" },
        {
          status: 429,
          headers: { "Retry-After": String(rateResult.retryAfter) },
        },
      );
    }

    // Validation
    const validation = validateContactForm(data);
    if (!validation.valid) {
      trackEvent("contact.validation_failed", {
        fields: Object.keys(validation.fields).join(","),
      });
      return NextResponse.json(
        { ok: false, error: "VALIDATION_ERROR", fields: validation.fields },
        { status: 400 },
      );
    }

    // Capture the submission two ways, and do not let either failure discard
    // the other. The table is the durable record; the email is what actually
    // reaches a person. Previously the table write was awaited bare, so a
    // storage blip threw before the email was ever attempted and the visitor
    // got a 500 with their message lost in both places.
    let stored = false;
    let emailed = false;
    let rowKey: string | null = null;

    try {
      rowKey = await saveContactSubmission(data, ipHash, attribution);
      stored = true;
    } catch (err) {
      console.error("[contact] Storage write failed:", err);
      trackException(
        err instanceof Error ? err : new Error(String(err)),
        { step: "storage", reason: data.reason ?? "none" },
      );
    }

    // Awaited so the serverless function does not terminate early.
    try {
      await sendContactNotification(data);
      emailed = true;
    } catch (err) {
      console.error("[contact] Email notification failed:", err);
      trackException(
        err instanceof Error ? err : new Error(String(err)),
        { step: "email", reason: data.reason ?? "none" },
      );
    }

    // Only a total loss is an error the visitor needs to see and retry.
    if (!stored && !emailed) {
      trackEvent("contact.lost", { reason: data.reason ?? "none" });
      await flushTelemetry();
      return NextResponse.json(
        { ok: false, error: "INTERNAL_ERROR" },
        { status: 500 },
      );
    }

    // The market access log (FR-06), keyed by the saved row. Never fails the form.
    if (rowKey) {
      await recordForm("contact", {
        rowKey,
        email: data.email,
        name: data.name,
        organization: data.company,
        detail: data.reason,
        attribution,
      });
    }

    trackEvent("contact.success", {
      stored: String(stored),
      emailed: String(emailed),
      reason: data.reason ?? "none",
      audience: data.audience ?? "",
      entry_cta: data.entryCta ?? "",
      entry_page: data.entryPage ?? "",
      entry_node: data.entryNode ?? "",
      qualification: qualificationOf(data.reason),
      entry_referrer: attribution?.entry_referrer ?? "",
      ai_source: attribution?.ai_source ?? "",
    });
    await flushTelemetry();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[contact] Unexpected error:", err);
    trackException(
      err instanceof Error ? err : new Error(String(err)),
      { step: "handler" },
    );
    await flushTelemetry();
    return NextResponse.json(
      { ok: false, error: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}

export function GET() {
  return NextResponse.json(
    { error: "Method not allowed" },
    { status: 405, headers: { Allow: "POST" } },
  );
}

export function PUT() {
  return NextResponse.json(
    { error: "Method not allowed" },
    { status: 405, headers: { Allow: "POST" } },
  );
}

export function DELETE() {
  return NextResponse.json(
    { error: "Method not allowed" },
    { status: 405, headers: { Allow: "POST" } },
  );
}
