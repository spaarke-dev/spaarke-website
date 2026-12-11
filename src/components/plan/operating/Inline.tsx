"use client";

import { useState } from "react";

/**
 * A table cell's input for the Operating plan's lists (positions, expense
 * lines). It commits on Enter or blur; Escape reverts. `onCommit` returns
 * the refusal, shown under the cell, or null when the edit is applied.
 */
export function Inline({
  value,
  label,
  onCommit,
  width = "w-24",
  numeric = false,
  disabled = false,
  placeholder,
}: {
  value: string;
  label: string;
  onCommit: (text: string) => string | null;
  width?: string;
  numeric?: boolean;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const commit = (text: string) => {
    if (text === value) {
      setDraft(null);
      setError(null);
      return;
    }
    const refused = onCommit(text);
    setError(refused);
    if (!refused) setDraft(null);
  };
  return (
    <div className="min-w-0">
      <input
        type="text"
        inputMode={numeric ? "decimal" : "text"}
        aria-label={label}
        aria-invalid={error ? true : undefined}
        disabled={disabled}
        placeholder={placeholder}
        className={`${width} rounded-md border bg-white px-2 py-1 text-[13px] ${numeric ? "text-right tabular-nums" : ""} ${error ? "border-[#b23b3b]" : "border-line-strong"} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] disabled:bg-[#f6f6f4] disabled:text-fg-mid`}
        value={draft ?? value}
        onChange={(e) => setDraft(e.currentTarget.value)}
        onBlur={(e) => draft !== null && commit(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit(e.currentTarget.value);
          if (e.key === "Escape") {
            setDraft(null);
            setError(null);
          }
        }}
      />
      {error ? (
        <p role="alert" className="mt-0.5 max-w-[200px] text-[11px] leading-snug text-[#8b2525]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
