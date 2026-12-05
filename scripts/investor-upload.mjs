#!/usr/bin/env node
// Upload the deck or the welcome video for a raise campaign (investor raise
// FR-23). The files never go in this repository, which is public.
//
//   STORAGE_ACCOUNT_CONNECTION="..." node scripts/investor-upload.mjs <campaign> deck <file.pdf>
//   STORAGE_ACCOUNT_CONNECTION="..." node scripts/investor-upload.mjs <campaign> video <file.mp4>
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

import { open, stat } from "node:fs/promises";
import { basename } from "node:path";

const CONTAINER = "private-investor";
const KINDS = {
  deck: { blob: "deck.pdf", contentType: "application/pdf", label: "PDF" },
  video: { blob: "video.mp4", contentType: "video/mp4", label: "MP4" },
};
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
const MAX_BYTES = { deck: 100 * 1024 * 1024, video: 2 * 1024 * 1024 * 1024 };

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

async function main() {
  const [slug, kind, file] = process.argv.slice(2);
  if (!slug || !kind || !file) fail("usage: node scripts/investor-upload.mjs <campaign> deck|video <file>");
  if (!SLUG_RE.test(slug)) fail("the campaign must be its short name, such as seed-2027");
  const spec = KINDS[kind];
  if (!spec) fail("the second argument must be deck or video");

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
