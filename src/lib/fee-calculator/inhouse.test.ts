import { describe, expect, it } from "vitest";
import bundled from "./config.default.json";
import { calculateMatter, exampleInput, type FeeConfig, type MatterInput } from "./engine";
import { inHouseSteps } from "./explain";
import { money } from "./format";
import { addProvider, setRole } from "./edit";
import { BUNDLED_IN_HOUSE, calculateInHouse, inHouseDefaults, type InHouseChanges } from "./inhouse";
import { applyMargins } from "./margin";

const cfg = bundled as unknown as FeeConfig;
const run = (id: string, over: Partial<MatterInput> = {}, changes: InHouseChanges = {}) => {
  const input = { ...exampleInput(cfg.matterTypes.find((m) => m.id === id)!), ...over };
  const fees = calculateMatter(cfg, input);
  return { input, fees, r: calculateInHouse(cfg, input, fees, changes) };
};

describe("in-house", () => {
  it.each([
    ["nda", 72],
    ["cre-lease", 3309],
    ["mna", 368750],
    ["litigation", 1391681],
    ["employment", 26829],
    ["patent", 9080],
  ])("%s: the default total the owner approved", (id, total) => {
    const { r } = run(id);
    expect(Math.round(r.total)).toBe(total);
    expect(r.people + r.technology + r.risk + r.outside).toBeCloseTo(r.total, 6);
  });

  it("never changes a law firm's fee", () => {
    const before = JSON.stringify(cfg);
    const { fees, input } = run("mna");
    expect(calculateMatter(cfg, input)).toEqual(fees);
    expect(JSON.stringify(cfg)).toBe(before);
  });

  it("follows the assumptions", () => {
    const all = run("patent", {}, { outsideCounselPct: 100 }).r;
    expect([all.total, all.hours]).toEqual([14700, 0]);
    const none = run("patent", {}, { outsideCounselPct: 0, hoursPct: 100, assistiveAiPerHour: 0, technologyPct: 0, riskPct: 0 }).r;
    expect(none.hours).toBe(10);
    expect(none.total).toBeCloseTo(10 * 110, 6);
  });

  it("prices the outside part at the traditional fee shown on the page", () => {
    expect(run("patent", { currentFee: 9500 }).r.outside).toBe(4750);
    const { input, fees } = run("patent");
    const lowered = applyMargins(fees, { traditional: 0 }, "techLed");
    expect(calculateInHouse(cfg, input, lowered).outside).toBeCloseTo(fees.providers[0].cost / 2, 6);
    expect(run("portfolio-monitoring", {}, { outsideCounselPct: 10 }).r.outsideFee!.providerId).toBe("techLed");
  });

  it("keeps an unknown matter type in-house", () => expect(inHouseDefaults("new-type").outsideCounselPct).toBe(0));

  it("is not confused with a provider named In house", () => {
    const { doc, id } = addProvider({ config: cfg, inHouse: BUNDLED_IN_HOUSE, sources: {} }, "In house", "traditional");
    const { config } = setRole(doc, id, "baseline");
    const input = { ...exampleInput(cfg.matterTypes.find((m) => m.id === "nda")!), quotedHours: 10 };
    expect(id).toBe("in-house");
    expect(calculateInHouse(config, input, calculateMatter(config, input)).hours).toBeCloseTo(0.375, 6);
  });

  it("writes the working out to the same total", () => {
    const { input, fees, r } = run("patent");
    const steps = inHouseSteps(cfg, input, fees, r);
    expect(steps[0].working).toBe("(5 fixed + 0.25 × 20 claims + 0.3125 × 8 figures) × 1.0 complexity");
    expect(steps.find((s) => s.label === "Outside counsel")).toMatchObject({ working: "50% × the Traditional fee of $14,700", result: "$7,350" });
    expect(steps.at(-1)!.result).toBe(money(r.total));
  });
});
