import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AudienceProvider, SiteAudienceProvider } from "@/components/services/audience";
import { notes, sensitivityNote } from "@/content/fee-calculator";
import bundled from "@/lib/fee-calculator/config.default.json";
import type { FeeConfig } from "@/lib/fee-calculator/engine";
import { money } from "@/lib/fee-calculator/format";
import { newScenario, scenarioView } from "@/lib/fee-calculator/scenario";
import { Frame } from "./Frame";
import { Scenarios } from "./Scenarios";

const cfg = bundled as unknown as FeeConfig;
const html = renderToStaticMarkup(
  <SiteAudienceProvider>
    <AudienceProvider initial="corporate" fromUrl>
      <Frame view="scenarios">
        <Scenarios config={cfg} />
      </Frame>
    </AudienceProvider>
  </SiteAudienceProvider>,
).replaceAll("&#x27;", "'");

describe("Scenarios view", () => {
  it("prices every type with every provider, from the engine", () => {
    const { view, providers, mix } = scenarioView(cfg, newScenario(cfg, "x"));
    expect(view.types).toHaveLength(6);
    for (const v of view.types)
      for (const e of v.entries) expect(html.split(`data-option="${v.type.id}:${e.id}"`)[1].split("</label>")[0]).toContain(money(e.pays! * v.input.volumePerYear));
    const shown = Object.fromEntries([...html.matchAll(/data-pays="([^"]+)"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2]]));
    expect(shown).toEqual({ mix: money(mix.pays), ...Object.fromEntries(providers.map((p) => [p.id, money(p.sum.pays)])) });
  });
  it("carries the brief's notes and none of the words it rules out", () => {
    for (const note of [...Object.values(notes), sensitivityNote]) expect(html).toContain(note);
    expect(html).not.toMatch(/captive|benchmark|compliant|ethical|\/services\/estimate/i);
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
  });
});
