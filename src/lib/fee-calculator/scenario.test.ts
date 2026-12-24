import { describe, expect, it } from "vitest";
import bundled from "./config.default.json";
import { NO_FILTERS, dashboardView } from "./dashboard";
import { calculateScenario, exampleInput, type FeeConfig } from "./engine";
import { IN_HOUSE_ID } from "./inhouse";
import { LINK_CAPTURE_SCRIPT, SCENARIO_PREFIX } from "./link";
import { baselineOf, copyScenario, doneBy, fit, leversFor, lowest, newScenario, readyMade, sameWork, scenarioView, sensitivity, setLever, type FeeScenario } from "./scenario";
import { decodeScenario, encodeScenario, LINK_MAX } from "./scenario-link";
import { browserStore, fromFile, toFile } from "./scenario-store";

const cfg = bundled as unknown as FeeConfig;
const clone = () => structuredClone(cfg);
const fresh = (over: Partial<FeeScenario> = {}): FeeScenario => ({ ...newScenario(cfg, "Test"), ...over });
/** Uses every field a scenario has. */
const full = (): FeeScenario =>
  fresh({
    notes: "private note",
    levers: [
      { kind: "attorneyHours", providerId: "techLed", changePct: -40 },
      { kind: "listPrice", providerId: "aiNative", changePct: 20, matterTypeId: "nda" },
    ],
    mix: { nda: IN_HOUSE_ID, "cre-lease": "techLed", litigation: "aiNative" },
    margins: { techLed: 30 },
    inHouse: { senior: 210 },
    outside: { litigation: 40 },
  });
const paid = (s: FeeScenario, id: string, c = cfg) => scenarioView(c, s).providers.find((p) => p.id === id)!.sum;

const memory = (): Storage => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage;
};

describe("scenario results", () => {
  it("match the engine's calculateScenario, for the defaults and the three ready-made scenarios", () => {
    const ready = readyMade(cfg);
    expect(ready.map((r) => r.name)).toEqual(["AI-native prices fall by half", "Technology costs double", "More automation"]);
    for (const s of [fresh(), ...ready]) {
      const { providers } = scenarioView(cfg, s);
      for (const t of calculateScenario(cfg, s).totals) {
        const { sum } = providers.find((p) => p.id === t.providerId)!;
        expect(sum.pays).toBeCloseTo(t.annualFee, 4);
        expect(sum.cost).toBeCloseTo(t.annualCost, 4);
        expect(sum.margin).toBeCloseTo(t.annualMargin, 4);
        expect(sum.hours).toBeCloseTo(t.annualHours, 6);
        expect(sum.technology).toBeCloseTo(t.annualTechnology, 4);
      }
    }
    expect(paid(fresh(), "traditional").pays).toBe(5_277_000);
  });

  it("adds up a mix from the provider chosen for each type", () => {
    const s = full();
    const { view, mix } = scenarioView(cfg, s);
    const expected = view.types.reduce((sum, v) => sum + v.entries.find((e) => e.id === (s.mix[v.type.id] ?? "traditional"))!.pays! * v.input.volumePerYear, 0);
    expect(mix.pays).toBeCloseTo(expected, 6);
    // With no choice made, the traditional firm does everything.
    expect(scenarioView(cfg, fresh()).mix).toEqual(paid(fresh(), "traditional"));
  });

  it("the lowest cost for each type is never beaten by one provider", () => {
    const { view, providers } = scenarioView(cfg, fresh());
    const s = fresh({ mix: Object.fromEntries(view.types.map((v) => [v.type.id, lowest(v).id])) });
    for (const p of providers) expect(scenarioView(cfg, s).mix.pays).toBeLessThanOrEqual(p.sum.pays + 1e-6);
  });

  it("applies margins and in-house figures to every type", () => {
    expect(paid(fresh({ margins: { techLed: 10 } }), "techLed").pays).toBeLessThan(paid(fresh(), "techLed").pays);
    expect(paid(fresh({ outside: { litigation: 0 } }), IN_HOUSE_ID).pays).not.toBe(paid(fresh(), IN_HOUSE_ID).pays);
    expect(paid(fresh({ inHouse: { senior: 9_000 } }), IN_HOUSE_ID).pays).toBeGreaterThan(paid(fresh(), IN_HOUSE_ID).pays);
  });

  it("falls back when the chosen provider does not offer the work, and leaves that type out of the totals", () => {
    const c = clone();
    c.matterTypes.find((m) => m.id === "nda")!.byProvider.aiNative.feeMethod = "notOffered";
    const s = fresh({ mix: { nda: "aiNative" } });
    const { view } = scenarioView(c, s);
    expect(doneBy(s, view.types.find((v) => v.type.id === "nda")!, "traditional").id).toBe("traditional");
    expect(view.excluded.map((m) => m.id)).toEqual(["nda"]);
  });

  it("measures against the same work on the published figures", () => {
    const base = baselineOf(full(), cfg);
    expect(sameWork(base, full())).toBe(true);
    expect(scenarioView(cfg, base).mix.pays).toBe(5_277_000);
    expect(sameWork(full(), fresh({ inputs: [exampleInput(cfg.matterTypes[0])] }))).toBe(false);
  });

  it("feeds the Dashboard the same figures", () => {
    const s = full();
    expect(dashboardView(cfg, NO_FILTERS, undefined, s).totals.subject.annualFee).toBe(paid(s, "techLed").pays);
  });

  it("works with an added provider and leaves the configuration alone", () => {
    const c = clone();
    c.providers.push({ ...structuredClone(c.providers[2]), id: "fourth", name: "Fourth", shortName: "Fourth", order: 9 });
    for (const m of c.matterTypes) m.byProvider.fourth = structuredClone(m.byProvider.techLed);
    const before = JSON.stringify(c);
    const s = fresh({ mix: { nda: "fourth" }, levers: [{ kind: "tokenPrice", providerId: "fourth", changePct: 50 }] });
    expect(scenarioView(c, s).providers.map((p) => p.id)).toContain("fourth");
    expect(sensitivity(c, s, "nda")!.rows.some((r) => r.provider.id === "fourth")).toBe(true);
    expect(JSON.stringify(c)).toBe(before);
  });
});

describe("levers and sensitivity", () => {
  it("replaces a lever, and takes it out at zero", () => {
    const at = { kind: "attorneyHours", providerId: "techLed" } as const;
    const one = setLever([], { ...at, changePct: -40 });
    expect(setLever(one, { ...at, changePct: 10 })).toEqual([{ ...at, changePct: 10 }]);
    expect(setLever(one, { ...at, changePct: 0 })).toEqual([]);
    expect(setLever(one, { ...at, matterTypeId: "nda", changePct: 5 })).toHaveLength(2);
  });
  it("offers only levers with something to change", () => {
    const of = (id: string) => leversFor(cfg, cfg.providers.find((p) => p.id === id)!);
    expect(of("traditional")).toEqual(["attorneyHours", "billingRates", "costRates"]);
    expect(of("aiNative")).toContain("listPrice");
    expect(of("aiNative")).not.toContain("billingRates");
  });
  it("shows that the tech-led firm's hours and technology move the margin and not the fee", () => {
    for (const m of cfg.matterTypes.filter((t) => t.active)) {
      const { rows } = sensitivity(cfg, fresh(), m.id)!;
      const hours = rows.find((r) => r.provider.id === "techLed" && r.kind === "attorneyHours")!;
      expect(hours.fee).toEqual({ lower: 0, higher: 0 });
      expect(hours.margin.lower).toBeGreaterThan(0);
      expect(hours.margin.higher).toBeCloseTo(-hours.margin.lower, 6);
    }
  });
});

describe("saving, files and links", () => {
  const results = (s: FeeScenario) => {
    const { providers, mix } = scenarioView(cfg, s);
    return { providers, mix };
  };

  it("gives the same results after saving, exporting and opening from a link", async () => {
    const s = full();
    const storage = memory();
    expect(browserStore(() => storage).save({ scenario: s, results: results(s) })).toBe(true);
    const [saved] = browserStore(() => storage).list();
    expect(saved).toEqual({ scenario: s, results: results(s) });

    const file = fromFile(toFile(s, results(s), "note", "footer"))!;
    expect(file).toEqual({ scenario: s, results: results(s) });

    const linked = (await decodeScenario(await encodeScenario(s), cfg))!;
    expect(results(fit(cfg, linked)!.scenario)).toEqual(results(s));
    expect(results(copyScenario(s, "Copy"))).toEqual(results(s));
  });

  it("keeps notes out of links, and a full scenario under the limit", async () => {
    const link = await encodeScenario(full());
    expect(link.startsWith(SCENARIO_PREFIX)).toBe(true);
    expect((await decodeScenario(link, cfg))!.notes).toBe("");
    expect(link.length).toBeLessThan(LINK_MAX);
  });

  it("the page takes a scenario out of the address before analytics can read it", async () => {
    const link = await encodeScenario(full());
    const window: Record<string, string> = {};
    const location = { hash: link, pathname: "/p", search: "?a=1" };
    let address = "";
    new Function("window", "location", "history", LINK_CAPTURE_SCRIPT)(window, location, { state: null, replaceState: (_: unknown, __: string, to: string) => (address = to) });
    expect(address).toBe("/p?a=1");
    expect(Object.values(window)).toEqual([`/p${link}`]);
  });

  it("refuses damaged links and files", async () => {
    const good = await encodeScenario(full());
    for (const bad of ["", "#s=1&", "#s=1&z", `${good.slice(0, 60)}`, "#s=1&jbm90IGpzb24", "#m=1&type=nda"]) expect(await decodeScenario(bad, cfg)).toBeNull();
    const file = JSON.parse(toFile(full(), null, "", ""));
    const broken = (change: (f: typeof file) => void) => {
      const f = structuredClone(file);
      change(f);
      return fromFile(JSON.stringify(f));
    };
    expect(broken(() => {})).not.toBeNull();
    expect(fromFile("not json")).toBeNull();
    expect(broken((f) => (f.kind = "other"))).toBeNull();
    expect(broken((f) => (f.scenario.levers[0].changePct = 5_000))).toBeNull();
    expect(broken((f) => (f.scenario.inputs[0].value = -1))).toBeNull();
    expect(broken((f) => (f.scenario.margins.techLed = 100))).toBeNull();
  });

  it("refuses a link that unpacks to something huge", async () => {
    const bytes = new Uint8Array(await new Response(new Blob(["x".repeat(2_000_000)]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
    const text = btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
    expect(await decodeScenario(`#s=1&z${text}`, cfg)).toBeNull();
  });

  it("lists what no longer fits, and refuses when no work is left", () => {
    const c = clone();
    c.version = "next";
    c.matterTypes.find((m) => m.id === "litigation")!.active = false;
    c.providers.find((p) => p.id === "aiNative")!.active = false;
    const { scenario, dropped } = fit(c, full())!;
    expect(dropped).toEqual(expect.arrayContaining(["Litigation", "AI-native"]));
    expect(scenario.configVersion).toBe("next");
    expect(scenario.inputs).toHaveLength(5);
    expect(scenario.levers.map((l) => l.providerId)).toEqual(["techLed"]);
    expect(scenario.outside).toEqual({});
    expect(fit(c, fresh({ inputs: full().inputs.filter((i) => i.matterTypeId === "litigation") }))).toBeNull();
  });

  it("still works when the browser refuses to store", () => {
    const store = browserStore(() => {
      throw new Error("blocked");
    });
    const entry = { scenario: full(), results: results(full()) };
    expect(store.save(entry)).toBe(false);
    expect(store.list()).toEqual([entry]);
    expect(store.saveDraft(full())).toBe(false);
    expect(store.draft()).toBeNull();
  });

  it("skips a damaged entry and never overwrites a later format", () => {
    const storage = memory();
    const store = browserStore(() => storage);
    const entry = { scenario: full(), results: results(full()) };
    store.save(entry);
    const key = "spaarke.feeCalculator.scenarios";
    storage.setItem(key, JSON.stringify({ schema: 1, items: [{ nonsense: true }, entry] }));
    expect(store.list()).toEqual([entry]);
    const later = JSON.stringify({ schema: 2, items: [] });
    storage.setItem(key, later);
    expect(store.save(entry)).toBe(false);
    expect(storage.getItem(key)).toBe(later);
  });
});
