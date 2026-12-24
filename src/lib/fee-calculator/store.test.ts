import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { FeeEnvironment } from "./environment";
import { BUNDLED_FEES, type FeeDoc } from "./fees";
import { getTable } from "@/lib/market/tables";
import * as store from "./store";

/**
 * Runs only against a local Azurite, never live storage:
 *   STORAGE_ACCOUNT_CONNECTION="UseDevelopmentStorage=true" npm run test:fee-calculator
 */
const local = process.env.STORAGE_ACCOUNT_CONNECTION === "UseDevelopmentStorage=true";
const env: FeeEnvironment = { live: false, name: "pr-1" };
const doc = (fixed: number): FeeDoc => {
  const d: FeeDoc = JSON.parse(JSON.stringify({ ...BUNDLED_FEES, sources: {} }));
  d.config.matterTypes[0].referencePrice.fixed = fixed;
  return d;
};
const fixedOf = (d: FeeDoc | undefined) => d?.config.matterTypes[0].referencePrice.fixed;

describe.skipIf(!local)("fee store", () => {
  beforeAll(() => {
    process.env.MA_TABLE_SUFFIX = `Ft${randomBytes(3).toString("hex")}`;
  });

  afterAll(async () => {
    for (const key of ["feeConfig", "feeConfigPreview"] as const) await (await getTable(key))?.deleteTable();
  });

  it("drafts, publishes, refuses conflicts and restores", async () => {
    expect(await store.getPublished(env)).toBeNull();
    expect(await store.getDraft(env)).toEqual({ draft: null, etag: null });

    const one = await store.saveDraft(doc(1), null, "a@example.com", env);
    expect(fixedOf((await store.getDraft(env)).draft?.doc)).toBe(1);
    await expect(store.saveDraft(doc(2), null, "b", env)).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(store.saveDraft(doc(2), "*", "b", env)).rejects.toMatchObject({ code: "CONFLICT" });
    const two = await store.saveDraft(doc(2), one.etag, "a", env);
    await expect(store.saveDraft(doc(3), one.etag, "b", env)).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(store.publish(one.etag!, "Stale", "b", env)).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(store.publish(two.etag!, " ", "a", env)).rejects.toMatchObject({ code: "INVALID" });

    const v1 = await store.publish(two.etag!, "First", "a", env);
    expect(v1).toMatchObject({ version: 1, by: "a", note: "First", restoredFrom: null });
    expect((await store.getPublished(env))!.doc.config.version).toBe(v1.configVersion);
    const cleared = await store.getDraft(env);
    expect(cleared.draft).toBeNull();

    const bad = doc(5);
    bad.config.matterTypes[0].capabilityWeights.expertise += 1;
    const saved = await store.saveDraft(bad, cleared.etag, "a", env);
    await expect(store.publish(saved.etag!, "Bad", "a", env)).rejects.toMatchObject({ code: "INVALID", errors: [expect.stringContaining("weights must add to 100")] });
    const fixed = await store.saveDraft(doc(5), saved.etag, "a", env);
    await store.publish(fixed.etag!, "Second", "a", env);

    const back = await store.restore(1, (await store.getDraft(env)).etag, "b", env);
    expect(fixedOf(back.draft!.doc)).toBe(2);
    expect(fixedOf((await store.getPublished(env))!.doc)).toBe(5);
    await store.publish(back.etag!, "Back to the first", "b", env);
    expect((await store.listVersions(env)).map((v) => [v.version, v.restoredFrom])).toEqual([[3, 1], [2, null], [1, null]]);
    expect(fixedOf((await store.getVersion(2, env)).doc)).toBe(5);
    await expect(store.getVersion(9, env)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("keeps each preview, and the live table, apart", async () => {
    expect(await store.getPublished({ live: false, name: "pr-2" })).toBeNull();
    expect(await store.getPublished({ live: true, name: "live" })).toBeNull();
  });
});

describe("the admin API", () => {
  const principal = (roles: string[]) => Buffer.from(JSON.stringify({ userId: "u", userDetails: "u@example.com", identityProvider: "aad", userRoles: ["anonymous", "authenticated", ...roles] })).toString("base64");
  const params = { params: Promise.resolve({ version: "1" }) };
  const calls = async (headers: Record<string, string>) => {
    const main = await import("@/app/api/admin/fee-calculator/route");
    const pub = await import("@/app/api/admin/fee-calculator/publish/route");
    const ver = await import("@/app/api/admin/fee-calculator/versions/[version]/route");
    const req = (method: string) => new Request("https://example.com/api", { method, headers: { "content-type": "application/json", ...headers }, ...(method === "GET" ? {} : { body: "{}" }) });
    const all = [main.GET(req("GET")), main.PUT(req("PUT")), main.DELETE(req("DELETE")), pub.POST(req("POST")), ver.GET(req("GET"), params), ver.POST(req("POST"), params)];
    return (await Promise.all(all)).map((r) => r.status);
  };

  it("answers 401 signed out and 403 without the admin role, on every route", async () => {
    vi.stubEnv("MA_DEV_PRINCIPAL", "");
    expect(await calls({})).toEqual(Array(6).fill(401));
    expect(await calls({ "x-ms-client-principal": principal(["investor"]) })).toEqual(Array(6).fill(403));
  });
  it("refuses changes sent from another site", async () => {
    const [, put, del, publish, , restore] = await calls({ "x-ms-client-principal": principal(["admin"]), "sec-fetch-site": "cross-site" });
    expect([put, del, publish, restore]).toEqual([403, 403, 403, 403]);
  });
});
