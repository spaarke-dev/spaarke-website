import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { readGuide, resolveShots, sections, shotNames, slugify } from "./admin-help";

test("shotNames lists each screenshot once, in order", () => {
  const md = "![a](shot:one.jpg)\ntext\n![b](shot:two.png)\n![c](shot:one.jpg)\n![d](https://example.com/x.jpg)";
  assert.deepEqual(shotNames(md), ["one.jpg", "two.png"]);
});

test("resolveShots swaps in signed links and notes the missing ones", () => {
  const md = "![First](shot:one.jpg) and ![Second](shot:two.jpg)";
  const out = resolveShots(md, new Map([["one.jpg", "https://signed/one"]]));
  assert.equal(out, "![First](https://signed/one) and *[Screenshot not available: Second]*");
});

test("sections reads the level-two headings with their anchors", () => {
  assert.deepEqual(sections("# Title\n## 1. Overview\n### Sub\n## 2. Campaigns & stages\n"), [
    { id: "1-overview", title: "1. Overview" },
    { id: "2-campaigns-stages", title: "2. Campaigns & stages" },
  ]);
  assert.equal(slugify("What investors see"), "what-investors-see");
});

test("the guide exists, and every screenshot it uses is a valid name", () => {
  const md = readGuide();
  assert.ok(md, "content/admin-help/guide.md is missing");
  const names = shotNames(md);
  assert.ok(names.length > 0);
  for (const n of names) assert.match(n, /^[a-z0-9][a-z0-9-]*\.(jpg|png)$/);
  // Screenshots show real names and figures: none may sit in the repository.
  const local = fs.readdirSync(path.join(process.cwd(), "content", "admin-help"));
  assert.deepEqual(local.filter((f) => /\.(jpg|png)$/i.test(f)), []);
});
