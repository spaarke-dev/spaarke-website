import type { Metadata } from "next";
import { Eyebrow, Heading, Lede, Shell } from "@/components/primitives";
import { ScenarioLab } from "@/components/scenario-lab/ScenarioLab";
import { ModalPreview } from "@/components/scenario-lab/ModalPreview";
import { labCopy as copy } from "@/components/scenario-lab/views";

export const metadata: Metadata = {
  title: "Investor scenario lab",
  description: copy.lede,
  // Investor material, not linked from anywhere yet (owner, 2026-12-08).
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * /investor/scenarios: the investor scenario lab (v2), eight views over shared assumptions,
 * as a page of its own. The same lab opens as a modal
 * (ScenarioLabModal); `?view=modal` shows it that way over this page.
 * Not surfaced on the investor page yet.
 */
export default async function ScenarioLabPage({ searchParams }: Props) {
  const { view } = await searchParams;
  return (
    <>
      <section
        data-tone="light"
        className="bg-bg text-fg relative overflow-hidden pb-6 pt-[clamp(72px,10vh,120px)]"
        style={{ backgroundColor: "#f6f6f4" }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 75% 60% at 30% 40%, rgba(80,120,220,0.10) 0%, rgba(80,120,220,0.04) 40%, transparent 75%)",
          }}
        />
        <Shell className="relative">
          <Eyebrow>{copy.eyebrow}</Eyebrow>
          <Heading level={1} className="mt-5 max-w-4xl text-balance">
            {copy.title}
          </Heading>
          <div className="mt-6 max-w-3xl">
            <Lede>{copy.lede}</Lede>
          </div>
        </Shell>
      </section>
      <section data-tone="light" className="bg-bg text-fg pb-[clamp(56px,8vh,96px)] pt-10" style={{ backgroundColor: "#f6f6f4" }}>
        <Shell>
          <ScenarioLab />
        </Shell>
      </section>
      {view === "modal" && (
        <ModalPreview copy={copy}>
          <ScenarioLab />
        </ModalPreview>
      )}
    </>
  );
}
