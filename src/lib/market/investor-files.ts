import { BlobSASPermissions, BlobServiceClient } from "@azure/storage-blob";

/**
 * The deck and the welcome video (investor raise FR-07, FR-08, FR-23, owner
 * decision 6). They are blobs in the private container `private-investor`,
 * at fixed names per campaign, uploaded by scripts/investor-upload.mjs and
 * never in this repository.
 *
 * The page gets short-lived read links (SAS) signed with the storage account
 * key, so the browser fetches the file straight from Blob Storage, which
 * answers the byte-range requests a video player needs (spike, question 3).
 */

export const INVESTOR_CONTAINER = "private-investor";
export const FILE_KINDS = ["deck", "video"] as const;
export type FileKind = (typeof FILE_KINDS)[number];

const FILE_NAMES: Record<FileKind, string> = { deck: "deck.pdf", video: "video.mp4" };
export const CONTENT_TYPES: Record<FileKind, string> = { deck: "application/pdf", video: "video/mp4" };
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

/** "4.2 MB" */
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
