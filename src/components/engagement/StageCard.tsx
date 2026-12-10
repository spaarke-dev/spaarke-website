import Link from "next/link";

export type Stage = { label: string; next?: { label: string; href: string } };

/** Where the engagement stands, and the one next step (Engagement Method FR-13). */
export function StageCard({ stage }: { stage: Stage }) {
  return (
    <section
      aria-label="Where things stand"
      className="border-line flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border bg-white px-5 py-4"
    >
      <div className="min-w-0 flex-1">
        <p className="text-fg-mid text-[12px] font-semibold tracking-[0.08em] uppercase">Stage</p>
        <p className="mt-0.5 text-[15px] font-medium">{stage.label}</p>
      </div>
      {stage.next && (
        <Link
          href={stage.next.href}
          className="focus-visible:ring-cta-blue inline-flex min-h-10 items-center rounded-full bg-[#4060DC] px-5 text-sm font-medium text-white hover:bg-[#2f4bc0] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          {stage.next.label}
        </Link>
      )}
    </section>
  );
}
