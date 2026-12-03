"use client";

import { type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { Button, Eyebrow, Lede, SectionHead, Shell } from "@/components/primitives";
import {
  approach,
  closing,
  ctas,
  disclaimers,
  estimate,
  faq,
  financial,
  hero,
  network,
  orderedStats,
  structure,
  whatIsMlo,
  whyNow,
} from "@/app/services/content";
import { AudienceProvider, AudienceSwitch, Flip, useAudience, type Audience } from "./audience";
import { different, mloModel, mloNetwork, solves, trust, valueCards, whatIsMlo as mloDefinition, whyCare } from "@/content/mlo";
import { DifferentPoints, ModelBody, NetworkIntro, SolvesTable, TrustPoints } from "@/components/mlo/sections";
import { FinancialCard } from "@/components/mlo/FinancialCard";
import { Objectives, type Objective } from "./estimate/parts";
import { DEFAULT_INPUTS } from "./estimate/model";
import { HeroMedia } from "./HeroMedia";
import { ClosingWordmark } from "@/components/ClosingWordmark";
import { StatTile } from "./StatTile";
import { StructureDiagram } from "./StructureDiagram";
import { OperatorNetwork } from "./OperatorNetwork";
import { Phases } from "./Phases";
import { estimateHref } from "./estimate/query";

/**
 * The /services page body. Everything below the site header is client-side
 * because the audience switch flips content in every section; the copy
 * itself is static and comes from src/app/services/content.ts.
 *
 * Section order and bands after review round 3 (2026-11-21): hero dark, why
 * now white, MSO and MLO definitions soft blue, what is MLO dark, financial
 * cream, network dark, approach tinted (raised cards and a dark panel, process
 * change list 2026-11-22), black closing.
 */

const SECTION_Y = "py-[clamp(80px,12vh,150px)]";
const CREAM: CSSProperties = { backgroundColor: "#f6f6f4" };
const WHITE: CSSProperties = { backgroundColor: "#ffffff" };
/** The site's dark glow (contact, design partners). */
const GLOW =
  "radial-gradient(ellipse 75% 60% at 30% 50%, rgba(130,165,235,0.18) 0%, rgba(80,120,220,0.08) 35%, rgba(130,165,235,0.03) 60%, transparent 78%)";

/**
 * Hidden in review round 2 until the owner decides where they go (task 060).
 * The content stays in content.ts.
 */
const SHOW_BENEFITS = false;
const SHOW_FAQ = false;
/**
 * Owner, 2026-11-22: the "Important information" block under the closing is
 * removed from the page. The text stays in content.ts (disclaimers) for
 * counsel to place elsewhere; the estimate keeps its own disclaimer.
 */
const SHOW_DISCLAIMERS = false;
/** Approach: a cool tint so the raised phase cards read as lifted. */
const TINT: CSSProperties = {
  backgroundColor: "#f3f5fa",
  backgroundImage:
    "radial-gradient(ellipse 70% 55% at 80% 0%, rgba(130,165,235,0.16) 0%, transparent 70%), linear-gradient(180deg, #f6f7fb 0%, #eef1f8 100%)",
};
const SOFT_BLUE: CSSProperties = {
  backgroundColor: "#ebf2ff",
  backgroundImage:
    "radial-gradient(ellipse 80% 70% at 50% 100%, rgba(80,120,220,0.18) 0%, rgba(130,165,235,0.08) 35%, transparent 70%), linear-gradient(135deg, #f0f5ff 0%, #ebf2ff 45%, #d2e1ff 100%)",
};

function Band({
  id,
  tone,
  style,
  className,
  children,
}: {
  id?: string;
  tone: "dark" | "light";
  style?: CSSProperties;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-tone={tone}
      data-services-section={id ? "" : undefined}
      className={["bg-bg text-fg relative overflow-hidden scroll-mt-28", SECTION_Y, className].filter(Boolean).join(" ")}
      style={style}
    >
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */

export function ServicesPage({
  initialAudience,
  fromUrl,
  heroClip,
}: {
  initialAudience: Audience;
  fromUrl: boolean;
  /** Index into hero.media.videos, picked on the server; null when there are no clips. */
  heroClip: number | null;
}) {
  return (
    <AudienceProvider initial={initialAudience} fromUrl={fromUrl}>
      <Hero clip={heroClip} />
      <WhatIsMloDefinition />
      <WhyNow />
      <Solves />
      <Model />
      <Financial />
      <Different />
      <Network />
      <Approach />
      <Trust />
      {SHOW_FAQ ? <Faq /> : null}
      <Closing />
    </AudienceProvider>
  );
}

/* 1. Hero ------------------------------------------------------------ */

function Hero({ clip }: { clip: number | null }) {
  const { audience } = useAudience();
  return (
    <section
      data-tone="dark"
      className="bg-bg text-fg relative isolate overflow-hidden"
      style={{ minHeight: "92vh" }}
    >
      {/* Backdrop: video on the right, washed into the dark page with the
          site's blue glow, like the Platform hero's backdrop. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        <HeroMedia clip={clip} />
        {/* Phones and tablets: the video sits behind the text, so dim it evenly. */}
        <div className="absolute inset-0 bg-[rgba(10,10,10,0.72)] lg:hidden" />
        {/* Desktop: dissolve the video's left edge into the page. */}
        <div
          className="absolute inset-0 hidden lg:block"
          style={{
            background:
              "linear-gradient(90deg, #0a0a0a 0%, rgba(10,10,10,0.96) 32%, rgba(10,10,10,0.72) 46%, rgba(10,10,10,0.38) 62%, rgba(10,10,10,0.22) 80%, rgba(10,10,10,0.22) 100%)",
          }}
        />
        {/* Top and bottom fades so the hero meets the header and the next band softly. */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(10,10,10,0.55) 0%, rgba(10,10,10,0) 18%, rgba(10,10,10,0) 70%, #0a0a0a 100%)",
          }}
        />
        <div className="absolute inset-0" style={{ background: GLOW }} />
      </div>

      <div
        className="relative z-10 mx-auto flex max-w-[1440px] items-start px-[var(--spacing-shell-x)]"
        style={{ minHeight: "inherit" }}
      >
        {/* Top-aligned at --spacing-hero-top, like the Platform and Why Spaarke heroes. */}
        <div className="max-w-3xl pb-[clamp(56px,9vh,110px)] pt-[var(--spacing-hero-top)]">
          <Eyebrow>{hero.eyebrow}</Eyebrow>
          {/* Title type matches the Platform hero; the subhead uses the home hero's Lede. */}
          <h1
            className="font-display text-fg mt-6"
            style={{ fontSize: "clamp(56px, 7vw, 112px)", lineHeight: 0.98, letterSpacing: "-0.025em", fontWeight: 600 }}
          >
            {hero.headline[0]}
            <br />
            <span className="text-fg-mid">{hero.headline[1]}</span>
          </h1>
          <Flip className="mt-8 max-w-xl">
            <Lede>{hero.subhead[audience]}</Lede>
          </Flip>
          <AudienceSwitch className="mt-10" />
          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3">
            <Button variant="text" href={hero.primaryCta[audience].href} arrow>
              {hero.primaryCta[audience].label}
            </Button>
            <Button variant="text" href={hero.secondaryCta.href}>
              {hero.secondaryCta.label}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* 2. Why now --------------------------------------------------------- */

function WhyNow() {
  const { audience } = useAudience();
  const stats = orderedStats(audience);
  return (
    <Band id={whyNow.id} tone="light" style={WHITE}>
      <Shell>
        <SectionHead eyebrow={whyCare.eyebrow} title={<Flip as="span">{whyCare.title[audience]}</Flip>} />
        {/* Two by two: the four pressures, each with its evidence and source (2026-12-03). */}
        <Flip className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {stats.map((s) => (
            <StatTile key={s.id} stat={s} tone="light" />
          ))}
        </Flip>
        <Flip as="p" className="text-fg mt-10 max-w-3xl text-lg leading-relaxed">
          {whyCare.close[audience]}
        </Flip>
      </Shell>
    </Band>
  );
}

/* 2. What is Managed Legal Operations ------------------------------- */

/** 2026-12-03: replaces the "Two terms" band. The MSO is defined here, once. */
function WhatIsMloDefinition() {
  const { audience } = useAudience();
  return (
    <section
      id={mloDefinition.id}
      data-tone="light"
      data-services-section=""
      className="bg-bg text-fg relative scroll-mt-28 overflow-hidden py-[clamp(64px,9vh,110px)]"
      style={SOFT_BLUE}
    >
      <Shell>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-14">
          <span
            aria-hidden="true"
            className="font-display text-fg flex h-[120px] w-[120px] shrink-0 items-center justify-center rounded-3xl border border-[rgba(10,10,10,0.12)] bg-white text-[40px] font-semibold tracking-[-0.02em] shadow-[0_8px_30px_rgba(63,95,217,0.10)] md:h-[148px] md:w-[148px] md:text-[48px]"
          >
            MLO
          </span>
          <div className="max-w-4xl">
            <h2 className="font-mono-display text-[11px] uppercase tracking-[0.16em] text-[rgba(10,10,10,0.72)]">{mloDefinition.eyebrow}</h2>
            <Flip as="p" className="font-display text-fg mt-5 text-[clamp(21px,2vw,28px)] font-medium leading-[1.35] tracking-[-0.01em]">
              {mloDefinition.body[audience]}
            </Flip>
          </div>
        </div>
      </Shell>
    </section>
  );
}

/* 4. How Managed Legal Operations solves it ------------------------ */

function Solves() {
  return (
    <Band id={solves.id} tone="light" style={CREAM}>
      <Shell>
        <SectionHead eyebrow={solves.eyebrow.services} title={solves.title} />
        <SolvesTable />
      </Shell>
    </Band>
  );
}

/* 5. The model (Part 4, 2026-12-03) ---------------------------------- */

/**
 * Steps, what stays and what Spaarke runs, the line the MSO holds and your
 * data and knowledge. Law firm view: one operator, many firms, with the MSO
 * structure diagram. The department view has no MSO structure.
 */
function Model() {
  const { audience } = useAudience();
  return (
    <Band id={whatIsMlo.id} tone="dark">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: GLOW }} />
      <Shell className="relative">
        <SectionHead
          eyebrow={mloModel.eyebrow}
          title={<Flip as="span">{mloModel.title[audience]}</Flip>}
          intro={<Flip as="span">{mloModel.sub[audience]}</Flip>}
        />
        <ModelBody diagram={<StructureDiagram title={structure.diagramTitle} />} />
        {SHOW_BENEFITS ? <Benefits /> : null}
      </Shell>
    </Band>
  );
}

/** "What firms gain" / "What legal departments gain" with the "Why Spaarke" list. Hidden (task 060). */
function Benefits() {
  const { audience } = useAudience();
  return (
    <div className="mt-24 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
      <div>
        <Flip>
          <h3 className="font-display text-fg text-[clamp(24px,2.2vw,34px)] font-medium tracking-[-0.02em]">
            {whatIsMlo.benefitsTitle[audience]}
          </h3>
        </Flip>
        <p className="font-mono-display text-fg-low mt-8 text-[11px] uppercase tracking-[0.16em]">Why Spaarke</p>
        <ul className="text-fg-mid mt-3 space-y-2 text-[14px] leading-relaxed">
          {whatIsMlo.differentiators.map((d) => (
            <li key={d} className="flex gap-3">
              <span aria-hidden="true" className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#5078DC]" />
              {d}
            </li>
          ))}
        </ul>
      </div>
      <Flip>
        <ul className="grid grid-cols-1 gap-x-10 gap-y-7 sm:grid-cols-2">
          {whatIsMlo.benefits[audience].map((b) => (
            <li key={b.title}>
              <p className="text-fg text-[17px] font-medium">{b.title}</p>
              <p className="text-fg-mid mt-1 text-[15px] leading-relaxed">{b.body}</p>
            </li>
          ))}
        </ul>
      </Flip>
    </div>
  );
}

/* 6. Operating company and network ---------------------------------- */

function Network() {
  const { audience } = useAudience();
  return (
    <Band id={network.id} tone="dark">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: GLOW }} />
      <Shell className="relative">
        <SectionHead eyebrow={network.eyebrow} title={mloNetwork.title} intro={<NetworkIntro dark />} />
        {/* The operator network (handoff 2026-11-22), converted to the dark band.
            Law firm view only: every member in it has its own MSO, and the
            department view makes no dedicated-entity statement (2026-12-03). */}
        <Flip className="mt-14">{audience === "firm" ? <OperatorNetwork /> : null}</Flip>
      </Shell>
    </Band>
  );
}

/* 6. Financial opportunity ------------------------------------------ */

/**
 * 2026-12-03: the financial card (law firm figures from the estimate model)
 * and, for law firms, three value cards: the estimate's own "Lower operating
 * cost" and "Technology edge" text, and "Share in the network's growth". The
 * card's first button opens /services/estimate as a modal over this page,
 * prefilled with the typical firm. Departments see their card only.
 */
function Financial() {
  const { audience } = useAudience();
  const [cost, tech] = estimate.objectives;
  const values: Objective[] = [
    { title: cost.title, question: cost.question },
    { title: tech.title, question: tech.question, facts: [["Funded by Spaarke", "AI platform and migration"], ["Kept current", "Technology upgrades included at no extra charge"]] },
    { title: valueCards.network.title, question: valueCards.network.body },
  ];
  return (
    <Band id={financial.id} tone="light" style={WHITE}>
      <Shell>
        <FinancialCard
          estimate={(label) => (
            <Link
              href={estimateHref(DEFAULT_INPUTS)}
              scroll={false}
              className="border-line-strong text-fg group inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-medium transition-all hover:border-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] motion-safe:hover:scale-[1.02]"
            >
              {label}
              <span aria-hidden="true" className="inline-block motion-safe:transition-transform motion-safe:group-hover:translate-x-1">
                →
              </span>
            </Link>
          )}
        />
        {audience === "firm" ? (
          <div className="mt-14">
            <Objectives items={values} label="What the MSO means for this firm" />
          </div>
        ) : null}
      </Shell>
    </Band>
  );
}

/* 7. How we're different -------------------------------------------- */

function Different() {
  return (
    <Band id={different.id} tone="light" style={CREAM}>
      <Shell>
        <SectionHead eyebrow={different.eyebrow} title={different.title} />
        <DifferentPoints />
      </Shell>
    </Band>
  );
}

/* 10. Why trust ------------------------------------------------------ */

function Trust() {
  return (
    <Band id={trust.id} tone="light" style={WHITE}>
      <Shell>
        <SectionHead eyebrow={trust.eyebrow} title={trust.title} />
        <TrustPoints />
      </Shell>
    </Band>
  );
}

/* 9. Approach -------------------------------------------------------- */

function Approach() {
  const { audience } = useAudience();
  return (
    <Band id={approach.id} tone="light" style={TINT}>
      <Shell>
        <SectionHead
          eyebrowClassName="text-[rgba(10,10,10,0.72)]!"
          eyebrow={approach.eyebrow}
          title={approach.title.split(". ").map((t, i, all) => (
            <span key={t} className="block">
              {i < all.length - 1 ? `${t}.` : t}
            </span>
          ))}
        />
        <div className="mt-16">
          <Phases />
        </div>
        <div className="mt-12 max-w-2xl">
          <p className="text-[16px] leading-relaxed text-[rgba(10,10,10,0.78)]"><Flip as="span">{approach.method.text[audience]}</Flip></p>
          <div className="mt-3">
            <Button variant="text" href={approach.method.link.href} arrow>
              {approach.method.link.label}
            </Button>
          </div>
        </div>
        {/* Owner, 2026-11-22: no assessment button here; the closing section carries the calls to action. */}
      </Shell>
    </Band>
  );
}

/* 8. FAQ (hidden), closing, disclaimers -------------------------------------- */

function Faq() {
  return (
    <Band id={faq.id} tone="light" style={CREAM}>
      <Shell>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <div>
            <Eyebrow>{faq.eyebrow}</Eyebrow>
            <h2 className="font-display text-fg mt-5 text-[clamp(30px,3.2vw,48px)] font-medium leading-[1.05] tracking-[-0.025em]">
              {faq.title}
            </h2>
          </div>
          <div className="border-line-strong border-t">
            {faq.items.map((item) => (
              <details key={item.q} className="group border-line-strong border-b">
                <summary className="font-display text-fg flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[19px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5078DC] [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span aria-hidden="true" className="text-[22px] font-light text-[#3F5FD9] transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="text-fg-mid max-w-3xl pb-6 text-[16px] leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </Shell>
    </Band>
  );
}

function Closing() {
  const { audience } = useAudience();
  return (
    <section
      data-tone="dark"
      className="relative overflow-hidden"
      style={{ backgroundColor: "#000000", paddingTop: "clamp(80px, 10vh, 120px)", paddingBottom: "clamp(80px, 10vh, 120px)" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 75% 55% at 50% 35%, rgba(130,165,235,0.18) 0%, rgba(80,120,220,0.08) 35%, rgba(130,165,235,0.03) 60%, transparent 78%)",
        }}
      />
      <Shell className="relative">
        <div className="mx-auto max-w-4xl text-center">
          {/* The wordmark, as on Home and Platform. closing.title repeated the
              hero headline, so the band no longer shows it. */}
          <ClosingWordmark />
          <Flip className="mt-8">
            <Lede>{closing.body[audience]}</Lede>
          </Flip>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Button variant="primary" href={ctas.conversation.href} arrow>
              {ctas.conversation.label}
            </Button>
            <Button variant="text" href={ctas.assessment.href} arrow>
              {ctas.assessment.label}
            </Button>
          </div>
        </div>

        {SHOW_DISCLAIMERS ? (
          <div className="border-line mx-auto mt-24 max-w-5xl border-t pt-8">
            <p className="font-mono-display text-fg-low text-[11px] uppercase tracking-[0.16em]">Important information</p>
            <ul className="text-fg-low mt-4 grid grid-cols-1 gap-x-10 gap-y-2 text-[12px] leading-relaxed md:grid-cols-2">
              {disclaimers.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </Shell>
    </section>
  );
}
