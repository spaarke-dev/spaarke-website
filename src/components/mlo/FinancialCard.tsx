"use client";

/**
 * The financial opportunity card (copy v2.2, Part 5), on the home page and
 * /services. Law firm view: every figure comes from the estimate model for
 * the typical firm (cardFigures), beside the illustrative-estimate note; the
 * first button opens the MSO value estimate. Corporate view: the department
 * card, with no figures; its first button opens the department estimate.
 */

import type { ReactNode } from "react";
import { Button, Eyebrow, Heading } from "@/components/primitives";
import { Flip, useAudience } from "@/components/services/audience";
import { ESTIMATE_NOTE, financialCard } from "@/content/mlo";
import type { EstimateAudience } from "@/components/services/estimate/query";
import { cardFigures } from "./card-figures";
import { Cite } from "./sections";

const FIGURES = cardFigures();

/**
 * `estimate` renders the first button: a link to the estimate (a modal on
 * /services, by route) or a button that opens it in place (home page). It is
 * told which estimate: the firm's or, since 2026-12-08, the department's.
 */
export type EstimateButton = (label: string, audience: EstimateAudience) => ReactNode;

export function FinancialCard({ estimate }: { estimate: EstimateButton }) {
  const { audience } = useAudience();
  return (
    <div>
      <Eyebrow>{financialCard.eyebrow}</Eyebrow>
      <Flip>{audience === "firm" ? <FirmCard estimate={estimate} /> : <CorporateCard estimate={estimate} />}</Flip>
    </div>
  );
}

function ValueList({ items }: { items: { title: string; body: string }[] }) {
  return (
    <ol className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
      {items.map((v, i) => (
        <li key={v.title} className="border-line-strong flex flex-col gap-2 rounded-2xl border bg-white p-6">
          <span className="font-mono-display text-xs text-[#3d63c4]">{String(i + 1).padStart(2, "0")}</span>
          <p className="text-[15px] leading-relaxed text-[rgba(10,10,10,0.72)]">
            <b className="text-fg font-semibold">{v.title}</b> {v.body}
          </p>
        </li>
      ))}
    </ol>
  );
}

function Commitment({ children }: { children: ReactNode }) {
  return (
    <p className="text-fg mt-6 max-w-4xl border-l-2 border-[#5078DC] py-1 pl-5 text-[16px] font-medium leading-relaxed">{children}</p>
  );
}

function FirmCard({ estimate }: { estimate: EstimateButton }) {
  const c = financialCard.firm;
  const f = FIGURES;
  return (
    <>
      <Heading level={2} className="mt-5 max-w-5xl text-balance">
        {c.title}
      </Heading>

      <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4 rounded-3xl bg-[#0a0a0a] p-7 text-white md:p-9">
          <p
            className="font-display font-medium leading-[1.08] tracking-[-0.02em] text-balance"
            style={{ fontSize: "clamp(28px, 3vw, 40px)" }}
          >
            {c.figure(f)}
          </p>
          <p className="text-[17px] leading-relaxed text-[rgba(255,255,255,0.86)]">{c.support(f)}</p>
          <p className="mt-auto pt-4 text-[13px] leading-relaxed text-[rgba(255,255,255,0.62)]">{c.caption(f)}</p>
        </div>

        <div className="border-line-strong rounded-3xl border bg-white p-5 md:p-7">
          <table className="w-full border-collapse text-left">
            <caption className="text-fg mb-4 text-left text-[15px] font-semibold">{c.tableTitle}</caption>
            <thead>
              <tr className="border-line-strong border-b">
                <th scope="col" className="py-2 pr-3 font-normal">
                  <span className="sr-only">Measure</span>
                </th>
                <th scope="col" className="font-mono-display text-fg-mid py-2 pr-3 text-right text-[11px] font-normal uppercase tracking-[0.14em]">
                  {c.tableHead.today}
                </th>
                <th scope="col" className="font-mono-display py-2 text-right text-[11px] font-normal uppercase tracking-[0.14em] text-[#3d63c4]">
                  {c.tableHead.mso}
                </th>
              </tr>
            </thead>
            <tbody>
              {f.table.map((r) => (
                <tr key={r.label} className="border-line border-b last:border-b-0">
                  <th scope="row" className="text-fg-mid py-3 pr-3 text-[14px] font-normal leading-snug md:text-[15px]">
                    {c.tableRows[r.label as keyof typeof c.tableRows]}
                  </th>
                  <td className="text-fg py-3 pr-3 text-right text-[15px] tabular-nums">{r.today}</td>
                  <td className="py-3 text-right text-[15px] font-semibold tabular-nums text-[#3d63c4]">{r.mso}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-fg-low mt-4 text-[12px] leading-relaxed">{ESTIMATE_NOTE}</p>
        </div>
      </div>

      <h3 className="text-fg mt-10 text-[15px] font-semibold">{c.valuesTitle}</h3>
      <ValueList items={c.values(f)} />

      <Commitment>{c.commitment}</Commitment>

      <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3">
        {estimate(c.primary.label, "firm")}
        <Button variant="text" href={c.secondary.href} arrow>
          {c.secondary.label}
        </Button>
      </div>
    </>
  );
}

function CorporateCard({ estimate }: { estimate: EstimateButton }) {
  const c = financialCard.corporate;
  return (
    <>
      <Heading level={2} className="mt-5 max-w-5xl text-balance">
        {c.title}
      </Heading>
      <h3 className="text-fg mt-10 text-[15px] font-semibold">{c.valuesTitle}</h3>
      <ValueList items={c.values} />
      <ul className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        {c.evidence.map((e) => (
          <li key={e.text} className="rounded-2xl bg-[#0a0a0a] p-6 text-white">
            <p className="text-[16px] leading-relaxed">{e.text}</p>
            <Cite dark className="mt-3">
              {e.source}
            </Cite>
          </li>
        ))}
      </ul>
      <Commitment>{c.commitment}</Commitment>
      {/* 2026-12-08: the department estimate was reachable only by URL; it opens from here now. */}
      <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3">
        {estimate(c.primary.label, "corporate")}
        <Button variant="text" href={c.secondary.href} arrow>
          {c.secondary.label}
        </Button>
      </div>
    </>
  );
}
