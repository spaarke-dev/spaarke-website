import Link from "next/link";

/**
 * A scenario answer's card (Engagement Method FR-40, task 031): the changed
 * assumptions and the figures before and after, exactly as the engine gave
 * them on the server. The model's text sits beside it and does not repeat
 * them. "Open this in the Scenario Lab" carries the held change's id only.
 */

export type CardRow = { label: string; before?: string; after: string };
export type ScenarioCardData = {
  kind: "what-if" | "current" | "risks" | "approach";
  title: string;
  changes: CardRow[];
  figures: CardRow[];
  view: string;
  open?: string;
};

/** INVESTOR_ROUTES.lab; that module is server-only, so the path is repeated here (engagement:check keeps them equal). */
const LAB = "/investor/lab";
const ILLUSTRATIVE = "Illustrative figures from the Spaarke model, not a forecast.";

function Rows({ rows, compare }: { rows: CardRow[]; compare: boolean }) {
  return (
    <table className="w-full text-[14px]">
      {compare && (
        <thead>
          <tr className="text-fg-mid text-left text-[12px]">
            <th className="py-1 pr-2 font-normal">
              <span className="sr-only">Item</span>
            </th>
            <th className="py-1 pr-2 text-right font-normal">Your scenario</th>
            <th className="py-1 text-right font-normal">With the change</th>
          </tr>
        </thead>
      )}
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className="border-line border-t">
            <th scope="row" className="py-1.5 pr-2 text-left font-normal">
              {r.label}
            </th>
            {compare && <td className="text-fg-mid py-1.5 pr-2 text-right tabular-nums">{r.before}</td>}
            <td className="py-1.5 text-right font-medium tabular-nums">{r.after}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ScenarioCard({ card }: { card: ScenarioCardData }) {
  const compare = card.kind === "what-if" || card.kind === "approach";
  const viewParam = `view=${encodeURIComponent(card.view)}`;
  const href = card.open ? `${LAB}?open=${card.open}&${viewParam}` : `${LAB}?${viewParam}`;
  return (
    <div className="border-line mt-3 rounded-xl border bg-[#fafaf8] p-4">
      <p className="text-[14px] font-semibold">{card.title}</p>
      {card.changes.length > 0 && (
        <div className="mt-2">
          <p className="text-fg-mid text-[12px]">Changed assumptions</p>
          <Rows rows={card.changes} compare />
        </div>
      )}
      <div className="mt-2">
        {card.changes.length > 0 && <p className="text-fg-mid text-[12px]">Results</p>}
        <Rows rows={card.figures} compare={compare} />
      </div>
      <p className="text-fg-mid mt-2 text-[12px]">{ILLUSTRATIVE}</p>
      <Link
        href={href}
        className="border-line text-cta-blue mt-2 inline-flex min-h-10 items-center rounded-full border bg-white px-3.5 text-[14px] font-medium no-underline hover:border-[#4060DC]"
      >
        {card.open ? "Open this in the Scenario Lab" : "Open the Scenario Lab"}
      </Link>
    </div>
  );
}
