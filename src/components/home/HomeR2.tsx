"use client";

/**
 * Home page, release 2 (2026-11-30). Every section reads the site-wide
 * Law Firm | Corporate choice. Copy lives in src/content/home/r2.ts.
 */

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { Button, Eyebrow, SectionHead, Shell } from "@/components/primitives";
import { ClosingWordmark } from "@/components/ClosingWordmark";
import { HeroRotation } from "./HeroRotation";
import { Flip, useAudience } from "@/components/services/audience";
import {
  aiPlatform,
  capacity,
  homeClosing,
  homeHero,
  homeHeroMedia,
  legacySystems,
  model,
  network,
  shift,
  whatIsSpaarke,
  writing,
  type Source,
} from "@/content/home/r2";
import { whyCare } from "@/content/mlo";
import { PressureCards } from "@/components/mlo/sections";


const BLUE = "#5078DC";
const GLOW =
  "radial-gradient(ellipse 75% 60% at 30% 50%, rgba(130,165,235,0.18) 0%, rgba(80,120,220,0.08) 35%, rgba(130,165,235,0.03) 60%, transparent 78%)";
const STONE: CSSProperties = { backgroundColor: "#f4f2ee" };
const SOFT_BLUE: CSSProperties = {
  backgroundColor: "#edf1fb",
  backgroundImage: "linear-gradient(180deg, #f0f4fd 0%, #e8eefb 100%)",
};

function Band({
  id,
  tone,
  style,
  className,
  label,
  children,
}: {
  id?: string;
  tone: "dark" | "light";
  style?: CSSProperties;
  className?: string;
  label?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-tone={tone}
      aria-label={label}
      className={["bg-bg text-fg relative overflow-hidden py-[var(--spacing-section-y)]", className]
        .filter(Boolean)
        .join(" ")}
      style={style}
    >
      {children}
    </section>
  );
}

function Cite({ source, className }: { source: Source; className?: string }) {
  return (
    <p className={["font-mono-display text-fg-low text-[11px] tracking-wide", className].filter(Boolean).join(" ")}>
      {source.label}
    </p>
  );
}

function ArrowLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={[
        "group inline-flex min-h-11 items-center gap-2 text-[15px] font-medium text-[#3d63c4] hover:underline",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
      <span aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1">
        →
      </span>
    </Link>
  );
}

function Check({ color }: { color: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-[3px] shrink-0">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

/**
 * Home hero (owner, 2026-11-30): the video fills the first screen and the
 * title sits centered at the bottom: the category, the hook and the two
 * buttons. The hero is sized to the visible area under the sticky header and
 * the announcement bar, so the title is in view at any resolution. Supporting
 * pages keep the left title layout.
 */
export function HomeHero() {
  const { audience } = useAudience();
  const ref = useRef<HTMLElement | null>(null);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Visible height below whatever sits above the hero (bar + sticky header).
    const fit = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      setHeight(Math.max(480, window.innerHeight - top));
    };
    fit();
    window.addEventListener("resize", fit);
    const ro = new ResizeObserver(fit);
    ro.observe(document.body);
    return () => {
      window.removeEventListener("resize", fit);
      ro.disconnect();
    };
  }, []);

  return (
    <>
      <section
        ref={ref}
        data-tone="dark"
        className="bg-bg text-fg relative isolate flex h-[calc(100svh-118px)] min-h-[480px] flex-col overflow-hidden md:h-[calc(100svh-138px)]"
        style={height ? { height } : undefined}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
          <HeroRotation clips={homeHeroMedia.clips} fallbackImage={homeHeroMedia.fallbackImage} fallbackFocus={homeHeroMedia.fallbackFocus} />
          {/* Light dim so the video reads; dark at the bottom behind the title. */}
          <div className="absolute inset-0 bg-[rgba(10,10,10,0.2)]" />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(10,10,10,0.45) 0%, rgba(10,10,10,0) 16%, rgba(10,10,10,0) 42%, rgba(10,10,10,0.78) 72%, #0a0a0a 100%)",
            }}
          />
        </div>

        <div className="relative z-10 mx-auto mt-auto w-full max-w-[1440px] px-[var(--spacing-shell-x)] pb-[clamp(28px,6vh,72px)]">
          <div className="flex flex-col items-center text-center">
            <Flip className="flex flex-col items-center">
              <h1
                className="font-display text-fg"
                style={{ fontSize: "clamp(38px, min(5.2vw, 8.5vh), 88px)", lineHeight: 1.02, letterSpacing: "-0.025em", fontWeight: 600 }}
              >
                <span className="mb-[10px] block text-balance md:whitespace-nowrap">{homeHero.category}</span>
                <span className="text-fg-mid block text-balance md:whitespace-nowrap">{homeHero.hook[audience]}</span>
              </h1>
            </Flip>
            <div className="mt-[clamp(20px,4vh,40px)] flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
              <Button variant="primary" href={homeHero.primaryCta.href}>
                {homeHero.primaryCta.label}
              </Button>
              <Button variant="text" href={homeHero.secondaryCta.href} arrow>
                {homeHero.secondaryCta.label}
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* What is Spaarke and Why you should care (2026-12-03)                */
/* ------------------------------------------------------------------ */

export function WhatIsSpaarke() {
  const { audience } = useAudience();
  return (
    <Band id={whatIsSpaarke.id} tone="light" className="scroll-mt-20 !bg-white">
      <Shell>
        <SectionHead
          eyebrow={whatIsSpaarke.eyebrow}
          title={<Flip as="span">{whatIsSpaarke.title[audience]}</Flip>}
          intro={<Flip as="span">{whatIsSpaarke.body[audience]}</Flip>}
        />
        <Flip as="ul" className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {whatIsSpaarke.values[audience].map((v) => (
            <li key={v} className="flex gap-3 rounded-2xl border border-[rgba(80,120,220,0.35)] bg-[#edf1fb] p-6">
              <Check color={BLUE} />
              <span className="text-fg text-[16px] font-medium leading-relaxed">{v}</span>
            </li>
          ))}
        </Flip>
      </Shell>
    </Band>
  );
}

export function WhyCare() {
  const { audience } = useAudience();
  return (
    <Band id={whyCare.id} tone="light" style={STONE} className="scroll-mt-20">
      <Shell>
        <SectionHead eyebrow={whyCare.eyebrow} title={<Flip as="span">{whyCare.title[audience]}</Flip>} />
        <PressureCards />
      </Shell>
    </Band>
  );
}

/* ------------------------------------------------------------------ */
/* The shift                                                           */
/* ------------------------------------------------------------------ */

export function Shift() {
  const { audience } = useAudience();
  return (
    <Band tone="light" className="!bg-white">
      <Shell>
        <SectionHead eyebrow={shift.eyebrow} title={shift.title} intro={<Flip as="span">{shift.intro[audience]}</Flip>} />

        <div className="mt-14" role="table" aria-label="How legal services are bought and delivered, before and where it is heading">
          <div role="row" className="hidden grid-cols-[200px_minmax(0,1fr)_40px_minmax(0,1fr)] gap-4 pb-3 lg:grid">
            <span role="columnheader"><span className="sr-only">Topic</span></span>
            <span role="columnheader" className="font-mono-display text-fg-mid text-[11px] uppercase tracking-[0.16em]">{shift.beforeLabel}</span>
            <span aria-hidden="true" />
            <span role="columnheader" className="font-mono-display text-[11px] uppercase tracking-[0.16em] text-[#3d63c4]">{shift.afterLabel}</span>
          </div>
          {shift.rows.map((row) => (
            <div
              key={row.label}
              role="row"
              className="border-line grid grid-cols-1 gap-3 border-t py-6 lg:grid-cols-[200px_minmax(0,1fr)_40px_minmax(0,1fr)] lg:gap-4"
            >
              <div role="rowheader" className="text-fg text-[15px] font-semibold lg:pt-4">{row.label}</div>
              <div role="cell" className="flex flex-col gap-2 rounded-2xl bg-[#f4f2ee] p-5">
                <span className="font-mono-display text-fg-mid text-[10px] uppercase tracking-[0.16em] lg:hidden">{shift.beforeLabel}</span>
                <span className="font-display text-fg text-[19px] font-medium tracking-[-0.01em]">{row.before.title}</span>
                <p className="text-fg-mid text-[15px] leading-relaxed">{row.before.figure}</p>
                <Cite source={row.before.source} />
              </div>
              <div aria-hidden="true" className="hidden items-center justify-center lg:flex">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={BLUE} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14" />
                  <path d="M13 6l6 6-6 6" />
                </svg>
              </div>
              <div role="cell" className="flex flex-col gap-2 rounded-2xl border border-[rgba(80,120,220,0.35)] bg-[#edf1fb] p-5">
                <span className="font-mono-display text-[10px] uppercase tracking-[0.16em] text-[#3d63c4] lg:hidden">{shift.afterLabel}</span>
                <span className="font-display text-fg text-[19px] font-medium tracking-[-0.01em]">{row.after.title}</span>
                <p className="text-fg-mid text-[15px] leading-relaxed">{row.after.figure}</p>
                {row.after.source ? <Cite source={row.after.source} /> : null}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 grid bg-[#0a0a0a] text-white grid-cols-1 items-center gap-8 rounded-2xl p-7 md:grid-cols-2 md:p-10">
          <div className="flex flex-wrap items-end gap-8">
            {[shift.gap.expect, shift.gap.deliver].map((s, i) => (
              <div key={s.value}>
                <div
                  className="font-display font-medium leading-none tracking-[-0.03em]"
                  style={{ fontSize: "clamp(48px, 5vw, 72px)", color: i ? "#8aa6ee" : undefined }}
                >
                  {s.value}
                </div>
                <p className="mt-2 max-w-[220px] text-sm leading-snug text-[rgba(255,255,255,0.72)]">{s.label}</p>
              </div>
            ))}
          </div>
          <div>
            <Flip as="p" className="text-lg leading-relaxed text-white">{shift.gap.comment[audience]}</Flip>
            <p className="font-mono-display mt-3 text-[11px] tracking-wide text-[rgba(255,255,255,0.6)]">{shift.gap.source.label}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-x-8">
          {shift.reading.map((r) => (
            <ArrowLink key={r.href} href={r.href}>Read: {r.label}</ArrowLink>
          ))}
        </div>
      </Shell>
    </Band>
  );
}

/* ------------------------------------------------------------------ */
/* Existing systems                                                    */
/* ------------------------------------------------------------------ */

export function LegacySystems() {
  const { audience } = useAudience();
  const proof = legacySystems.proof[audience];
  return (
    <Band tone="light" style={STONE}>
      <Shell>
        <SectionHead
          eyebrow={legacySystems.eyebrow}
          title={legacySystems.title}
          intro={<Flip as="span">{legacySystems.intro[audience]}</Flip>}
        />

        <Flip className="border-line-strong mt-12 rounded-2xl border bg-white p-5 sm:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-fg font-semibold">{legacySystems.stackTitle[audience]}</h3>
            <Cite source={legacySystems.stackSource[audience]} />
          </div>
          <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {legacySystems.stack[audience].map((t) => (
              <li key={t.name} className="flex min-h-[104px] flex-col gap-1.5 rounded-xl border border-[rgba(10,10,10,0.16)] bg-white p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-fg font-semibold">{t.name}</span>
                  {t.share ? <span className="font-mono-display text-xs text-[#3d63c4]">{t.share}</span> : null}
                </div>
                <p className="text-fg-mid text-sm">{t.holds}</p>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap items-center gap-4 rounded-xl border-[1.5px] border-dashed border-[rgba(10,10,10,0.3)] p-4">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#0a0a0a" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="9" cy="8" r="3.2" />
              <path d="M3.5 19c.8-3 3-4.6 5.5-4.6s4.7 1.6 5.5 4.6" />
              <path d="M16 11h5" />
              <path d="M18.5 8.5V13.5" />
            </svg>
            <p className="text-fg flex-[1_1_320px] text-[15px]">
              <b>The connection between them is people.</b> {legacySystems.glue[audience]}
            </p>
          </div>
        </Flip>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          {legacySystems.cards.map((c) => (
            <div key={c.title} className="border-line-strong flex flex-col gap-3 rounded-2xl border bg-white p-6">
              <h3 className="font-display text-fg text-[21px] font-medium tracking-[-0.01em]">{c.title}</h3>
              <p className="text-fg-mid text-[15px] leading-relaxed">{c.body}</p>
              <ArrowLink href={c.link.href} className="mt-auto">{c.link.label}</ArrowLink>
            </div>
          ))}
          <Flip className="border-line-strong flex flex-col gap-3 rounded-2xl border bg-white p-6">
            <div className="font-display text-fg text-[48px] font-medium leading-none tracking-[-0.03em]">{proof.value}</div>
            <p className="text-fg-mid text-[15px] leading-relaxed">{proof.label}</p>
            <Cite source={proof.source} className="mt-auto" />
          </Flip>
        </div>
      </Shell>
    </Band>
  );
}

/* ------------------------------------------------------------------ */
/* The model                                                           */
/* ------------------------------------------------------------------ */

export function Model() {
  const { audience } = useAudience();
  return (
    <Band id={model.id} tone="dark" className="scroll-mt-20">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: GLOW }} />
      <Shell className="relative">
        <SectionHead eyebrow={model.eyebrow} title={<Flip as="span">{model.title[audience]}</Flip>} intro={model.intro} />

        <div className="border-line-strong mt-12 rounded-2xl border bg-[rgba(255,255,255,0.02)] p-5 sm:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-fg font-semibold">{model.diagramTitle}</h3>
            <p className="font-mono-display text-fg-low text-[11px] tracking-wide">{model.diagramNote}</p>
          </div>
          <Flip className="mt-6 grid grid-cols-1 items-stretch lg:grid-cols-[minmax(0,1fr)_140px_minmax(0,1fr)]">
            <div className="rounded-2xl border border-[rgba(255,255,255,0.18)] p-6">
              <Eyebrow>{model.keeps.label}</Eyebrow>
              <h4 className="font-display text-fg mt-2 text-2xl font-medium">{model.keeps.title}</h4>
              <ul className="mt-4 flex flex-col gap-2.5">
                {model.keeps.items[audience].map((k) => (
                  <li key={k} className="text-fg flex gap-2.5 text-[15px]">
                    <Check color="rgba(255,255,255,0.7)" />
                    {k}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col items-center justify-center gap-2 py-4 text-center">
              <svg width="56" height="16" viewBox="0 0 56 16" fill="none" stroke="#8aa6ee" strokeWidth="1.6" aria-hidden="true" className="rotate-90 lg:rotate-0">
                <path d="M2 8h52" />
                <path d="M8 3L2 8l6 5" />
                <path d="M48 3l6 5-6 5" />
              </svg>
              <span className="font-mono-display text-fg-mid text-[11px]">{model.connector}</span>
            </div>
            <div className="rounded-2xl border border-[rgba(138,166,238,0.55)] bg-[rgba(80,120,220,0.12)] p-6">
              <span className="font-mono-display text-[11px] uppercase tracking-[0.16em] text-[#a9bff3]">{model.runs.label}</span>
              <h4 className="font-display text-fg mt-2 text-2xl font-medium">{model.runs.title}</h4>
              <ul className="mt-4 flex flex-col gap-2.5">
                {model.runs.items[audience].map((r) => (
                  <li key={r} className="text-fg flex gap-2.5 text-[15px]">
                    <Check color="#a9bff3" />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          </Flip>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          {model.pillars.map((p) => (
            <div key={p.n} className="border-line-strong flex flex-col gap-2.5 rounded-2xl border bg-[rgba(255,255,255,0.02)] p-6">
              <span className="font-mono-display text-xs text-[#a9bff3]">
                {p.n} · {p.kicker}
              </span>
              <h3 className="font-display text-fg text-[21px] font-medium tracking-[-0.01em]">{p.title}</h3>
              <p className="text-fg-mid text-[15px] leading-relaxed">{p.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 max-w-3xl border-l-2 py-1 pl-5 text-[15px] leading-relaxed text-[rgba(255,255,255,0.78)]" style={{ borderColor: BLUE }}>
          {model.boundary}
        </p>

        <div className="mt-14">
          <Eyebrow>{model.waysTitle}</Eyebrow>
          <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
            {model.ways.map((w) => (
              <Link
                key={w.title}
                href={w.link.href}
                className={`group flex flex-col gap-2.5 rounded-2xl border p-7 transition-colors hover:border-[#8aa6ee] ${
                  w.primary ? "border-[rgba(138,166,238,0.55)] bg-[rgba(80,120,220,0.08)]" : "border-line-strong bg-[rgba(255,255,255,0.02)]"
                }`}
              >
                <span className="font-display text-fg text-2xl font-medium">{w.title}</span>
                <span className="text-fg-mid text-[15px] leading-relaxed">{w.body}</span>
                <span className="mt-1 inline-flex items-center gap-2 text-[15px] font-medium text-[#a9bff3]">
                  {w.link.label}
                  <span aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1">→</span>
                </span>
              </Link>
            ))}
          </div>
          <ArrowLink href={model.reading.href} className="mt-4 !text-[#a9bff3]">Read: {model.reading.label}</ArrowLink>
        </div>
      </Shell>
    </Band>
  );
}

/* ------------------------------------------------------------------ */
/* Your AI platform                                                    */
/* ------------------------------------------------------------------ */

export function AiPlatform() {
  const { audience } = useAudience();
  const proof = aiPlatform.proof[audience];
  return (
    <Band id="platform" tone="light" style={SOFT_BLUE}>
      <Shell>
        <SectionHead eyebrow={aiPlatform.eyebrow} title={aiPlatform.title} intro={aiPlatform.intro} />
        <div className="mt-12 grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.25fr_1fr]">
          <figure className="border-line-strong m-0 flex flex-col gap-3 rounded-2xl border bg-white p-5 sm:p-7">
            <figcaption className="sr-only">
              Your AI platform sits on top; Spaarke provides governed actions and the legal system of record underneath, integrated with the systems you keep.
            </figcaption>
            <div className="rounded-2xl border border-[rgba(10,10,10,0.1)] bg-[#f7f8fb] p-5">
              <Eyebrow>{aiPlatform.surfacesLabel}</Eyebrow>
              <ul className="mt-3 flex flex-wrap gap-2.5">
                {aiPlatform.surfaces.map((s) => (
                  <li key={s} className="text-fg inline-flex min-h-10 items-center rounded-full border border-[rgba(10,10,10,0.14)] bg-white px-4 text-sm font-medium">
                    {s}
                  </li>
                ))}
                <li className="text-fg inline-flex min-h-10 items-center rounded-full border border-dashed border-[rgba(10,10,10,0.3)] bg-white px-4 text-sm font-medium">
                  {aiPlatform.ownAgents}
                </li>
              </ul>
            </div>
            <div className="flex justify-center" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={BLUE} strokeWidth="1.6" strokeLinecap="round">
                <path d="M12 4v16" />
                <path d="M7 9l5-5 5 5" />
                <path d="M7 15l5 5 5-5" />
              </svg>
            </div>
            <div className="rounded-2xl p-5 text-white" style={{ background: BLUE }}>
              <span className="font-mono-display text-[11px] uppercase tracking-[0.16em] text-[rgba(255,255,255,0.85)]">{aiPlatform.governed.label}</span>
              <p className="mt-2 text-base">{aiPlatform.governed.body}</p>
            </div>
            <div className="rounded-2xl bg-[#0b0d12] p-5 text-white">
              <span className="font-mono-display text-[11px] uppercase tracking-[0.16em] text-[rgba(255,255,255,0.7)]">{aiPlatform.record.label}</span>
              <p className="mt-2 text-base">{aiPlatform.record.body}</p>
              <ul className="mt-4 flex flex-wrap gap-2.5">
                {aiPlatform.record.systems.map((s) => (
                  <li key={s} className="inline-flex min-h-10 items-center rounded-full border border-[rgba(255,255,255,0.22)] px-4 text-sm text-[rgba(255,255,255,0.88)]">
                    {s}
                  </li>
                ))}
              </ul>
              <p className="font-mono-display mt-3 text-[11px] text-[rgba(255,255,255,0.62)]">{aiPlatform.record.note}</p>
            </div>
          </figure>

          <div className="flex flex-col gap-4">
            {aiPlatform.points.map((p) => (
              <div key={p.title} className="border-line-strong rounded-2xl border bg-white p-6">
                <h3 className="font-display text-fg text-[21px] font-medium tracking-[-0.01em]">{p.title}</h3>
                <p className="text-fg-mid mt-2 text-[15px] leading-relaxed">{p.body}</p>
              </div>
            ))}
            <Flip className="border-line-strong rounded-2xl border bg-white p-6">
              <div className="font-display text-fg font-medium leading-none tracking-[-0.03em]" style={{ fontSize: "clamp(36px, 3.6vw, 48px)" }}>
                {proof.value}
              </div>
              <p className="text-fg-mid mt-2 text-[15px] leading-relaxed">{proof.label}</p>
              <Cite source={proof.source} className="mt-2" />
            </Flip>
            <div className="flex flex-col">
              {aiPlatform.reading.map((r) => (
                <ArrowLink key={r.href} href={r.href}>Read: {r.label}</ArrowLink>
              ))}
            </div>
          </div>
        </div>
      </Shell>
    </Band>
  );
}

/* ------------------------------------------------------------------ */
/* Capacity statistics                                                 */
/* ------------------------------------------------------------------ */

export function Capacity() {
  const { audience } = useAudience();
  return (
    <Band tone="light" className="!bg-white">
      <Shell>
        <SectionHead eyebrow={capacity.eyebrow} title={<Flip as="span">{capacity.title[audience]}</Flip>} />
        <Flip className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {capacity.stats[audience].map((s) => (
            <div key={s.value + s.label} className="border-line-strong flex flex-col gap-2.5 border-t pt-5">
              <div className="font-display text-fg font-medium leading-none tracking-[-0.03em]" style={{ fontSize: "clamp(40px, 4.4vw, 60px)" }}>
                {s.value}
              </div>
              <p className="text-fg-mid text-[15px] leading-relaxed">{s.label}</p>
              <Cite source={s.source} className="mt-auto" />
            </div>
          ))}
        </Flip>
        <p className="text-fg mt-10 max-w-3xl text-lg leading-relaxed">{capacity.close}</p>
      </Shell>
    </Band>
  );
}

/* ------------------------------------------------------------------ */
/* From our writing + network                                          */
/* ------------------------------------------------------------------ */

export function Writing() {
  const { audience } = useAudience();
  return (
    <Band id={writing.id} tone="light" style={STONE}>
      <Shell>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHead eyebrow={writing.eyebrow} title={writing.title} />
          <ArrowLink href={writing.all.href}>{writing.all.label}</ArrowLink>
        </div>
        <Flip className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {writing.articles[audience].map((a) => (
            <Link
              key={a.href}
              href={a.href}
              className="border-line-strong group flex min-h-[220px] flex-col gap-3 rounded-2xl border bg-white p-6 transition-colors hover:border-[#5078DC]"
            >
              <span className="font-mono-display text-fg-mid text-[11px] uppercase tracking-[0.16em]">{a.tag}</span>
              <span className="font-display text-fg text-[22px] font-medium leading-tight tracking-[-0.01em]">{a.title}</span>
              <span className="text-fg-mid text-[15px] leading-relaxed">{a.blurb}</span>
              <span className="mt-auto inline-flex items-center gap-2 text-[15px] font-medium text-[#3d63c4]">
                Read
                <span aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1">→</span>
              </span>
            </Link>
          ))}
        </Flip>
      </Shell>
    </Band>
  );
}

export function NetworkTeaser() {
  return (
    <section data-tone="light" aria-label={network.eyebrow} className="bg-bg text-fg border-line border-t !bg-white py-12">
      <Shell className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Eyebrow>{network.eyebrow}</Eyebrow>
          <p className="font-display text-fg mt-2 tracking-[-0.01em]" style={{ fontSize: "clamp(22px, 2.4vw, 30px)" }}>
            {network.line}
          </p>
        </div>
        <ArrowLink href={network.link.href}>{network.link.label}</ArrowLink>
      </Shell>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Closing                                                             */
/* ------------------------------------------------------------------ */

export function HomeClosing() {
  const { audience } = useAudience();
  return (
    <section data-tone="dark" aria-label="Get started" className="text-fg relative overflow-hidden bg-black py-[clamp(88px,10vw,140px)]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: GLOW }} />
      <Shell className="relative flex flex-col items-center gap-8 text-center">
        <ClosingWordmark />
        <Flip
          as="p"
          className="font-display text-fg max-w-4xl text-balance"
        >
          <span style={{ fontSize: "clamp(22px, 3vw, 40px)", letterSpacing: "-0.02em", lineHeight: 1.2 }}>{homeClosing.line[audience]}</span>
        </Flip>
        <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
          <Button variant="primary" href={homeClosing.primaryCta.href}>
            {homeClosing.primaryCta.label}
          </Button>
          <Button variant="text" href={homeClosing.secondaryCta.href} arrow>
            {homeClosing.secondaryCta.label}
          </Button>
        </div>
      </Shell>
    </section>
  );
}
