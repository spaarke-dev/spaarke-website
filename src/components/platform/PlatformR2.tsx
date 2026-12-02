/**
 * Platform page, release 2 (mockup, 2026-12-02). Copy: src/content/platform/r2.ts.
 * Styling follows the home R2 sections (src/components/home/HomeR2.tsx).
 */
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { Button, Eyebrow, SectionHead, Shell } from "@/components/primitives";
import { ClosingWordmark } from "@/components/ClosingWordmark";
import { howItWorks, moduleLinks, platformClosing, spaarkeAi, twoWays } from "@/content/platform/r2";

const BLUE = "#5078DC";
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

/* ------------------------------------------------------------------ */
/* How it works: the stack from the systems you keep to your AI        */
/* ------------------------------------------------------------------ */

export function HowItWorks() {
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
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {moduleLinks.map((m) => (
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
/* Spaarke AI                                                          */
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
/* Two ways to work with Spaarke                                       */
/* ------------------------------------------------------------------ */

export function TwoWays() {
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
              <span className="text-fg-mid text-[15px] leading-relaxed">{w.body}</span>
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
/* Closing                                                             */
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
