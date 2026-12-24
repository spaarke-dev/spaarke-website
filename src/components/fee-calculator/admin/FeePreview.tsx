"use client";

import { typeFees } from "@/lib/fee-calculator/compare";
import { inOrder } from "@/lib/fee-calculator/edit";
import type { FeeDoc } from "@/lib/fee-calculator/fees";
import { money } from "@/lib/fee-calculator/format";

/** The matter type's fees as the draft stands, at its saved example, from the same engine as the public page. */
export function FeePreview({ doc, live, typeId }: { doc: FeeDoc; live: FeeDoc; typeId: string }) {
  const now = typeFees(doc, typeId);
  const was = typeFees(live, typeId);
  const rows = now
    ? [...inOrder(doc.config.providers.filter((p) => p.active)).map((p) => ({ name: p.name, now: now.fees[p.id] ?? null, was: was?.fees[p.id] })), { name: "In-house cost", now: now.inHouse, was: was?.inHouse }]
    : [];
  return (
    <aside aria-label="Fees with these figures" className="border-line-strong bg-surface rounded-lg border p-4 lg:sticky lg:top-32">
      <h3 className="text-sm font-semibold">Fees with these figures</h3>
      <p className="text-fg-mid mt-0.5 text-[13px]">At the saved example. Illustrative only.</p>
      {now ? (
        <dl className="mt-3 grid gap-3 sm:grid-cols-4 lg:grid-cols-1">
          {rows.map((r) => {
            const from = r.was === undefined ? "Not published yet" : r.was === null ? "Published: not offered" : `Published: ${money(r.was)}`;
            const moved = r.was === undefined || (r.now === null) !== (r.was === null) || Math.abs((r.now ?? 0) - (r.was ?? 0)) >= 0.005;
            return (
              <div key={r.name}>
                <dt className="text-[13px]">{r.name}</dt>
                <dd className="text-lg font-semibold tabular-nums">{r.now === null ? "Not offered" : money(r.now)}</dd>
                {moved ? <dd className="text-fg-mid text-[13px]">{from}</dd> : null}
              </div>
            );
          })}
        </dl>
      ) : (
        <p className="text-fee-alert mt-3 text-sm">These figures cannot be worked out yet.</p>
      )}
    </aside>
  );
}
