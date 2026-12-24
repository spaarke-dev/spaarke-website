"use client";

import { useId, useState } from "react";
import { parseAmount, plain } from "@/lib/fee-calculator/format";

export const FIELD =
  "border-line-strong bg-surface text-fg mt-1.5 block min-h-11 w-full scroll-mb-28 scroll-mt-28 rounded-lg border px-3 text-[16px] tabular-nums placeholder:text-fg-low focus-visible:border-cta-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta-blue";

/** Two decimals are enough to read back; the value kept is what was typed. */
const grouped = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 6 });

/**
 * A number typed as text, with thousands separators when not focused. The
 * parent hears only valid values: with an entry that cannot be read, the
 * results keep the last good one and the field says why.
 */
export function NumberField({
  label,
  value,
  estimate,
  optional = false,
  zeroAllowed = !optional,
  invalid,
  onChange,
}: {
  label: string;
  value: number | undefined;
  /** Shown as placeholder text while an optional field is blank. */
  estimate?: string;
  optional?: boolean;
  zeroAllowed?: boolean;
  invalid: string;
  onChange: (v: number | undefined) => void;
}) {
  const id = useId();
  /** What is being typed, or an entry that could not be read. Null shows the value. */
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const change = (t: string) => {
    setText(t);
    const v = parseAmount(t);
    const ok = v === null ? optional : v !== undefined && (v > 0 || zeroAllowed);
    setError(!ok);
    if (ok) onChange(v ?? undefined);
  };

  return (
    <div>
      <label htmlFor={id} className="text-fg text-[14px] font-medium">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={text ?? (value === undefined ? "" : grouped(value))}
        placeholder={estimate}
        aria-invalid={error || undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onFocus={() => {
          if (text === null) setText(value === undefined ? "" : plain(value).replace(/,/g, ""));
        }}
        onChange={(e) => change(e.target.value)}
        onBlur={() => {
          if (!error) setText(null);
        }}
        className={`${FIELD} ${error ? "border-fee-alert" : ""}`}
      />
      {error ? (
        <p id={`${id}-error`} className="text-fee-alert mt-1 text-[13px]">
          {invalid}
        </p>
      ) : null}
    </div>
  );
}
