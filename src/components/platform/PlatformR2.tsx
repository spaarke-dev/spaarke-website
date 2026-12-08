"use client";

/**
 * Platform page, release 2 (mockup, 2026-12-02; page instructions 2026-12-03).
 * Copy: src/content/platform/r2.ts. Styling follows the home R2 sections
 * (src/components/home/HomeR2.tsx). Slots that differ by audience read the
 * Law Firm | Corporate switch, so the page renders inside an AudienceProvider.
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button, Eyebrow, Heading, Lede, SectionHead, Shell } from "@/components/primitives";
import { ClosingWordmark } from "@/components/ClosingWordmark";
import { Capabilities } from "@/components/sections/Capabilities";
import { ProblemGroups, TaskProof } from "./TaskProof";
import { Flip, useAudience } from "@/components/services/audience";
import {
  capabilitiesHead,
  howItWorks,
  moduleLinks,
  platformCapabilities,
  platformClosing,
  platformHero,
  platformNetwork,
  spaarkeAi,
  twoWays,
  whatSpaarkeDoes,
  whyPlatform,
  yourData,
} from "@/content/platform/r2";

const BLUE = "#5078DC";
const SOFT_BLUE: CSSProperties = {
  backgroundColor: "#ebf2ff",
  backgroundImage:
    "radial-gradient(ellipse 80% 70% at 50% 100%, rgba(80,120,220,0.18) 0%, rgba(130,165,235,0.08) 35%, transparent 70%), linear-gradient(135deg, #f0f5ff 0%, #ebf2ff 45%, #d2e1ff 100%)",
};
const CREAM: CSSProperties = { backgroundColor: "#f6f6f4" };
const GLOW =
  "radial-gradient(ellipse 75% 60% at 30% 50%, rgba(130,165,235,0.18) 0%, rgba(80,120,220,0.08) 35%, rgba(130,165,235,0.03) 60%, transparent 78%)";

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
      className={["bg-bg text-fg relative scroll-mt-28 overflow-hidden py-[var(--spacing-section-y)]", className].filter(Boolean).join(" ")}
      style={style}
    >
      {children}
    </section>
  );
}

function ArrowLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={["group inline-flex min-h-11 items-center gap-2 text-[15px] font-medium hover:underline", className]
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

function Chip({ children, dashed }: { children: ReactNode; dashed?: boolean }) {
  return (
    <li
      className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm text-[rgba(255,255,255,0.88)] ${
        dashed ? "border-dashed border-[rgba(255,255,255,0.35)]" : "border-[rgba(255,255,255,0.22)]"
      }`}
    >
      {children}
    </li>
  );
}

function Check({ dark }: { dark?: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke={dark ? "#a9bff3" : "#3d63c4"}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="mt-[4px] shrink-0"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Hero headline (two lines, dark then grey) and sub, by audience  */
/* ------------------------------------------------------------------ */

export function PlatformHeroHeadline() {
  const { audience } = useAudience();
  const [first, second] = platformHero.headline[audience];
  return (
    <>
      <h1
        className="font-display mt-6 text-balance"
        style={{
          fontSize: "clamp(42px, 4.6vw, 76px)",
          lineHeight: 1.02,
          letterSpacing: "-0.025em",
          fontWeight: 600,
          color: "#0a0a0a",
          // Wraps inside the left half, clear of the product loop at the right.
          maxWidth: "10em",
        }}
      >
        <Flip as="span" className="block">
          <span className="block">{first}</span>
          <span className="text-fg-mid block">{second}</span>
        </Flip>
      </h1>
      <Flip className="mt-8 max-w-xl">
        <Lede>{platformHero.sub[audience]}</Lede>
      </Flip>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 2. What Spaarke does, and the value                                 */
/* ------------------------------------------------------------------ */

export function WhatSpaarkeDoes() {
  const w = whatSpaarkeDoes;
  const [first, second, third] = w.title;
  return (
    <Band id={w.id} tone="light" style={SOFT_BLUE}>
      <Shell>
        <SectionHead
          eyebrow={w.eyebrow}
          title={
            <>
              <span className="block">{first}</span>
              <span className="block">{second}</span>
              <span className="text-fg-mid block">{third}</span>
            </>
          }
        />
        <ol className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {w.cards.map((c, i) => (
            <li key={c.label} className="flex flex-col rounded-2xl border border-[rgba(10,10,10,0.12)] bg-white p-5">
              <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-[rgba(10,10,10,0.08)] bg-[#f6f8fc]">
                {c.visual === "connect" ? <ConnectVisual /> : c.visual === "decide" ? <DecideVisual /> : <RunVisual />}
              </div>
              <p className="font-mono-display mt-6 text-xs uppercase tracking-[0.08em] text-[#3d63c4]">
                {String(i + 1).padStart(2, "0")} {c.label}
              </p>
              <h3 className="font-display text-fg mt-2 text-[22px] font-semibold leading-tight tracking-[-0.01em]">{c.lead}</h3>
              <p className="text-fg-mid mt-3 text-[15px] leading-relaxed">{c.body}</p>
            </li>
          ))}
        </ol>
      </Shell>
    </Band>
  );
}

const CONNECT_LEFT = ["Documents", "Email", "Billing"];
const CONNECT_RIGHT = ["Contracts", "Finance", "Calendar"];
const ROWS = [20, 50, 80];

/** Your tools, each linked to Spaarke in the middle. */
function ConnectVisual() {
  return (
    <div className="absolute inset-0" aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 160 90" preserveAspectRatio="none">
        {ROWS.map((y) => (
          <g key={y} stroke={BLUE} strokeOpacity="0.45" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke">
            <line x1="46" y1={(y * 90) / 100} x2="64" y2="45" vectorEffect="non-scaling-stroke" />
            <line x1="114" y1={(y * 90) / 100} x2="96" y2="45" vectorEffect="non-scaling-stroke" />
          </g>
        ))}
      </svg>
      {CONNECT_LEFT.map((t, i) => (
        <ToolChip key={t} label={t} style={{ left: "16%", top: `${ROWS[i]}%` }} />
      ))}
      {CONNECT_RIGHT.map((t, i) => (
        <ToolChip key={t} label={t} style={{ left: "84%", top: `${ROWS[i]}%` }} />
      ))}
      <span
        className="font-display absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full px-4 py-2 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(61,99,196,0.35)]"
        style={{ backgroundColor: "#3d63c4" }}
      >
        Spaarke
      </span>
    </div>
  );
}

function ToolChip({ label, style }: { label: string; style: CSSProperties }) {
  return (
    <span
      className="text-fg absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-[rgba(10,10,10,0.12)] bg-white px-3 py-1 text-[12px] font-medium"
      style={style}
    >
      {label}
    </span>
  );
}

/** An invoice line from the hero loop: the AI flag and the reviewer's decision. */
function DecideVisual() {
  const { image, alt } = whatSpaarkeDoes.decideImage;
  return <Image src={image} alt={alt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover object-left-top" />;
}

/** Hosted by Spaarke or in your own environment: the same Spaarke, a different boundary. */
function RunVisual() {
  const [own, setOwn] = useState(false);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setOwn((v) => !v), 3200);
    return () => window.clearInterval(t);
  }, [auto]);
  const pick = (v: boolean) => {
    setAuto(false);
    setOwn(v);
  };
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-2 sm:px-4">
      <div role="group" aria-label="Where Spaarke runs" className="inline-flex rounded-full border border-[rgba(10,10,10,0.12)] bg-white p-1 text-[11px] font-medium sm:text-[12px]">
        {[
          { v: false, label: "Hosted by Spaarke" },
          { v: true, label: "Your Microsoft 365" },
        ].map((o) => (
          <button
            key={o.label}
            type="button"
            aria-pressed={own === o.v}
            onClick={() => pick(o.v)}
            className={`whitespace-nowrap rounded-full px-2.5 py-1 transition-colors sm:px-3 ${own === o.v ? "text-white" : "text-fg-mid hover:text-fg"}`}
            style={own === o.v ? { backgroundColor: "#3d63c4" } : undefined}
          >
            {o.label}
          </button>
        ))}
      </div>
      <div
        aria-hidden="true"
        className="relative w-full max-w-[270px] rounded-xl border-2 border-dashed px-3 pb-3 pt-5 transition-colors duration-500"
        style={{ borderColor: own ? "#3d63c4" : "rgba(10,10,10,0.22)", backgroundColor: own ? "rgba(80,120,220,0.08)" : "white" }}
      >
        <span
          className="absolute -top-2.5 left-3 rounded bg-[#f6f8fc] px-1.5 text-[11px] font-medium transition-colors duration-500"
          style={{ color: own ? "#3d63c4" : "rgba(10,10,10,0.55)" }}
        >
          {own ? "Your environment" : "Spaarke cloud"}
        </span>
        <div className="flex justify-center gap-2 text-[12px] font-medium">
          <span className="rounded-full px-3 py-1 text-white" style={{ backgroundColor: "#3d63c4" }}>
            Spaarke
          </span>
          <span className="text-fg rounded-full border border-[rgba(10,10,10,0.12)] bg-white px-3 py-1">Your data</span>
          <span className="text-fg rounded-full border border-[rgba(10,10,10,0.12)] bg-white px-3 py-1">AI</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Why a platform, why now                                          */
/* ------------------------------------------------------------------ */

export function WhyPlatform() {
  const { audience } = useAudience();
  const w = whyPlatform;
  const [first, second] = w.title[audience];
  return (
    <Band id={w.id} tone="light" className="!bg-white">
      <Shell>
        <SectionHead
          eyebrow={w.eyebrow}
          title={
            <Flip as="span" className="block">
              <span className="block">{first}</span>
              <span className="text-fg-mid block">{second}</span>
            </Flip>
          }
        />
        <Flip as="ul" className="mt-14 grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-8">
          {w.stats[audience].map((s) => (
            <li key={s.figure} className="flex flex-col border-t border-[rgba(10,10,10,0.14)] pt-6">
              <div className="flex items-start gap-4">
                <span
                  className="font-display shrink-0 font-semibold leading-none tracking-[-0.03em]"
                  style={{ fontSize: "clamp(48px, 4.4vw, 68px)", color: "#3d63c4" }}
                >
                  {s.figure}
                </span>
                <p className="text-fg pt-1 text-[17px] font-medium leading-snug">{s.line}</p>
              </div>
              {s.extra ? <p className="text-fg-mid mt-4 text-[15px] leading-relaxed">{s.extra}</p> : null}
              <p className="font-mono-display text-fg-mid mt-auto pt-4 text-[11px] uppercase tracking-[0.08em]">{s.source}</p>
            </li>
          ))}
        </Flip>
        <p
          className="font-display text-fg mt-16 max-w-4xl text-balance font-medium leading-tight tracking-[-0.015em]"
          style={{ fontSize: "clamp(26px, 2.6vw, 38px)" }}
        >
          {w.close}
        </p>
      </Shell>
    </Band>
  );
}

/* ------------------------------------------------------------------ */
/* 4. How it works: the stack from the systems you keep to your AI     */
/* ------------------------------------------------------------------ */

export function HowItWorks() {
  const { audience } = useAudience();
  const h = howItWorks;
  const last = h.top.items.length - 1;
  return (
    <Band id={h.id} tone="dark">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: GLOW }} />
      <Shell className="relative">
        <SectionHead eyebrow={h.eyebrow} title={h.title} intro={h.intro} />

        <figure className="border-line-strong m-0 mt-12 rounded-2xl border bg-[rgba(255,255,255,0.02)] p-5 sm:p-8">
          <figcaption className="text-fg font-semibold">{h.diagramTitle}</figcaption>

          <div className="mt-6 flex flex-col gap-3">
            {/* Where people work */}
            <div className="rounded-2xl border border-[rgba(255,255,255,0.14)] p-5">
              <Eyebrow>{h.top.label}</Eyebrow>
              <ul className="mt-3 flex flex-wrap gap-2.5">
                {h.top.items.map((t, i) => (
                  <Chip key={t} dashed={i === last}>
                    {t}
                  </Chip>
                ))}
              </ul>
            </div>

            <div className="flex justify-center" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#8aa6ee" strokeWidth="1.6" strokeLinecap="round">
                <path d="M12 4v16" />
                <path d="M7 9l5-5 5 5" />
                <path d="M7 15l5 5 5-5" />
              </svg>
            </div>

            {/* Spaarke: three layers */}
            <div className="rounded-2xl border border-[rgba(138,166,238,0.55)] bg-[rgba(80,120,220,0.1)] p-3 sm:p-4">
              <span className="font-mono-display block px-2 pb-3 pt-1 text-[11px] uppercase tracking-[0.16em] text-[#a9bff3]">
                Spaarke
              </span>
              <ol className="flex flex-col gap-3">
                {h.layers.map((l, i) => (
                  <li
                    key={l.n}
                    className="grid grid-cols-1 gap-2 rounded-xl p-5 md:grid-cols-[220px_minmax(0,1fr)] md:items-baseline md:gap-6"
                    style={{
                      background: i === 0 ? BLUE : i === 1 ? "rgba(80,120,220,0.28)" : "rgba(10,12,20,0.75)",
                    }}
                  >
                    <div>
                      <span className="font-mono-display text-xs text-[rgba(255,255,255,0.78)]">
                        {l.n} · {l.kicker}
                      </span>
                      <h3 className="font-display mt-1 text-[22px] font-medium tracking-[-0.01em] text-white">{l.title}</h3>
                    </div>
                    <p className="text-[15px] leading-relaxed text-[rgba(255,255,255,0.86)]">{l.body}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex justify-center" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#8aa6ee" strokeWidth="1.6" strokeLinecap="round">
                <path d="M12 4v16" />
                <path d="M7 9l5-5 5 5" />
                <path d="M7 15l5 5 5-5" />
              </svg>
            </div>

            {/* The systems you keep */}
            <div className="rounded-2xl border border-[rgba(255,255,255,0.14)] p-5">
              <Eyebrow>{h.base.label}</Eyebrow>
              <ul className="mt-3 flex flex-wrap gap-2.5">
                {h.base.items.map((t) => (
                  <Chip key={t}>{t}</Chip>
                ))}
              </ul>
              <p className="text-fg-mid mt-3 text-sm">{h.base.note}</p>
            </div>
          </div>
        </figure>

        <div className="mt-10">
          <Eyebrow>{h.modulesLabel}</Eyebrow>
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {moduleLinks[audience].map((m) => (
              <li key={m.id}>
                <a
                  href={`#${m.id}`}
                  className="border-line-strong text-fg group flex min-h-14 items-center justify-between gap-2 rounded-xl border bg-[rgba(255,255,255,0.02)] px-4 py-3 text-[15px] font-medium transition-colors hover:border-[#8aa6ee]"
                >
                  {m.name}
                  <span aria-hidden="true" className="text-[#a9bff3] motion-safe:transition-transform motion-safe:group-hover:translate-y-0.5">
                    ↓
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <ArrowLink href={h.reading.href} className="mt-6 text-[#a9bff3]">
          Read: {h.reading.label}
        </ArrowLink>
      </Shell>
    </Band>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Modules, one record                                              */
/* ------------------------------------------------------------------ */

export function PlatformModules() {
  const { audience } = useAudience();
  return (
    <Capabilities
      eyebrow={capabilitiesHead.eyebrow}
      title={capabilitiesHead.title}
      subtitle={capabilitiesHead.intro}
      capabilities={platformCapabilities[audience]}
    >
      {/* 2026-12-08: one task end to end, then the modules by problem, then the modules. */}
      <TaskProof />
      <ProblemGroups />
    </Capabilities>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Spaarke AI                                                       */
/* ------------------------------------------------------------------ */

export function SpaarkeAi() {
  const a = spaarkeAi;
  return (
    <Band id="spaarke-ai" tone="dark" style={{ backgroundColor: "#0a0a0a" }}>
      <Shell>
        <SectionHead eyebrow={a.eyebrow} title={a.title} intro={a.intro} />
        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {a.modes.map((m) => (
            <div key={m.kicker} className="border-line-strong flex flex-col gap-2.5 rounded-2xl border bg-[rgba(255,255,255,0.02)] p-6">
              <span className="font-mono-display text-xs uppercase tracking-[0.16em] text-[#a9bff3]">{m.kicker}</span>
              <h3 className="font-display text-fg text-[21px] font-medium tracking-[-0.01em]">{m.verbs}</h3>
              <p className="text-fg-mid text-[15px] leading-relaxed">{m.body}</p>
            </div>
          ))}
        </div>
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
          {a.points.map((p) => (
            <p
              key={p.title}
              className="border-l-2 py-1 pl-5 text-[15px] leading-relaxed text-[rgba(255,255,255,0.78)]"
              style={{ borderColor: BLUE }}
            >
              <b className="text-fg font-semibold">{p.title}</b> {p.body}
            </p>
          ))}
        </div>
        <p className="text-fg mt-8 max-w-3xl text-[17px] leading-relaxed">{a.modelLine}</p>
        <div className="mt-6 flex flex-wrap gap-x-8">
          {a.reading.map((r) => (
            <ArrowLink key={r.href} href={r.href} className="text-[#a9bff3]">
              Read: {r.label}
            </ArrowLink>
          ))}
        </div>
      </Shell>
    </Band>
  );
}

/* ------------------------------------------------------------------ */
/* 8. Your data, your knowledge                                        */
/* ------------------------------------------------------------------ */

export function YourData() {
  const { audience } = useAudience();
  const y = yourData;
  return (
    <Band id={y.id} tone="dark" style={{ backgroundColor: "#0a0a0a" }}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: GLOW }} />
      <Shell className="relative">
        <Heading level={2} className="max-w-4xl text-balance">
          {y.title}
        </Heading>
        <Flip as="ul" className="mt-12 grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-2">
          {y.points[audience].map((pt) => (
            <li key={pt} className="flex gap-3 text-[17px] leading-relaxed text-[rgba(255,255,255,0.86)]">
              <Check dark />
              {pt}
            </li>
          ))}
        </Flip>
      </Shell>
    </Band>
  );
}

/* ------------------------------------------------------------------ */
/* 10. Two ways to work with Spaarke                                   */
/* ------------------------------------------------------------------ */

export function TwoWays() {
  const { audience } = useAudience();
  return (
    <Band id="two-ways" tone="light" className="!bg-white">
      <Shell>
        <SectionHead eyebrow={twoWays.eyebrow} title={twoWays.title} />
        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
          {twoWays.ways.map((w) => (
            <Link
              key={w.title}
              href={w.link.href}
              className={`group flex flex-col gap-2.5 rounded-2xl border p-7 transition-colors hover:border-[#5078DC] ${
                w.primary ? "border-[rgba(80,120,220,0.45)] bg-[#edf1fb]" : "border-line-strong bg-white"
              }`}
            >
              <span className="font-display text-fg text-2xl font-medium">{w.title}</span>
              <Flip as="span" className="text-fg-mid block text-[15px] leading-relaxed">
                {w.body[audience]}
              </Flip>
              <span className="mt-1 inline-flex items-center gap-2 text-[15px] font-medium text-[#3d63c4]">
                {w.link.label}
                <span aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-1">
                  →
                </span>
              </span>
            </Link>
          ))}
        </div>
      </Shell>
    </Band>
  );
}

/* ------------------------------------------------------------------ */
/* 11. The network (text only)                                         */
/* ------------------------------------------------------------------ */

export function PlatformNetwork() {
  const n = platformNetwork;
  return (
    <Band id={n.id} tone="light" style={CREAM}>
      <Shell>
        <SectionHead eyebrow={n.eyebrow} title={n.title} intro={n.body} />
      </Shell>
    </Band>
  );
}

/* ------------------------------------------------------------------ */
/* 12. Closing                                                         */
/* ------------------------------------------------------------------ */

export function PlatformClosingR2() {
  const c = platformClosing;
  return (
    <section data-tone="dark" aria-label="Get started" className="text-fg relative overflow-hidden bg-black py-[clamp(88px,10vw,140px)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: GLOW.replace("at 30% 50%", "at 50% 50%") }}
      />
      <Shell className="relative flex flex-col items-center gap-8 text-center">
        <ClosingWordmark />
        <p className="font-display text-fg max-w-5xl font-medium leading-tight tracking-tight" style={{ fontSize: "clamp(22px, 3vw, 40px)" }}>
          {c.lines.map((l, i) => (
            <span key={l} className="block text-balance md:inline md:whitespace-nowrap">
              {l}
              {i < c.lines.length - 1 ? <br className="hidden md:inline" /> : null}
            </span>
          ))}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
          <Button variant="primary" href={c.primaryCta.href}>
            {c.primaryCta.label}
          </Button>
          <Button variant="text" href={c.secondaryCta.href} arrow>
            {c.secondaryCta.label}
          </Button>
        </div>
      </Shell>
    </section>
  );
}
