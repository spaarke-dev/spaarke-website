import type { Metadata } from "next";
import { InsightsProvider } from "@/components/ArticleInsights";
import { servicesOptions } from "@/lib/insights/questions";
import { preconnect, preload } from "react-dom";
import { hero } from "./content";
import { ServicesPage } from "@/components/services/sections";
import { isAudience } from "@/components/services/audience-types";

const siteUrl = process.env.SITE_URL ?? "https://www.spaarke.com";

const description =
  "Spaarke Managed Legal Operations (MLO): the service an MSO delivers to run the business side of legal, including technology, AI, operations and finance, for law firms and corporate legal departments.";

export const metadata: Metadata = {
  title: "Managed Legal Operations",
  description,
  // Indexed from 2026-11-22 at the owner's request (was noindex pending
  // counsel review of the copy, function labels and FAQ answers, task 052).
  openGraph: {
    title: "Spaarke Managed Legal Operations",
    description,
    url: `${siteUrl}/services`,
    siteName: "Spaarke",
    type: "website",
    images: [{ url: "/images/og/og-default.jpg", width: 1200, height: 630, alt: "Spaarke Managed Legal Operations" }],
  },
  twitter: { card: "summary_large_image", images: ["/images/og/og-default.jpg"] },
};

/** A random hero clip for this request (review round 3: a different clip on each load). */
function pickHeroClip(count: number): number | null {
  return count ? Math.floor(Math.random() * count) : null;
}

type Props = { searchParams: Promise<{ audience?: string | string[] }> };

/**
 * /services. The audience comes from `?audience=firm|corporate` so links from
 * campaigns and emails render the right view on the first paint; with no
 * parameter the client applies the visitor's remembered choice after mount.
 */
export default async function Services({ searchParams }: Props) {
  const raw = (await searchParams).audience;
  const value = Array.isArray(raw) ? raw[0] : raw;
  const fromUrl = isAudience(value);
  // Pick the hero clip on the server (the page renders per request), so the
  // video and its poster are in the first HTML and start downloading before
  // the page's scripts load. Open the connection to blob storage early too.
  const { videos } = hero.media;
  const heroClip = pickHeroClip(videos.length);
  if (heroClip != null) {
    preconnect(new URL(videos[heroClip].src).origin);
    preload(videos[heroClip].poster, { as: "image", fetchPriority: "high" });
  }
  const body = <ServicesPage initialAudience={fromUrl ? value : "firm"} fromUrl={fromUrl} heroClip={heroClip} />;

  // Ask Spaarke (owner, 2026-12-03): the floating tile only; the panel does
  // not open itself here. Off unless INSIGHTS_ENABLED is set.
  if (process.env.INSIGHTS_ENABLED !== "true") return body;
  return (
    <InsightsProvider
      slug={null}
      surface="services"
      autoOpen={false}
      articleTitle="Managed Legal Operations"
      options={servicesOptions()}
      recaptchaSiteKey={process.env.RECAPTCHA_SITE_KEY ?? ""}
    >
      {body}
    </InsightsProvider>
  );
}
