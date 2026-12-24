import type { NextResponse } from "next/server";
import { fail, json } from "@/lib/market/admin-api";
import { feeEnvironment } from "./environment";
import { BUNDLED_FEES, type FeeDoc } from "./fees";
import { FeeStoreError, getDraft, getPublished, listVersions, type DraftState, type VersionInfo } from "./store";

/** What the admin page opens with. */
export interface FeeAdminState extends DraftState {
  environment: { live: boolean; name: string };
  /** The live version, or the bundled defaults before the first publish. */
  live: FeeDoc;
  published: VersionInfo | null;
  versions: VersionInfo[];
}

export async function feeAdminState(): Promise<FeeAdminState> {
  const [state, published, versions] = await Promise.all([getDraft(), getPublished(), listVersions()]);
  const { doc, ...info } = published ?? { doc: null };
  return { ...state, environment: feeEnvironment(), live: doc ?? { ...BUNDLED_FEES, sources: {} }, published: published ? (info as VersionInfo) : null, versions };
}

/** A store error as its response. Anything else is logged by name only. */
export function feeError(err: unknown, action: string): NextResponse {
  if (err instanceof FeeStoreError) return json({ error: err.message, code: err.code, errors: err.errors }, err.status);
  console.error(`[fees] ${action} failed:`, (err as Error).name);
  return fail(500, "That could not be done. Try again.");
}

/** An ETag from a request body: a string, or null when the page saw no draft row. */
export const etagOf = (body: unknown): string | null => {
  const e = (body as { etag?: unknown } | null)?.etag;
  return typeof e === "string" && e ? e : null;
};
