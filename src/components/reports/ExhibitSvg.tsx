import { createElement, type ReactElement, type ReactNode } from "react";
import type { ExhibitDef, ExhibitIdentity, Variant } from "@/lib/reports/types";
import { readExhibit, RENDERER_VERSION, type ExhibitRead } from "./ExhibitView";
import { PERIOD_LABELS, SERIES_COLORS, UNIT_LABELS } from "./format";
import { SvgPlot } from "./SvgChart";

/**
 * A rendered exhibit as one standalone SVG (BP-03 contract L3, task 014): the
 * static artifact decks and PDF pages place. Pure SVG at a fixed 1600 x 900
 * (a 16:9 slide), no foreignObject and no web fonts, so any SVG reader and
 * Sharp draw it the same way. The chart is the renderer's own `SvgPlot`,
 * nested at a fixed box.
 *
 * Like `ExhibitView`, this computes nothing: it reads the exhibit's
 * selections once (`readExhibit`) and lays out what they return. The only
 * math is layout geometry and line wrapping.
 */

/** The variants a static export offers: interactive needs a host, performance needs actuals. */
export const EXPORT_VARIANTS = ["card", "exhibit", "detailed"] as const satisfies readonly Variant[];
export type ExportVariant = (typeof EXPORT_VARIANTS)[number];

export const SLIDE_WIDTH = 1600;
export const SLIDE_HEIGHT = 900;

/** Generic sans-serif stack: no network fetch, no bundled font required. */
const FONT = "'Segoe UI', 'Helvetica Neue', Arial, 'Liberation Sans', sans-serif";
const INK = "#0a0a0a";
const MID = "#5c5c5c";
const LINE = "#e4e4e0";
const PAD = 64;
const INNER = SLIDE_WIDTH - PAD * 2;
const FOOTER_TOP = 840;

/** Greedy word wrap by an average glyph width. Long words are kept whole. */
export function wrapText(text: string, fontSize: number, maxWidth: number): string[] {
  const perLine = Math.max(8, Math.floor(maxWidth / (fontSize * 0.53)));
  const lines: string[] = [];
  let cur = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${word}` : word;
    if (next.length > perLine && cur) {
      lines.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Wrapped text from a top edge; returns the element and the y below its last line. */
function Para({ text, x, top, size, width, color = INK, weight = 400, lineHeight = 1.4, maxLines }: {
  text: string;
  x: number;
  top: number;
  size: number;
  width: number;
  color?: string;
  weight?: number;
  lineHeight?: number;
  maxLines?: number;
}): { el: ReactElement; bottom: number } {
  let lines = wrapText(text, size, width);
  if (maxLines && lines.length > maxLines) lines = [...lines.slice(0, maxLines - 1), `${lines.slice(maxLines - 1).join(" ").slice(0, Math.floor(width / (size * 0.53)) - 3)}...`];
  const step = size * lineHeight;
  const el = (
    <text x={x} y={top + size} fontSize={size} fontWeight={weight} fill={color}>
      {lines.map((l, i) => (
        <tspan key={i} x={x} dy={i === 0 ? 0 : step}>
          {l}
        </tspan>
      ))}
    </text>
  );
  return { el, bottom: top + size + step * (lines.length - 1) + size * 0.4 };
}

/** Text cut to fit a width at a font size, with an ellipsis. */
function fit(text: string, size: number, width: number): string {
  const max = Math.max(4, Math.floor(width / (size * 0.53)));
  return text.length <= max ? text : `${text.slice(0, max - 3).trimEnd()}...`;
}

function Tile({ m, i, x, y, w, h, withPeriod }: { m: ExhibitRead["metrics"][number]; i: number; x: number; y: number; w: number; h: number; withPeriod: boolean }) {
  const dark = i === 0;
  // Short tiles (many metrics in a column) use smaller type so nothing leaves the tile.
  const small = h < 110;
  const labelSize = small ? 15 : 18;
  const valueSize = small ? Math.max(24, Math.min(36, h * 0.42)) : 44;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={16} fill={dark ? INK : "#ffffff"} stroke={dark ? INK : LINE} strokeWidth={1} />
      <text x={x + 24} y={y + (small ? 24 : 38)} fontSize={labelSize} fill={dark ? "#d6d6d6" : MID}>
        {fit(m.label, labelSize, w - 48)}
      </text>
      <text x={x + 24} y={small ? y + h - 14 : y + 90} fontSize={valueSize} fontWeight={600} fill={dark ? "#ffffff" : INK}>
        {m.text}
      </text>
      {withPeriod && (
        <text x={x + 24} y={y + h - 18} fontSize={15} fill={dark ? "#d6d6d6" : MID}>
          {PERIOD_LABELS[m.period]}, {UNIT_LABELS[m.unit]}
        </text>
      )}
    </g>
  );
}

/** Metric tiles in a row across `width`. Returns the y below them. */
function TileRow({ read, x, top, width, withPeriod }: { read: ExhibitRead; x: number; top: number; width: number; withPeriod: boolean }) {
  const n = read.metrics.length;
  if (!n) return { el: null, bottom: top };
  const gap = 20;
  const h = withPeriod ? 140 : 120;
  const w = (width - gap * (n - 1)) / n;
  const el = (
    <g>
      {read.metrics.map((m, i) => (
        <Tile key={m.id} m={m} i={i} x={x + i * (w + gap)} y={top} w={w} h={h} withPeriod={withPeriod} />
      ))}
    </g>
  );
  return { el, bottom: top + h };
}

/** Metric tiles stacked in a column, sized to fit `height`. */
function TileColumn({ read, x, top, width, height }: { read: ExhibitRead; x: number; top: number; width: number; height: number }) {
  const n = Math.max(1, read.metrics.length);
  const gap = n > 4 ? 10 : 16;
  const h = Math.max(64, Math.min(120, (height - gap * (n - 1)) / n));
  const el = (
    <g>
      {read.metrics.map((m, i) => (
        <Tile key={m.id} m={m} i={i} x={x} y={top + i * (h + gap)} w={width} h={h} withPeriod={false} />
      ))}
    </g>
  );
  return { el, bottom: top + read.metrics.length * (h + gap) - (read.metrics.length ? gap : 0) };
}

function Legend({ read, x, y }: { read: ExhibitRead; x: number; y: number }) {
  // Each entry starts after the ones before it: swatch, gap and an estimated label width.
  const starts = read.series.map((_, i) => x + read.series.slice(0, i).reduce((w, s) => w + 48 + s.label.length * 16 * 0.53, 0));
  return (
    <g>
      {read.series.map((s, i) => {
        const at = starts[i];
        const color = SERIES_COLORS[i % SERIES_COLORS.length];
        return (
          <g key={s.label}>
            {s.kind === "bar" ? <rect x={at} y={y - 11} width={12} height={12} rx={2} fill={color} /> : <rect x={at} y={y - 6} width={20} height={3} rx={1.5} fill={color} />}
            <text x={at + 28} y={y} fontSize={16} fill={MID}>
              {s.label}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** The chart nested at a box; the plot keeps its aspect ratio inside it. */
function Plot<R>({ exhibit, read, x, top, width, height, compact }: { exhibit: ExhibitDef<R>; read: ExhibitRead; x: number; top: number; width: number; height: number; compact: boolean }) {
  if (!read.series.length || height < 60) return null;
  const span = exhibit.periods.length > 1 ? `, ${exhibit.periods[0]} to ${exhibit.periods[exhibit.periods.length - 1]}` : "";
  const label = `${exhibit.title}: ${read.series.map((s) => s.label).join(" and ")}${span}`;
  return (
    <SvgPlot label={label} periods={exhibit.periods} series={read.series} unit={read.series[0].unit} compact={compact} placement={{ x, y: top, width, height, preserveAspectRatio: "xMinYMin meet" }} />
  );
}

/** The exhibit's table as text rows. Returns the y below it. */
function Table({ read, x, top, width, size = 17 }: { read: ExhibitRead; x: number; top: number; width: number; size?: number }) {
  const rowH = size * 1.9;
  // A one-value table (measure and value) gives the label most of the width.
  const labelW = read.headers.length <= 2 ? width * 0.72 : Math.min(420, width * 0.34);
  const cols = Math.max(1, read.headers.length - 1);
  const colW = (width - labelW) / cols;
  const el = (
    <g fontSize={size}>
      <rect x={x} y={top} width={width} height={rowH} fill="#f6f6f4" />
      {read.headers.map((h, i) => (
        <text key={`${h}-${i}`} x={i === 0 ? x + 12 : x + labelW + colW * i - 12} y={top + rowH * 0.66} textAnchor={i === 0 ? "start" : "end"} fill={MID} fontWeight={500}>
          {h}
        </text>
      ))}
      {read.rows.map((r, j) => {
        const y = top + rowH * (j + 1);
        return (
          <g key={r.label}>
            <text x={x + 12} y={y + rowH * 0.66} fill={INK}>
              {fit(r.label, size, labelW - 24)}
            </text>
            {r.cells.map((c, k) => (
              <text key={k} x={x + labelW + colW * (k + 1) - 12} y={y + rowH * 0.66} textAnchor="end" fill={INK}>
                {c}
              </text>
            ))}
            <line x1={x} x2={x + width} y1={y + rowH} y2={y + rowH} stroke={LINE} strokeWidth={1} />
          </g>
        );
      })}
    </g>
  );
  return { el, bottom: top + rowH * (read.rows.length + 1) };
}

function Qualifications({ items, x, top, width, size = 16, limit = Infinity }: { items: string[]; x: number; top: number; width: number; size?: number; limit?: number }) {
  if (!items.length || top + size * 3 > limit) return { el: null, bottom: top };
  let y = top;
  const parts: ReactElement[] = [
    <text key="h" x={x} y={y + size} fontSize={size} fontWeight={600} fill={INK}>
      Qualifications
    </text>,
  ];
  y += size * 1.7;
  for (const [i, q] of items.entries()) {
    const p = Para({ text: `• ${q}`, x, top: y, size, width, color: MID, lineHeight: 1.35 });
    // Stop before the footer; the sidecar and the detailed variant carry every qualification.
    if (p.bottom > limit) break;
    parts.push(<g key={i}>{p.el}</g>);
    y = p.bottom + 4;
  }
  return { el: <g>{parts}</g>, bottom: y };
}

/** The identity line: scenario, snapshot, exhibit and version, renderer, as-of and the version line. */
export function identityParts(identity: ExhibitIdentity): string[] {
  return [
    `Scenario: ${identity.scenarioLabel}`,
    identity.snapshotId ? `Snapshot ${identity.snapshotId}` : null,
    `Exhibit ${identity.exhibitId} v${identity.exhibitVersion}`,
    `Renderer v${identity.rendererVersion}`,
    `As of ${identity.asOf}`,
    identity.versionLine,
  ].filter((p): p is string => Boolean(p));
}

export type ExhibitSvgProps<R> = {
  exhibit: ExhibitDef<R>;
  result: R;
  variant: ExportVariant;
  identity: ExhibitIdentity;
};

/** One exhibit in one variant as a standalone 1600 x 900 SVG element. */
export function ExhibitSvg<R>({ exhibit, result, variant, identity }: ExhibitSvgProps<R>) {
  const read = readExhibit(exhibit, result);
  // The footer always names what was actually rendered.
  const id: ExhibitIdentity = { ...identity, exhibitId: exhibit.exhibitId, exhibitVersion: exhibit.version, rendererVersion: RENDERER_VERSION };

  const title = Para({ text: exhibit.title, x: PAD, top: 52, size: 40, width: INNER, weight: 600, maxLines: 1 });
  const question = Para({ text: exhibit.question, x: PAD, top: title.bottom + 4, size: 21, width: INNER, color: MID, maxLines: 1 });
  const conclusion = Para({ text: read.conclusion, x: PAD, top: question.bottom + 10, size: 26, width: INNER, maxLines: 3 });
  const bodyTop = conclusion.bottom + 28;
  const bodyBottom = FOOTER_TOP - 24;

  let body: ReactNode = null;
  if (variant === "card") {
    const scenario = Para({ text: `Scenario: ${id.scenarioLabel}`, x: PAD, top: bodyTop - 8, size: 17, width: INNER, color: MID, maxLines: 1 });
    const tiles = TileRow({ read, x: PAD, top: scenario.bottom + 8, width: INNER, withPeriod: true });
    // At slide size the full plot reads better than the compact one, which would scale its text up.
    const legendY = tiles.bottom + 36;
    const chartTop = read.series.length > 1 ? legendY + 16 : tiles.bottom + 28;
    body = (
      <g>
        {scenario.el}
        {tiles.el}
        {read.series.length > 1 && <Legend read={read} x={PAD} y={legendY} />}
        <Plot exhibit={exhibit} read={read} x={PAD} top={chartTop} width={INNER} height={bodyBottom - chartTop} compact={false} />
      </g>
    );
  } else if (variant === "exhibit") {
    const side = 420;
    const gap = 40;
    const left = INNER - side - gap;
    const table = { size: 16, rows: read.rows.length + 1 };
    const tableH = table.size * 1.9 * table.rows;
    const legendY = bodyTop + 12;
    const chartTop = legendY + 16;
    // Below this height the nested plot scales its text down past reading size; the table carries the figures.
    const chartH = bodyBottom - tableH - 24 - chartTop;
    const showChart = chartH >= 220;
    const tbl = Table({ read, x: PAD, top: chartH >= 220 ? bodyBottom - tableH : bodyTop, width: left, size: table.size });
    // Tiles take what the column has, keeping room for at least the first qualification.
    const qualsRoom = exhibit.qualifications.length ? 15 * 1.7 + wrapText(`• ${exhibit.qualifications[0]}`, 15, side).length * 15 * 1.35 + 40 : 0;
    const tiles = TileColumn({ read, x: PAD + left + gap, top: bodyTop, width: side, height: bodyBottom - bodyTop - qualsRoom });
    const quals = Qualifications({ items: exhibit.qualifications, x: PAD + left + gap, top: tiles.bottom + 28, width: side, size: 15, limit: bodyBottom });
    body = (
      <g>
        {showChart && read.series.length > 1 && <Legend read={read} x={PAD} y={legendY} />}
        {showChart && <Plot exhibit={exhibit} read={read} x={PAD} top={chartTop} width={left} height={chartH} compact={false} />}
        {tbl.el}
        {tiles.el}
        {quals.el}
      </g>
    );
  } else {
    const tiles = TileRow({ read, x: PAD, top: bodyTop, width: INNER, withPeriod: true });
    const tbl = Table({ read, x: PAD, top: tiles.bottom + 28, width: INNER, size: 17 });
    const head = Para({ text: "Methodology", x: PAD, top: tbl.bottom + 24, size: 17, width: INNER, weight: 600 });
    const method = Para({ text: exhibit.methodology, x: PAD, top: head.bottom, size: 16, width: INNER, color: MID, lineHeight: 1.35, maxLines: 4 });
    const quals = Qualifications({ items: exhibit.qualifications, x: PAD, top: method.bottom + 16, width: INNER, size: 16, limit: bodyBottom });
    body = (
      <g>
        {tiles.el}
        {tbl.el}
        {head.el}
        {method.el}
        {quals.el}
      </g>
    );
  }

  const footer = Para({ text: identityParts(id).join(" · "), x: PAD, top: FOOTER_TOP + 14, size: 15, width: INNER, color: MID, lineHeight: 1.3, maxLines: 2 });

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={SLIDE_WIDTH}
      height={SLIDE_HEIGHT}
      viewBox={`0 0 ${SLIDE_WIDTH} ${SLIDE_HEIGHT}`}
      fontFamily={FONT}
      role="img"
      aria-labelledby="exhibit-title exhibit-desc"
      data-exhibit={exhibit.exhibitId}
      data-variant={variant}
    >
      <title id="exhibit-title">{exhibit.title}</title>
      <desc id="exhibit-desc">{read.conclusion}</desc>
      <rect x={0} y={0} width={SLIDE_WIDTH} height={SLIDE_HEIGHT} fill="#ffffff" />
      {title.el}
      {question.el}
      {conclusion.el}
      {body}
      <line x1={PAD} x2={SLIDE_WIDTH - PAD} y1={FOOTER_TOP} y2={FOOTER_TOP} stroke={LINE} strokeWidth={1} />
      <g data-exhibit-identity="">{footer.el}</g>
    </svg>
  );
}

/** The standalone SVG document: XML declaration plus the rendered element. */
export async function renderExhibitSvg<R>(props: ExhibitSvgProps<R>): Promise<string> {
  // Loaded on use: Next.js refuses a static react-dom/server import in an App Route (the export route).
  const { renderToStaticMarkup } = await import("react-dom/server");
  return `<?xml version="1.0" encoding="UTF-8"?>\n${renderToStaticMarkup(createElement(ExhibitSvg<R>, props))}\n`;
}
