import Link from "next/link";
import type { FitResult as Result } from "@/lib/engagement/fit-score";

/**
 * The fit score card (Engagement Method FR-24): the score, the fit's name, a
 * short description and a suggested next step. A guide for both sides, never
 * a decision: nothing in the workspace opens or closes because of it. In the
 * informational view (FR-26) the round is not pushed, so no next step shows.
 */
export function FitResult({ result, onEdit, informational = false }: { result: Result; onEdit: () => void; informational?: boolean }) {
  return (
    <section aria-labelledby="fit-result-h" className="mt-6">
      <p className="text-fg-mid text-sm">Your fit, from your answers</p>
      <div className="mt-2 flex flex-wrap items-end gap-x-5 gap-y-2">
        <p className="font-display text-5xl font-medium tracking-tight tabular-nums">
          {result.score}
          <span className="text-fg-low text-lg font-normal"> / 100</span>
        </p>
        <h3 id="fit-result-h" className="font-display pb-1 text-2xl font-medium tracking-tight">
          {result.name}
        </h3>
      </div>
      <div className="mt-3 h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-black/10" aria-hidden="true">
        <div className="bg-cta-blue h-full rounded-full" style={{ width: `${result.score}%` }} />
      </div>
      <p className="text-fg-mid mt-4 max-w-prose text-[15px]">{result.description}</p>
      <p className="text-fg-low mt-2 max-w-prose text-[13px]">
        A guide for you and Ralph, not a decision. Nothing in your workspace changes because of it, and you can change your answers at any time.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        {!informational && (
          <Link href={result.next.href} className="inline-flex min-h-12 items-center rounded-full bg-[#4060DC] px-6 text-sm font-medium text-white">
            {result.next.label}
          </Link>
        )}
        <button
          type="button"
          onClick={onEdit}
          className="border-line-strong text-fg inline-flex min-h-12 items-center rounded-full border px-5 text-sm font-medium hover:border-black"
        >
          Edit answers
        </button>
      </div>
    </section>
  );
}
