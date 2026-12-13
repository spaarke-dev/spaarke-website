import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { DataExport, fileNameFrom } from "./DataExport";

test("DataExport renders two labeled buttons and a status region", () => {
  const html = renderToStaticMarkup(<DataExport reportId="revenue" reportTitle="Revenue" inputs={{}} scenarioLabel="Synthetic" />);
  assert.match(html, /aria-label="Download Revenue tables as CSV"/);
  assert.match(html, /aria-label="Download Revenue tables as Excel"/);
  assert.match(html, />CSV</);
  assert.match(html, />Excel</);
  assert.match(html, /role="status"/);
  assert.doesNotMatch(html, /disabled=""/);
});

test("DataExport can be disabled", () => {
  const html = renderToStaticMarkup(<DataExport reportId="revenue" inputs={{}} scenarioLabel="Synthetic" disabled />);
  assert.equal(html.match(/disabled=""/g)?.length, 2);
  assert.match(html, /Download revenue tables as CSV/);
});

test("file name from Content-Disposition", () => {
  assert.equal(fileNameFrom('attachment; filename="spaarke-scenario-revenue-2026-12-13.csv"', "x.csv"), "spaarke-scenario-revenue-2026-12-13.csv");
  assert.equal(fileNameFrom(null, "x.csv"), "x.csv");
});
