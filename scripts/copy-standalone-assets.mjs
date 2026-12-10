// Completes the standalone build (next.config.ts sets output: "standalone").
//
// Next traces the files the server imports into .next/standalone, but not the
// ones it serves or reads from disk by path. Copy those in, as the Azure Static
// Web Apps guide for hybrid Next.js asks:
//   .next/static   the client bundles
//   public         images, SVGs read by InlineSvg and DeploymentModels, seo.ts
//   content/blog   the articles, read by src/lib/blog.ts at request time
//   sharp, @img    image optimization, with its native libraries
//
// Node, not `cp -r`, so the build runs the same on Windows.

import { cpSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const out = join(root, ".next", "standalone");

if (!existsSync(join(out, "server.js"))) {
  console.error("copy-standalone-assets: .next/standalone/server.js is missing; is output: \"standalone\" set?");
  process.exit(1);
}

const copies = [
  [join(root, ".next", "static"), join(out, ".next", "static")],
  [join(root, "public"), join(out, "public")],
  [join(root, "content", "blog"), join(out, "content", "blog")],
  // Image optimization loads sharp, whose native libvips libraries (.so on
  // Azure's Linux, .dll on Windows) file tracing leaves out: without them
  // sharp fails to load and /_next/image serves originals at full size.
  // Only the packages installed for this platform are present.
  [join(root, "node_modules", "sharp"), join(out, "node_modules", "sharp")],
  [join(root, "node_modules", "@img"), join(out, "node_modules", "@img")],
];

for (const [from, to] of copies) {
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

console.log("copy-standalone-assets: copied .next/static, public, content/blog and sharp into .next/standalone");
