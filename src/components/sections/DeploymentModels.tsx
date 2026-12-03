import type { CSSProperties } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Eyebrow, Heading, Lede, Shell } from "@/components/primitives";
import { ArchitectureCompareSlider } from "@/components/ArchitectureCompareSlider";

// Read the slim diagram SVGs at module load. The slider needs the
// markup inlined into the page DOM (not a <img>/<object> URL) so the
// SVG's external <image href="..."> references for the embedded
// Microsoft logos can resolve normally.
const SPAARKE_HOSTED_SVG = readFileSync(
  join(process.cwd(), "public/brand/diagrams/architecture-spaarke-hosted.svg"),
  "utf8",
);
const CUSTOMER_HOSTED_SVG = readFileSync(
  join(process.cwd(), "public/brand/diagrams/architecture-customer-hosted.svg"),
  "utf8",
);

/**
 * Two-column section with the same light-blue ambient backdrop as
 * the home-page MicrosoftNative section. Title left (1/3), four-
 * paragraph descriptive copy on the right (2/3). Below: centered
 * "One Platform. Two deployment models." subtitle for the
 * drag-to-reveal architecture compare slider.
 *
 * Both diagram SVGs (architecture-spaarke-hosted.svg and
 * architecture-customer-hosted.svg) share byte-identical coordinates
 * for every internal element so the wipe boundary lines up exactly
 * (only the surrounding section frames differ).
 */
const SECTION_STYLE: CSSProperties = {
  backgroundColor: "#ebf2ff",
  backgroundImage:
    "radial-gradient(ellipse 80% 70% at 50% 100%, rgba(80,120,220,0.18) 0%, rgba(130,165,235,0.08) 35%, transparent 70%), linear-gradient(135deg, #f0f5ff 0%, #ebf2ff 45%, #d2e1ff 100%)",
  paddingTop: "clamp(100px, 12vh, 140px)",
  paddingBottom: "clamp(100px, 12vh, 140px)",
};

export function DeploymentModels() {
  return (
    <section
      id="deployment"
      data-tone="light"
      className="relative scroll-mt-28 overflow-hidden"
      style={SECTION_STYLE}
    >
      <Shell>
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-12 lg:gap-16">
          <div className="min-w-0 md:col-span-1">
            <Eyebrow>Deployment options</Eyebrow>
            <Heading level={2} className="mt-5">
              Your data.
              <br />
              Your content.
              <br />
              <span className="text-fg-mid">Full control.</span>
            </Heading>
          </div>

          <div
            className="min-w-0 space-y-5 md:col-span-2"
            // Inline fallback for `md:col-span-2` in case the dev
            // compiler hasn't picked it up; same belt-and-suspenders
            // pattern MicrosoftNative uses.
            style={{ gridColumn: "span 2 / span 2" }}
          >
            <Lede className="w-full">
              Legal data is sensitive. And the content proprietary.
            </Lede>
            <Lede className="w-full">
              AI makes control of your data and content a critical imperative.
            </Lede>
            <Lede className="w-full">
              Most systems require you to move your data and AI processing into
              their environment, with limited visibility or control.
            </Lede>
            <Lede className="w-full">
              Spaarke offers both: hosted by Spaarke, or run in your own
              Microsoft 365 environment, where your identity, security and
              audit already apply.
            </Lede>
          </div>
        </div>

        {/* Subtitle introducing the diagram, left-aligned like the
            Services diagram titles. */}
        <div className="mt-16 md:mt-24">
          <h3 className="font-display text-fg text-3xl font-medium leading-tight tracking-tight md:text-4xl lg:text-[44px]">
            One platform. Two deployment models.
          </h3>
        </div>

        {/* Compare slider: drag, click, or arrow-keys to wipe between
            Spaarke-hosted and Customer-hosted versions of the same
            architecture. Doubled top spacing so the larger diagram
            title has room to breathe before the slider. Hidden below
            md: the diagram is dense and the drag interaction needs a
            wide stage; on phones a short prose substitute replaces it. */}
        <div className="mt-16 hidden md:mt-20 md:block">
          <ArchitectureCompareSlider
            topSvg={SPAARKE_HOSTED_SVG}
            topAlt="Spaarke-hosted deployment architecture: Spaarke runs Platform Modules, Portal, Data & Analytics, and Infrastructure; the customer Microsoft 365 tenant connects via Entra ID, Exchange, SharePoint, and Copilot Studio."
            topLabel="Hosted by Spaarke"
            bottomSvg={CUSTOMER_HOSTED_SVG}
            bottomAlt="Customer-tenant deployment architecture: Spaarke modules and portal sit alongside Infrastructure inside the customer's environment."
            bottomLabel="Run in your own Microsoft 365 environment"
          />
          <p className="mt-4 text-center text-[13px] text-fg-mid">
            Drag the divider, click anywhere, or use ← → keys to compare
            hosting models.
          </p>
        </div>

        {/* Mobile prose substitute: same value props as the slider,
            optimized for narrow viewports. */}
        <div className="mt-12 grid grid-cols-1 gap-6 md:hidden">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <h4 className="font-display text-fg text-[17px] font-semibold">
              Hosted by Spaarke
            </h4>
            <p className="text-fg-mid mt-2 text-[14px] leading-relaxed">
              Spaarke runs Platform Modules, Portal, Data & Analytics,
              and Infrastructure. Your Microsoft 365 tenant connects via
              Entra ID, Exchange, SharePoint, and Copilot Studio.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-5">
            <h4 className="font-display text-fg text-[17px] font-semibold">
              Run in your own Microsoft 365 environment
            </h4>
            <p className="text-fg-mid mt-2 text-[14px] leading-relaxed">
              Spaarke modules and portal sit alongside Infrastructure
              inside your environment. Same architecture, your tenancy,
              your governance.
            </p>
          </div>
        </div>
      </Shell>
    </section>
  );
}
