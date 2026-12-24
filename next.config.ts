import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build a self-contained server in .next/standalone holding only the files
  // it loads, so Azure Static Web Apps packages that rather than the whole
  // repository. The package reached 244 MiB of the 250 MiB cap on 2026-12-08
  // and every deploy failed. scripts/copy-standalone-assets.mjs adds what is
  // served or read by path: .next/static, public and content/blog.
  output: "standalone",
  // Written into the bundle at build time, so a preview cannot be told it is
  // live by an app setting (src/lib/fee-calculator/environment.ts).
  env: { FEE_CONFIG_ENV: process.env.FEE_CONFIG_ENV ?? "" },
  experimental: {
    optimizePackageImports: ["@fluentui/react-icons"],
  },
  serverExternalPackages: ["applicationinsights", "exceljs"],
  // The file tracer follows a package's "default" export, but Node 22 loads
  // generator-function's "module-sync" entry (require.mjs), which exceljs
  // reaches through its dependencies. Without this the deployed server cannot
  // load exceljs and every Excel export returns 500 (2026-12-15).
  outputFileTracingIncludes: {
    // async-function has the same "module-sync" entry and the same parent (which-builtin-type).
    "/**": ["./node_modules/generator-function/**/*", "./node_modules/async-function/**/*"],
  },
  async redirects() {
    return [
      // Permanent redirects: old /blog and intermediate /insights routes
      // both resolve to the current /why-spaarke section. Preserves SEO
      // and inbound links across the two renames.
      {
        source: "/blog",
        destination: "/why-spaarke",
        permanent: true,
      },
      {
        source: "/blog/:slug*",
        destination: "/why-spaarke/:slug*",
        permanent: true,
      },
      {
        source: "/insights",
        destination: "/why-spaarke",
        permanent: true,
      },
      {
        source: "/insights/:slug*",
        destination: "/why-spaarke/:slug*",
        permanent: true,
      },
      // The overview carousel invites readers to "join our advisory group",
      // which is the Design Partner Program.
      {
        source: "/advisory-group",
        destination: "/design-partners",
        permanent: true,
      },
      // Print-campaign QR landing slots. Each /go/<code> is printed on
      // physical media, so the path must never 404. Each slot temporarily
      // redirects to the page that currently serves it. permanent: false is
      // required — a cached 308 would keep sending visitors to an old
      // destination after the slot moves. To give a slot its own page: delete
      // its entry here and add the page at src/app/go/<code>/.
      // more-info-1 (postcards printed August 2026, handed out at The Legal
      // Technology Fund Summit 2026): /tltf-2026 since 2026-11-15, /meet from
      // 2026-11-13, /design-partners from 2026-11-12, the homepage before that.
      {
        source: "/go/more-info-1",
        destination: "/tltf-2026",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
