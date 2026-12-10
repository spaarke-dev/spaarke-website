#!/usr/bin/env node
// Upload the deck or the welcome video for a raise campaign (investor raise
// FR-23). The files never go in this repository, which is public.
//
//   STORAGE_ACCOUNT_CONNECTION="..." node scripts/investor-upload.mjs <campaign> deck <file.pdf>
//   STORAGE_ACCOUNT_CONNECTION="..." node scripts/investor-upload.mjs <campaign> video <file.mp4>
//   STORAGE_ACCOUNT_CONNECTION="..." node scripts/investor-upload.mjs <campaign> slides <folder>
//   STORAGE_ACCOUNT_CONNECTION="..." node scripts/investor-upload.mjs <campaign> photo <file.jpg>
//
// photo: Ralph's photo for A Word from Ralph on Our Pitch, a JPEG of at most 5 MB
// (square, about 600 pixels, looks best).
//
//   STORAGE_ACCOUNT_CONNECTION="..." node scripts/investor-upload.mjs <campaign> diligence <file>
//
// diligence (Engagement Method task 014): a PDF, Word, Excel or PowerPoint
// file for the diligence view, at private-investor/<campaign>/diligence/<name>,
// where the name is the file's own, tidied to letters, digits, spaces and
// ._()- (the site lists and signs nothing else). The same name again replaces
// the file. Participants see it only while Spaarke has diligence open for
// their engagement. To take a file away, delete the blob, for example with
// az storage blob delete -c private-investor -n "<campaign>/diligence/<name>".
//
// slides (task 055): the folder holds the deck's slide PNGs and a slides.json,
// { "version": "2026-12-08", "slides": [{ "file": "01-cover.png", "alt": "..." }] },
// as the deck session exports them. A slide may carry "appendix": true; the
// appendix follows the core slides, and the page shows it only on request. Each slide becomes a WebP and a thumbnail
// under <campaign>/slides/<version>/ with a manifest of the alt texts, and
// last <campaign>/slides/current.json points the page at the new version.
// Upload the deck's PDF with the deck command, for the download.
//
// The file goes to private-investor/<campaign>/deck.pdf or video.mp4 in the
// site's storage account, replacing the previous one. The connection string
// comes from the environment only; it is never read from a file or printed.
// Get it with:
//
//   az storage account show-connection-string -n stspaarkewebsite -g rg-spaarke-website --query connectionString -o tsv
//
// The type is checked from the file's own bytes: a deck must be a PDF and a
// video an MP4. A video whose index is at the end plays only after it has
// loaded; the script warns, and docs/investor-raise-setup.md says how to fix it.

import { open, readFile, stat } from "node:fs/promises";
import { basename, join } from "node:path";

const CONTAINER = "private-investor";
const KINDS = {
  deck: { blob: "deck.pdf", contentType: "application/pdf", label: "PDF" },
  video: { blob: "video.mp4", contentType: "video/mp4", label: "MP4" },
  photo: { blob: "photo.jpg", contentType: "image/jpeg", label: "the photo" },
};
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
const MAX_BYTES = { deck: 100 * 1024 * 1024, video: 2 * 1024 * 1024 * 1024, photo: 5 * 1024 * 1024 };

function fail(message, code = 2) {
  console.error(`investor-upload: ${message}`);
  process.exit(code);
}

async function readHead(path, bytes) {
  const fh = await open(path, "r");
  try {
    const buf = Buffer.alloc(bytes);
    const { bytesRead } = await fh.read(buf, 0, bytes, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    await fh.close();
  }
}

/** True when the bytes start like a PDF. */
export function looksLikePdf(head) {
  return head.subarray(0, 5).toString("latin1") === "%PDF-";
}

/** True when the bytes start like a PNG. */
export function looksLikePng(head) {
  return head.length >= 8 && head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
}

const VERSION_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}[a-z0-9-]{0,20}$/;
const PNG_NAME_RE = /^[0-9]{2}-[a-z0-9-]{1,40}\.png$/;

/**
 * Check a slides.json and return { version, slides: [{ n, file, alt }] }, or
 * throw with what is wrong. Slides are numbered in the order given.
 */
export function parseSlidesJson(raw) {
  if (!raw || typeof raw !== "object") throw new Error("slides.json is not an object");
  if (typeof raw.version !== "string" || !VERSION_RE.test(raw.version)) throw new Error("slides.json needs a version such as 2026-12-08");
  if (!Array.isArray(raw.slides) || raw.slides.length === 0 || raw.slides.length > 60) throw new Error("slides.json needs 1 to 60 slides");
  const seen = new Set();
  const slides = raw.slides.map((s, i) => {
    if (!s || typeof s.file !== "string" || !PNG_NAME_RE.test(s.file)) throw new Error(`slide ${i + 1}: the file must be named like 01-cover.png`);
    if (seen.has(s.file)) throw new Error(`slide ${i + 1}: ${s.file} is listed twice`);
    seen.add(s.file);
    const alt = typeof s.alt === "string" ? s.alt.replace(/\s+/g, " ").trim().slice(0, 300) : "";
    if (!alt) throw new Error(`slide ${i + 1}: alt text is missing`);
    if (s.appendix !== undefined && s.appendix !== true) throw new Error(`slide ${i + 1}: appendix must be true or left out`);
    return { n: i + 1, file: s.file, alt, ...(s.appendix ? { appendix: true } : {}) };
  });
  const firstAppendix = slides.findIndex((s) => s.appendix);
  if (firstAppendix === 0) throw new Error("the deck needs core slides before the appendix");
  if (firstAppendix > 0 && slides.slice(firstAppendix).some((s) => !s.appendix)) throw new Error("appendix slides must all come after the core slides");
  return { version: raw.version, slides };
}

/** The blob names for slide n: zero-padded, so they sort. */
export function slideNames(n) {
  const nn = String(n).padStart(2, "0");
  return { full: `${nn}.webp`, thumb: `${nn}-thumb.webp` };
}

async function uploadSlides(slug, folder) {
  let spec;
  try {
    spec = parseSlidesJson(JSON.parse(await readFile(join(folder, "slides.json"), "utf8")));
  } catch (err) {
    fail(err?.code === "ENOENT" ? "the folder has no slides.json" : err.message);
  }
  for (const s of spec.slides) {
    const head = await readHead(join(folder, s.file), 8).catch(() => Buffer.alloc(0));
    if (!looksLikePng(head)) fail(`${s.file} is missing or not a PNG`);
  }
  const cs = process.env.STORAGE_ACCOUNT_CONNECTION?.trim();
  if (!cs) fail("set STORAGE_ACCOUNT_CONNECTION in the environment (see the top of this script)");

  // sharp comes with Next.js, which this site depends on.
  const sharp = (await import("sharp")).default;
  const { BlobServiceClient } = await import("@azure/storage-blob");
  const container = BlobServiceClient.fromConnectionString(cs).getContainerClient(CONTAINER);
  await container.createIfNotExists();
  const base = `${slug}/slides/${spec.version}`;
  const immutable = { blobContentType: "image/webp", blobCacheControl: "private, max-age=604800, immutable" };
  const manifest = { version: spec.version, slides: [] };
  let bytes = 0;
  for (const s of spec.slides) {
    const png = await readFile(join(folder, s.file));
    const full = await sharp(png).resize({ width: 1920, withoutEnlargement: true }).webp({ quality: 88 }).toBuffer();
    const thumb = await sharp(png).resize({ width: 480 }).webp({ quality: 76 }).toBuffer();
    const names = slideNames(s.n);
    await container.getBlockBlobClient(`${base}/${names.full}`).uploadData(full, { blobHTTPHeaders: immutable });
    await container.getBlockBlobClient(`${base}/${names.thumb}`).uploadData(thumb, { blobHTTPHeaders: immutable });
    bytes += full.length + thumb.length;
    manifest.slides.push({ n: s.n, full: names.full, thumb: names.thumb, alt: s.alt, ...(s.appendix ? { appendix: true } : {}) });
  }
  const json = { blobContentType: "application/json", blobCacheControl: "no-store" };
  await container.getBlockBlobClient(`${base}/manifest.json`).uploadData(Buffer.from(JSON.stringify(manifest)), { blobHTTPHeaders: json });
  // Last, so the page never points at a half-uploaded version.
  await container.getBlockBlobClient(`${slug}/slides/current.json`).uploadData(Buffer.from(JSON.stringify({ version: spec.version })), { blobHTTPHeaders: json });
  console.log(`Uploaded ${spec.slides.length} slides, version ${spec.version}, ${(bytes / (1024 * 1024)).toFixed(1)} MB, to ${CONTAINER}/${base}/.`);
  console.log("The page shows them within five minutes. Upload the PDF with the deck command for the download.");
}

/** True when the bytes start like an MP4 (an ISO media file with an `ftyp` box). */
export function looksLikeMp4(head) {
  return head.length >= 12 && head.subarray(4, 8).toString("latin1") === "ftyp";
}

/**
 * Walk the top-level boxes and report whether `moov` (the index) comes before
 * `mdat` (the media), which is what lets a browser start playing at once.
 */
export async function moovFirst(path, size) {
  const fh = await open(path, "r");
  try {
    let pos = 0;
    const header = Buffer.alloc(16);
    for (let i = 0; i < 64 && pos + 8 <= size; i++) {
      await fh.read(header, 0, 16, pos);
      let len = header.readUInt32BE(0);
      const type = header.subarray(4, 8).toString("latin1");
      if (type === "moov") return true;
      if (type === "mdat") return false;
      if (len === 1) len = Number(header.readBigUInt64BE(8));
      else if (len === 0) return false;
      if (len < 8) return false;
      pos += len;
    }
    return false;
  } finally {
    await fh.close();
  }
}

// ----- Diligence files (Engagement Method task 014) -----

const DILIGENCE_TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
/** The same rule as isDiligenceFileName in src/lib/market/investor-files.ts. */
const DILIGENCE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 ._()-]{0,99}\.(pdf|docx|xlsx|pptx)$/;
const DILIGENCE_MAX_BYTES = 200 * 1024 * 1024;

/**
 * The blob name for a diligence file: its own name, other characters made
 * "-", runs of them collapsed, at most 100 characters before the extension.
 * Null for a type the diligence view does not serve.
 */
export function diligenceName(fileName) {
  const base = basename(String(fileName));
  const dot = base.lastIndexOf(".");
  if (dot <= 0) return null;
  const ext = base.slice(dot + 1).toLowerCase();
  if (!(ext in DILIGENCE_TYPES)) return null;
  const stem = base
    .slice(0, dot)
    .replace(/[^A-Za-z0-9 ._()-]+/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/-{2,}/g, "-")
    .replace(/^[^A-Za-z0-9]+/, "")
    .trim()
    .slice(0, 100)
    .trim();
  const name = `${stem}.${ext}`;
  return stem && DILIGENCE_NAME_RE.test(name) && !name.includes("..") ? name : null;
}

/** True when the bytes start like the type the extension names: a PDF, or an Office file (a ZIP). */
export function looksLikeDiligence(name, head) {
  if (name.endsWith(".pdf")) return looksLikePdf(head);
  return head.length >= 4 && head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
}

async function uploadDiligence(slug, file) {
  const name = diligenceName(file);
  if (!name) fail(`${basename(file)} must be a PDF, Word, Excel or PowerPoint file (.pdf, .docx, .xlsx, .pptx) with a usable name`);
  let info;
  try {
    info = await stat(file);
  } catch {
    fail(`cannot read ${basename(file)}`);
  }
  if (!info.isFile() || info.size === 0) fail(`${basename(file)} is not a file with content`);
  if (info.size > DILIGENCE_MAX_BYTES) fail(`${basename(file)} is larger than the diligence limit`);
  if (!looksLikeDiligence(name, await readHead(file, 8))) fail(`${basename(file)} is not the type its name says`);

  const cs = process.env.STORAGE_ACCOUNT_CONNECTION?.trim();
  if (!cs) fail("set STORAGE_ACCOUNT_CONNECTION in the environment (see the top of this script)");
  const { BlobServiceClient } = await import("@azure/storage-blob");
  const container = BlobServiceClient.fromConnectionString(cs).getContainerClient(CONTAINER);
  await container.createIfNotExists();
  const blobName = `${slug}/diligence/${name}`;
  const ext = name.slice(name.lastIndexOf(".") + 1);
  await container.getBlockBlobClient(blobName).uploadFile(file, {
    blobHTTPHeaders: { blobContentType: DILIGENCE_TYPES[ext], blobCacheControl: "private, no-store" },
    blockSize: 8 * 1024 * 1024,
    concurrency: 4,
  });
  console.log(`Uploaded a diligence file, ${(info.size / (1024 * 1024)).toFixed(1)} MB, to ${CONTAINER}/${slug}/diligence/.`);
  console.log("It shows in the diligence view of every engagement whose diligence is open.");
}

async function main() {
  const [slug, kind, file] = process.argv.slice(2);
  if (!slug || !kind || !file) fail("usage: node scripts/investor-upload.mjs <campaign> deck|video|photo|diligence <file>, or slides <folder>");
  if (!SLUG_RE.test(slug)) fail("the campaign must be its short name, such as seed-2027");
  if (kind === "slides") return uploadSlides(slug, file);
  if (kind === "diligence") return uploadDiligence(slug, file);
  const spec = KINDS[kind];
  if (!spec) fail("the second argument must be deck, video, photo, diligence or slides");

  let info;
  try {
    info = await stat(file);
  } catch {
    fail(`cannot read ${basename(file)}`);
  }
  if (!info.isFile() || info.size === 0) fail(`${basename(file)} is not a file with content`);
  if (info.size > MAX_BYTES[kind]) fail(`${basename(file)} is larger than the ${kind} limit`);

  const head = await readHead(file, 16);
  if (kind === "deck" && !looksLikePdf(head)) fail(`${basename(file)} is not a PDF`);
  if (kind === "video" && !looksLikeMp4(head)) fail(`${basename(file)} is not an MP4`);
  if (kind === "photo" && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) fail(`${basename(file)} is not a JPEG`);
  if (kind === "video" && !(await moovFirst(file, info.size))) {
    console.warn(
      "investor-upload: warning: the video's index is at the end, so it plays only after it has loaded. " +
        "Export it again with HandBrake's Web Optimized, or ffmpeg -movflags +faststart.",
    );
  }

  const cs = process.env.STORAGE_ACCOUNT_CONNECTION?.trim();
  if (!cs) fail("set STORAGE_ACCOUNT_CONNECTION in the environment (see the top of this script)");

  const { BlobServiceClient } = await import("@azure/storage-blob");
  const container = BlobServiceClient.fromConnectionString(cs).getContainerClient(CONTAINER);
  // The container is made private in task 002; this only covers a fresh emulator.
  await container.createIfNotExists();
  const blobName = `${slug}/${spec.blob}`;
  const blob = container.getBlockBlobClient(blobName);
  await blob.uploadFile(file, {
    blobHTTPHeaders: { blobContentType: spec.contentType, blobCacheControl: "private, max-age=3600" },
    blockSize: 8 * 1024 * 1024,
    concurrency: 4,
  });
  const mb = (info.size / (1024 * 1024)).toFixed(1);
  console.log(`Uploaded ${spec.label}, ${mb} MB, to ${CONTAINER}/${blobName}.`);
}

// Run only as a script, so the checks can import the helpers.
if (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/investor-upload.mjs")) {
  main().catch((err) => fail(err?.message ?? String(err), 1));
}
