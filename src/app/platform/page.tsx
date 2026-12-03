import type { Metadata } from "next";
import { InsightsProvider } from "@/components/ArticleInsights";
import { platformOptions } from "@/lib/insights/questions";
import { preconnect, preload } from "react-dom";
import { HeroMedia } from "@/components/services/HeroMedia";
import { platformHeroMedia } from "@/content/platform/hero";
import { Button, Eyebrow } from "@/components/primitives";
import { Capabilities, DeploymentModels } from "@/components/sections";
import { HowItWorks, PlatformClosingR2, SpaarkeAi, TwoWays } from "@/components/platform/PlatformR2";
import { capabilitiesHead, platformCapabilities, platformHero } from "@/content/platform/r2";

// SSR per request so each load picks a different hero loop.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Platform",
  description:
    "The Spaarke Legal Operations Intelligence platform: one model of legal work, Legal IQ and governed actions, with Matter Management, Documents & Email, Collaboration, AI & Automation, and Spend & Performance, in the AI platform your organization chooses.",
};

/** A random backdrop loop for this request (a different one on each load, like the Services hero). */
function pickHeroClip(count: number): number | null {
  return count ? Math.floor(Math.random() * count) : null;
}

const PAGE = "246,246,244"; // #f6f6f4

export default function Platform() {
  // Picked on the server (the page renders per request) so the video and its
  // poster are in the first HTML; open the connection to blob storage early.
  const { videos } = platformHeroMedia;
  const heroClip = pickHeroClip(videos.length);
  if (heroClip != null) {
    preconnect(new URL(videos[heroClip].src).origin);
    preload(videos[heroClip].poster, { as: "image", fetchPriority: "high" });
  }
  const body = (
    <>
      {/* Hero — a loop of the product itself on a tilted screen at the right
          (one of seven, picked per request), washed into the light page
          behind the headline. If no loop can play, the hero is the plain
          page color. */}
      <section
        data-tone="light"
        className="relative isolate overflow-hidden"
        style={{
          background: "#f6f6f4",
          // Hero fills the first viewport so the dark Pillars section
          // never peeks in before the user scrolls.
          minHeight: "92vh",
        }}
      >
        {/* Backdrop (z-0) — product loop + washes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
        >
          <HeroMedia
            clip={heroClip}
            media={platformHeroMedia}
            tilt
          />
          {/* Phones and tablets: the loop sits behind the text, so fade it evenly. */}
          <div
            className="absolute inset-0 lg:hidden"
            style={{ background: `rgba(${PAGE},0.82)` }}
          />
          {/* Desktop: dissolve the tilted screen's left end into the page
              behind the headline; the right half stays clear. */}
          <div
            className="absolute inset-0 hidden lg:block"
            style={{
              background: `linear-gradient(90deg, rgb(${PAGE}) 0%, rgba(${PAGE},0.94) 30%, rgba(${PAGE},0.55) 42%, rgba(${PAGE},0.12) 56%, rgba(${PAGE},0) 66%)`,
            }}
          />
          {/* Top and bottom fades so the hero meets the header and the dark Pillars band softly. */}
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, rgba(${PAGE},0.55) 0%, rgba(${PAGE},0) 18%, rgba(${PAGE},0) 70%, rgb(${PAGE}) 100%)`,
            }}
          />
        </div>


        {/* Foreground — top-aligned at --spacing-hero-top, so the eyebrow
            and headline sit at the same height as on the Services and Why
            Spaarke heroes. */}
        <div
          className="relative z-10 mx-auto flex max-w-[1440px] items-start px-[var(--spacing-shell-x)]"
          style={{
            paddingTop: "var(--spacing-hero-top)",
            paddingBottom: "clamp(34px, 5vh, 67px)",
            minHeight: "inherit",
          }}
        >
          <div>
            <Eyebrow>{platformHero.eyebrow}</Eyebrow>
            <h1
              className="font-display mt-6"
              style={{
                fontSize: "clamp(56px, 7vw, 112px)",
                lineHeight: 0.98,
                letterSpacing: "-0.025em",
                fontWeight: 600,
                color: "#0a0a0a",
                maxWidth: "14ch",
              }}
            >
              One platform.
              <br />
              All sides.
              <br />
              Every matter.
            </h1>
            <p
              className="font-body mt-8 whitespace-nowrap"
              style={{
                fontSize: "clamp(20px, 1.6vw, 28px)",
                lineHeight: 1.4,
                color: "rgba(10, 10, 10, 0.66)",
              }}
            >
              {platformHero.line}
            </p>
            <div className="mt-14 flex flex-wrap items-center gap-x-8 gap-y-3">
              <Button variant="primary" href={platformHero.primaryCta.href}>
                {platformHero.primaryCta.label}
              </Button>
              <Button variant="text" href={platformHero.secondaryCta.href} arrow>
                {platformHero.secondaryCta.label}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* R2 mockup (2026-12-02): how it works, capabilities (three features
          per module, one product loop), Spaarke AI, deployment, two ways to
          work with Spaarke, closing. Copy: src/content/platform/r2.ts. */}
      <HowItWorks />
      <Capabilities
        eyebrow={capabilitiesHead.eyebrow}
        title={capabilitiesHead.title}
        subtitle={capabilitiesHead.intro}
        capabilities={platformCapabilities}
      />
      <SpaarkeAi />
      <DeploymentModels />
      <TwoWays />
      <PlatformClosingR2 />
    </>
  );

  // Ask Spaarke (owner, 2026-12-03): the floating tile only; the panel does
  // not open itself here. Off unless INSIGHTS_ENABLED is set.
  if (process.env.INSIGHTS_ENABLED !== "true") return body;
  return (
    <InsightsProvider
      slug={null}
      surface="platform"
      autoOpen={false}
      articleTitle="The Spaarke platform"
      options={platformOptions()}
      recaptchaSiteKey={process.env.RECAPTCHA_SITE_KEY ?? ""}
    >
      {body}
    </InsightsProvider>
  );
}
