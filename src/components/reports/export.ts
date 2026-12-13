/**
 * Static exhibit exports (BP-03 contract L3, task 014; decision M18).
 *
 * One exhibit, one result, one variant: a standalone SVG drawn by the
 * renderer (`ExhibitSvg`), a PNG made from that SVG by Sharp, and a JSON
 * sidecar with the exhibit's data and identity. Deck generators place the
 * image and quote figures from the sidecar; they never compute or retype one.
 *
 * Pure apart from the PNG step, so the route stays thin and the builder is
 * testable without HTTP. Hashes come in from the caller: this module stays
 * free of node imports, like the rest of the renderer. Nothing here computes a figure: metric values and
 * series are the exhibit's own selections on the result it is given.
 */
import type { ExhibitDef, ExhibitIdentity, Period, Unit } from "@/lib/reports/types";
import { NOT_AVAILABLE } from "./format";
import { RENDERER_VERSION } from "./ExhibitView";
import { EXPORT_VARIANTS, renderExhibitSvg, SLIDE_HEIGHT, SLIDE_WIDTH, type ExportVariant } from "./ExhibitSvg";

export { EXPORT_VARIANTS, type ExportVariant };
export const EXPORT_FORMATS = ["svg", "png", "json"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export type ExhibitSidecar = {
  identity: ExhibitIdentity;
  title: string;
  variant: ExportVariant;
  inputHash: string;
  outputHash: string;
  metrics: { metricId: string; label: string; unit: Unit; period: Period; value: number | null; formatted: string }[];
  series: { seriesId: string; label: string; unit: Unit; values: (number | null)[] }[];
  periods: string[];
  conclusion: string;
  qualifications: string[];
  /** Pixel size of the SVG and PNG. */
  size: { width: number; height: number };
};

export type ExportRequest<R> = {
  exhibit: ExhibitDef<R>;
  result: R;
  variant: ExportVariant;
  identity: ExhibitIdentity;
  /** The snapshot's hashes (or, for an unsaved run, the hashes of its inputs and outputs). */
  inputHash: string;
  outputHash: string;
};

/** The identity with the exhibit's own id and version and this renderer's version filled in. */
function fullIdentity<R>(exhibit: ExhibitDef<R>, identity: ExhibitIdentity): ExhibitIdentity {
  return { ...identity, exhibitId: exhibit.exhibitId, exhibitVersion: exhibit.version, rendererVersion: RENDERER_VERSION };
}

/** The JSON sidecar: unrounded values as the exhibit reads them, plus their display text. */
export function exhibitSidecar<R>({ exhibit, result, variant, identity, inputHash, outputHash }: ExportRequest<R>): ExhibitSidecar {
  return {
    identity: fullIdentity(exhibit, identity),
    title: exhibit.title,
    variant,
    inputHash,
    outputHash,
    metrics: exhibit.metrics.map((m) => {
      const v = m.read(result);
      const value = v !== null && Number.isFinite(v) ? v : null;
      return { metricId: m.metricId, label: m.label, unit: m.unit, period: m.period, value, formatted: value === null ? (m.empty ?? NOT_AVAILABLE) : m.format(value) };
    }),
    series: exhibit.series.map((s) => ({ seriesId: s.seriesId, label: s.label, unit: s.unit, values: s.values(result).map((v) => (v !== null && Number.isFinite(v) ? v : null)) })),
    periods: [...exhibit.periods],
    conclusion: exhibit.conclusion(result),
    qualifications: [...exhibit.qualifications],
    size: { width: SLIDE_WIDTH, height: SLIDE_HEIGHT },
  };
}

/** The SVG document and its sidecar, from one read of the exhibit. */
export async function buildExhibitExport<R>(req: ExportRequest<R>): Promise<{ svg: string; sidecar: ExhibitSidecar }> {
  const identity = fullIdentity(req.exhibit, req.identity);
  return {
    svg: await renderExhibitSvg({ exhibit: req.exhibit, result: req.result, variant: req.variant, identity }),
    sidecar: exhibitSidecar({ ...req, identity }),
  };
}

/** PNG of the SVG at its own size (1600 x 900), through Sharp. */
export async function exhibitPng(svg: string): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  return sharp(Buffer.from(svg, "utf8"), { density: 72 }).png().toBuffer();
}
