import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { InvestorLab } from "@/components/scenario/investor/InvestorLab";

/** The lab with the Scenario Builder hidden by an admin (features.ts): no Builder button, and ?guide=1 does not open it. */
const lab = (builder?: boolean, startGuided = false) =>
  renderToStaticMarkup(
    <InvestorLab
      edition="v5"
      value={syntheticV5}
      baseline={syntheticV5}
      onChange={() => undefined}
      status="reconciled"
      startGuided={startGuided}
      builder={builder}
      menus={<span data-menus="" />}
    />,
  );

test("the lab offers the Builder by default", () => {
  assert.match(lab(), /data-builder-open=""/);
  assert.match(lab(undefined, true), /data-scenario-builder=""/);
});

test("a hidden Builder has no button and does not open on the guide link", () => {
  assert.doesNotMatch(lab(false), /data-builder-open=""/);
  assert.doesNotMatch(lab(false), />Builder</);
  assert.doesNotMatch(lab(false, true), /data-scenario-builder=""/);
  assert.match(lab(false, true), /data-menus=""/, "the rest of the toolbar stays");
});
