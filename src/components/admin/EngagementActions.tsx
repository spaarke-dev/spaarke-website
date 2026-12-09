"use client";

import { useState, type FormEvent } from "react";
import { BUTTON, FIELD, QUIET, useAdminRequest } from "@/components/admin/useAdminRequest";

/**
 * Spaarke's decisions on one engagement (Engagement Method FR-25, FR-26):
 * open or close diligence, and record a disposition. Each asks to confirm,
 * and each is audited and logged on every participant's timeline.
 */

type Option = { value: string; label: string };

export function EngagementActions({
  slug,
  id,
  name,
  diligenceOpen,
  dispositions,
  current,
}: {
  slug: string;
  id: string;
  name: string;
  diligenceOpen: boolean;
  dispositions: Option[];
  current?: { state: string; rationale: string; nextAction?: string };
}) {
  const { send, busy, error } = useAdminRequest();
  const [form, setForm] = useState<"open" | "disposition" | null>(null);
  const [reason, setReason] = useState("");
  const [state, setState] = useState(current?.state ?? "");
  const [rationale, setRationale] = useState(current?.rationale ?? "");
  const [nextAction, setNextAction] = useState(current?.nextAction ?? "");
  const base = `/api/admin/campaigns/${slug}/engagements/${id}`;

  async function open(e: FormEvent) {
    e.preventDefault();
    if (!window.confirm(`Open diligence for ${name}? Everyone in this engagement can then read the diligence material and files.`)) return;
    if (await send(`${base}/diligence`, "POST", { action: "open", reason })) {
      setForm(null);
      setReason("");
    }
  }

  async function close() {
    if (!window.confirm(`Close diligence for ${name}? The diligence material and files stop opening for them at once; everything else stays.`)) return;
    await send(`${base}/diligence`, "POST", { action: "close" });
  }

  async function dispose(e: FormEvent) {
    e.preventDefault();
    const label = dispositions.find((d) => d.value === state)?.label ?? state;
    const informational = state === "deferred" || state === "not-aligned";
    const note = informational ? " Their workspace switches to the informational view, without funding prompts; their access stays." : "";
    if (!window.confirm(`Record ${label} for ${name}?${note}`)) return;
    if (await send(`${base}/disposition`, "POST", { state, rationale, nextAction })) setForm(null);
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap gap-2">
        {diligenceOpen ? (
          <button type="button" disabled={busy} onClick={() => void close()} className={QUIET} aria-label={`Close diligence for ${name}`}>
            Close diligence
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => setForm(form === "open" ? null : "open")}
            aria-expanded={form === "open"}
            className={QUIET}
            aria-label={`Open diligence for ${name}`}
          >
            Open diligence
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => setForm(form === "disposition" ? null : "disposition")}
          aria-expanded={form === "disposition"}
          className={QUIET}
          aria-label={`Record a disposition for ${name}`}
        >
          Record disposition
        </button>
      </div>

      {form === "open" ? (
        <form onSubmit={(e) => void open(e)} className="w-full max-w-md space-y-2">
          <label className="block text-xs font-medium" htmlFor={`dil-${id}`}>
            Why now (kept with the record)
          </label>
          <textarea id={`dil-${id}`} required maxLength={500} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className={`${FIELD} h-auto py-1.5`} />
          <button type="submit" disabled={busy || !reason.trim()} className={BUTTON}>
            Open diligence
          </button>
        </form>
      ) : null}

      {form === "disposition" ? (
        <form onSubmit={(e) => void dispose(e)} className="w-full max-w-md space-y-2">
          <label className="block text-xs font-medium" htmlFor={`disp-${id}`}>
            Disposition
          </label>
          <select id={`disp-${id}`} required value={state} onChange={(e) => setState(e.target.value)} className={FIELD}>
            <option value="" disabled>
              Choose
            </option>
            {dispositions.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
          <label className="block text-xs font-medium" htmlFor={`rat-${id}`}>
            Rationale
          </label>
          <textarea id={`rat-${id}`} required maxLength={2000} rows={3} value={rationale} onChange={(e) => setRationale(e.target.value)} className={`${FIELD} h-auto py-1.5`} />
          <label className="block text-xs font-medium" htmlFor={`next-${id}`}>
            Next action (optional)
          </label>
          <input id={`next-${id}`} maxLength={300} value={nextAction} onChange={(e) => setNextAction(e.target.value)} className={FIELD} />
          <button type="submit" disabled={busy || !state || !rationale.trim()} className={BUTTON}>
            Record disposition
          </button>
        </form>
      ) : null}

      {error ? (
        <span role="alert" className="text-xs text-[#c42b1c]">
          {error}
        </span>
      ) : null}
    </div>
  );
}
