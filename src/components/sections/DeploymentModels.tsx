import type { CSSProperties } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SectionHead, Shell } from "@/components/primitives";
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
 * The light-blue ambient backdrop of the home-page MicrosoftNative section,
 * a centered section head ("One platform. Two deployment models.") and the
 * drag-to-reveal architecture compare slider. The "Your data. Your content.
 * Full control." intro came off on 2026-12-08 (owner).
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
        <SectionHead center eyebrow="Deployment options" title="One platform. Two deployment models." />

        {/* Compare slider: drag, click, or arrow-keys to wipe between
            Spaarke-hosted and Customer-hosted versions of the same
            architecture. Hidden below
            md: the diagram is dense and the drag interaction needs a
            wide stage; on phones a short prose substitute replaces it. */}
        <div className="mt-12 hidden md:mt-16 md:block">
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
