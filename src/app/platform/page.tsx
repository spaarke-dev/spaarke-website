import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { preconnect, preload } from "react-dom";
import { IsometricScroller } from "@/components/IsometricScroller";
import { HeroMedia } from "@/components/services/HeroMedia";
import { platformHeroMedia } from "@/content/platform/hero";
import { TakeTourCTAs } from "@/components/TakeTourCTAs";
import { Button, SectionHead } from "@/components/primitives";
import { InlineSvg } from "@/components/InlineSvg";
import { ClosingWordmark } from "@/components/ClosingWordmark";
import {
  Pillars,
  Capabilities,
  DeploymentModels,
} from "@/components/sections";

// SSR per request so the hero TakeTourCTAs receives a runtime-resolved
// RECAPTCHA_SITE_KEY (Azure SWA app settings are runtime-only).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Platform",
  description:
    "The Spaarke platform: one platform, all sides, every matter. Operations, Documents & Knowledge, Collaboration, Agents & Automation, and Spend & Performance, running where legal teams already work.",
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
  return (
    <>
      {/* Hero — a loop of the product itself on the right (one of five, picked
          per request), washed into the light page behind the headline. If no
          loop can play, the animated isometric scroller from the design
          handoff (resources/backgrounds/design_handoff_platform_hero/) stays. */}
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
            fallback={
              <IsometricScroller
                theme="light"
                height="100%"
                anchor="top-right"
              />
            }
          />
          {/* Phones and tablets: the loop sits behind the text, so fade it evenly. */}
          <div
            className="absolute inset-0 lg:hidden"
            style={{ background: `rgba(${PAGE},0.82)` }}
          />
          {/* Desktop: dissolve the loop's left edge into the page behind the
              headline (the Services hero's wash, in the light page colour). */}
          <div
            className="absolute inset-0 hidden lg:block"
            style={{
              background: `linear-gradient(90deg, rgb(${PAGE}) 0%, rgba(${PAGE},0.96) 32%, rgba(${PAGE},0.72) 46%, rgba(${PAGE},0.38) 62%, rgba(${PAGE},0.22) 80%, rgba(${PAGE},0.22) 100%)`,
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


        {/* Foreground — vertically centered so the headline + tagline +
            CTAs sit in the middle of the 100vh hero with breathing
            room above and below. */}
        <div
          className="relative z-10 mx-auto flex max-w-[1440px] items-center px-[var(--spacing-shell-x)]"
          style={{
            paddingTop: "clamp(38px, 5.6vh, 90px)",
            paddingBottom: "clamp(34px, 5vh, 67px)",
            minHeight: "inherit",
          }}
        >
          <div>
            <h1
              className="font-display"
              style={{
                fontSize: "clamp(56px, 7vw, 112px)",
                lineHeight: 0.98,
                letterSpacing: "-0.025em",
                fontWeight: 600,
                color: "#0a0a0a",
                margin: 0,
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
              All your legal work, connected.
            </p>
            <TakeTourCTAs
              recaptchaSiteKey={process.env.RECAPTCHA_SITE_KEY ?? ""}
              tone="light"
              secondary={{ label: "Why Spaarke", href: "/why-spaarke" }}
              className="mt-20 max-w-3xl"
            />
          </div>
        </div>
      </section>

      <Pillars
        title="The Legal IQ system of record"
        subtitle="A single system where legal work, data, and decisions come together."
      />

      {/* Hard cut from the dark Pillars section into the cream
          Capabilities section. The title + subtitle live inside the
          Capabilities section so they read as part of the same
          visual moment as the modules below. */}
      <Capabilities
        title="Your ultimate system of truth"
        subtitle="Everything your legal team needs, built into one system."
      />
      <SpaarkeAI />
      <DeploymentModels />
      <PlatformClosing />
    </>
  );
}

const SPAARKE_AI_STYLE: CSSProperties = {
  backgroundColor: "#0a0a0a",
  paddingTop: "clamp(80px, 12vh, 140px)",
  paddingBottom: "clamp(80px, 12vh, 140px)",
};

const SPAARKE_AI_DARK_TOKENS: CSSProperties = {
  "--v2-fg": "#ffffff",
  "--v2-fg-mid": "rgba(255, 255, 255, 0.7)",
} as CSSProperties;

function SpaarkeAI() {
  return (
    <section
      data-tone="dark"
      className="relative overflow-hidden"
      style={SPAARKE_AI_STYLE}
    >
      <div
        className="mx-auto max-w-[1440px] px-[var(--spacing-shell-x)]"
        style={SPAARKE_AI_DARK_TOKENS}
      >
        <SectionHead
          eyebrow="Spaarke AI"
          title="Legal AI built into the system. Not bolted on."
          intro="Spaarke AI brings generative, agentic, autonomous capabilities into the legal operations platform."
        />

        {/* Architecture diagram — full-width inside the section's
            shell padding, dark-pane treatment matching the Pillars
            section. Reduced inner padding so the SVG content can
            occupy nearly the full pane width. Hidden below md:
            the diagram is dense reference content with small text
            labels that don't read on phones; a short prose summary
            substitutes there. */}
        <div className="border-line-strong mt-14 hidden overflow-hidden rounded-2xl border bg-[rgba(255,255,255,0.02)] md:mt-16 md:block">
          <div className="p-3 sm:p-4 md:p-6">
            {/* Inlined via InlineSvg so the slimmed SVG's external
                <image href> references resolve at the document level —
                <img> sandboxes them and <object> proved unreliable
                across browsers. The SVG markup becomes part of the
                page DOM and the browser loads referenced assets
                normally. */}
            <InlineSvg
              src="/brand/diagrams/spaarke-ai-architecture.svg"
              className="block [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
              ariaLabel="Spaarke AI architecture: generative, agentic, and autonomous AI capabilities grounded in matters, documents, workflows, and the Microsoft environment."
            />
          </div>
        </div>

        {/* Mobile prose substitute — same content as the diagram,
            optimized for narrow viewports. */}
        <p
          className="font-body text-fg-mid mt-10 max-w-md md:hidden"
          style={{ fontSize: "16px", lineHeight: 1.6 }}
        >
          Spaarke is built around three core layers: Foundry IQ for
          grounding and operational memory, the Microsoft Agent
          Framework for orchestration and execution, and Microsoft
          Power Platform and Microsoft 365 for the user experience.
          Together they surface as generative, agentic, and autonomous
          capabilities across Teams, Outlook, Word, SharePoint, and
          Microsoft 365 Copilot.
        </p>
      </div>
    </section>
  );
}

const PLATFORM_CLOSING_STYLE: CSSProperties = {
  backgroundColor: "#000000",
  paddingTop: "clamp(80px, 10vh, 120px)",
  paddingBottom: "clamp(120px, 16vh, 200px)",
};

const PLATFORM_CLOSING_DARK_TOKENS: CSSProperties = {
  "--v2-fg": "#ffffff",
  "--v2-fg-mid": "rgba(255, 255, 255, 0.7)",
} as CSSProperties;

function PlatformClosing() {
  return (
    <section
      className="relative overflow-hidden"
      style={PLATFORM_CLOSING_STYLE}
    >
      {/* Radial back-glow — same brand pattern as the Get access page
          and the platform Capabilities modules (#82A5EB / #5078DC).
          Centered under the logo+tagline since this section's content
          is center-aligned, vs. the left-biased version on the
          headline-led pages. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden md:block"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 75% 60% at 50% 50%, rgba(130,165,235,0.18) 0%, rgba(80,120,220,0.08) 35%, rgba(130,165,235,0.03) 60%, transparent 78%)",
        }}
      />

      <div
        className="relative mx-auto max-w-5xl px-[var(--spacing-shell-x)] text-center"
        style={PLATFORM_CLOSING_DARK_TOKENS}
      >
        {/* Word-only Spaarke logo in place of a text headline. */}
        <ClosingWordmark />
        <p
          className="font-display text-fg mx-auto mt-8 max-w-5xl font-medium leading-tight tracking-tight"
          style={{ fontSize: "clamp(22px, 3vw, 40px)" }}
        >
          {/* Each sentence keeps to one line from md up. On phones the
              sentences stack and wrap, so neither runs off the screen. */}
          <span className="block text-balance md:inline md:whitespace-nowrap">
            A single system for legal work, data, and decisions.
          </span>
          <br className="hidden md:inline" />
          <span className="block text-balance md:inline md:whitespace-nowrap">
            Not another tool. A new way to run legal.
          </span>
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row sm:flex-wrap">
          <Button variant="primary" href="/access-request">
            Get access
          </Button>
          <Button variant="text" href="/contact" arrow>
            Contact us
          </Button>
        </div>
      </div>
    </section>
  );
}
