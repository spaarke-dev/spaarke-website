import fs from "node:fs";
import path from "node:path";
import { BlobSASPermissions, BlobServiceClient } from "@azure/storage-blob";

/**
 * The admin Help page (/admin/help): a how-to guide for the admin area.
 *
 * The words live in content/admin-help/guide.md, so a change is an ordinary
 * edit and pull request. The screenshots show real contacts and figures, so
 * they never go in this repository: they are JPEGs in the private container
 * `private-admin-help`, uploaded by scripts/admin-help-upload.mjs, and the
 * page signs a short-lived read link for each one. In the guide a screenshot
 * is written as ![caption](shot:name.jpg).
 */

export const HELP_CONTAINER = "private-admin-help";
const SHOT_RE = /!\[([^\]]*)\]\(shot:([a-z0-9-]+\.(?:jpg|png))\)/g;
const LINK_TTL_MS = 2 * 3_600_000;

export function guidePath(): string {
  return path.join(process.cwd(), "content", "admin-help", "guide.md");
}

/** The guide's markdown, or null when the file is missing. */
export function readGuide(): string | null {
  try {
    return fs.readFileSync(guidePath(), "utf-8");
  } catch {
    return null;
  }
}

/** The screenshot names the guide uses, in order, each once. */
export function shotNames(markdown: string): string[] {
  const names = new Set<string>();
  for (const m of markdown.matchAll(SHOT_RE)) names.add(m[2]);
  return [...names];
}

/**
 * Replace each shot: reference with its signed link. A screenshot that cannot
 * be signed (storage off, or not uploaded) becomes a short italic note, so the
 * guide still reads.
 */
export function resolveShots(markdown: string, urls: Map<string, string>): string {
  return markdown.replace(SHOT_RE, (_all, alt: string, name: string) => {
    const url = urls.get(name);
    return url ? `![${alt}](${url})` : `*[Screenshot not available: ${alt || name}]*`;
  });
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

/** Signed read links for the named screenshots that exist. */
export async function signShots(names: string[], now = new Date()): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const svc = client();
  if (!svc) return out;
  const container = svc.getContainerClient(HELP_CONTAINER);
  await Promise.all(
    names.map(async (name) => {
      const blob = container.getBlobClient(name);
      try {
        if (!(await blob.exists())) return;
        const url = await blob.generateSasUrl({
          permissions: BlobSASPermissions.parse("r"),
          startsOn: new Date(now.getTime() - 5 * 60_000),
          expiresOn: new Date(now.getTime() + LINK_TTL_MS),
        });
        out.set(name, url);
      } catch {
        // Left out: the page shows a note in its place.
      }
    }),
  );
  return out;
}

export type HelpSection = { id: string; title: string };

/** The guide's level-two headings, for the contents list. */
export function sections(markdown: string): HelpSection[] {
  const out: HelpSection[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    const m = /^## (.+?)\s*$/.exec(line);
    if (m) out.push({ id: slugify(m[1]), title: m[1] });
  }
  return out;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
