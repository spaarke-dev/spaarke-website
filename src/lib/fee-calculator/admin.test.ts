import { describe, expect, it, vi } from "vitest";
import { changes, feeMoves, problem, typeFees } from "./compare";
import { addProvider, addSize, addType, carryForward, moveType, patchProvider, patchType, removeProvider, removeSize, removeType, setRole } from "./edit";
import { validateConfig } from "./engine";
import { feeEnvironment } from "./environment";
import { BUNDLED_FEES, checkDraft, checkFees, publicFees, publishErrors, type FeeDoc } from "./fees";

const base = (): FeeDoc => JSON.parse(JSON.stringify({ ...BUNDLED_FEES, sources: {} }));
const errors = (d: FeeDoc) => publishErrors(d, BUNDLED_FEES);

describe("feeEnvironment", () => {
  it.each([
    ["live", true, "live"],
    ["pr-446", false, "pr-446"],
    [undefined, false, "local"],
    ["", false, "local"],
    ["Live", false, "local"],
    ["pr-1 or live", false, "local"],
  ])("%s", (raw, live, name) => expect(feeEnvironment(raw ?? "")).toEqual({ live, name }));
});

describe("the bundled figures", () => {
  it("are a valid draft that changes nothing", () => {
    expect(checkDraft(base())).toMatchObject({ ok: true });
    expect(errors(base())).toEqual([]);
    expect(changes(base(), base())).toEqual([]);
  });
  it("give the brief's expected fees", () => {
    expect(typeFees(base(), "patent")).toMatchObject({ fees: { traditional: 14700, techLed: 12197.5, aiNative: 9000 }, inHouse: expect.closeTo(9080, 0) });
  });
});

describe("editing", () => {
  it("adds a provider with assumptions for every matter type", () => {
    const { doc, id } = addProvider(base(), "Boutique firm", "aiNative");
    expect(id).toBe("boutique-firm");
    expect(errors(doc)).toEqual([]);
    expect(typeFees(doc, "nda")!.fees[id]).toBe(200);
    expect(addProvider(doc, "Boutique firm", "aiNative").id).toBe("boutique-firm-2");
    expect(removeProvider(doc, id)).toEqual(base());
  });

  it("moves a role rather than duplicating it", () => {
    const d = setRole(base(), "aiNative", "subject");
    expect(d.config.providers.map((p) => p.role)).toEqual(["baseline", "competitor", "subject"]);
    expect(errors(d)).toEqual([]);
  });

  it("adds a blank matter type, inactive and valid", () => {
    const { doc, id } = addType(base(), "Trademark filing", null);
    expect(doc.config.matterTypes.at(-1)).toMatchObject({ id, active: false });
    expect(errors(doc)).toEqual([]);
    expect(typeFees(doc, id)).not.toBeNull();
    expect(removeType(doc, id)).toEqual(base());
  });

  it("copies a matter type with its in-house share", () => {
    const { doc, id } = addType(base(), "Design patent", "patent");
    expect(doc.inHouse.outsideCounselPct[id]).toBe(50);
    expect(typeFees(doc, id)!.fees).toEqual(typeFees(doc, "patent")!.fees);
  });

  it("keeps every size list in step", () => {
    const type = base().config.matterTypes.find((m) => m.id === "patent")!;
    const wider = addSize(type, "Drawings");
    expect(validateConfig(patchType(base(), "patent", wider).config)).toEqual([]);
    expect(typeFees(patchType(base(), "patent", wider), "patent")!.fees).toEqual(typeFees(base(), "patent")!.fees);
    expect(removeSize(wider, 2)).toEqual(type);
    expect(validateConfig(patchType(base(), "patent", removeSize(type, 0)).config)).toEqual([]);
  });

  it("reorders without ties", () => {
    const d = moveType(base(), "cre-lease", -1);
    const order = [...d.config.matterTypes].sort((a, b) => a.order - b.order).map((m) => m.id);
    expect(order.slice(0, 2)).toEqual(["cre-lease", "nda"]);
    expect(moveType(d, "cre-lease", -1)).toEqual(d);
  });
});

describe("publishing rules", () => {
  it("refuses to delete what was published", () => {
    expect(errors(removeType(base(), "nda")).join()).toContain("cannot be deleted");
    expect(errors(removeProvider(base(), "aiNative")).join()).toContain("cannot be deleted");
  });
  it("names what is wrong", () => {
    const d = base();
    d.config.matterTypes[0].byProvider.techLed.mix.senior += 5;
    d.config.matterTypes[0].byProvider.techLed.valueDeliveredPct = 120;
    const texts = errors(d).map((e) => problem(e, d.config));
    expect(texts).toContainEqual({ text: "NDA review, Traditional tech-led: the lawyer mix must add to 100", typeId: "nda", providerId: "techLed" });
    expect(texts).toContainEqual({ text: "NDA review, Traditional tech-led: Value delivered, % must be 100 or less", typeId: "nda", providerId: "techLed" });
  });
  it("rejects a file that is not a configuration, unsafe ids and bad sources", () => {
    expect(checkDraft({}).ok).toBe(false);
    const d = base();
    expect(checkDraft({ ...d, sources: { "in-house": { source: "Survey", date: "last week" } } }).ok).toBe(false);
    d.config.providers[0].id = "a.b";
    expect(checkDraft(d).ok).toBe(false);
    expect(checkFees({ config: base().config }).ok).toBe(false);
    expect(checkFees({ ...base(), inHouse: { ...base().inHouse, outsideCounselPct: { nda: 101 } } }).ok).toBe(false);
  });
});

describe("comparing", () => {
  it("lists changed figures by name, and the fees they move", () => {
    const d = base();
    d.config.matterTypes.find((m) => m.id === "patent")!.byProvider.aiNative.listPrice.fixed += 1000;
    d.inHouse.outsideCounselPct.patent = 20;
    d.sources["in-house"] = { source: "Survey", date: "2026-12-24" };
    const list = changes(base(), d);
    expect(list).toHaveLength(3);
    expect(list[0]).toMatchObject({ where: "Patent application, AI-native", field: "Price list, $: fixed" });
    const patent = feeMoves(base(), d).find((m) => m.id === "patent")!;
    expect(patent.after!.fees.aiNative! - patent.before!.fees.aiNative!).toBe(1000);
    expect(patent.after!.inHouse).toBeLessThan(patent.before!.inHouse);
  });
});

describe("carryForward", () => {
  it("restores the old figures and keeps later additions, inactive", () => {
    const old = base();
    let live = addProvider(base(), "Boutique", "aiNative").doc;
    live = addType(live, "Trademark", "patent").doc;
    live = patchProvider(live, "traditional", { name: "Changed" });
    const d = carryForward(old, live);
    expect(publishErrors(d, live)).toEqual([]);
    expect(d.config.providers.find((p) => p.id === "traditional")!.name).toBe("Traditional");
    expect(d.config.providers.find((p) => p.id === "boutique")!.active).toBe(false);
    expect(d.config.matterTypes.find((m) => m.id === "trademark")!.active).toBe(false);
    expect(feeMoves(old, d).every((m) => JSON.stringify(m.before) === JSON.stringify(m.after))).toBe(true);
  });
});

describe("publicFees", () => {
  it("sends nothing inactive, and no sources", () => {
    const d = patchProvider(base(), "aiNative", { active: false });
    const p = publicFees(d);
    expect(p.config.matterTypes).toHaveLength(6);
    expect(JSON.stringify(p.config.matterTypes.map((m) => Object.keys(m.byProvider)))).not.toContain("aiNative");
    expect(p).not.toHaveProperty("sources");
  });
});

describe("readPublishedFees", () => {
  it("uses the published fees, then the last good ones, and retries", async () => {
    vi.resetModules();
    const { readPublishedFees, dropPublishedFees } = await import("./published");
    const good = base();
    good.config.version = "v7";
    const read = vi.fn(async (): Promise<unknown> => good);
    const onError = vi.fn();
    expect(await readPublishedFees(onError, 0, read)).toMatchObject({ source: "published", config: { version: "v7" } });
    await readPublishedFees(onError, 59_000, read);
    expect(read).toHaveBeenCalledTimes(1);

    read.mockRejectedValueOnce(new Error("storage down"));
    expect(await readPublishedFees(onError, 61_000, read)).toMatchObject({ source: "last-good", config: { version: "v7" } });
    expect(onError).toHaveBeenCalledTimes(1);
    await readPublishedFees(onError, 90_000, read);
    expect(read).toHaveBeenCalledTimes(2);
    expect((await readPublishedFees(onError, 92_000, read)).source).toBe("published");

    dropPublishedFees();
    read.mockResolvedValueOnce({ damaged: true });
    expect((await readPublishedFees(onError, 93_000, read)).source).toBe("last-good");
  });
  it("uses the bundled figures when nothing is held, and does not wait forever", async () => {
    vi.resetModules();
    vi.useFakeTimers();
    const { readPublishedFees } = await import("./published");
    const onError = vi.fn();
    const fees = readPublishedFees(onError, 0, () => new Promise(() => {}));
    await vi.advanceTimersByTimeAsync(6_000);
    expect((await fees).source).toBe("bundled");
    expect(onError).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
