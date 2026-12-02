import type { Metadata } from "next";
import type { Audience } from "@/components/services/audience-types";
import { homeHero } from "@/content/home/r2";

const siteUrl = process.env.SITE_URL ?? "https://www.spaarke.com";

const PAGES: Record<Audience, { path: string; title: string; image: string; alt: string }> = {
  firm: {
    path: "/lawfirm",
    title: "Spaarke for law firms: Legal Operations Intelligence",
    image: "/images/og/og-lawfirm.jpg",
    alt: "Spaarke for law firms. Legal Operations Intelligence. Get back to being a lawyer.",
  },
  corporate: {
    path: "/corporate",
    title: "Spaarke for legal departments: Legal Operations Intelligence",
    image: "/images/og/og-corporate.jpg",
    alt: "Spaarke for legal departments. Legal Operations Intelligence. Manage legal like a business.",
  },
};

/**
 * Metadata for the audience links (/lawfirm, /corporate): their own title,
 * description and link preview. The page is the home page, so search engines
 * are pointed at `/` as the canonical copy; the share card keeps this URL.
 */
export function audienceLandingMetadata(audience: Audience): Metadata {
  const p = PAGES[audience];
  const description = homeHero.detail[audience];
  return {
    title: { absolute: p.title },
    description,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      siteName: "Spaarke",
      locale: "en_US",
      url: `${siteUrl}${p.path}`,
      title: p.title,
      description,
      images: [{ url: p.image, width: 1200, height: 630, alt: p.alt }],
    },
    twitter: { card: "summary_large_image", title: p.title, description, images: [p.image] },
  };
}
