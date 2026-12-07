import type { Metadata } from "next";
import { InsightsProvider } from "@/components/ArticleInsights";
import { platformOptions } from "@/lib/insights/questions";
import { preconnect, preload } from "react-dom";
import { HeroRotation } from "@/components/home/HeroRotation";
import { platformHeroMedia } from "@/content/platform/hero";
import { Button, Eyebrow } from "@/components/primitives";
import { DeploymentModels } from "@/components/sections";
import {
  HowItWorks,
  PlatformClosingR2,
  PlatformHeroHeadline,
  PlatformModules,
  PlatformNetwork,
  SpaarkeAi,
  TwoWays,
  WhatSpaarkeDoes,
  WhyPlatform,
  YourData,
} from "@/components/platform/PlatformR2";
import { AudienceProvider, AudienceSwitch } from "@/components/services/audience";
import { isAudience } from "@/components/services/audience-types";
import { platformHero } from "@/content/platform/r2";

// SSR per request so each load picks a different hero loop.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Platform",
  description:
    "The Spaarke Legal Operations Intelligence platform: one model of legal work, Legal IQ and governed actions, with Matter Management, Decision Intelligence, Documents & Email, Collaboration, AI & Automation, and Spend & Performance, in the AI platform your organization chooses.",
};

/** A random backdrop loop for this request (a different one on each load, like the Services hero). */
function pickHeroClip(count: number): number | null {
  return count ? Math.floor(Math.random() * count) : null;
}

const PAGE = "246,246,244"; // #f6f6f4

type Props = { searchParams: Promise<{ audience?: string | string[] }> };

export default async function Platform({ searchParams }: Props) {
  // `?audience=` sets the first paint; otherwise the visitor's site choice.
  const raw = (await searchParams).audience;
  const value = Array.isArray(raw) ? raw[0] : raw;
  const fromUrl = isAudience(value);
  // Picked on the server (the page renders per request) so the video and its
  // poster are in the first HTML; open the connection to blob storage early.
  const { videos } = platformHeroMedia;
  const heroClip = pickHeroClip(videos.length);
  if (heroClip != null) {
    preconnect(new URL(videos[heroClip].src).origin);
    preload(videos[heroClip].poster, { as: "image", fetchPriority: "high" });
  }
  const body = (
    <AudienceProvider initial={fromUrl ? value : "firm"} fromUrl={fromUrl}>
      {/* Hero: a loop of the product itself on a tilted screen at the right
          (all seven in turn, from one picked per request), washed into the light page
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
        {/* Backdrop (z-0): product loop + washes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
        >
          {/* All seven loops in turn on the tilted screen (2026-12-03),
              starting with the one picked for this load. If none can play,
              the hero is the plain page color. */}
          <div className="absolute inset-0 lg:left-auto lg:w-[68%]">
            <HeroRotation clips={videos} start={heroClip ?? 0} tilt fallback={null} />
          </div>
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
              // Solid behind the whole text column, then a quick fade (owner,
              // 2026-12-07: the sub-line blended into the loop). The text ends
              // about 680px in, or 40px short of center once the 1440px shell
              // is centered on a wider screen; the stops follow that edge.
              background: `linear-gradient(90deg, rgb(${PAGE}) 0%, rgba(${PAGE},0.97) max(680px, calc(50% - 40px)), rgba(${PAGE},0.7) max(780px, calc(50% + 60px)), rgba(${PAGE},0.25) max(900px, calc(50% + 180px)), rgba(${PAGE},0) max(1020px, calc(50% + 300px)))`,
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


        {/* Foreground: top-aligned at --spacing-hero-top, so the eyebrow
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
            <PlatformHeroHeadline />
            {/* The Law Firm | Corporate switch, then two text links, as on
                the Managed Operations hero (owner, 2026-12-07). */}
            <AudienceSwitch className="mt-10" />
            <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3">
              <Button variant="text" href={platformHero.primaryCta.href} arrow>
                {platformHero.primaryCta.label}
              </Button>
              <Button variant="text" href={platformHero.secondaryCta.href}>
                {platformHero.secondaryCta.label}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Platform page instructions (2026-12-03); Decision Intelligence is a module.
          Copy: src/content/platform/r2.ts. */}
      <WhatSpaarkeDoes />
      <WhyPlatform />
      <HowItWorks />
      <PlatformModules />
      <SpaarkeAi />
      <YourData />
      <DeploymentModels />
      <TwoWays />
      <PlatformNetwork />
      <PlatformClosingR2 />
    </AudienceProvider>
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
