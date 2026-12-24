import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AudienceProvider, SiteAudienceProvider, type Audience } from "@/components/services/audience";
import { notes } from "@/content/fee-calculator";
import bundled from "@/lib/fee-calculator/config.default.json";
import { dashboardView, NO_FILTERS } from "@/lib/fee-calculator/dashboard";
import { calculatePortfolio, exampleInput, type FeeConfig } from "@/lib/fee-calculator/engine";
import { money } from "@/lib/fee-calculator/format";
import { calculateInHouse, IN_HOUSE_ID } from "@/lib/fee-calculator/inhouse";
import { decodeMatter } from "@/lib/fee-calculator/link";
import { Dashboard } from "./Dashboard";
import { Frame } from "./Frame";

const cfg = bundled as unknown as FeeConfig;
const clone = () => JSON.parse(JSON.stringify(cfg)) as FeeConfig;
const active = cfg.matterTypes.filter((m) => m.active);
const inputs = active.map(exampleInput);
const portfolio = calculatePortfolio(cfg, inputs);

const render = (config: FeeConfig = cfg, audience: Audience = "firm") =>
  renderToStaticMarkup(
    <SiteAudienceProvider>
      <AudienceProvider initial={audience} fromUrl>
        <Frame view="dashboard">
          <Dashboard config={config} />
        </Frame>
      </AudienceProvider>
    </SiteAudienceProvider>,
  );
const indexFees = (html: string) => Object.fromEntries([...html.matchAll(/data-index-fee="([^"]+)"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2]]));
const tile = (html: string, key: string) => html.split(`data-tile="${key}"`)[1].split("</dd>")[0].replace(/<[^>]+>/g, "|");

describe("Dashboard view", () => {
  it("prints the engine's fee for every matter type and provider, and the in-house cost", () => {
    const expected: Record<string, string> = {};
    portfolio.matters.forEach((m, i) => {
      for (const r of m.providers) expected[`${m.matterTypeId}:${r.providerId}`] = money(r.fee!);
      expected[`${m.matterTypeId}:${IN_HOUSE_ID}`] = money(calculateInHouse(cfg, inputs[i], m).total);
    });
    expect(Object.keys(expected)).toHaveLength(24);
    for (const audience of ["firm", "corporate"] as const) expect(indexFees(render(cfg, audience))).toEqual(expected);
  });

  it("shows the portfolio totals and the volume behind them", () => {
    const html = render();
    expect(html).toContain("Based on 345 matters a year.");
    const [traditional, techLed] = ["traditional", "techLed"].map((id) => portfolio.totals.find((t) => t.providerId === id)!);
    expect([money(traditional.annualFee), money(techLed.annualFee)]).toEqual(["$5,277,000", "$4,630,598"]);
    expect(tile(html, "fee")).toContain("$4,630,598");
    expect(tile(html, "fee")).toContain("$5,277,000");
    expect(tile(html, "fee")).toContain("12% lower");
    expect(tile(html, "profit")).toContain(money(techLed.annualMargin / techLed.annualHours));
  });

  it("adds a type and a provider from the configuration alone", () => {
    const c = clone();
    const type = { ...structuredClone(c.matterTypes[0]), id: "seventh", name: "Seventh type", order: 99 };
    c.matterTypes.push(type);
    const provider = { ...structuredClone(c.providers.find((p) => p.role === "competitor")!), id: "fourth", name: "Fourth firm", shortName: "Fourth", order: 99 };
    for (const m of c.matterTypes) m.byProvider.fourth = structuredClone(m.byProvider.techLed);
    c.providers.push(provider);
    const fees = indexFees(render(c));
    expect(Object.keys(fees)).toHaveLength(7 * 5);
    expect(fees["seventh:fourth"]).toMatch(/^\$/);
    expect(render(c)).toContain("Seventh type");
  });

  it("says so when there is no traditional fee, and leaves the type out of the totals", () => {
    const c = clone();
    const nda = c.matterTypes.find((m) => m.id === active[0].id)!;
    nda.byProvider.traditional.feeMethod = "notOffered";
    const html = render(c);
    expect(html).toContain("No traditional fee to compare");
    expect(html).toContain("Not in these totals");
    expect(Object.keys(indexFees(html))).toHaveLength(20);
    expect(dashboardView(c).volume).toBe(345 - nda.example.volumePerYear);
    expect(html).not.toMatch(/NaN|Infinity/);
  });

  it("explains the supported rate as the tech-led price against the traditional hourly total", () => {
    const html = render().replaceAll("&#x27;", "'");
    expect(html).toContain("is the tech-led firm's price for the matter");
    expect(html).toContain("compared with the traditional firm's hourly total");
  });

  it("applies the filters to every figure", () => {
    const [first, second] = active;
    const view = dashboardView(cfg, { hidden: [first.id], volumes: { [second.id]: 7 } });
    const changed = inputs.slice(1).map((i) => (i.matterTypeId === second.id ? { ...i, volumePerYear: 7 } : i));
    const expected = calculatePortfolio(cfg, changed);
    expect(view.types.map((t) => t.type.id)).toEqual(active.slice(1).map((m) => m.id));
    expect(view.totals.subject.annualFee).toBe(expected.totals.find((t) => t.providerId === "techLed")!.annualFee);
    expect(dashboardView(cfg, NO_FILTERS).volume).toBe(345);
    expect(dashboardView(cfg, { hidden: active.map((m) => m.id), volumes: {} }).types).toEqual([]);
  });

  it("splits every price into parts that add up to it", () => {
    for (const { entries } of dashboardView(cfg).types)
      for (const e of entries) expect(Object.values(e.parts).reduce((a, b) => a + b, 0)).toBeCloseTo(e.pays!, 6);
  });

  it("links each type to its matter in the calculator, with nothing in the query but the audience", () => {
    const links = [...render().matchAll(/href="(\/tools\/legal-fee-calculator\/calculator\?[^"]+)"/g)].map((m) => m[1].replaceAll("&amp;", "&"));
    const opened = new Map(links.map((l) => [l.slice(l.indexOf("#")), l.slice(0, l.indexOf("#"))]));
    expect([...opened.keys()].map((hash) => decodeMatter(hash, cfg))).toEqual(inputs);
    expect(new Set(opened.values())).toEqual(new Set(["/tools/legal-fee-calculator/calculator?audience=firm"]));
  });

  it("keeps the notes on the page and out of forbidden wording", () => {
    const html = render();
    for (const note of Object.values(notes)) expect(html.replaceAll("&#x27;", "'")).toContain(note);
    expect(html).not.toMatch(/captive|benchmark|compliant|ethical|\/services\/estimate/i);
  });
});
