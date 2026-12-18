import type { Unit } from "@/lib/reports/types";
import { axisUnit, labelUnit, SERIES_COLORS } from "./format";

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
export function ticks(lo: number, hi: number): number[] {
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
  /**
   * Draws each value as a compact label (aria-hidden; the data table and the
   * accessible name carry the data): above a bar's top, below a negative
   * bar's end, above a line point. A series longer than 12 periods is labeled
   * only at its first and last values and at the marker periods.
   */
  dataLabels?: boolean;
  /**
   * Where line labels go. "auto" (default): above the point, moving clear of
   * bars and other labels. "below": below the point, drawn over a bar if one
   * is there (the labels carry a white halo), for a chart that pairs bars with
   * one line and wants both read at a glance (Our Pitch, owner UAT 2026-12-14).
   */
  lineLabels?: "auto" | "below";
};

/** Series longer than this are labeled only at their ends and the marker periods. */
const LABEL_ALL_MAX = 12;

/** The periods of a series that get a data label: every value up to 12 periods, else the first, the last and the marked ones. */
export function labeledIndices(values: (number | null)[], markers: ChartMarker[] = []): number[] {
  const present = values.map((v, i) => (finite(v) ? i : -1)).filter((i) => i >= 0);
  if (values.length <= LABEL_ALL_MAX) return present;
  const out = new Set<number>();
  if (present.length) {
    out.add(present[0]);
    out.add(present[present.length - 1]);
  }
  for (const m of markers) if (finite(values[m.index] ?? null)) out.add(m.index);
  return [...out].sort((a, b) => a - b);
}

/** Where a plot sits inside a standalone SVG (exports): its box in the parent's coordinates. */
export type PlotPlacement = { x: number; y: number; width: number; height: number; preserveAspectRatio?: string };

/**
 * The chart itself: one `<svg>` element with no HTML around it. `SvgChart`
 * puts it in a figure with a legend; the static export (`ExhibitSvg`) nests it
 * in a slide-sized SVG at `placement`.
 */
export function SvgPlot({
  label,
  periods,
  series,
  unit,
  compact = false,
  references = [],
  markers = [],
  description,
  zeroLine = false,
  viewWidth,
  dataLabels = false,
  lineLabels = "auto",
  placement,
}: SvgChartProps & { placement?: PlotPlacement }) {
  const W = compact ? (viewWidth ?? 360) : 720;
  const onRight = (s: ChartSeries) => s.unit !== undefined && s.unit !== unit;
  const right = series.filter(onRight);
  const L = compact ? 44 : 60;
  const R = right.length ? (compact ? 36 : 52) : 12;
  const font = compact ? 10 : 11;
  const barCount = series.filter((s) => s.kind === "bar").length;
  // Data labels: a smaller size beside grouped bars; room above the plot for two staggered rows, below it for negative bars.
  const labelFont = compact || barCount > 1 ? 9 : 10;
  const negativeBars = dataLabels && series.some((s) => s.kind === "bar" && s.values.some((v) => finite(v) && v < 0));
  const padTop = dataLabels ? labelFont * 2 + 6 : 0;
  const padBottom = negativeBars ? (labelFont + 3) * (barCount > 1 ? 2 : 1) : 0;
  // Wide charts keep a moderate height: tall enough to read, short enough that a full-width chart doesn't fill the screen.
  const H = (compact ? Math.round(Math.min(260, Math.max(140, W * 0.32))) : 280) + padTop + padBottom;
  const T = 10 + padTop;
  const B = (compact ? 24 : 30) + padBottom;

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
  const barX = (i: number, k: number) => px(cx(i) - (barW * bars.length) / 2 + barW * k);

  /** The data labels, positioned: bars first, then lines nudged clear of labels already at the same period. */
  type Placed = { key: string; x: number; y: number; text: string; anchor: "start" | "middle" | "end" };
  const labels: Placed[] = [];
  if (dataLabels) {
    const width = (text: string) => text.length * labelFont * 0.58;
    const anchorAt = (x: number, text: string): Placed["anchor"] => (x - width(text) / 2 < L ? "start" : x + width(text) / 2 > W - R ? "end" : "middle");
    // Every placed label's box; a later label tries a few positions and is left out (the values table has it) if all collide.
    type Box = { x0: number; x1: number; y0: number; y1: number };
    const boxes: Box[] = [];
    const boxOf = (x: number, ly: number, text: string, anchor: Placed["anchor"]): Box => {
      const w = width(text);
      const x0 = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2;
      return { x0: x0 - 2, x1: x0 + w + 2, y0: ly - labelFont, y1: ly + 2 };
    };
    const clashes = (b: Box) => boxes.some((o) => b.x0 < o.x1 && o.x0 < b.x1 && b.y0 < o.y1 && o.y0 < b.y1);
    const barTexts = bars.map(({ s }) => labeledIndices(s.values, markers).map((i) => ({ i, v: s.values[i] as number, text: labelUnit(s.unit ?? unit, s.values[i] as number) })));
    // Grouped bars whose labels are wider than a bar alternate between two rows, so neighbors do not overlap.
    const stagger = bars.length > 1 && barTexts.some((list) => list.some((l) => width(l.text) > barW));
    bars.forEach(({ s }, k) =>
      barTexts[k].forEach(({ i, v, text }) => {
        const shift = stagger && k % 2 === 1 ? labelFont + 2 : 0;
        const x = px(barX(i, k) + Math.max(1, barW - 2) / 2);
        const ly = px(v < 0 ? y(v) + labelFont + 2 + shift : y(v) - 4 - shift);
        boxes.push(boxOf(x, ly, text, "middle"));
        labels.push({ key: `bar-${s.label}-${i}`, x, y: ly, text, anchor: "middle" });
      }),
    );
    // Bars themselves are obstacles too, so a line label does not sit on top of a bar (unless asked to sit below its point).
    if (lineLabels === "auto") bars.forEach(({ s }, k) =>
      s.values.forEach((v, i) => {
        if (!finite(v)) return;
        const x0 = barX(i, k);
        boxes.push({ x0, x1: x0 + Math.max(1, barW - 2), y0: Math.min(y(v), y(0)), y1: Math.max(y(v), y(0)) });
      }),
    );
    lines.forEach(({ s }) =>
      labeledIndices(s.values, markers).forEach((i) => {
        const v = s.values[i] as number;
        const py = y(onRight(s) ? toLeft(v) : v);
        const text = labelUnit(s.unit ?? unit, v);
        const x = cx(i);
        const anchor = anchorAt(x, text);
        const step = labelFont + 3;
        // Above the point, then below, then further out each way.
        const above = [py - 8, py - 8 - step, py - 8 - 2 * step];
        const below = [py + labelFont + 7, py + labelFont + 7 + step];
        const tries = (lineLabels === "below" ? [...below, ...above] : [above[0], below[0], above[1], below[1], above[2]]).map(px);
        const ly = tries.find((t) => t - labelFont >= 0 && t <= H && !clashes(boxOf(x, t, text, anchor)));
        if (ly === undefined) return;
        boxes.push(boxOf(x, ly, text, anchor));
        labels.push({ key: `line-${s.label}-${i}`, x, y: ly, text, anchor });
      }),
    );
  }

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
          const x0 = barX(i, k);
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
      {labels.length > 0 && (
        // Decoration for sighted readers: the accessible name and the data table carry the values.
        <g aria-hidden="true" data-labels="" fontSize={labelFont} fill="#3a3a3a" stroke="#fff" strokeWidth={3} strokeLinejoin="round" paintOrder="stroke">
          {labels.map((l) => (
            <text key={l.key} x={l.x} y={l.y} textAnchor={l.anchor} data-label={l.key}>
              {l.text}
            </text>
          ))}
        </g>
      )}
    </svg>
  );
}

/** The chart in a figure, with a legend when it shows two or more series. */
export function SvgChart({ label, periods, series, unit, compact = false, references, markers, description, zeroLine, viewWidth, dataLabels, lineLabels }: SvgChartProps) {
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
      <SvgPlot
        label={label}
        periods={periods}
        series={series}
        unit={unit}
        compact={compact}
        references={references}
        markers={markers}
        description={description}
        zeroLine={zeroLine}
        viewWidth={viewWidth}
        dataLabels={dataLabels}
        lineLabels={lineLabels}
      />
    </figure>
  );
}
