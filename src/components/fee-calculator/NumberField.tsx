"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { parseAmount, plain } from "@/lib/fee-calculator/format";

export const FIELD =
  "border-line-strong bg-surface text-fg mt-1.5 block min-h-11 w-full scroll-mb-28 scroll-mt-28 rounded-lg border px-3 text-[16px] tabular-nums placeholder:text-fg-low focus-visible:border-cta-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta-blue";

/** For the admin tables, where the row and column headings are the visible label. */
const COMPACT =
  "border-line-strong bg-surface text-fg block h-9 w-full min-w-[5.5rem] rounded-md border px-2 text-sm tabular-nums focus-visible:border-cta-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta-blue";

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
  max = Infinity,
  compact = false,
  invalid,
  onChange,
}: {
  label: string;
  value: number | undefined;
  /** Shown as placeholder text while an optional field is blank. */
  estimate?: string;
  optional?: boolean;
  zeroAllowed?: boolean;
  max?: number;
  /** A small field whose label is for assistive technology only. */
  compact?: boolean;
  invalid: string;
  onChange: (v: number | undefined) => void;
}) {
  const id = useId();
  /** What is being typed, or an entry that could not be read. Null shows the value. */
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const field = useRef<HTMLInputElement>(null);
  const justFocused = useRef(false);

  // Taking the separators out on focus replaces the text, which drops the
  // selection that tabbing into a field makes: typing 0 over 5,000,000 would
  // then give 50000000. Select the plain number again.
  useLayoutEffect(() => {
    if (!justFocused.current) return;
    justFocused.current = false;
    field.current?.select();
  }, [text]);

  const change = (t: string) => {
    setText(t);
    const v = parseAmount(t);
    const ok = v === null ? optional : v !== undefined && (v > 0 || zeroAllowed) && v <= max;
    setError(!ok);
    if (ok) onChange(v ?? undefined);
  };

  return (
    <div>
      <label htmlFor={id} className={compact ? "sr-only" : "text-fg text-[14px] font-medium"}>
        {label}
      </label>
      <input
        ref={field}
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={text ?? (value === undefined ? "" : grouped(value))}
        placeholder={estimate}
        aria-invalid={error || undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onFocus={() => {
          if (text !== null) return;
          justFocused.current = true;
          setText(value === undefined ? "" : plain(value).replace(/,/g, ""));
        }}
        onChange={(e) => change(e.target.value)}
        onBlur={() => {
          if (!error) setText(null);
        }}
        className={`${compact ? COMPACT : FIELD} ${error ? "border-fee-alert" : ""}`}
      />
      {error ? (
        <p id={`${id}-error`} className="text-fee-alert mt-1 text-[13px]">
          {invalid}
        </p>
      ) : null}
    </div>
  );
}
