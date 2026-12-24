import { describe, expect, it } from "vitest";
import bundled from "./config.default.json";
import { calculateMatter, exampleInput, type FeeConfig, type MatterInput } from "./engine";
import { modelSteps, providerSteps } from "./explain";
import { money } from "./format";
import { applyMargins, shareSavings } from "./margin";

const cfg = bundled as unknown as FeeConfig;
const at = (id: string, over: Partial<MatterInput> = {}) => ({ ...exampleInput(cfg.matterTypes.find((m) => m.id === id)!), ...over });
const get = (r: ReturnType<typeof calculateMatter>, id: string) => r.providers.find((p) => p.providerId === id)!;

describe("lowered margins", () => {
  it("returns the engine's own result when nothing is lowered", () => {
    const r = calculateMatter(cfg, at("patent"));
    expect(applyMargins(r, {}, "techLed")).toBe(r);
    expect(applyMargins(r, { techLed: 95 }, "techLed")).toBe(r);
  });

  it("sets the fee to cost ÷ (1 − margin), and leaves cost and the other firms alone", () => {
    const start = calculateMatter(cfg, at("mna", { volumePerYear: 3 }));
    const r = applyMargins(start, { techLed: 30 }, "techLed");
    const p = get(r, "techLed");
    expect(p.fee).toBeCloseTo(p.cost / 0.7, 6);
    expect(p.cost + p.margin!).toBeCloseTo(p.fee!, 6);
    expect(p.marginPct).toBeCloseTo(30, 6);
    expect(p.annualFee).toBeCloseTo(p.fee! * 3, 4);
    expect(p.feePerHour! - p.profitPerHour!).toBeCloseTo(p.cost / p.hours, 6);
    expect(r.subject!.fixedFee + r.subject!.outcomeFeeAtTarget).toBeCloseTo(p.fee!, 6);
    for (const id of ["traditional", "aiNative"]) expect(get(r, id)).toBe(get(start, id));
  });

  it("flags a fixed part that no longer covers cost, but not a zero margin alone", () => {
    expect(applyMargins(calculateMatter(cfg, at("mna")), { techLed: 0 }, "techLed").flags).toContain("fixedBelowCost");
    const nda = applyMargins(calculateMatter(cfg, at("nda")), { techLed: 0 }, "techLed");
    expect(nda.flags).toEqual([]);
    expect(get(nda, "techLed").margin).toBeCloseTo(0, 6);
  });

  it("writes the lowered fee into the workings", () => {
    const input = at("mna");
    const start = calculateMatter(cfg, input);
    const r = applyMargins(start, { techLed: 30 }, "techLed");
    const [from, to] = [get(start, "techLed"), get(r, "techLed")];
    for (const steps of [providerSteps(cfg, input, start, from, to), modelSteps(cfg, input, start, from, to, r.subject)]) {
      expect(steps.find((s) => s.label === "Starting fee")!.result).toBe(money(from.fee!));
      expect(steps.find((s) => s.label === "Fee")).toMatchObject({ working: "$164,300 cost ÷ (100% − 30% margin you chose)", result: money(to.fee!) });
    }
  });
});

describe("where the savings go", () => {
  it("splits the lower cost between client and firm", () => {
    // Ralph's review case, 2026-12-24: no value entered, a known fee of $9,500.
    const r = calculateMatter(cfg, at("patent", { value: 0, currentFee: 9500 }));
    expect(shareSavings(get(r, "traditional"), get(r, "techLed"))).toEqual({ kind: "shared", saved: 2405, client: 500, firm: 1905 });
    const low = applyMargins(r, { techLed: 0 }, "techLed");
    expect(shareSavings(get(low, "traditional"), get(low, "techLed"))).toMatchObject({ kind: "clientGetsAll", saved: 2405 });
    const cheap = calculateMatter(cfg, at("patent", { value: 0, currentFee: 8000 }));
    expect(shareSavings(get(cheap, "traditional"), get(cheap, "techLed"))).toEqual({ kind: "firmKeepsAll", saved: 2405 });
  });
});
