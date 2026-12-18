#!/usr/bin/env node
// Upload the admin guide's screenshots (/admin/help).
//
//   STORAGE_ACCOUNT_CONNECTION="..." node scripts/admin-help-upload.mjs <folder>
//
// Every .jpg and .png in the folder goes to the private container
// private-admin-help under its own file name, replacing a file of the same
// name. The guide, content/admin-help/guide.md, shows one as
// ![caption](shot:<file name>). The screenshots show real contacts and figures,
// so they never go in this repository; the page signs a short-lived link for
// each one, and only signed-in admins with the investor role see the page.
//
// Names are lowercase letters, digits and dashes, then .jpg or .png. The
// connection string comes from the environment only; it is never printed.
// Get it with:
//
//   az storage account show-connection-string -n stspaarkewebsite -g rg-spaarke-website --query connectionString -o tsv

import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";

const CONTAINER = "private-admin-help";
const NAME_RE = /^[a-z0-9][a-z0-9-]*\.(jpg|png)$/;
const TYPES = { ".jpg": "image/jpeg", ".png": "image/png" };
const MAX_BYTES = 5 * 1024 * 1024;

function fail(message, code = 2) {
  console.error(`admin-help-upload: ${message}`);
  process.exit(code);
}

const [folder] = process.argv.slice(2);
if (!folder) fail("usage: node scripts/admin-help-upload.mjs <folder>");
const cs = process.env.STORAGE_ACCOUNT_CONNECTION?.trim();
if (!cs) fail("STORAGE_ACCOUNT_CONNECTION is not set");

const files = (await readdir(folder)).filter((f) => TYPES[extname(f).toLowerCase()]);
if (files.length === 0) fail(`no .jpg or .png files in ${folder}`);
const bad = files.filter((f) => !NAME_RE.test(f));
if (bad.length) fail(`rename these to lowercase letters, digits and dashes: ${bad.join(", ")}`);

const { BlobServiceClient } = await import("@azure/storage-blob");
const container = BlobServiceClient.fromConnectionString(cs).getContainerClient(CONTAINER);
// Private: no public access level, so a blob is readable only through a signed link.
await container.createIfNotExists();

for (const name of files) {
  const body = await readFile(join(folder, name));
  if (body.length > MAX_BYTES) fail(`${name} is over 5 MB`);
  await container.getBlockBlobClient(name).uploadData(body, {
    blobHTTPHeaders: { blobContentType: TYPES[extname(name).toLowerCase()], blobCacheControl: "private, max-age=3600" },
  });
  console.log(`uploaded ${name} (${Math.round(body.length / 1024)} KB)`);
}
console.log(`admin-help-upload: ${files.length} file(s) in ${CONTAINER}`);
