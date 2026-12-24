import { describe, expect, it, vi } from "vitest";
import bundled from "./config.default.json";
import type { FeeConfig } from "./engine";
import { loadConfig, type ConfigSource } from "./load";
import { checkConfig } from "./schema";

const clone = () => JSON.parse(JSON.stringify(bundled)) as FeeConfig;
const from = (name: string, value: unknown): ConfigSource => ({ name, load: async () => value });

describe("loadConfig", () => {
  it("uses the bundled defaults when nothing is published, without an error", async () => {
    const onError = vi.fn();
    const r = await loadConfig([from("published", null)], onError);
    expect(r).toEqual({ config: bundled, source: "bundled" });
    expect(onError).not.toHaveBeenCalled();
  });

  it("uses a published configuration that passes", async () => {
    const c = clone();
    c.version = "published-1";
    const r = await loadConfig([from("published", c)], vi.fn());
    expect(r.source).toBe("published");
    expect(r.config.version).toBe("published-1");
  });

  it("falls back and reports when loading fails", async () => {
    const onError = vi.fn();
    const broken: ConfigSource = { name: "published", load: () => Promise.reject(new Error("storage down")) };
    expect((await loadConfig([broken], onError)).source).toBe("bundled");
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: "storage down" }), "published");
  });

  it("falls back and reports when a rule fails", async () => {
    const c = clone();
    c.matterTypes[0].capabilityWeights.technology = 90;
    const onError = vi.fn();
    expect((await loadConfig([from("published", c)], onError)).source).toBe("bundled");
    expect(onError.mock.calls[0][0].message).toContain("weights must add to 100");
  });

  it("tries the sources in order", async () => {
    const c = clone();
    c.version = "last-good";
    const r = await loadConfig([from("published", { bad: true }), from("lastGood", c)], vi.fn());
    expect(r.source).toBe("lastGood");
  });
});

describe("checkConfig", () => {
  it.each([
    ["not an object", "text"],
    ["no matter types list", { ...clone(), matterTypes: undefined }],
    ["text where a number belongs", { ...clone(), complexityLevels: [{ id: "standard", label: "Standard", factor: "1" }] }],
    ["every matter type inactive", { ...clone(), matterTypes: clone().matterTypes.map((m) => ({ ...m, active: false })) }],
  ])("rejects %s", (_, raw) => expect(checkConfig(raw).ok).toBe(false));
});
