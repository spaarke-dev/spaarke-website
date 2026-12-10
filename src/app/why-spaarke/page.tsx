import type { Metadata } from "next";
import { WhySpaarkeHero, WhySpaarkeLibrary } from "@/components/sections";
import { InsightsProvider } from "@/components/ArticleInsights";
import { getAllPosts, getAllTags, getFeaturedPosts } from "@/lib/blog";
import { libraryOptions } from "@/lib/insights/questions";

const siteUrl = process.env.SITE_URL ?? "https://www.spaarke.com";

export const metadata: Metadata = {
  title: "Why Spaarke",
  description:
    "The business of law is changing. Perspectives and guides from Spaarke on the economics, operating model, AI governance and implementation of legal work, for law firms and legal departments.",
  openGraph: {
    title: "Why Spaarke",
    description:
      "The business of law is changing. Here is how to respond: perspectives and guides from Spaarke.",
    url: `${siteUrl}/why-spaarke`,
    siteName: "Spaarke",
    type: "website",
    images: [
      {
        url: "/images/og/og-default.jpg",
        width: 1200,
        height: 630,
        alt: "Spaarke: Legal Operations Intelligence for law firms and legal departments",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/images/og/og-default.jpg"],
  },
};

export default function WhySpaarke() {
  const featured = getFeaturedPosts();
  const allPosts = getAllPosts();
  const tagsByCategory = getAllTags();

  // The library surface. `slug` is null because there is no article to extend:
  // the whole corpus is in the model's context either way, so a question here
  // reaches all of it rather than less of it.
  //
  // The console is off unless INSIGHTS_ENABLED is set; when it is off there is
  // no floating chat button, and the library's search and filters work as usual.
  const insightsEnabled = process.env.INSIGHTS_ENABLED === "true";

  const library = (
    <WhySpaarkeLibrary
      posts={allPosts}
      tagsByCategory={tagsByCategory}
    />
  );

  return (
    <>
      <WhySpaarkeHero posts={featured} />
      {insightsEnabled ? (
        <InsightsProvider
          slug={null}
          articleTitle={`${allPosts.length} published articles`}
          options={libraryOptions()}
          recaptchaSiteKey={process.env.RECAPTCHA_SITE_KEY ?? ""}
        >
          {library}
        </InsightsProvider>
      ) : (
        library
      )}
    </>
  );
}
