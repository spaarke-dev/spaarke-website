"use client";

import { useState } from "react";
import { BUTTON, FIELD, QUIET, useAdminRequest } from "@/components/admin/useAdminRequest";

export type MaterialView = {
  name: string;
  label: string;
  hint: string;
  max: number;
  text: string;
  /** Already formatted for display. */
  updated?: string;
  hasPrevious: boolean;
  status: "draft" | "approved";
  /** While a draft waits: whether an earlier approved text is still showing. */
  showingEarlier: boolean;
  audience: "introductory" | "diligence" | "organization";
};

const AUDIENCES: { value: MaterialView["audience"]; label: string }[] = [
  { value: "introductory", label: "Everyone invited" },
  { value: "diligence", label: "Diligence only" },
  { value: "organization", label: "One organization" },
];

/**
 * One investor text: a plain markdown box, Save (a draft), Approve, and Undo
 * to the previous version (investor raise FR-22). Only approved text reaches
 * the page, the chat and the connector (Engagement Method FR-10).
 */
export function MaterialEditor({ slug, item }: { slug: string; item: MaterialView }) {
  const { send, busy, error } = useAdminRequest();
  const [text, setText] = useState(item.text);
  const [saved, setSaved] = useState(item.text);
  const [status, setStatus] = useState(item.status);
  const [showingEarlier, setShowingEarlier] = useState(item.showingEarlier);
  const [audience, setAudience] = useState(item.audience);
  const dirty = text !== saved;
  const url = `/api/admin/investor-material/${slug}/${item.name}`;
  const id = `material-${item.name}`;

  async function save(approve: boolean) {
    const wasApproved = status === "approved";
    const r = await send<{ status?: "draft" | "approved" }>(url, "PUT", { text, approve });
    if (!r) return;
    // The server stores the text trimmed with \n line endings; show that, so a pasted
    // trailing newline does not leave the buttons reading as unsaved after a good save.
    const stored = text.replace(/\r\n?/g, "\n").trim();
    setText(stored);
    setSaved(stored);
    setStatus(r.status ?? (approve ? "approved" : "draft"));
    if (!approve) setShowingEarlier(wasApproved ? Boolean(saved) : showingEarlier);
  }

  async function approve() {
    if (dirty) return save(true);
    const r = await send(`${url}/approve`, "POST");
    if (r) setStatus("approved");
  }

  async function undo() {
    if (!window.confirm(`Put back the previous version of ${item.label}? It comes back as a draft to approve.`)) return;
    const r = await send<{ text?: string; status?: "draft" | "approved" }>(`${url}/undo`, "POST");
    if (r && typeof r.text === "string") {
      setText(r.text);
      setSaved(r.text);
      if (r.status) setStatus(r.status);
    }
  }

  async function changeAudience(next: MaterialView["audience"]) {
    const before = audience;
    setAudience(next);
    const r = await send(`${url}/audience`, "PUT", { audience: next });
    if (!r) setAudience(before);
  }

  const statusText =
    status === "approved"
      ? "Approved: shown to investors"
      : showingEarlier
        ? "Draft: investors still see the last approved version"
        : "Draft: not shown to investors";

  return (
    <section aria-labelledby={`${id}-h`} className="space-y-2 rounded-lg border border-line bg-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`${id}-h`} className="text-base font-semibold">
          {item.label}
        </h2>
        <span className="text-xs text-fg-mid">{item.updated ? `Saved ${item.updated}` : "Not written yet"}</span>
      </div>
      <p id={`${id}-hint`} className="text-xs text-fg-mid">
        {item.hint}
      </p>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span
          className={`rounded-full px-2 py-0.5 font-medium ${status === "approved" ? "bg-[#e7f4ea] text-[#0e6027]" : "bg-[#fdf3e1] text-[#7a4b00]"}`}
        >
          {statusText}
        </span>
        <label className="flex items-center gap-1 text-fg-mid">
          For
          <select
            value={audience}
            disabled={busy}
            onChange={(e) => void changeAudience(e.target.value as MaterialView["audience"])}
            className={`${FIELD} h-7 py-0 text-xs`}
          >
            {AUDIENCES.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label htmlFor={id} className="sr-only">
        {item.label}
      </label>
      <textarea
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={item.name === "questions" ? 6 : 12}
        maxLength={item.max}
        aria-describedby={`${id}-hint`}
        spellCheck
        className={`${FIELD} h-auto w-full py-2 font-mono text-sm leading-relaxed`}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={QUIET} disabled={busy || !dirty} onClick={() => void save(false)}>
          {busy ? "Saving" : dirty ? "Save draft" : "Saved"}
        </button>
        <button type="button" className={BUTTON} disabled={busy || (!dirty && status === "approved")} onClick={() => void approve()}>
          {dirty ? "Save and approve" : status === "approved" ? "Approved" : "Approve"}
        </button>
        <button type="button" className={QUIET} disabled={busy || !item.hasPrevious} onClick={() => void undo()}>
          Undo last save
        </button>
        <span className="text-xs text-fg-low tabular-nums">
          {text.length.toLocaleString()} / {item.max.toLocaleString()}
        </span>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-[#c42b1c]">
          {error}
        </p>
      ) : null}
    </section>
  );
}
