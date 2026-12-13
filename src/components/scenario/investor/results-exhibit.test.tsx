import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { network } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { networkAnnualRevenue } from "@/lib/reports/exhibits/network-annual-revenue";
import { InvestorResultsV5 } from "./ResultsV5";

// BP-03 task 011: the network model renders the shared exhibit with the engine's own figures.
test("the network view renders network.annual-revenue with the same figures", () => {
  const html = renderToStaticMarkup(createElement(InvestorResultsV5, { view: "network", a: syntheticV5 }));
  const src = { network: network(syntheticV5) };
  assert.ok(html.includes(networkAnnualRevenue.title), "exhibit title");
  const conclusion = networkAnnualRevenue.conclusion(src).replace(/&/g, "&amp;");
  assert.ok(html.includes(conclusion), "exhibit conclusion");
  for (const m of networkAnnualRevenue.metrics) assert.ok(html.includes(m.format(m.read(src) ?? 0)), `${m.metricId} value`);
  assert.ok(html.includes("network.annual-revenue"), "identity footer names the exhibit");
});