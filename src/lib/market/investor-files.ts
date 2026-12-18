import { BlobSASPermissions, BlobServiceClient } from "@azure/storage-blob";
import { cachedFor, CAMPAIGN_TTL_MS } from "@/lib/ttl-cache";

/**
 * The deck, the welcome video and Ralph's photo (investor raise FR-07, FR-08, FR-23, owner
 * decision 6). They are blobs in the private container `private-investor`,
 * at fixed names per campaign, uploaded by scripts/investor-upload.mjs and
 * never in this repository.
 *
 * The page gets short-lived read links (SAS) signed with the storage account
 * key, so the browser fetches the file straight from Blob Storage, which
 * answers the byte-range requests a video player needs (spike, question 3).
 */

export const INVESTOR_CONTAINER = "private-investor";
export const FILE_KINDS = ["deck", "video", "photo"] as const;
export type FileKind = (typeof FILE_KINDS)[number];

const FILE_NAMES: Record<FileKind, string> = { deck: "deck.pdf", video: "video.mp4", photo: "photo.jpg" };
export const CONTENT_TYPES: Record<FileKind, string> = { deck: "application/pdf", video: "video/mp4", photo: "image/jpeg" };
/** How long a signed link lasts (spec assumption: 2 hours). */
export const LINK_TTL_MS = 2 * 3_600_000;

export type FileInfo = { kind: FileKind; size: number; uploadedAt?: string };

export function blobName(slug: string, kind: FileKind): string {
  return `${slug}/${FILE_NAMES[kind]}`;
}

function client(): BlobServiceClient | null {
  const cs = process.env.STORAGE_ACCOUNT_CONNECTION?.trim();
  if (!cs) return null;
  try {
    return BlobServiceClient.fromConnectionString(cs);
  } catch {
    return null;
  }
}

/** Whether the file exists, with its size and upload time. Null when it does not or storage is off. */
export async function fileInfo(slug: string, kind: FileKind): Promise<FileInfo | null> {
  const svc = client();
  if (!svc) return null;
  try {
    const props = await svc.getContainerClient(INVESTOR_CONTAINER).getBlobClient(blobName(slug, kind)).getProperties();
    return { kind, size: props.contentLength ?? 0, uploadedAt: props.lastModified?.toISOString() };
  } catch {
    return null;
  }
}

/** fileInfo, kept briefly for the investor view (ttl-cache.ts); uploads show within a minute. */
export function fileInfoCached(slug: string, kind: FileKind): Promise<FileInfo | null> {
  return cachedFor(`file:${slug}:${kind}`, CAMPAIGN_TTL_MS, () => fileInfo(slug, kind));
}

/** A view link to a file, kept briefly (ttl-cache.ts); still valid for nearly LINK_TTL_MS when served. */
export function signedFileUrlCached(slug: string, kind: FileKind): Promise<string | null> {
  return cachedFor(`signed:${slug}:${kind}`, CAMPAIGN_TTL_MS, () => signedFileUrl(slug, kind));
}

/**
 * A read-only link to one file for LINK_TTL_MS, or null when the file does
 * not exist. `download` asks the browser to save rather than show it.
 */
export async function signedFileUrl(slug: string, kind: FileKind, opts: { download?: string; now?: Date } = {}): Promise<string | null> {
  const svc = client();
  if (!svc) return null;
  const blob = svc.getContainerClient(INVESTOR_CONTAINER).getBlobClient(blobName(slug, kind));
  try {
    if (!(await blob.exists())) return null;
    const now = opts.now ?? new Date();
    return await blob.generateSasUrl({
      permissions: BlobSASPermissions.parse("r"),
      // A little slack for clock skew between the site and storage.
      startsOn: new Date(now.getTime() - 5 * 60_000),
      expiresOn: new Date(now.getTime() + LINK_TTL_MS),
      contentType: CONTENT_TYPES[kind],
      contentDisposition: opts.download ? `attachment; filename="${opts.download.replace(/"/g, "")}"` : undefined,
    });
  } catch (err) {
    console.error("[investor] signed link failed:", (err as Error).message);
    return null;
  }
}

// ----- Diligence files (Engagement Method FR-25, task 014) -----

/**
 * The program's diligence files: blobs under `<campaign>/diligence/` in the
 * private container, uploaded with `scripts/investor-upload.mjs <campaign>
 * diligence <file>` and never in this repository. A participant reaches them
 * only through `/api/investor/diligence`, which asks `authorize` for the
 * diligence class on every request, so a link is refused before diligence
 * opens and again once it closes. The signed links are short (10 minutes):
 * each click asks again.
 */
export const DILIGENCE_LINK_TTL_MS = 10 * 60_000;
export const DILIGENCE_TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
} as const;
/** The upload script names files to this rule; anything else is never signed. */
const DILIGENCE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 ._()-]{0,99}\.(pdf|docx|xlsx|pptx)$/;

export type DiligenceFile = { name: string; size: number; uploadedAt?: string };

export function isDiligenceFileName(value: unknown): value is string {
  return typeof value === "string" && DILIGENCE_NAME_RE.test(value) && !value.includes("..");
}

export function diligenceBlobName(slug: string, name: string): string {
  return `${slug}/diligence/${name}`;
}

/** The program's diligence files by name, or none without storage. Call only after `authorize`. */
export async function listDiligenceFiles(slug: string): Promise<DiligenceFile[]> {
  const svc = client();
  if (!svc) return [];
  const prefix = `${slug}/diligence/`;
  const out: DiligenceFile[] = [];
  try {
    for await (const b of svc.getContainerClient(INVESTOR_CONTAINER).listBlobsFlat({ prefix })) {
      const name = b.name.slice(prefix.length);
      if (!isDiligenceFileName(name)) continue;
      out.push({ name, size: b.properties.contentLength ?? 0, uploadedAt: b.properties.lastModified?.toISOString() });
      if (out.length >= 200) break;
    }
  } catch (err) {
    if ((err as { statusCode?: number }).statusCode !== 404) console.error("[investor] diligence list failed:", (err as Error).message);
    return [];
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** A short read link to one diligence file, or null when there is no such file. Call only after `authorize`. */
export async function signedDiligenceUrl(slug: string, name: string, now = new Date()): Promise<string | null> {
  if (!isDiligenceFileName(name)) return null;
  const svc = client();
  if (!svc) return null;
  const blob = svc.getContainerClient(INVESTOR_CONTAINER).getBlobClient(diligenceBlobName(slug, name));
  try {
    if (!(await blob.exists())) return null;
    const ext = name.slice(name.lastIndexOf(".") + 1) as keyof typeof DILIGENCE_TYPES;
    return await blob.generateSasUrl({
      permissions: BlobSASPermissions.parse("r"),
      startsOn: new Date(now.getTime() - 5 * 60_000),
      expiresOn: new Date(now.getTime() + DILIGENCE_LINK_TTL_MS),
      contentType: DILIGENCE_TYPES[ext],
      contentDisposition: `attachment; filename="${name.replace(/"/g, "")}"`,
    });
  } catch (err) {
    console.error("[investor] diligence link failed:", (err as Error).message);
    return null;
  }
}

/** "4.2 MB" */
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ----- The deck as slides (task 055) -----

/**
 * The deck's slides, for the viewer on the page. `scripts/investor-upload.mjs
 * <campaign> slides <folder>` stores each slide as WebP with a thumbnail under
 * `<campaign>/slides/<version>/`, a manifest with each slide's headline (the
 * alt text, which is deck text and so never in this repository), and last a
 * pointer `<campaign>/slides/current.json` naming the version. A new version
 * gets new names, so no browser keeps an old slide.
 */
/** `appendix`: after the core slides; the page shows it only when the investor asks for it. */
export type DeckSlide = { n: number; alt: string; src: string; thumb: string; appendix?: true };
export type DeckSlides = { version: string; slides: DeckSlide[] };
type ManifestSlide = { n: number; full: string; thumb: string; alt: string; appendix?: true };
export type SlideManifest = { version: string; slides: ManifestSlide[] };

const VERSION_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}[a-z0-9-]{0,20}$/;
const SLIDE_FILE_RE = /^[0-9]{2}(-thumb)?\.webp$/;

/** Pure: a manifest read from storage, checked, or null. */
export function parseSlideManifest(raw: unknown): SlideManifest | null {
  const m = raw as { version?: unknown; slides?: unknown } | null;
  if (!m || typeof m.version !== "string" || !VERSION_RE.test(m.version) || !Array.isArray(m.slides)) return null;
  const slides: ManifestSlide[] = [];
  for (const s of m.slides as Record<string, unknown>[]) {
    if (!s || typeof s.n !== "number" || typeof s.full !== "string" || typeof s.thumb !== "string") return null;
    if (!SLIDE_FILE_RE.test(s.full) || !SLIDE_FILE_RE.test(s.thumb)) return null;
    slides.push({ n: s.n, full: s.full, thumb: s.thumb, alt: typeof s.alt === "string" ? s.alt.slice(0, 300) : `Slide ${s.n}`, ...(s.appendix === true ? { appendix: true as const } : {}) });
  }
  if (slides.length === 0 || slides.length > 60) return null;
  return { version: m.version, slides: slides.sort((a, b) => a.n - b.n) };
}

async function readJson(svc: BlobServiceClient, name: string): Promise<unknown> {
  try {
    const buf = await svc.getContainerClient(INVESTOR_CONTAINER).getBlobClient(name).downloadToBuffer();
    return JSON.parse(buf.toString("utf8"));
  } catch {
    return null;
  }
}

/** Manifests by campaign for a few minutes, so each page load does not read two blobs. */
const manifestCache = new Map<string, { at: number; manifest: SlideManifest | null }>();
const MANIFEST_TTL_MS = 5 * 60_000;

/** Drop this instance's cached manifest after staff publish or roll back the deck (other instances catch up within the TTL). */
export function forgetSlideManifest(slug: string): void {
  manifestCache.delete(slug);
}

async function currentManifest(svc: BlobServiceClient, slug: string, now: Date): Promise<SlideManifest | null> {
  const hit = manifestCache.get(slug);
  if (hit && now.getTime() - hit.at < MANIFEST_TTL_MS) return hit.manifest;
  const pointer = (await readJson(svc, `${slug}/slides/current.json`)) as { version?: unknown } | null;
  const version = typeof pointer?.version === "string" && VERSION_RE.test(pointer.version) ? pointer.version : null;
  const manifest = version ? parseSlideManifest(await readJson(svc, `${slug}/slides/${version}/manifest.json`)) : null;
  manifestCache.set(slug, { at: now.getTime(), manifest });
  return manifest;
}

/**
 * The current slides with read links for LINK_TTL_MS, or null when none are
 * uploaded. The links are signed here, with no call to storage.
 */
export async function deckSlides(slug: string, now = new Date()): Promise<DeckSlides | null> {
  const svc = client();
  if (!svc) return null;
  try {
    const manifest = await currentManifest(svc, slug, now);
    if (!manifest) return null;
    const container = svc.getContainerClient(INVESTOR_CONTAINER);
    const sign = (file: string) =>
      container.getBlobClient(`${slug}/slides/${manifest.version}/${file}`).generateSasUrl({
        permissions: BlobSASPermissions.parse("r"),
        startsOn: new Date(now.getTime() - 5 * 60_000),
        expiresOn: new Date(now.getTime() + LINK_TTL_MS),
        contentType: "image/webp",
      });
    const slides = await Promise.all(manifest.slides.map(async (s) => ({ n: s.n, alt: s.alt, src: await sign(s.full), thumb: await sign(s.thumb), ...(s.appendix ? { appendix: true as const } : {}) })));
    return { version: manifest.version, slides };
  } catch (err) {
    console.error("[investor] slide links failed:", (err as Error).message);
    return null;
  }
}
