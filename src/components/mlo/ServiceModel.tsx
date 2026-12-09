"use client";

import type { ReactNode } from "react";
import { Flip, useAudience } from "@/components/services/audience";
import { serviceModel } from "@/content/mlo";
import { SolvesTable } from "./sections";

/**
 * Services as software (revision brief, page 6), on the home page and
 * /services: the difference in who does what, shown by default, with the
 * pressure-by-pressure table behind a disclosure. `children` sits between
 * the comparison and the disclosure (the /services steps).
 */
export function ServiceModel({ children }: { children?: ReactNode }) {
  const { audience } = useAudience();
  return (
    <>
      <Flip as="ul" className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2">
        {serviceModel.options.map((o) => (
          <li
            key={o.kicker}
            className={[
              "flex flex-col gap-3 rounded-2xl border p-6 md:p-8",
              o.primary ? "border-[rgba(80,120,220,0.45)] bg-[#edf1fb]" : "border-line-strong bg-white",
            ].join(" ")}
          >
            <span className={`font-mono-display text-[11px] uppercase tracking-[0.16em] ${o.primary ? "text-[#3d63c4]" : "text-fg-mid"}`}>
              {o.kicker}
            </span>
            <h3 className="font-display text-fg text-[24px] font-medium tracking-[-0.01em]">{o.title}</h3>
            <p className="text-fg-mid text-[15px] leading-relaxed">{o.body[audience]}</p>
            <ul className="mt-2 flex flex-col gap-2.5">
              {o.duties[audience].map((d) => (
                <li key={d} className="text-fg flex gap-2.5 text-[15px] leading-relaxed">
                  <span
                    aria-hidden="true"
                    className={`mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full ${o.primary ? "bg-[#5078DC]" : "bg-[rgba(10,10,10,0.4)]"}`}
                  />
                  {d}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </Flip>
      {children}
      <details className="group mt-10 border-t border-[rgba(10,10,10,0.14)] pt-2">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[15px] font-medium text-[#3d63c4] hover:underline [&::-webkit-details-marker]:hidden">
          <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">
            ›
          </span>
          {serviceModel.more}
        </summary>
        <SolvesTable />
      </details>
    </>
  );
}
