"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Button, Eyebrow, Shell, Slab } from "@/components/primitives";
import type { BlogPostMeta } from "@/lib/blog";

type Props = {
  posts: BlogPostMeta[];
};

const ROTATE_MS = 7000;

export function WhySpaarkeHero({ posts }: Props) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  // Auto-advance every ROTATE_MS unless paused (hover/focus) or only one slide.
  useEffect(() => {
    if (paused || posts.length <= 1) return;
    const id = setInterval(() => {
      setActive((i) => (i + 1) % posts.length);
    }, ROTATE_MS);
    return () => clearInterval(id);
  }, [paused, posts.length, active]);

  // Honor reduced-motion preference: no auto-rotation if the user opts out.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) setPaused(true);
    const listener = (e: MediaQueryListEvent) => setPaused(e.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  if (posts.length === 0) return null;

  const slide = posts[active];
  // The carousel sits on a dark slab: prefer the navy version of the hero.
  const heroSrc = slide.heroImageDark ?? slide.heroImage;

  return (
    <Slab tone="dark" className="relative overflow-hidden pb-16 pt-[var(--spacing-hero-top)]! md:pb-20">
      {/* Subtle ambient glow at top center: same brand language as home hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[60%]"
        style={{
          background:
            "radial-gradient(ellipse 70% 70% at 50% 30%, rgba(180,205,255,0.12) 0%, rgba(80,120,220,0.05) 35%, rgba(0,0,0,0) 70%)",
        }}
      />

      <Shell>
        {/* Top-aligned: the eyebrow starts level with the image's top edge,
            at --spacing-hero-top, the same height as on the Services and
            Platform heroes. */}
        <div
          className="relative grid grid-cols-1 items-start gap-10 md:min-h-[480px] md:grid-cols-2 md:gap-16 lg:min-h-[520px]"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          aria-roledescription="carousel"
          aria-label="Featured articles"
        >
          {/* Left: copy */}
          <div className="order-2 md:order-1">
            <Eyebrow>Spaarke Legal Operations Insights</Eyebrow>
            {/* 2026-12-08 (revision brief): the library leads with the
                question; the featured article is second. */}
            <h1
              className="font-display text-fg mt-6 font-medium leading-[1.05] tracking-[-0.025em]"
              style={{ fontSize: "clamp(36px, 4.5vw, 64px)" }}
            >
              The business of law is changing.{" "}
              <span className="text-fg-mid">Here is how to respond.</span>
            </h1>
            <div className="border-line mt-8 border-t pt-6" aria-live="polite">
              <p className="font-mono-display text-fg-low text-[11px] uppercase tracking-[0.16em]">Featured</p>
              <h2 className="font-display text-fg mt-2 text-[clamp(20px,1.8vw,26px)] font-medium leading-snug tracking-[-0.01em]">
                {slide.title}
              </h2>
              <p className="text-fg-mid mt-3 line-clamp-3 max-w-prose text-[15px] leading-relaxed">
                {slide.summary ?? slide.description}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Button variant="text" href={`/why-spaarke/${slide.slug}`} arrow>
                  Read article
                </Button>
                <Button variant="text" href="#library">
                  Browse the library
                </Button>
              </div>
            </div>
          </div>

          {/* Right: image (or gradient fallback). On two columns it drops 9px
              so its top edge is level with the eyebrow's capitals rather
              than the top of the eyebrow's line box. */}
          <div className="order-1 md:order-2 md:mt-[9px]">
            <div
              className="border-line relative aspect-[4/3] w-full overflow-hidden rounded-xl border md:aspect-[5/4]"
              style={{
                background: heroSrc
                  ? undefined
                  : "linear-gradient(135deg, #1a1f3a 0%, #2d1f5e 50%, #4a1f4f 100%)",
              }}
            >
              {heroSrc ? (
                <Image
                  src={heroSrc}
                  alt=""
                  fill
                  sizes="(max-width: 768px) 100vw, 600px"
                  className="object-cover"
                  style={{ objectPosition: slide.heroImagePosition ?? "center" }}
                  priority={active === 0}
                />
              ) : (
                // Decorative gradient with brand color glow
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(ellipse 80% 60% at 50% 50%, rgba(123,91,255,0.40) 0%, rgba(255,77,203,0.20) 40%, rgba(0,0,0,0) 75%)",
                  }}
                />
              )}
            </div>
          </div>
        </div>

        {/* Dots */}
        <div
          className="mt-10 flex items-center justify-center gap-3"
          role="tablist"
          aria-label="Featured articles"
        >
          {posts.map((p, i) => {
            const isActive = i === active;
            return (
              <button
                key={p.slug}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Show article ${i + 1}: ${p.title}`}
                onClick={() => setActive(i)}
                className="focus-visible:ring-spaarke-blue group flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2"
              >
                <span
                  className={`block h-2 w-2 rounded-full transition-all ${
                    isActive
                      ? "bg-fg w-6"
                      : "bg-fg-low group-hover:bg-fg-mid"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </Shell>
    </Slab>
  );
}
