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
};

/** One investor text: a plain markdown box, Save, and Undo to the previous version (investor raise FR-22). */
export function MaterialEditor({ slug, item }: { slug: string; item: MaterialView }) {
  const { send, busy, error } = useAdminRequest();
  const [text, setText] = useState(item.text);
  const [saved, setSaved] = useState(item.text);
  const dirty = text !== saved;
  const url = `/api/admin/investor-material/${slug}/${item.name}`;
  const id = `material-${item.name}`;

  async function save() {
    const r = await send(url, "PUT", { text });
    if (r) setSaved(text.replace(/\r\n?/g, "\n").trim());
  }

  async function undo() {
    if (!window.confirm(`Put back the previous version of ${item.label}?`)) return;
    const r = await send<{ text?: string }>(`${url}/undo`, "POST");
    if (r && typeof r.text === "string") {
      setText(r.text);
      setSaved(r.text);
    }
  }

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
        <button type="button" className={BUTTON} disabled={busy || !dirty} onClick={() => void save()}>
          {busy ? "Saving" : dirty ? "Save" : "Saved"}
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
