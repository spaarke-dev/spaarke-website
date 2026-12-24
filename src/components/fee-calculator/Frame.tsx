"use client";

import type { ReactNode } from "react";
import { Button, Eyebrow, Lede, Shell } from "@/components/primitives";
import { AudienceSwitch, Flip, useAudience } from "@/components/services/audience";
import { cta, notes, page } from "@/content/fee-calculator";
import { track } from "@/lib/analytics";

/** What every view shares: the headline and switch above it, the notes and call to action below it. */
export function Frame({ view, children }: { view: string; children: ReactNode }) {
  const { audience } = useAudience();
  return (
    <div data-tone="light" className="bg-bg text-fg flex-1">
      <Shell className="pb-10 pt-[clamp(48px,8vh,88px)]">
        <Eyebrow>{page.title}</Eyebrow>
        <h1 className="font-display text-fg mt-4 max-w-4xl text-balance text-[clamp(34px,4.4vw,60px)] font-medium leading-[1.05] tracking-[-0.025em]">
          <Flip as="span">{page.headline[audience]}</Flip>
        </h1>
        <Flip className="mt-5 max-w-3xl">
          <Lede>{page.intro[audience]}</Lede>
        </Flip>
        {/* The site's button blue is 4.1:1 under white text; the darker token passes WCAG AA. */}
        <AudienceSwitch className="[&_[aria-checked=true]]:bg-cta-blue mt-7" />
      </Shell>
      <Shell className="pb-[clamp(48px,8vh,88px)]">
        {children}
        <div className="border-line mt-12 border-t pt-8">
          <Button variant="primary" href={cta.href} arrow style={{ backgroundColor: "var(--color-cta-blue)" }} onClick={() => track("Fee Calculator CTA", { view })}>
            {cta.label}
          </Button>
          <p className="text-fg mt-5 max-w-[80ch] text-[15px]">{notes.boundary}</p>
          <p className="text-fg-mid mt-3 max-w-[80ch] text-[14px] leading-relaxed">{notes.footer}</p>
        </div>
      </Shell>
    </div>
  );
}
