import type { Unit } from "@/lib/reports/types";
import { axisUnit, SERIES_COLORS } from "./format";

/**
 * A plain SVG chart of bars and lines over a set of periods (BP-03 contract
 * L3). No hooks, no browser APIs and no client directive, so it renders the
 * same in a Server Component, a client component and `react-dom/server` for
 * exports. Follows the lab's chart rules (`scenario/parts.tsx`): 2px lines,
 * hairline gridlines, a legend for two or more series. The values come from
 * the exhibit's series as given; the only math here is chart geometry.
 * Every use sits beside a data table with the exact values.
 */

export type ChartSeries = {
  label: string;
  kind: "bar" | "line" | "area";
  values: (number | null)[];
  /** A unit other than the chart's puts the series on a right-hand axis of its own. */
  unit?: Unit;
  /** A semantic color for the series; the lab's series palette by position when absent. */
  color?: string;
  /** Bars below zero in this color (for example a loss in red); the series color when absent. */
  negativeColor?: string;
};

/** Clean axis ticks covering lo..hi (the lab's rule in parts.tsx). */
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

// Coordinates rounded to 0.01px, so server and client render the same attribute text.
const px = (v: number) => Math.round(v * 100) / 100;

const finite = (v: number | null): v is number => v !== null && Number.isFinite(v);

/** A horizontal reference line at a value of the left axis, labeled (for example zero or a minimum balance). */
export type ChartReference = { value: number; label: string; tone?: "neutral" | "warning" };

/** A vertical marker at one period, labeled (for example the first month below zero). */
export type ChartMarker = { index: number; label: string; tone?: "risk" | "caution" | "good" | "neutral" };

/** Marker colors by tone; risk (dark red) when no tone is given, as before. */
const MARKER_COLORS: Record<NonNullable<ChartMarker["tone"]>, string> = { risk: "#8b2525", caution: "#a1560b", good: "#14573a", neutral: "#3a3a3a" };

/** A series' color: its own, or the lab's palette by position. */
const colorOf = (s: ChartSeries, j: number) => s.color ?? SERIES_COLORS[j % SERIES_COLORS.length];

export type SvgChartProps = {
  /** The accessible name: what the chart shows. */
  label: string;
  periods: string[];
  series: ChartSeries[];
  /** The unit of the value axis. */
  unit: Unit;
  /** Card size: shorter, fewer ticks, no legend. */
  compact?: boolean;
  /** Labeled horizontal reference lines on the left axis; the axis range includes them. */
  references?: ChartReference[];
  /** Labeled vertical markers at a period index. */
  markers?: ChartMarker[];
  /** A longer text description for assistive technology (an SVG `desc`). */
  description?: string;
  /** Draws the zero baseline strongly (and, compact, its tick) even when no value is negative. */
  zeroLine?: boolean;
  /** Compact only: the drawing width, set near the width the chart renders at so its text keeps one size across a page. */
  viewWidth?: number;
};

/** Where a plot sits inside a standalone SVG (exports): its box in the parent's coordinates. */
export type PlotPlacement = { x: number; y: number; width: number; height: number; preserveAspectRatio?: string };

/**
 * The chart itself: one `<svg>` element with no HTML around it. `SvgChart`
 * puts it in a figure with a legend; the static export (`ExhibitSvg`) nests it
 * in a slide-sized SVG at `placement`.
 */
export function SvgPlot({ label, periods, series, unit, compact = false, references = [], markers = [], description, zeroLine = false, viewWidth, placement }: SvgChartProps & { placement?: PlotPlacement }) {
  const W = compact ? (viewWidth ?? 360) : 720;
  // Wide charts keep a moderate height: tall enough to read, short enough that a full-width chart doesn't fill the screen.
  const H = compact ? Math.round(Math.min(260, Math.max(140, W * 0.32))) : 280;
  const L = compact ? 44 : 60;
  const onRight = (s: ChartSeries) => s.unit !== undefined && s.unit !== unit;
  const right = series.filter(onRight);
  const R = right.length ? (compact ? 36 : 52) : 12;
  const T = 10;
  const B = compact ? 24 : 30;
  const font = compact ? 10 : 11;

  const all = [...series.filter((s) => !onRight(s)).flatMap((s) => s.values), ...references.map((r) => r.value)].filter(finite);
  const t = ticks(Math.min(0, ...all), Math.max(1, ...all));
  const lo = t[0];
  const hi = t[t.length - 1];
  // The right axis shares the left axis's gridlines: same number of steps, its own scale.
  const allR = right.flatMap((s) => s.values).filter(finite);
  const tR = ticks(Math.min(0, ...allR), Math.max(1, ...allR));
  const stepsR = Math.max(1, t.length - 1);
  const loR = tR[0];
  const spanR = Math.ceil((tR[tR.length - 1] - loR) / stepsR) * stepsR || stepsR;
  const toLeft = (v: number) => lo + ((v - loR) / spanR) * (hi - lo);
  const fromLeft = (v: number) => loR + ((v - lo) / (hi - lo || 1)) * spanR;
  const unitR = right[0]?.unit ?? unit;
  const n = Math.max(1, periods.length);
  const band = (W - L - R) / n;
  const cx = (i: number) => px(L + band * (i + 0.5));
  const y = (v: number) => px(T + ((hi - v) / (hi - lo || 1)) * (H - T - B));
  const shownTicks = compact ? (zeroLine && lo < 0 && hi > 0 ? [t[0], 0, t[t.length - 1]] : [t[0], t[t.length - 1]]) : t;
  // Period labels thin out when they would overlap (60 months): every k-th.
  const longest = Math.max(1, ...periods.map((p) => p.length));
  const labelEvery = Math.max(1, Math.ceil((longest * font * 0.6 + 8) / band));

  const bars = series.map((s, j) => ({ s, j })).filter(({ s }) => s.kind === "bar");
  const lines = series.map((s, j) => ({ s, j })).filter(({ s }) => s.kind !== "bar");
  const barW = bars.length ? Math.min(40, (band * 0.7) / bars.length) : 0;

  /** Line segments, broken where a value is missing. */
  const segments = (values: (number | null)[], map: (v: number) => number = (v) => v) => {
    const out: string[][] = [];
    let cur: string[] = [];
    values.forEach((v, i) => {
      if (finite(v)) cur.push(`${cx(i)},${y(map(v))}`);
      else if (cur.length) {
        out.push(cur);
        cur = [];
      }
    });
    if (cur.length) out.push(cur);
    return out;
  };

  return (
    <svg
      {...(placement ?? {})}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`${label}. The data table gives exact values.`}
      className="block h-auto w-full"
      xmlns="http://www.w3.org/2000/svg"
    >
      {description ? <desc>{description}</desc> : null}
      {shownTicks.map((v) => (
        <g key={v}>
          <line
            x1={L}
            x2={W - R}
            y1={y(v)}
            y2={y(v)}
            stroke={v === 0 && (lo < 0 || zeroLine) ? "rgba(10,10,10,0.45)" : "rgba(10,10,10,0.08)"}
            strokeWidth={1}
          />
          <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize={font} fill="#6b6b6b">
            {axisUnit(unit, v)}
          </text>
          {right.length > 0 && (
            <text x={W - R + 6} y={y(v) + 4} textAnchor="start" fontSize={font} fill="#6b6b6b">
              {axisUnit(unitR, fromLeft(v))}
            </text>
          )}
        </g>
      ))}
      {periods.map((p, i) =>
        i % labelEvery === 0 ? (
          <text key={p} x={cx(i)} y={H - 8} textAnchor="middle" fontSize={font} fill="#6b6b6b">
            {p}
          </text>
        ) : null,
      )}
      {bars.map(({ s, j }, k) =>
        s.values.map((v, i) => {
          if (!finite(v)) return null;
          const x0 = px(cx(i) - (barW * bars.length) / 2 + barW * k);
          const top = Math.min(y(v), y(0));
          return (
            <rect
              key={`${s.label}-${i}`}
              x={x0}
              y={top}
              width={px(Math.max(1, barW - 2))}
              height={px(Math.abs(y(v) - y(0)))}
              rx={2}
              fill={v < 0 && s.negativeColor ? s.negativeColor : colorOf(s, j)}
            />
          );
        }),
      )}
      {lines.map(({ s, j }) => (
        <g key={s.label}>
          {segments(s.values, onRight(s) ? toLeft : undefined).map((pts, k) => (
            <polyline
              key={k}
              points={pts.join(" ")}
              fill="none"
              stroke={colorOf(s, j)}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {!compact &&
            s.values.map((v, i) =>
              finite(v) ? (
                <circle key={i} cx={cx(i)} cy={y(onRight(s) ? toLeft(v) : v)} r={4} fill={colorOf(s, j)} stroke="#fff" strokeWidth={2} />
              ) : null,
            )}
        </g>
      ))}
      {references.filter((ref) => finite(ref.value)).map((ref) => (
        <g key={`ref-${ref.label}`} data-reference={ref.label}>
          <line
            x1={L}
            x2={W - R}
            y1={y(ref.value)}
            y2={y(ref.value)}
            stroke={ref.tone === "warning" ? "#b45309" : "rgba(10,10,10,0.6)"}
            strokeWidth={1.5}
            strokeDasharray={ref.tone === "warning" ? "6 4" : undefined}
          />
          <text x={W - R - 4} y={y(ref.value) - 4} textAnchor="end" fontSize={font} fill={ref.tone === "warning" ? "#92400e" : "#3a3a3a"}>
            {ref.label}
          </text>
        </g>
      ))}
      {markers
        .filter((m) => Number.isInteger(m.index) && m.index >= 0 && m.index < n)
        .map((m, k) => {
          const color = MARKER_COLORS[m.tone ?? "risk"];
          // Labels step down one line per marker so neighbors do not overlap.
          return (
            <g key={`marker-${m.index}-${k}`} data-marker={m.label}>
              <line x1={cx(m.index)} x2={cx(m.index)} y1={T} y2={H - B} stroke={color} strokeWidth={1.5} strokeDasharray="3 3" />
              <text x={cx(m.index) + 4} y={T + font * (k + 1)} textAnchor={cx(m.index) > W * 0.7 ? "end" : "start"} dx={cx(m.index) > W * 0.7 ? -8 : 0} fontSize={font} fill={color}>
                {m.label}
              </text>
            </g>
          );
        })}
    </svg>
  );
}

/** The chart in a figure, with a legend when it shows two or more series. */
export function SvgChart({ label, periods, series, unit, compact = false, references, markers, description, zeroLine, viewWidth }: SvgChartProps) {
  return (
    <figure className="m-0">
      {!compact && series.length > 1 && (
        <ul className="text-fg-mid mb-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px]" aria-hidden="true">
          {series.map((s, i) => (
            <li key={s.label} className="flex items-center gap-2">
              <span
                className={`inline-block ${s.kind === "bar" ? "h-2.5 w-2.5 rounded-[2px]" : "h-[3px] w-4 rounded-full"}`}
                style={{ background: colorOf(s, i) }}
              />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <SvgPlot label={label} periods={periods} series={series} unit={unit} compact={compact} references={references} markers={markers} description={description} zeroLine={zeroLine} viewWidth={viewWidth} />
    </figure>
  );
}
