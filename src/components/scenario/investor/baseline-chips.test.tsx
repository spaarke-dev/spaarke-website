import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { BaselineChips, METHODS, methodLabel } from "@/components/engagement/BaselineChips";
import type { AxisChoice } from "./shell-state";

// Synthetic options only: no set figures in git.
const choices: AxisChoice[] = [
  {
    axis: "profile",
    label: "Firm mix",
    options: [
      { id: "mix-a", label: "Mix A", inputs: {} },
      { id: "mix-b", label: "Mix B", inputs: {} },
    ],
  },
  { axis: "scenario", label: "Business scenario", options: [{ id: "s1", label: "Scenario One", inputs: {} }] },
];

const render = (driver: number) =>
  renderToStaticMarkup(
    <BaselineChips
      choices={choices}
      selection={{ profile: "mix-b", scenario: "s1", investment: null }}
      locked={false}
      onAxis={() => {}}
      driver={driver}
      target={0}
      suggestedTarget={1000}
      onMethod={() => {}}
      axisFigures={() => ({ revenue: "$1.00M", ebitda: "$0.10M" })}
      methodFigures={() => null}
    />,
  );

test("baseline chips: firm mix, business scenario and method, each naming its current value", () => {
  const html = render(0);
  assert.match(html, /Firm mix:<\/span><span[^>]*>Mix B</);
  assert.match(html, /Business scenario:<\/span><span[^>]*>Scenario One</);
  assert.match(html, /Method:<\/span><span[^>]*>Bottom-up \(plan\)</);
  // Lists open on click: closed, no option list or figures are rendered.
  assert.doesNotMatch(html, /Year 5 revenue/);
  assert.equal((html.match(/aria-expanded="false"/g) ?? []).length, 3);
});

test("method labels: three drivers, top-down named as such, unknown values read as the launch plan", () => {
  assert.deepEqual(
    METHODS.map((m) => m.driver),
    [0, 1, 2],
  );
  assert.match(render(2), /Method:<\/span><span[^>]*>Top-down</);
  assert.equal(methodLabel(1), "Bottom-up (funnel)");
  assert.equal(methodLabel(7), "Bottom-up (plan)");
});
