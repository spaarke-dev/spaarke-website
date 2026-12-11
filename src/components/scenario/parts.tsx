"use client";

import { createContext, useContext, useId, useRef, useState, type ReactNode } from "react";
import { axisMoney, downloadCsv, money, type Cell } from "./format";

/**
 * The lab's building blocks: metric cards, tables with CSV export, a line
 * chart and a bar list. Charts follow the site's chart rules: thin 2px lines,
 * hairline solid gridlines, a legend for two or more series, a hover readout,
 * and a table beside every chart carrying the exact values. Series colors were
 * checked for color-vision separation and contrast on white.
 */

export const SERIES = ["#3d63c4", "#c08a2e", "#0f8a7a"] as const;
const BLUE = SERIES[0];

export const card = "border-line rounded-2xl border bg-white";

export function Metrics({ items }: { items: [string, string][] }) {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className={`grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 ${items.length % 3 === 0 ? "xl:grid-cols-3" : "xl:grid-cols-4"}`}
    >
      {items.map(([label, value], i) => (
        <div key={label} className={`rounded-2xl p-4 ${i === 0 ? "bg-[#0a0a0a] text-white" : `${card}`}`}>
          <p className={`text-[13px] leading-snug ${i === 0 ? "text-white/70" : "text-fg-mid"}`}>{label}</p>
          <p className="font-display mt-1.5 break-words text-[clamp(22px,2vw,28px)] font-semibold tabular-nums tracking-[-0.02em]">
            {value}
          </p>
        </div>
      ))}
    </div>
  );
}

/**
 * The heading level of a block's title. The investor and member labs keep the
 * default, 4; a page with fewer heading levels above its blocks (the planning
 * lab, 3) provides its own, so headings never skip a level.
 */
export const BlockHeadingLevel = createContext<2 | 3 | 4>(4);

export function Block({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const Heading = `h${useContext(BlockHeadingLevel)}` as "h2" | "h3" | "h4";
  return (
    <section className={`${card} min-w-0 p-4 md:p-5`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Heading className="text-fg text-[15px] font-medium">{title}</Heading>
        {action && <span className="print:hidden">{action}</span>}
      </div>
      {children}
    </section>
  );
}

const smallButton =
  "border-line-strong text-fg inline-flex min-h-9 items-center rounded-full border bg-white px-3.5 text-[13px] font-medium hover:border-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]";

export function DataTable({
  title,
  headers,
  rows,
  raw,
  file,
  footer,
}: {
  title: string;
  headers: string[];
  rows: Cell[][];
  /** Unformatted values for the CSV; defaults to the displayed rows. */
  raw?: Cell[][];
  file?: string;
  /** Shown under the table, e.g. a show-more toggle. */
  footer?: ReactNode;
}) {
  return (
    <Block
      title={title}
      action={
        file ? (
          <button type="button" className={smallButton} onClick={() => downloadCsv(file, headers, raw ?? rows)}>
            Export CSV
          </button>
        ) : undefined
      }
    >
      <div
        role="region"
        aria-label={`${title}, scrolls sideways`}
        tabIndex={0}
        className="-mx-1 overflow-x-auto px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC]"
      >
        <table className="w-full border-collapse text-[13px] tabular-nums">
          <thead>
            <tr className="bg-[#f6f6f4]">
              {headers.map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={`text-fg-mid whitespace-nowrap px-2.5 py-2 font-medium ${i === 0 ? "text-left" : "text-right"}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-line border-b last:border-b-0">
                {r.map((v, j) =>
                  j === 0 ? (
                    <th key={j} scope="row" className="text-fg whitespace-nowrap px-2.5 py-2 text-left font-normal">
                      {v}
                    </th>
                  ) : (
                    <td key={j} className="text-fg whitespace-nowrap px-2.5 py-2 text-right">
                      {v}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {footer}
    </Block>
  );
}

/** Clean axis ticks covering lo..hi. */
function ticks(lo: number, hi: number): number[] {
  const span = hi - lo || 1;
  const raw = span / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const out: number[] = [];
  for (let t = Math.floor(lo / step) * step; t <= hi + step * 0.001; t += step) out.push(Number(t.toFixed(6)));
  if (out[out.length - 1] < hi) out.push(out[out.length - 1] + step);
  return out;
}

export function LineChart({
  title,
  labels,
  series,
  format = money,
  axis = axisMoney,
}: {
  title: string;
  labels: string[];
  series: { name: string; values: number[] }[];
  format?: (n: number) => string;
  /** Axis tick labels; $K as "$2.5M" by default. */
  axis?: (n: number) => string;
}) {
  const id = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 260;
  const L = 56;
  const R = 16;
  const T = 12;
  const B = 30;
  const all = series.flatMap((s) => s.values);
  const t = ticks(Math.min(0, ...all), Math.max(1, ...all));
  const lo = t[0];
  const hi = t[t.length - 1];
  const n = labels.length;
  // Coordinates rounded to 0.01px, so server and client render the same attribute text.
  const px = (v: number) => Math.round(v * 100) / 100;
  const x = (i: number) => px(L + (n <= 1 ? 0 : (i * (W - L - R)) / (n - 1)));
  const y = (v: number) => px(T + ((hi - v) / (hi - lo || 1)) * (H - T - B));
  const every = Math.max(1, Math.ceil(n / 10));
  const dots = n <= 12;

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box) return;
    const vx = ((e.clientX - box.left) / box.width) * W;
    const i = Math.round(((vx - L) / (W - L - R)) * (n - 1));
    setHover(Math.min(n - 1, Math.max(0, i)));
  };

  return (
    <Block title={title}>
      {series.length > 1 && (
        <ul className="text-fg-mid mb-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px]" aria-hidden="true">
          {series.map((s, i) => (
            <li key={s.name} className="flex items-center gap-2">
              <span className="inline-block h-[3px] w-4 rounded-full" style={{ background: SERIES[i] }} />
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <figure className="relative m-0">
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={id} className="block h-auto w-full">
          <title id={id}>{`${title}. The table below gives exact values.`}</title>
          {t.map((v) => (
            <g key={v}>
              <line
                x1={L}
                x2={W - R}
                y1={y(v)}
                y2={y(v)}
                stroke={v === 0 && lo < 0 ? "rgba(10,10,10,0.45)" : "rgba(10,10,10,0.08)"}
                strokeWidth={1}
              />
              <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#6b6b6b">
                {axis(v)}
              </text>
            </g>
          ))}
          {labels.map((l, i) =>
            i % every === every - 1 || i === 0 || n <= 12 ? (
              <text key={l} x={x(i)} y={H - 10} textAnchor="middle" fontSize="11" fill="#6b6b6b">
                {l}
              </text>
            ) : null,
          )}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="rgba(10,10,10,0.25)" strokeWidth={1} />}
          {series.map((s, j) => (
            <g key={s.name}>
              <polyline
                points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
                fill="none"
                stroke={SERIES[j]}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {s.values.map((v, i) =>
                dots || i === hover ? (
                  <circle key={i} cx={x(i)} cy={y(v)} r={4} fill={SERIES[j]} stroke="#fff" strokeWidth={2} />
                ) : null,
              )}
            </g>
          ))}
          <rect
            x={L}
            y={T}
            width={W - L - R}
            height={H - T - B}
            fill="transparent"
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
        {hover !== null && (
          <div
            className="border-line pointer-events-none absolute top-2 z-10 min-w-[180px] rounded-xl border bg-white px-3 py-2 text-[12px] shadow-[0_8px_24px_rgba(10,10,10,0.12)]"
            style={{
              left: `${(x(hover) / W) * 100}%`,
              transform: x(hover) > W * 0.6 ? "translateX(calc(-100% - 12px))" : "translateX(12px)",
            }}
          >
            <p className="text-fg font-medium">{labels[hover]}</p>
            {series.map((s, j) => (
              <p key={s.name} className="text-fg-mid mt-0.5 flex items-center justify-between gap-3 tabular-nums">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: SERIES[j] }} />
                  {s.name}
                </span>
                <span className="text-fg">{format(s.values[hover])}</span>
              </p>
            ))}
          </div>
        )}
      </figure>
    </Block>
  );
}

export function BarList({ title, items }: { title: string; items: { label: string; value: number }[] }) {
  const max = Math.max(1, ...items.map((i) => Math.abs(i.value)));
  return (
    <Block title={title}>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.label}>
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="text-fg-mid">{item.label}</span>
              <span className="text-fg font-medium tabular-nums">{money(item.value)}</span>
            </div>
            <div className="mt-1.5 h-2.5 rounded-full bg-[rgba(10,10,10,0.06)]" aria-hidden="true">
              <div
                className="h-full rounded-r-[4px] transition-[width] duration-200"
                style={{ width: `${(Math.abs(item.value) / max) * 100}%`, background: BLUE }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Block>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="text-fg-low text-[13px] leading-relaxed">{children}</p>;
}

/** A numeric assumption: what the field controls take from a lab's views. */
export type FieldSpec = { label: string; min: number; max: number; step: number; unit: string };

function snap(field: FieldSpec, integer: boolean, raw: number): number {
  const clamped = Math.min(field.max, Math.max(field.min, raw));
  if (integer) return Math.round(clamped);
  return Number(clamped.toFixed(4));
}

/** Typed text that is a number inside the field's range. */
const inRange = (field: FieldSpec, text: string) => {
  const n = Number(text);
  return text.trim() !== "" && Number.isFinite(n) && n >= field.min && n <= field.max;
};

const unitLabel = (field: FieldSpec, n: number) =>
  field.unit === "$K"
    ? `$${n.toLocaleString("en-US")}K`
    : field.unit === "$"
      ? `$${n}`
      : field.unit === "%"
        ? `${n}%`
        : field.unit
          ? `${n} ${field.unit}`
          : n.toLocaleString("en-US");

/** A number box and a slider over one value, with the range shown underneath. */
export function FieldControl({
  field,
  value,
  integer = false,
  disabled = false,
  onChange,
}: {
  field: FieldSpec;
  value: number;
  integer?: boolean;
  disabled?: boolean;
  onChange: (n: number) => void;
}) {
  const id = useId();
  // While typing, keep the text as entered; commit when it parses inside the range, clamp on blur.
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (text: string) => {
    const n = Number(text);
    if (text.trim() !== "" && Number.isFinite(n)) onChange(snap(field, integer, n));
    setDraft(null);
  };
  return (
    <div>
      <label htmlFor={`${id}-n`} className="text-fg block text-[14px] font-medium leading-snug">
        {field.label}
      </label>
      <div className="mt-1.5 flex items-center gap-2">
        <input
          id={`${id}-n`}
          type="number"
          inputMode="decimal"
          min={field.min}
          max={field.max}
          step="any"
          disabled={disabled}
          value={draft !== null && (Number(draft) === value || !inRange(field, draft)) ? draft : String(value)}
          onChange={(e) => {
            const text = e.currentTarget.value;
            setDraft(text);
            if (inRange(field, text)) onChange(snap(field, integer, Number(text)));
          }}
          onBlur={(e) => commit(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit(e.currentTarget.value);
          }}
          className="border-line-strong text-fg w-[112px] rounded-lg border bg-white px-2.5 py-1.5 text-[14px] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] disabled:bg-[#f6f6f4] disabled:text-fg-mid"
        />
        {field.unit && <span className="text-fg-low text-[13px]">{field.unit}</span>}
      </div>
      <input
        type="range"
        aria-label={`${field.label} slider`}
        aria-valuetext={unitLabel(field, value)}
        min={field.min}
        max={field.max}
        step={field.step}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(snap(field, integer, Number(e.currentTarget.value)))}
        className="mt-2 w-full cursor-pointer accent-[#5078DC] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] focus-visible:ring-offset-2"
      />
      <div className="text-fg-low mt-0.5 flex justify-between text-[12px] tabular-nums" aria-hidden="true">
        <span>{unitLabel(field, field.min)}</span>
        <span>{unitLabel(field, field.max)}</span>
      </div>
    </div>
  );
}
