import { BlobServiceClient } from "@azure/storage-blob";
import { audit } from "@/lib/market/audit";
import { listCampaigns, type Campaign } from "@/lib/market/campaigns";
import { INVESTOR_CONTAINER, forgetSlideManifest } from "@/lib/market/investor-files";
import { getMaterial, liveText, MATERIAL_NAMES, saveMaterial, setMaterialAudience, type MaterialText } from "@/lib/market/investor-material";
import { clearSetCache, putAssumptionSet, SetError, setFolder, type SetEngine } from "@/lib/scenario/assumption-sets";
import { dropCached } from "@/lib/ttl-cache";

/**
 * SERVER-ONLY. Keeping the investor raise campaigns in step (Ralph, 2026-12-17).
 *
 * Everything an investor sees is stored per campaign: the assumption sets,
 * the deck, the photo, the slides and the investor texts. A new batch
 * campaign starts empty, so two things keep the batches the same:
 *
 * - `publishToOpenRaises`: a model published on one raise campaign is put on
 *   every other open raise campaign as the same set version. Staff test
 *   campaigns (slug "uat-...") never receive it, and a publish on one of
 *   them stays there.
 * - `copyInvestorSetup`: an admin copies the investor setup of one raise
 *   campaign into another. Only the setup moves: never releases, snapshots,
 *   members, or saved and held scenarios.
 *
 * Ids, versions and counts are logged and audited; never a figure or a text.
 */

/** The three sets an investor campaign carries. */
export const SETUP_ENGINES: readonly SetEngine[] = ["investor-v5", "investor", "investor-dilution"];
/** The fixed files at the campaign root. */
export const SETUP_FILES = ["deck.pdf", "photo.jpg"] as const;

export class SetupCopyError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "SetupCopyError";
  }
}

/** A staff test campaign (BP-03 UAT): never sent to investors, never synced. */
export function isStaffTestCampaign(slug: string): boolean {
  return slug.startsWith("uat-");
}

/** Pure: the campaigns a publish on `sourceSlug` also goes to, sorted by slug. */
export function syncTargets(sourceSlug: string, campaigns: readonly Pick<Campaign, "slug" | "kind" | "closedAt" | "name">[]): { slug: string; name: string }[] {
  if (isStaffTestCampaign(sourceSlug)) return [];
  return campaigns
    .filter((c) => c.kind === "raise" && c.slug !== sourceSlug && !c.closedAt && !isStaffTestCampaign(c.slug))
    .map((c) => ({ slug: c.slug, name: c.name }))
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

export type SyncResult = {
  applied: { slug: string; name: string }[];
  failed: { slug: string; name: string; error: string }[];
};

/**
 * Put a just-published set (the same JSON) on every other open raise
 * campaign. Each campaign is tried on its own: one failure does not stop the
 * rest, and each outcome is audited.
 */
export async function publishToOpenRaises(sourceSlug: string, raw: unknown, engine: SetEngine, version: string, who: string): Promise<SyncResult> {
  const out: SyncResult = { applied: [], failed: [] };
  let targets: { slug: string; name: string }[];
  try {
    targets = syncTargets(sourceSlug, await listCampaigns());
  } catch (err) {
    console.error("[setup] campaign list failed:", (err as Error).message);
    out.failed.push({ slug: "", name: "The other campaigns", error: "They could not be listed. Use Copy investor setup on each one." });
    return out;
  }
  for (const t of targets) {
    try {
      await putAssumptionSet(t.slug, raw, engine);
      out.applied.push(t);
      await audit({ who, action: "model.publish_sync", entity: "campaign", entityId: t.slug, after: { version, engine, from: sourceSlug } }).catch((err: Error) =>
        console.warn("[setup] audit failed:", err.name),
      );
    } catch (err) {
      // A SetError names a version or a field, never a figure.
      const error = err instanceof SetError ? err.message : "The model was not saved there";
      if (!(err instanceof SetError)) console.error(`[setup] publish to ${t.slug} failed:`, (err as Error).message);
      out.failed.push({ ...t, error });
      await audit({ who, action: "model.publish_sync_failed", entity: "campaign", entityId: t.slug, after: { version, engine, from: sourceSlug } }).catch((e: Error) =>
        console.warn("[setup] audit failed:", e.name),
      );
    }
  }
  clearSetCache();
  return out;
}

// ----- Copy investor setup -----

function client(): BlobServiceClient | null {
  const cs = process.env.STORAGE_ACCOUNT_CONNECTION?.trim();
  if (!cs) return null;
  try {
    return BlobServiceClient.fromConnectionString(cs);
  } catch {
    return null;
  }
}

async function readJson(svc: BlobServiceClient, name: string): Promise<unknown> {
  try {
    const buf = await svc.getContainerClient(INVESTOR_CONTAINER).getBlobClient(name).downloadToBuffer();
    return JSON.parse(buf.toString("utf8"));
  } catch {
    return null;
  }
}

const VERSION_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}[a-z0-9-]{0,20}$/;

/** Copy one blob with its content type, cache control and content disposition. False when the source has none. */
async function copyBlob(svc: BlobServiceClient, from: string, to: string): Promise<boolean> {
  const container = svc.getContainerClient(INVESTOR_CONTAINER);
  const src = container.getBlobClient(from);
  let props;
  try {
    props = await src.getProperties();
  } catch (err) {
    if ((err as { statusCode?: number }).statusCode === 404) return false;
    throw err;
  }
  const body = await src.downloadToBuffer();
  await container.getBlockBlobClient(to).uploadData(body, {
    blobHTTPHeaders: {
      blobContentType: props.contentType,
      blobCacheControl: props.cacheControl,
      blobContentDisposition: props.contentDisposition,
    },
  });
  return true;
}

/** Whether a stored text was ever written (a text never written reads as blank). */
function written(m: MaterialText): boolean {
  return Boolean(m.updatedAt || m.approvedAt || m.text || m.approvedText || m.audience.class !== "introductory");
}

export type SetupCopyResult = {
  from: string;
  to: string;
  sets: { engine: SetEngine; version: string }[];
  /** Sets the source has that could not be put on the target, with the reason. */
  setsFailed: { engine: SetEngine; error: string }[];
  files: string[];
  texts: string[];
};

/**
 * Copy the investor setup of `fromSlug` into `toSlug`: the current version of
 * each assumption set (so the target's current.json names the same version),
 * deck.pdf, photo.jpg, every blob under slides/ (current.json included), and
 * every written investor text with its approval and audience class.
 *
 * Nothing under releases/, snapshots/, held/, saved/ or scenarios/ is read,
 * and no member, release or scenario row is touched.
 */
export async function copyInvestorSetup(fromSlug: string, toSlug: string, who: string, now = new Date()): Promise<SetupCopyResult> {
  if (fromSlug === toSlug) throw new SetupCopyError("Choose a different campaign to copy from");
  const svc = client();
  if (!svc) throw new SetupCopyError("Storage is not configured", 503);
  const container = svc.getContainerClient(INVESTOR_CONTAINER);
  await container.createIfNotExists();
  const result: SetupCopyResult = { from: fromSlug, to: toSlug, sets: [], setsFailed: [], files: [], texts: [] };

  // The assumption sets: the same JSON as the source's current version.
  for (const engine of SETUP_ENGINES) {
    const folder = setFolder(engine);
    const pointer = (await readJson(svc, `${fromSlug}/assumptions/${folder}/current.json`)) as { version?: unknown } | null;
    const version = typeof pointer?.version === "string" && VERSION_RE.test(pointer.version) ? pointer.version : null;
    if (!version) continue;
    const raw = await readJson(svc, `${fromSlug}/assumptions/${folder}/${version}.json`);
    if (!raw) {
      result.setsFailed.push({ engine, error: `Version ${version} is missing from the source campaign` });
      continue;
    }
    try {
      const set = await putAssumptionSet(toSlug, raw, engine);
      result.sets.push({ engine, version: set.version });
    } catch (err) {
      if (!(err instanceof SetError)) throw err;
      result.setsFailed.push({ engine, error: err.message });
    }
  }
  clearSetCache();

  // The deck and the photo.
  for (const name of SETUP_FILES) {
    if (await copyBlob(svc, `${fromSlug}/${name}`, `${toSlug}/${name}`)) result.files.push(name);
  }

  // Every slides blob, the pointer last so the target never names a version whose files are not there yet.
  const prefix = `${fromSlug}/slides/`;
  const slideNames: string[] = [];
  for await (const b of container.listBlobsFlat({ prefix })) slideNames.push(b.name.slice(prefix.length));
  slideNames.sort((a, b) => (a === "current.json" ? 1 : b === "current.json" ? -1 : a.localeCompare(b)));
  for (const rest of slideNames) {
    if (await copyBlob(svc, `${prefix}${rest}`, `${toSlug}/slides/${rest}`)) result.files.push(`slides/${rest}`);
  }
  forgetSlideManifest(toSlug);
  dropCached(`file:${toSlug}:`);
  dropCached(`signed:${toSlug}:`);

  // The investor texts: the live text, approved; a pending draft on top; the audience class.
  const source = await getMaterial(fromSlug);
  for (const name of MATERIAL_NAMES) {
    const m = source[name];
    if (!written(m)) continue;
    const live = liveText(m);
    await saveMaterial(toSlug, name, live, who, now, { approve: true });
    if (m.status === "draft" && m.text !== live) await saveMaterial(toSlug, name, m.text, who, now);
    await setMaterialAudience(toSlug, name, m.audience.class, who, now);
    result.texts.push(name);
  }

  await audit(
    {
      who,
      action: "campaign.copy_investor_setup",
      entity: "campaign",
      entityId: toSlug,
      after: {
        from: fromSlug,
        sets: result.sets.map((s) => `${s.engine}@${s.version}`).join(" "),
        setsFailed: result.setsFailed.map((s) => s.engine).join(" "),
        files: result.files.length,
        texts: result.texts.length,
      },
    },
    now,
  ).catch((err: Error) => console.warn("[setup] audit failed:", err.name));
  return result;
}
