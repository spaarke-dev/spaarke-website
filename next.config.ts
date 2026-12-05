import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: ["@fluentui/react-icons"],
  },
  serverExternalPackages: ["applicationinsights"],
  // The investor pages are private (investor raise FR-05): never indexed,
  // never cached, and no referrer leaves them. staticwebapp.config.json sets
  // the same on Azure; these cover the Next server itself.
  async headers() {
    const privateHeaders = [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "Cache-Control", value: "no-store" },
    ];
    return ["/investor", "/investor/:path*", "/i/:path*", "/api/investor/:path*", "/mcp/i/:path*", "/email/opt-out", "/api/email/opt-out"].map((source) => ({
      source,
      headers: privateHeaders,
    }));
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
