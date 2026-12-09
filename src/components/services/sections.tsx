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
  whatIsMlo,
  whyNow,
} from "@/app/services/content";
import { AudienceProvider, AudienceSwitch, Flip, useAudience, type Audience } from "./audience";
import {
  comparison,
  different,
  ESTIMATE_NOTE,
  mloModel,
  mloNetwork,
  serviceModel,
  solves,
  solveSteps,
  transition,
  valueCards,
  whatIsMlo as mloDefinition,
  whatSpaarkeDoes,
  whyMloNow,
} from "@/content/mlo";
import { whatIsSpaarke } from "@/content/home/r2";
import { ModelBody, NetworkIntro } from "@/components/mlo/sections";
import { ServiceModel } from "@/components/mlo/ServiceModel";
import { TransitionTracks } from "@/components/mlo/TransitionTracks";
import { DEPT_DEFAULT_INPUTS } from "./estimate/dept-model";
import { FinancialCard } from "@/components/mlo/FinancialCard";
import { Objectives, type Objective } from "./estimate/parts";
import { DEFAULT_INPUTS } from "./estimate/model";
import { HeroMedia } from "./HeroMedia";
import { ClosingWordmark } from "@/components/ClosingWordmark";
import { StatTile } from "./StatTile";
import { OperatorNetwork } from "./OperatorNetwork";
import { Phases } from "./Phases";
import { deptEstimateHref, estimateHref } from "./estimate/query";

/**
 * The /services page body. Everything below the site header is client-side
 * because the audience switch flips content in every section; the copy
 * itself is static and comes from src/app/services/content.ts.
 *
 * Section order and bands (2026-12-03): hero dark, what is MLO soft blue,
 * why care white, how MLO solves it cream, the model dark, financial white,
 * how we're different cream, network dark, approach tinted, why trust
 * white, black closing.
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
      <WhatSpaarkeDoes />
      <WhyNow />
      <Solves />
      <Model />
      <Financial />
      <Different />
      <Network />
      <Approach />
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
          {/* Title size matches the Platform hero (owner, 2026-12-08); three set lines. */}
          <h1
            className="font-display text-fg mt-6"
            style={{ fontSize: "clamp(42px, 4.6vw, 76px)", lineHeight: 1.02, letterSpacing: "-0.025em", fontWeight: 600 }}
          >
            <Flip as="span" className="block">
              <span className="block">{hero.headline[audience][0]}</span>
              <span className="text-fg-mid block">{hero.headline[audience][1]}</span>
              <span className="text-fg-mid block">{hero.headline[audience][2]}</span>
            </Flip>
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
        <SectionHead eyebrow={whyMloNow.eyebrow} title={whyMloNow.title} />
        {/* Two by two: the four pressures, each with its evidence and source (2026-12-03). */}
        <Flip className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {stats.map((s) => (
            <StatTile key={s.id} stat={s} tone="light" />
          ))}
        </Flip>
        <p className="text-fg mt-10 max-w-3xl text-lg leading-relaxed">{whyMloNow.close}</p>
      </Shell>
    </Band>
  );
}

/* 2. What Spaarke does, and the value -------------------------------- */

/**
 * Managed Operations page instructions (2026-12-03): the value proposition
 * (What is Spaarke, with its three value lines), the MLO definition in
 * smaller type, then three points for the audience.
 */
function WhatSpaarkeDoes() {
  const { audience } = useAudience();
  return (
    <Band id={whatSpaarkeDoes.id} tone="light" style={SOFT_BLUE} className="scroll-mt-28">
      <Shell>
        <SectionHead
          eyebrow={whatSpaarkeDoes.eyebrow}
          title={<Flip as="span">{whatIsSpaarke.title[audience]}</Flip>}
          intro={<Flip as="span">{whatIsSpaarke.body[audience]}</Flip>}
        />
        <Flip as="ol" className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {whatIsSpaarke.values[audience].map((v, i) => (
            <li key={v} className="flex flex-col gap-3 rounded-2xl border border-[rgba(10,10,10,0.12)] bg-white p-6">
              <span className="font-mono-display text-xs text-[#3d63c4]">{String(i + 1).padStart(2, "0")}</span>
              <p className="text-fg text-[17px] font-medium leading-snug">{v}</p>
            </li>
          ))}
        </Flip>

        <div className="mt-14 grid grid-cols-1 gap-8 border-t border-[rgba(10,10,10,0.12)] pt-10 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
          <span
            aria-hidden="true"
            className="font-display text-fg flex h-[88px] w-[88px] shrink-0 items-center justify-center rounded-2xl border border-[rgba(10,10,10,0.12)] bg-white text-[30px] font-semibold tracking-[-0.02em] shadow-[0_8px_30px_rgba(63,95,217,0.10)]"
          >
            MLO
          </span>
          <div>
            <h3 className="font-mono-display text-[11px] uppercase tracking-[0.16em] text-[rgba(10,10,10,0.72)]">{mloDefinition.eyebrow}</h3>
            <Flip as="p" className="text-fg mt-3 text-[16px] leading-relaxed">
              {mloDefinition.body[audience]}
            </Flip>
          </div>
          <Flip as="ul" className="flex flex-col gap-3">
            {whatSpaarkeDoes.points[audience].map((pt) => (
              <li key={pt} className="text-fg flex gap-2.5 text-[16px] leading-relaxed">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3d63c4" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-[4px] shrink-0">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                {pt}
              </li>
            ))}
          </Flip>
        </div>
      </Shell>
    </Band>
  );
}

/* 4. How Managed Legal Operations solves it ------------------------ */

function Solves() {
  const { audience } = useAudience();
  return (
    <Band id={solves.id} tone="light" style={CREAM}>
      <Shell>
        <SectionHead eyebrow={solves.eyebrow.services} title={serviceModel.title} />
        <ServiceModel>
        <Flip as="ol" className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {solveSteps[audience].map((st, i) => (
            <li key={st.title} className="border-line-strong flex flex-col gap-3 rounded-2xl border bg-white p-6">
              <span
                aria-hidden="true"
                className="font-mono-display flex h-8 w-8 items-center justify-center rounded-full border border-[#5078DC] text-xs text-[#3d63c4]"
              >
                {i + 1}
              </span>
              <p className="text-fg text-[16px] leading-relaxed">
                <b className="font-semibold">{st.title}</b> {st.body}
              </p>
              {st.link ? (
                <Link
                  href={st.link.href}
                  className="group mt-auto inline-flex min-h-11 items-center gap-2 text-[15px] font-medium text-[#3d63c4] hover:underline"
                >
                  {st.link.label}
                  <span aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1">
                    →
                  </span>
                </Link>
              ) : null}
            </li>
          ))}
        </Flip>
        </ServiceModel>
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
        <ModelBody />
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
  return (
    <Band id={network.id} tone="dark">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: GLOW }} />
      <Shell className="relative">
        <SectionHead eyebrow={network.eyebrow} title={mloNetwork.title} intro={<NetworkIntro />} />
        {/* The operator network (handoff 2026-11-22), converted to the dark band.
            Kept exactly as it is in both views (2026-12-03). */}
        <Flip className="mt-14">
          <OperatorNetwork />
        </Flip>
      </Shell>
    </Band>
  );
}

/* 6. Financial opportunity ------------------------------------------ */

/**
 * 2026-12-03: the financial card (law firm figures from the estimate model)
 * and, for law firms, three value cards: the estimate's own "Lower operating
 * cost" and "Technology edge" text, and the fee terms (member equity came off
 * the public site on 2026-12-08). The
 * card's first button opens /services/estimate as a modal over this page,
 * prefilled with the typical firm. Departments see their card only.
 */
function Financial() {
  const { audience } = useAudience();
  const [cost, tech] = estimate.objectives;
  // 2026-12-08: no funding or upgrade promise, and no member equity; card 3 is the fee terms.
  const values: Objective[] = [
    { title: cost.title, question: cost.question },
    { title: tech.title, question: tech.question, facts: [["One platform", "AI, documents and operations on one system of record"]] },
    { title: valueCards.terms.title, question: valueCards.terms.body },
  ];
  return (
    <Band id={financial.id} tone="light" style={WHITE}>
      <Shell>
        <FinancialCard
          estimate={(label, who) => (
            <Link
              href={who === "corporate" ? deptEstimateHref(DEPT_DEFAULT_INPUTS) : estimateHref(DEFAULT_INPUTS)}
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
            <p className="text-fg-low mt-6 text-[13px] leading-relaxed">{ESTIMATE_NOTE}</p>
          </div>
        ) : null}
      </Shell>
    </Band>
  );
}

/* 7. How we're different -------------------------------------------- */

/** Spaarke MLO against an ALSP or legal managed services, then one line. */
function Different() {
  const { audience } = useAudience();
  const c = comparison[audience];
  return (
    <Band id={different.id} tone="light" style={CREAM}>
      <Shell>
        <SectionHead eyebrow={different.eyebrow} title={different.title} />
        <Flip className="mt-12">
          {/* Phones: one card per row of the table. */}
          <dl className="flex flex-col gap-4 md:hidden">
            {c.rows.map(([label, ours, theirs]) => (
              <div key={label} className="border-line-strong overflow-hidden rounded-2xl border bg-white">
                <dt className="text-fg border-line-strong border-b px-5 py-3 text-[15px] font-semibold">{label}</dt>
                <dd className="bg-[#f6f8fd] px-5 py-3">
                  <span className="font-mono-display block text-[10px] uppercase tracking-[0.14em] text-[#3d63c4]">{c.head[0]}</span>
                  <span className="text-fg mt-1 block text-[15px] font-medium leading-relaxed">{ours}</span>
                </dd>
                <dd className="px-5 py-3">
                  <span className="font-mono-display text-fg-mid block text-[10px] uppercase tracking-[0.14em]">{c.head[1]}</span>
                  <span className="text-fg-mid mt-1 block text-[15px] leading-relaxed">{theirs}</span>
                </dd>
              </div>
            ))}
          </dl>
          <div className="border-line-strong hidden overflow-hidden rounded-2xl border bg-white md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-line-strong border-b">
                  <th scope="col" className="w-[22%] p-4 sm:px-6">
                    <span className="sr-only">Compared</span>
                  </th>
                  <th scope="col" className="font-mono-display bg-[#edf1fb] p-4 text-[11px] font-normal uppercase tracking-[0.14em] text-[#3d63c4] sm:px-6">
                    {c.head[0]}
                  </th>
                  <th scope="col" className="font-mono-display text-fg-mid p-4 text-[11px] font-normal uppercase tracking-[0.14em] sm:px-6">
                    {c.head[1]}
                  </th>
                </tr>
              </thead>
              <tbody>
                {c.rows.map(([label, ours, theirs]) => (
                  <tr key={label} className="border-line border-b last:border-b-0">
                    <th scope="row" className="text-fg p-4 align-top text-[15px] font-semibold leading-snug sm:px-6">
                      {label}
                    </th>
                    <td className="text-fg bg-[#f6f8fd] p-4 align-top text-[15px] font-medium leading-relaxed sm:px-6">{ours}</td>
                    <td className="text-fg-mid p-4 align-top text-[15px] leading-relaxed sm:px-6">{theirs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-fg mt-8 max-w-3xl border-l-2 border-[#5078DC] py-1 pl-5 text-lg font-medium leading-relaxed">{c.line}</p>
        </Flip>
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
          eyebrow={transition.eyebrow}
          title={<Flip as="span">{transition.title[audience]}</Flip>}
          intro={<Flip as="span">{transition.intro[audience]}</Flip>}
        />
        <div className="mt-12">
          <TransitionTracks />
        </div>
        {/* The earlier hook, now second (revision brief, page 11). */}
        <h3 className="font-display text-fg mt-16 text-[clamp(22px,2vw,28px)] font-medium tracking-[-0.01em]">{approach.title}</h3>
        <div className="mt-8">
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
