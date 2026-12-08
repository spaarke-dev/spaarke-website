import type { Metadata } from "next";
import { Eyebrow, Heading, Lede, Shell } from "@/components/primitives";
import { MemberLab } from "@/components/member-lab/MemberLab";
import { ModalPreview } from "@/components/scenario-lab/ModalPreview";
import { labCopy as copy } from "@/components/member-lab/views";

export const metadata: Metadata = {
  title: "Member scenario lab",
  description: copy.lede,
  // Member material, not linked from anywhere yet (owner, 2026-12-08).
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * /member/scenarios: the member scenario lab, five views over shared
 * assumptions for a law firm or a corporate legal department, as a page of its
 * own. The same lab opens as a modal (ScenarioLabModal); `?view=modal` shows
 * it that way over this page. Not linked from anywhere yet.
 */
export default async function MemberLabPage({ searchParams }: Props) {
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
          <MemberLab />
        </Shell>
      </section>
      {view === "modal" && (
        <ModalPreview copy={copy}>
          <MemberLab />
        </ModalPreview>
      )}
    </>
  );
}
