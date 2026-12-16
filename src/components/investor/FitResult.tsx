"use client";

import Link from "next/link";
import { useState } from "react";
import { investorCall } from "./client";
import type { FitOutcome } from "@/lib/engagement/fit-outcome";

const CHECK = (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-[#1f9d55]" fill="none" stroke="currentColor" strokeWidth="1.8">
    <circle cx="12" cy="12" r="9" />
    <path d="M8 12.5l2.7 2.7L16 9.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const ASK = (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-[#2f4bc0]" fill="none" stroke="currentColor" strokeWidth="1.8">
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4M12 16.8h.01" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function List({ title, items, icon }: { title: string; items: string[]; icon: React.ReactNode }) {
  if (!items.length) return null;
  return (
    <div>
      <h4 className="text-[15px] font-semibold">{title}</h4>
      <ul className="mt-2.5 grid gap-2">
        {items.map((t) => (
          <li key={t} className="flex gap-2.5 text-[15px] leading-snug">
            {icon}
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The fit outcome (Engagement Method FR-24; Ralph's brief v02, 2026-12-16):
 * our potential alignment, in words, with no score. A guide for both sides,
 * never a decision: nothing in the workspace opens or closes because of it.
 * "Stay connected" is a real opt-in: it records the request and tells Ralph,
 * and says so. The informational view (FR-26) leaves out the prompts to meet.
 */
export function FitResult({
  outcome,
  onEdit,
  informational = false,
  stayConnected = false,
}: {
  outcome: FitOutcome;
  onEdit: () => void;
  informational?: boolean;
  stayConnected?: boolean;
}) {
  const [connected, setConnected] = useState(stayConnected);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const icon = outcome.tier === "strong" || outcome.tier === "promising" ? CHECK : ASK;
  const meet = (href: string) => href.startsWith("/investor/meet");
  const links = [outcome.primary, outcome.secondary].filter((l): l is NonNullable<typeof l> => Boolean(l) && !(informational && meet(l!.href)));

  async function optIn() {
    setBusy(true);
    setError("");
    const r = await investorCall<{ stayConnected: boolean }>("/api/investor/fit", { body: { stayConnected: true } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setConnected(true);
  }

  return (
    <section aria-labelledby="fit-result-h" className="rounded-2xl bg-[#f6f8fe] p-6 sm:p-8">
      <p className="text-[13px] font-semibold tracking-[0.08em] text-[#2f4bc0] uppercase">Our potential alignment</p>
      <h3 id="fit-result-h" className="font-display mt-2 text-[28px] leading-tight font-medium tracking-tight sm:text-[32px]">
        {outcome.headline}
      </h3>
      <p className="text-fg-mid mt-3 max-w-prose text-[16px] leading-relaxed">{outcome.intro}</p>
      {outcome.items.length > 0 && (
        <div className="mt-6">
          <List title={outcome.listTitle ?? "Where we align"} items={outcome.items} icon={icon} />
        </div>
      )}
      {outcome.note && <p className="text-fg-mid mt-5 max-w-prose text-[16px] leading-relaxed">{outcome.note}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {outcome.stayConnected &&
          (connected ? (
            <p role="status" className="text-[15px] font-medium text-[#1f6f43]">
              Thank you. You asked to stay connected, and Ralph will keep you informed as Spaarke develops.
            </p>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void optIn()}
              className="inline-flex min-h-12 items-center rounded-full bg-[#4060DC] px-6 text-sm font-medium text-white hover:bg-[#2f4bc0] disabled:opacity-50"
            >
              {busy ? "Saving…" : "Stay connected"}
            </button>
          ))}
        {links.map((l, i) => (
          <Link
            key={l.href + l.label}
            href={l.href}
            className={
              i === 0 && !outcome.stayConnected
                ? "inline-flex min-h-12 items-center rounded-full bg-[#4060DC] px-6 text-sm font-medium text-white hover:bg-[#2f4bc0]"
                : "border-line-strong text-fg inline-flex min-h-12 items-center rounded-full border bg-white px-5 text-sm font-medium hover:border-black"
            }
          >
            {l.label}
          </Link>
        ))}
        <button type="button" onClick={onEdit} className="text-fg-mid text-sm underline underline-offset-4 hover:text-black">
          Edit answers
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-[#b42318]">
          {error}
        </p>
      )}
      <p className="text-fg-low mt-5 text-[13px]">{outcome.footnote}</p>
    </section>
  );
}
