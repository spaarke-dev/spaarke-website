import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AudienceProvider, SiteAudienceProvider, type Audience } from "@/components/services/audience";
import { notes } from "@/content/fee-calculator";
import bundled from "@/lib/fee-calculator/config.default.json";
import { calculateMatter, exampleInput, type FeeConfig, type MatterInput } from "@/lib/fee-calculator/engine";
import { modelSteps, providerSteps, rateStatus } from "@/lib/fee-calculator/explain";
import { money } from "@/lib/fee-calculator/format";
import { calculateInHouse } from "@/lib/fee-calculator/inhouse";
import { Calculator } from "./Calculator";
import { Frame } from "./Frame";

const cfg = bundled as unknown as FeeConfig;
const clone = () => JSON.parse(JSON.stringify(cfg)) as FeeConfig;

/** The view opens on the first active type, so each type is put first in turn. */
const startingWith = (id: string, c = clone()): FeeConfig => {
  c.matterTypes.find((m) => m.id === id)!.order = -1;
  return c;
};
const render = (config: FeeConfig, audience: Audience = "firm") =>
  renderToStaticMarkup(
    <SiteAudienceProvider>
      <AudienceProvider initial={audience} fromUrl>
        <Frame view="calculator">
          <Calculator config={config} />
        </Frame>
      </AudienceProvider>
    </SiteAudienceProvider>,
  );
const shownFees = (html: string) => Object.fromEntries([...html.matchAll(/data-fee="([^"]+)"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2]]));
const engineFees = (c: FeeConfig, input: MatterInput) =>
  Object.fromEntries(calculateMatter(c, input).providers.filter((p) => p.fee !== null).map((p) => [p.providerId, money(p.fee!)]));

describe("Calculator view", () => {
  const active = cfg.matterTypes.filter((m) => m.active);
  it("covers the six active matter types", () => expect(active).toHaveLength(6));

  it.each(active.map((m) => [m.name, m.id]))("%s: the fees shown are the engine's", (_, id) => {
    const c = startingWith(id);
    const expected = engineFees(cfg, exampleInput(cfg.matterTypes.find((m) => m.id === id)!));
    expect(Object.keys(expected)).toHaveLength(3);
    for (const audience of ["firm", "corporate"] as const) expect(shownFees(render(c, audience))).toEqual(expected);
  });

  it("shows a type and a fourth provider added in the configuration", () => {
    const c = clone();
    c.providers.push({ ...c.providers[2], id: "alsp", name: "Another provider type", shortName: "Another", order: 4 });
    for (const m of c.matterTypes) m.byProvider.alsp = m.byProvider.aiNative;
    c.matterTypes.find((m) => m.id === "portfolio-monitoring")!.active = true;
    startingWith("portfolio-monitoring", c);
    const html = render(c);
    const expected = engineFees(c, exampleInput(c.matterTypes.find((m) => m.id === "portfolio-monitoring")!));
    expect(Object.keys(expected)).toEqual(["techLed", "aiNative", "alsp"]);
    expect(shownFees(html)).toEqual(expected);
    expect(html).toContain("Not offered for this matter type");
    expect(html).toContain("No comparable service is available.");
  });

  it("shows the in-house total from the same calculation, for every type", () => {
    for (const m of active) {
      const c = startingWith(m.id);
      const input = exampleInput(m);
      const total = money(calculateInHouse(cfg, input, calculateMatter(cfg, input)).total);
      expect(render(c)).toMatch(new RegExp(`data-inhouse[^>]*>${total.replace("$", "\\$")}<`));
    }
  });

  it("shows the illustrative note, the footer note and the boundary line", () => {
    const html = render(cfg).replace(/&#x27;/g, "'");
    for (const text of Object.values(notes)) expect(html).toContain(text);
  });
});

describe("workings", () => {
  const steps = (id: string, provider: string, over: Partial<MatterInput> = {}, c = cfg) => {
    const input = { ...exampleInput(c.matterTypes.find((m) => m.id === id)!), ...over };
    const result = calculateMatter(c, input);
    const r = result.providers.find((p) => p.providerId === provider)!;
    return { r, provider: providerSteps(c, input, result, r), model: modelSteps(c, input, result, r) };
  };

  it("writes the hours out as the build brief does", () => {
    expect(steps("patent", "traditional").provider[0]).toEqual({
      label: "Attorney hours",
      working: "(12 fixed + 0.6 × 20 claims + 0.75 × 8 figures) × 1.0 complexity",
      result: "30 hours",
    });
  });

  it("ends each working on the engine's fee", () => {
    for (const m of cfg.matterTypes) {
      const { r, provider, model } = steps(m.id, "techLed");
      expect(provider.find((s) => s.label === "Fee")!.result).toBe(money(r.fee!));
      expect(model.find((s) => s.label === "Fee")!.result).toBe(money(r.fee!));
    }
  });

  it("says when the visitor's own figures or the value cap set the numbers", () => {
    const quoted = steps("nda", "traditional", { quotedHours: 2, currentFee: 999 }).provider;
    expect(quoted[0].working).toBe("The hours you entered, in place of an estimate of 1.2");
    expect(quoted.find((s) => s.label === "Fee")!.working).toBe("The fee you entered");
    expect(steps("contract-review", "techLed", { sizes: [60, 1] }).model.find((s) => s.label === "Fee")!.working).toContain("Limited to the value price");
  });

  it("names the rate status by the brief's thresholds", () => {
    expect([1.005, 1.006, 1.5, 1.51].map((r) => rateStatus(r).kind)).toEqual(["supported", "above", "above", "times"]);
  });
});
