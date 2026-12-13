import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SvgPlot } from "./SvgChart";

test("a series in another unit gets its own right-hand axis", () => {
  const html = renderToStaticMarkup(
    createElement(SvgPlot, {
      label: "t",
      periods: ["Year 1", "Year 2"],
      unit: "usd",
      series: [
        { label: "Revenue", kind: "bar", unit: "usd", values: [1000, 50000] },
        { label: "Count", kind: "line", unit: "count", values: [2, 30] },
      ],
    }),
  );
  assert.match(html, /text-anchor="start"/, "right axis labels");
  const one = renderToStaticMarkup(createElement(SvgPlot, { label: "t", periods: ["Y1"], unit: "usd", series: [{ label: "R", kind: "bar", unit: "usd", values: [5] }] }));
  assert.doesNotMatch(one, /text-anchor="start"/, "no right axis for one unit");
});